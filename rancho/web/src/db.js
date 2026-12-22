// Datos en memoria + guardado en el teléfono.
// En el APK guarda en SQLite y archivos por medio de window.Nativo (ver android/).
// En un navegador normal usa localStorage: solo sirve para desarrollar y probar.
import { useEffect, useState } from 'preact/hooks';
import { PLAN_BASE, porFecha } from './dominio.js';

const COLS = ['animales', 'eventos', 'potreros', 'medicinas', 'config'];
export const datos = Object.fromEntries(COLS.map((c) => [c, new Map()]));
export const CONFIG_BASE = {
  id: 'config', rancho: '', propietario: '', upp: '', municipio: 'Comalcalco, Tabasco', mvz: '',
  meta: 450, gestacion: 285, plan: PLAN_BASE, ultimoRespaldo: null,
};
export const config = () => ({ ...CONFIG_BASE, ...datos.config.get('config') });
export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const web = {
  cargar: () => localStorage.getItem('rancho') || '{}',
  lote(json) {
    const d = JSON.parse(this.cargar());
    for (const { col, id, doc } of JSON.parse(json)) {
      d[col] = d[col] || {};
      if (doc) d[col][id] = doc; else delete d[col][id];
    }
    try { localStorage.setItem('rancho', JSON.stringify(d)); return ''; } catch (e) { return String(e.message); }
  },
  guardarFoto(id, b64) { try { localStorage.setItem('foto-' + id, b64); return ''; } catch (e) { return String(e.message); } },
  borrarFoto(id) { localStorage.removeItem('foto-' + id); },
};
export const nativo = window.Nativo || web;
export const enApp = !!window.Nativo;

let porAnimal = new Map();
const oyentes = new Set();
function reindexar() {
  porAnimal = new Map();
  for (const e of datos.eventos.values()) {
    if (!porAnimal.has(e.animalId)) porAnimal.set(e.animalId, []);
    porAnimal.get(e.animalId).push(e);
  }
  for (const l of porAnimal.values()) l.sort(porFecha);
}
const VACIO = [];
export const eventosDe = (id) => porAnimal.get(id) || VACIO;

export function iniciar() {
  const d = JSON.parse(nativo.cargar());
  for (const c of COLS) {
    datos[c].clear();
    for (const [id, doc] of Object.entries(d[c] || {})) datos[c].set(id, doc);
  }
  reindexar();
  oyentes.forEach((f) => f());
}

/** Guarda varios cambios juntos: o se guardan todos o ninguno. cambio = [coleccion, documento] o [coleccion, id, null] */
export function guardar(...cambios) {
  const lote = cambios.map(([col, doc, borrar]) => (borrar === null ? { col, id: doc, doc: null } : { col, id: doc.id, doc }));
  const error = nativo.lote(JSON.stringify(lote));
  if (error) throw new Error('No se pudo guardar. Revisa el espacio libre del teléfono. ' + error);
  for (const { col, id, doc } of lote) doc ? datos[col].set(id, doc) : datos[col].delete(id);
  reindexar();
  oyentes.forEach((f) => f());
}
export const guardarConfig = (x) => guardar(['config', { ...config(), ...x }]);

export function useDatos() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); oyentes.add(f); return () => oyentes.delete(f); }, []);
  return datos;
}

export const activos = () => [...datos.animales.values()].filter((a) => a.estado === 'activo');
export const nombreDe = (id) => { const a = datos.animales.get(id); return a ? a.arete : 'borrado'; };
export const potrerosUsados = () =>
  [...new Set([...[...datos.potreros.values()].map((p) => p.nombre), ...activos().map((a) => a.potrero).filter(Boolean)])]
    .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));

// ── Fotos ──────────────────────────────────────────────────────────
export const urlFoto = (id) => (enApp ? `/fotos/${id}.jpg` : 'data:image/jpeg;base64,' + localStorage.getItem('foto-' + id));
export async function guardarFoto(archivo) {
  // Con <img> y no con createImageBitmap: los WebView viejos no aceptan la opción para enderezar la foto y fallan.
  const img = new Image(), url = URL.createObjectURL(archivo);
  try {
    await new Promise((ok, mal) => { img.onload = ok; img.onerror = () => mal(new Error('No se pudo leer la foto.')); img.src = url; });
  } finally { URL.revokeObjectURL(url); }
  const f = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const id = nuevoId();
  const error = nativo.guardarFoto(id, c.toDataURL('image/jpeg', 0.8).split(',')[1]);
  if (error) throw new Error('No se pudo guardar la foto. ' + error);
  return id;
}
