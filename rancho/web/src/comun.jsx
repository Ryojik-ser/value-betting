import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as D from './dominio.js';
import { activos, datos, eventosDe, guardarFoto, potrerosUsados, urlFoto } from './db.js';
import casa from '@phosphor-icons/core/assets/bold/house-bold.svg';
import vaca from '@phosphor-icons/core/assets/bold/cow-bold.svg';
import subir from '@phosphor-icons/core/assets/bold/trend-up-bold.svg';
import hoja from '@phosphor-icons/core/assets/bold/file-text-bold.svg';
import tuerca from '@phosphor-icons/core/assets/bold/gear-six-bold.svg';
import atras from '@phosphor-icons/core/assets/bold/arrow-left-bold.svg';
import lupa from '@phosphor-icons/core/assets/bold/magnifying-glass-bold.svg';
import jeringa from '@phosphor-icons/core/assets/bold/syringe-bold.svg';
import bascula from '@phosphor-icons/core/assets/bold/scales-bold.svg';
import curita from '@phosphor-icons/core/assets/bold/bandaids-bold.svg';
import cria from '@phosphor-icons/core/assets/bold/baby-bold.svg';
import genero from '@phosphor-icons/core/assets/bold/gender-intersex-bold.svg';
import cerca from '@phosphor-icons/core/assets/bold/map-trifold-bold.svg';
import camion from '@phosphor-icons/core/assets/bold/truck-bold.svg';
import mas from '@phosphor-icons/core/assets/bold/plus-bold.svg';
import alerta from '@phosphor-icons/core/assets/bold/warning-bold.svg';
import calendario from '@phosphor-icons/core/assets/bold/calendar-check-bold.svg';
import botiquin from '@phosphor-icons/core/assets/bold/first-aid-kit-bold.svg';
import respaldo from '@phosphor-icons/core/assets/bold/floppy-disk-bold.svg';
import camara from '@phosphor-icons/core/assets/bold/camera-bold.svg';
import galeria from '@phosphor-icons/core/assets/bold/image-bold.svg';
import basura from '@phosphor-icons/core/assets/bold/trash-bold.svg';
import lapiz from '@phosphor-icons/core/assets/bold/pencil-simple-bold.svg';
import palomita from '@phosphor-icons/core/assets/bold/check-bold.svg';
import sigue from '@phosphor-icons/core/assets/bold/caret-right-bold.svg';
import telefono from '@phosphor-icons/core/assets/bold/phone-bold.svg';
import compartir from '@phosphor-icons/core/assets/bold/share-network-bold.svg';
import rancho from '@phosphor-icons/core/assets/bold/barn-bold.svg';

const ICONOS = { casa, vaca, subir, hoja, tuerca, atras, lupa, jeringa, bascula, curita, cria, genero, cerca, camion, mas, alerta, calendario,
  botiquin, respaldo, camara, galeria, basura, lapiz, palomita, sigue, telefono, compartir, rancho };
export const Icono = ({ n }) => <span class="ico" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONOS[n] }} />;

// ── Navegación ─────────────────────────────────────────────────────
export const ir = (r, reemplazar) => (reemplazar ? location.replace('#/' + r) : (location.hash = '#/' + r));
export const volver = () => history.back();

