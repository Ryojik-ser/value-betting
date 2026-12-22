// Datos en memoria + guardado en el teléfono.
// En el APK guarda en SQLite y archivos por medio de window.Nativo (ver android/).
// En un navegador normal usa localStorage: solo sirve para desarrollar y probar.
import { useEffect, useState } from 'preact/hooks';
import { PLAN_BASE, porFecha, usar } from './dominio.js';
import { aplicar, ARETE_BASE } from './apariencia.js';

const COLS = ['animales', 'eventos', 'potreros', 'medicinas', 'config'];
export const datos = Object.fromEntries(COLS.map((c) => [c, new Map()]));
export const CONFIG_BASE = {
  id: 'config', rancho: '', propietario: '', upp: '', municipio: 'Comalcalco, Tabasco', mvz: '',
  meta: 450, gestacion: 285, plan: PLAN_BASE, ultimoRespaldo: null,
};
// Lo que el usuario cambia en Personalizar. Va en la configuración, así que viaja en el respaldo.
export const PERS_BASE = {
  tema: 'santa', propio: null, letra: 1, titulos: 'rotulo', esquina: 6, marca1: 'CONTROL DE GANADO', marca2: 'Santa Martha', logo: null,
  arete: ARETE_BASE, fila: { foto: 'junto', linea: ['edad', 'potrero'], dato: 'auto' },
  menu: [], inicio: [], trabajos: [], campos: [], reportes: [], columnas: {}, papel: 'letter', categorias: {}, listas: {}, reglas: {},
};
export const config = () => { const c = datos.config.get('config') || {}; return { ...CONFIG_BASE, ...c, pers: { ...PERS_BASE, ...c.pers } }; };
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

let porAnimal = new Map(), conFotos = false;
export const hayFotos = () => conFotos;
const oyentes = new Set();
function reindexar() {
  porAnimal = new Map();
  for (const e of datos.eventos.values()) {
    if (!porAnimal.has(e.animalId)) porAnimal.set(e.animalId, []);
    porAnimal.get(e.animalId).push(e);
  }
  for (const l of porAnimal.values()) l.sort(porFecha);
  conFotos = [...datos.animales.values()].some((a) => a.foto);
  const { pers } = config(); usar(pers); aplicar(pers, enApp && nativo);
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
export const guardarPers = (x) => guardarConfig({ pers: { ...config().pers, ...x } });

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
/** Guarda la foto grande para la ficha y una chica (id + 'm') para las listas. */
export async function guardarFoto(archivo) {
  // Con <img> y no con createImageBitmap: los WebView viejos no aceptan la opción para enderezar la foto y fallan.
  const img = new Image(), url = URL.createObjectURL(archivo);
  try {
    await new Promise((ok, mal) => { img.onload = ok; img.onerror = () => mal(new Error('No se pudo leer la foto.')); img.src = url; });
  } finally { URL.revokeObjectURL(url); }
  const jpg = (lado, k) => {
    const f = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', k).split(',')[1];
  };
  const id = nuevoId(), error = nativo.guardarFoto(id, jpg(1280, 0.8)) || nativo.guardarFoto(id + 'm', jpg(240, 0.75));
  if (error) throw new Error('No se pudo guardar la foto. ' + error);
  return id;
}
export const borrarFoto = (id) => { if (id) { nativo.borrarFoto(id); nativo.borrarFoto(id + 'm'); } };