// ── Avisos y confirmación ──────────────────────────────────────────
let _aviso = () => {}, _confirmar = () => {};
export const aviso = (t, malo) => _aviso({ t, malo, k: Date.now() });
export const confirmar = (titulo, texto, boton) => new Promise((si) => _confirmar({ titulo, texto, boton, si }));
/** Corre algo que guarda; si falla lo dice en pantalla y devuelve false. */
export function hacer(f, listo) {
  try { f(); borrarBorrador(); if (listo) aviso(listo); return true; } catch (e) { aviso(e.message, true); return false; }
}
export function Avisos() {
  const [a, setA] = useState(null), [c, setC] = useState(null);
  _aviso = setA; _confirmar = setC;
  useEffect(() => { if (a) { const t = setTimeout(() => setA(null), a.malo ? 7000 : 2800); return () => clearTimeout(t); } }, [a]);
  useEffect(() => { const f = () => setC((x) => { x?.si(false); return null; }); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const cerrar = (v) => { c.si(v); setC(null); };
  return <>
    {a && <div class={'aviso' + (a.malo ? ' malo' : '')} role="status" key={a.k}>{!a.malo && <Icono n="palomita" />}{a.t}</div>}
    {c && <div class="velo"><div class="dialogo" role="alertdialog" aria-label={c.titulo}>
      <h2>{c.titulo}</h2><p>{c.texto}</p>
      <button class="boton rojo" onClick={() => cerrar(true)}>{c.boton}</button>
      <button class="boton hueco" onClick={() => cerrar(false)}>Cancelar</button>
    </div></div>}
  </>;
}

// ── El arete: así se ve cada animal en toda la app ─────────────────
export function Arete({ n = '' }) {
  const largo = /^\d{7,}$/.test(n); // arete oficial: arriba el inicio, abajo los 4 que se leen en el corral
  const grande = largo ? n.slice(-4) : n, chico = largo ? n.slice(0, -4) : '';
  const tam = { 1: 30, 2: 30, 3: 26, 4: 21, 5: 17, 6: 14 }[grande.length] || (grande.length > 9 ? 8.5 : 11);
  return <svg class="arete" viewBox="0 0 64 68" role="img" aria-label={'Arete ' + n}>
    <path fill-rule="evenodd" d="M25 1h14a6 6 0 0 1 6 6v6c0 4 2 5.500 6 6.500 8 1.500 12 4 12 11v28a8 8 0 0 1-8 8H9a8 8 0 0 1-8-8V30.500c0-7 4-9.500 12-11 4-1 6-2.500 6-6.500V7a6 6 0 0 1 6-6zm7 5.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9z" />
    {chico && <text x="32" y="31" class="chico">{chico}</text>}
    <text x="32" y={(largo ? 47 : 43) + tam * 0.36} style={{ fontSize: tam }}>{grande}</text>
  </svg>;
}

/** Renglón de animal. `dato` va a la derecha; `sub` reemplaza la segunda línea. */
export function Renglon({ a, onClick, dato, sub, marcado }) {
  const evs = eventosDe(a.id), cat = D.categoria(a, evs);
  const cont = <>
    {marcado !== undefined && <span class={'caja' + (marcado ? ' si' : '')}>{marcado && <Icono n="palomita" />}</span>}
    <Arete n={a.arete} />
    <span class="quien"><b>{cat}{a.nombre ? ` · ${a.nombre}` : ''}</b><span>{sub ?? [D.edadTexto(a), a.potrero].filter(Boolean).join(' · ')}</span></span>
    {dato && <span class="dato">{dato}</span>}
  </>;
  return <li><button class="renglon" aria-pressed={marcado} onClick={onClick || (() => ir('animal/' + a.id))}>{cont}</button></li>;
}

export const Barra = ({ titulo, children }) => <header class="barra">
  <button class="icono" aria-label="Regresar" onClick={volver}><Icono n="atras" /></button><h1>{titulo}</h1>{children}</header>;

export const Opcion = ({ icono, titulo, sub, dato, urgente, onClick }) => <li><button class={'renglon' + (urgente ? ' urgente' : '')} onClick={onClick}>
  {icono && <Icono n={icono} />}<span class="quien"><b>{titulo}</b>{sub && <span>{sub}</span>}</span>
  {dato != null ? <span class="dato">{dato}</span> : <Icono n="sigue" />}</button></li>;

// ── Campos ─────────────────────────────────────────────────────────
// Con poca memoria, Android cierra la app mientras la cámara está abierta. Antes de abrirla se guarda el formulario y al volver se recupera.
let formaActual = null, recuperado = null;
const guardarBorrador = () => localStorage.setItem('borrador', JSON.stringify({ ...formaActual, t: Date.now() }));
const borrarBorrador = () => localStorage.removeItem('borrador');
export function recuperarBorrador() {
  const b = JSON.parse(localStorage.getItem('borrador') || 'null'); borrarBorrador();
  if (b && Date.now() - b.t < 30 * 60e3) { recuperado = b; location.replace(b.hash); }
}
export function useForma(inicio) {
  const [v, setV] = useState(() => {
    if (recuperado?.hash === location.hash) { const r = recuperado.v; recuperado = null; aviso('Recuperé lo que estabas anotando. Vuelve a tomar la foto.'); return r; }
    return typeof inicio === 'function' ? inicio() : inicio;
  });
  formaActual = { hash: location.hash, v };
  const pon = (k, x) => setV((p) => ({ ...p, [k]: x }));
  return [v, pon, setV];
}
export const num = (t) => { const n = parseFloat(String(t ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };

export const Campo = ({ t, ayuda, children, medio }) => <label class={'campo' + (medio ? ' medio' : '')}><span>{t}</span>{children}{ayuda && <small>{ayuda}</small>}</label>;
export const Texto = ({ v, pon, k, ...r }) => <input type="text" autocomplete="off" value={v[k] ?? ''} onInput={(e) => pon(k, e.target.value)} {...r} />;
export const Numero = (p) => <Texto inputmode="decimal" {...p} />;
export const Fecha = ({ v, pon, k = 'fecha', futuro, ...r }) => <input type="date" max={futuro ? undefined : D.hoy()} value={v[k] ?? ''} onInput={(e) => pon(k, e.target.value)} {...r} />;
export const Elegir = ({ v, pon, k, ops, vacio }) => <select value={v[k] ?? ''} onChange={(e) => pon(k, e.target.value)}>
  {vacio !== undefined && <option value="">{vacio}</option>}{ops.map((o) => (Array.isArray(o) ? <option value={o[0]}>{o[1]}</option> : <option>{o}</option>))}</select>;
export const Fichas = ({ t, v, pon, k, ops }) => <fieldset class="fichas">{t && <legend>{t}</legend>}<div>
  {ops.map((o) => { const [id, n] = Array.isArray(o) ? o : [o, o];
    return <button type="button" aria-pressed={v[k] === id} onClick={() => pon(k, id)}>{n}</button>; })}</div></fieldset>;
export const Sugerencias = ({ id, l }) => <datalist id={id}>{l.map((x) => <option value={x} />)}</datalist>;
export const CampoPotrero = ({ t = 'Potrero', ...p }) => <Campo t={t}><Texto list="potreros" placeholder="El Roble" {...p} /><Sugerencias id="potreros" l={potrerosUsados()} /></Campo>;

/** Si ningún arete lleva letras, al buscar sale el teclado de números. */
export const teclado = () => ([...datos.animales.values()].some((a) => /[a-z]/i.test(a.arete.replace(/^C-/, ''))) ? 'text' : 'numeric');
const plano = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function buscar(l, q) {
  const t = plano(q).trim();
  const orden = (a, b) => a.arete.localeCompare(b.arete, 'es', { numeric: true });
  if (!t) return [...l].sort(orden);
  const peso = (a) => (plano(a.arete) === t ? 0 : plano(a.arete).endsWith(t) ? 1 : 2);
  return l.filter((a) => [a.arete, a.siniiga, a.nombre].some((x) => plano(x).includes(t))).sort((a, b) => peso(a) - peso(b) || orden(a, b));
}
export const Buscador = ({ q, pon, texto, ...r }) => <div class="buscador"><Icono n="lupa" />
  <input type="text" autocomplete="off" aria-label="Buscar animal" placeholder={texto || 'Número de arete'} value={q} onInput={(e) => pon(e.target.value)} {...r} />
  {q && <button type="button" class="limpiar" onClick={() => pon('')}>Borrar</button>}</div>;

export function Lista({ l, render, vacio }) {
  const [n, setN] = useState(60);
  if (!l.length) return <p class="vacio">{vacio}</p>;
  return <><ul class="lista">{l.slice(0, n).map(render)}</ul>{l.length > n && <button class="boton hueco" type="button" onClick={() => setN(n + 100)}>Ver más ({l.length - n})</button>}</>;
}

/** Elegir un solo animal */
export function UnAnimal({ id, pon, filtro = () => true, t = '¿Cuál animal?' }) {
  const [q, setQ] = useState('');
  const a = id && datos.animales.get(id);
  if (a) return <div class="elegido"><ul class="lista"><Renglon a={a} dato="Cambiar" onClick={() => pon(null)} /></ul></div>;
  const l = buscar(activos().filter(filtro), q);
  return <fieldset class="selector"><legend>{t}</legend><Buscador q={q} pon={setQ} inputmode={teclado()} />
    <Lista l={q ? l : l.slice(0, 60)} vacio={q ? `No hay ningún arete con «${q}».` : 'No hay animales para este trabajo.'} render={(x) => <Renglon key={x.id} a={x} onClick={() => pon(x.id)} />} /></fieldset>;
}

/** Elegir varios animales: por número, por potrero o por categoría */
export function VariosAnimales({ sel, pon }) {
  const [q, setQ] = useState(''), [f, setF] = useState('');
  const todos = activos();
  const grupos = useMemo(() => {
    const m = new Map(), suma = (k, t) => m.set(k, [t, (m.get(k)?.[1] || 0) + 1]);
    for (const a of todos) { const c = D.categoria(a, eventosDe(a.id)); suma('c:' + c, D.PLURAL[c]); if (a.potrero) suma('p:' + a.potrero, 'Potrero ' + a.potrero); }
    return [...m].sort((x, y) => (x[0] < y[0] ? -1 : 1));
  }, [todos.length]);
  const l = buscar(todos.filter((a) => !f || (f[0] === 'p' ? a.potrero === f.slice(2) : D.categoria(a, eventosDe(a.id)) === f.slice(2))), q);
  const tog = (id) => { const s = new Set(sel); s.has(id) ? s.delete(id) : s.add(id); pon(s); };
  const todas = l.length > 0 && l.every((a) => sel.has(a.id));
  const visibles = [...l.filter((a) => sel.has(a.id)), ...l.filter((a) => !sel.has(a.id))];
  return <fieldset class="selector"><legend>¿A cuáles? <b>{sel.size} {sel.size === 1 ? 'elegido' : 'elegidos'}</b></legend>
    <Buscador q={q} pon={setQ} inputmode={teclado()} />
    <div class="dos"><select aria-label="Grupo" value={f} onChange={(e) => setF(e.target.value)}><option value="">Todos ({todos.length})</option>{grupos.map(([k, [t, n]]) => <option value={k}>{t} ({n})</option>)}</select>
      <button type="button" class="boton hueco" onClick={() => { const s = new Set(sel); l.forEach((a) => (todas ? s.delete(a.id) : s.add(a.id))); pon(s); }}>{todas ? 'Quitar' : 'Marcar'} los {l.length}</button></div>
    <Lista l={visibles} vacio="No hay animales aquí." render={(a) => <Renglon key={a.id} a={a} marcado={sel.has(a.id)} onClick={() => tog(a.id)} />} /></fieldset>;
}

export function Foto({ t, id, pon }) {
  const c = useRef(), g = useRef(), [espera, setE] = useState(false);
  const toma = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; borrarBorrador();
    if (!f) return;
    setE(true);
    try { pon(await guardarFoto(f)); } catch (x) { aviso(x.message || 'No se pudo leer la foto.', true); }
    setE(false);
  };
  return <div class="foto"><span class="rotulo">{t}</span>
    {id && <img src={urlFoto(id)} alt={t} />}
    <div class="dos"><button type="button" class="boton hueco" disabled={espera} onClick={() => { guardarBorrador(); c.current.click(); }}><Icono n="camara" />{espera ? 'Guardando' : id ? 'Tomar otra' : 'Tomar foto'}</button>
      {id ? <button type="button" class="boton hueco" onClick={() => pon(null)}><Icono n="basura" />Quitar</button>
        : <button type="button" class="boton hueco" disabled={espera} onClick={() => { guardarBorrador(); g.current.click(); }}><Icono n="galeria" />Galería</button>}</div>
    <input ref={c} hidden type="file" accept="image/*" capture="environment" onChange={toma} /><input ref={g} hidden type="file" accept="image/*" onChange={toma} /></div>;
}

export const AvisoReportable = ({ d }) => D.REPORTABLES.includes(d) && <div class="llamado"><Icono n="alerta" /><div>
  <b>{d} se reporta a Senasica.</b><p>{d === 'Derriengue' ? 'No le metas la mano al hocico: se pega a la gente. ' : ''}Aparta al animal y avisa; mandan a un técnico.</p>
  <a class="boton rojo" href="tel:8007512100"><Icono n="telefono" />Llamar al 800 751 2100</a></div></div>;
