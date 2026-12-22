import { useState } from 'preact/hooks';
import * as D from './dominio.js';
import { activos, config, datos, enApp, eventosDe, guardar, guardarConfig, nativo, nuevoId, urlFoto, useDatos } from './db.js';
import { rutaDe } from './anotar.jsx';
import { corto, secciones, trabajos } from './catalogo.js';
import { aviso, Barra, Campo, confirmar, Elegir, Fecha, hacer, Icono, ir, Lista, num, Numero, Opcion, OpcionesDe, Renglon, Texto, useForma, volver } from './comun.jsx';

const Marca = () => { const p = config().pers; return <div class="marca"><img class={p.logo ? 'propio' : ''} src={p.logo ? urlFoto(p.logo) : '/logo-blanco.svg'} alt="" /><div>{p.marca1 && <span style={{ fontSize: `calc(${Math.min(14, 260 / p.marca1.length)}px / var(--zoom))` }}>{p.marca1}</span>}<b style={{ fontSize: `calc(${Math.min(35, 400 / p.marca2.length)}px / var(--zoom))` }}>{p.marca2}</b></div></div>; };
const losPendientes = () => { const c = config(); return D.pendientes({ animales: activos(), eventosDe, plan: c.plan, gestacion: c.gestacion }); };
const ICONO = { enfermos: 'enferma', parir: 'becerro', palpar: 'toro', destetar: 'becerro' };
const detalle = (p) => !p.regla ? p.animales.slice(0, 4).map((a) => a.arete).join(', ') + (p.animales.length > 4 ? '…' : '')
  : [p.venc && `${p.venc} con fecha pasada`, p.sin && `${p.sin} sin registro`, p.prox && `${p.prox} esta semana`].filter(Boolean).join(' · ');

export function Inicio() {
  useDatos();
  const c = config(), sec = secciones(), l = activos(), pend = losPendientes(), h = D.hoy(), cuenta = {};
  for (const a of l) { const k = D.categoria(a, eventosDe(a.id)); cuenta[k] = (cuenta[k] || 0) + 1; }
  const cad = [...datos.medicinas.values()].filter((m) => m.caducidad && m.existencia > 0 && D.dias(h, m.caducidad) <= 30);
  const sinResp = l.length > 0 && (!c.ultimoRespaldo ? l.length >= 5 : D.dias(c.ultimoRespaldo, h) > 15);
  const pots = {}; for (const a of l) if (a.potrero) pots[a.potrero] = (pots[a.potrero] || 0) + 1;
  const S = {
    atajos: (x) => <><h2>{D.nombreDeItem(x)}</h2><nav class="acciones">{trabajos().slice(0, 6).map((t) => <button onClick={() => ir(rutaDe(t))}><Icono n={t.icono} />{corto(t)}</button>)}</nav></>,
    pendientes: (x) => <><h2>{D.nombreDeItem(x)}</h2>
      {pend.length + cad.length + sinResp ? <ul class="lista">{pend.map((p) => <Opcion icono={ICONO[p.id] || 'jeringa'} titulo={p.titulo} sub={detalle(p)} dato={p.animales.length} urgente={p.urgente} onClick={() => ir('pendiente/' + p.id)} />)}
        {cad.length > 0 && <Opcion icono="frasco" titulo="Medicina por caducar" sub={cad.map((m) => m.nombre).join(', ')} dato={cad.length} onClick={() => ir('ajustes/botiquin')} />}
        {sinResp && <Opcion icono="silo" titulo="Haz un respaldo" sub="Por si se pierde o se moja el teléfono" onClick={() => ir('ajustes/respaldo')} />}</ul> : <p class="vacio">Nada pendiente. Todo va al día.</p>}</>,
    conteo: (x) => <><h2>{x.nombre ? x.nombre + ': ' + l.length : `${l.length} ${l.length === 1 ? 'cabeza' : 'cabezas'}`}</h2>
      <ul class="hato">{D.CATEGORIAS.filter((k) => cuenta[k]).map((k) => <li><button onClick={() => ir('ganado?cat=' + k)}><b>{cuenta[k]}</b>{D.nomCat(k, cuenta[k])}</button></li>)}</ul></>,
    potreros: (x) => Object.keys(pots).length > 0 && <><h2>{D.nombreDeItem(x)}</h2>
      <ul class="hato">{Object.entries(pots).sort((a, b) => b[1] - a[1]).map(([k, n]) => <li><button onClick={() => ir('ganado?potrero=' + encodeURIComponent(k))}><b>{n}</b>{k}</button></li>)}</ul></>,
  };
  return <>
    <header class="portada"><div class="fila"><Marca /><button class="icono" aria-label="Mi rancho: ajustes y personalizar" onClick={() => ir('ajustes')}><Icono n="fierro" /></button></div>
      {l.length > 0 && sec.some((x) => x.k === 'buscar') && <button class="buscador falso" onClick={() => ir('ganado?buscar=1')}><Icono n="lupa" />Buscar un arete</button>}
      <svg class="onda" viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden="true"><path class="oro" d="M0 0h400v12c-60 14-130 16-200 7S60 8 0 20z" /><path d="M0 0h400v7c-60 14-130 16-200 7S60 3 0 15z" /></svg></header>
    <main>
      {!l.length ? <section class="arranque"><h2>Empieza con un animal</h2><p>Solo necesitas su arete, si es hembra o macho y más o menos la edad.</p><button class="boton" onClick={() => ir('alta')}><Icono n="mas" />Registrar animal</button>
        {!datos.animales.size && <button class="boton hueco" onClick={() => ir('ajustes/respaldo')}>Ya tengo un respaldo</button>}</section> : <>
        {sec.map((x) => S[x.k] && <section class="seccion" key={x.k}>{S[x.k](x)}</section>)}</>}
    </main></>;
}

export function Pendiente({ id }) {
  useDatos();
  const p = losPendientes().find((x) => x.id === id), c = config();
  if (!p) return <><Barra titulo="Por atender" /><main><p class="vacio">Ya quedó al día.</p></main></>;
  const sub = (a) => { const e = eventosDe(a.id);
    if (p.regla) { const t = D.tocaRegla(p.regla, a, e); return t.estado === 'sinRegistro' ? 'Sin registro' : `${t.estado === 'vencida' ? 'Le tocaba' : 'Le toca'} el ${D.fechaCorta(t.fecha)}`; }
    if (id === 'enfermos') { const x = D.enfermedadActiva(e); return `${x.diagnostico} desde el ${D.fechaCorta(x.fecha)}`; }
    if (id === 'destetar') return D.edadTexto(a);
    const r = D.reproduccion(a, e, c.gestacion); return id === 'parir' ? `Parto cerca del ${D.fechaCorta(r.fpp)}` : `Servida el ${D.fechaCorta(r.servicio)}`; };
  return <><Barra titulo={p.titulo} /><main>{p.regla && <p class="nota">{p.regla.nota}</p>}<Lista l={p.animales} render={(a) => <Renglon key={a.id} a={a} sub={sub(a)} />} />
    {p.regla && <div class="pie"><button class="boton" onClick={() => ir('anotar/sanidad?plan=' + id)}>Ya se los puse</button></div>}
    {(id === 'palpar' || id === 'destetar') && <div class="pie"><button class="boton" onClick={() => ir('anotar/repro?ids=' + p.animales.map((a) => a.id).join(','))}>{id === 'palpar' ? 'Anotar palpación' : 'Anotar destete'}</button></div>}</main></>;
}

// ── Ajustes ────────────────────────────────────────────────────────
export function Ajustes() {
  useDatos(); const c = config();
  return <><Barra titulo="Mi rancho" /><main><ul class="lista grande">
    <Opcion icono="fierro" titulo="Personalizar" sub="Colores, letra, logo, menú, datos y reportes" onClick={() => ir('personalizar')} />
    <Opcion icono="sombrero" titulo="Datos del rancho" sub={c.rancho || 'Nombre, UPP y meta de peso'} onClick={() => ir('ajustes/rancho')} />
    <Opcion icono="potrero" titulo="Potreros" sub={`${datos.potreros.size} registrados`} onClick={() => ir('ajustes/potreros')} />
    <Opcion icono="frasco" titulo="Botiquín" sub={`${datos.medicinas.size} productos`} onClick={() => ir('ajustes/botiquin')} />
    <Opcion icono="pezuna" titulo="Plan de salud" sub="Qué se pone, a qué edad y cada cuándo" onClick={() => ir('ajustes/plan')} />
    <Opcion icono="silo" titulo="Respaldo" sub={c.ultimoRespaldo ? `El último: ${D.fechaCorta(c.ultimoRespaldo)}` : 'Todavía no haces ninguno'} onClick={() => ir('ajustes/respaldo')} /></ul>
    <p class="nota">Versión {__VERSION__}. Todo se guarda en este teléfono; la app no usa internet.</p></main></>;
}
function Rancho() {
  const [v, pon] = useForma(config);
  const ok = (e) => { e.preventDefault(); const meta = num(v.meta), g = num(v.gestacion);
    if (!meta || !g || g < 260 || g > 310) return aviso('Revisa la meta de peso y los días de gestación (260 a 310).', true);
    if (hacer(() => guardarConfig({ rancho: v.rancho.trim(), propietario: v.propietario.trim(), upp: v.upp.trim(), municipio: v.municipio.trim(), meta, gestacion: g }), 'Guardado')) volver(); };
  return <><Barra titulo="Datos del rancho" /><main><form onSubmit={ok}><p class="nota">Salen en el encabezado de tus reportes.</p>
    <Campo t="Nombre del rancho"><Texto {...{ v, pon, k: 'rancho' }} placeholder="Rancho Santa Martha" /></Campo><Campo t="Propietario"><Texto {...{ v, pon, k: 'propietario' }} /></Campo>
    <Campo t="Clave UPP" ayuda="La de tu Unidad de Producción Pecuaria."><Texto {...{ v, pon, k: 'upp' }} /></Campo><Campo t="Municipio"><Texto {...{ v, pon, k: 'municipio' }} /></Campo>
    <Campo t="Meta de peso para salir (kg)"><Numero {...{ v, pon, k: 'meta' }} /></Campo><Campo t="Días de gestación" ayuda="285 va bien para cruza de cebú con suizo. El cebú puro tarda unos días más."><Numero {...{ v, pon, k: 'gestacion' }} /></Campo>
    <div class="pie"><button class="boton">Guardar</button></div></form></main></>;
}
function Potreros() {
  useDatos(); const [v, pon, setV] = useForma({});
  const l = [...datos.potreros.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true })), n = (x) => activos().filter((a) => a.potrero === x).length;
  const sueltos = [...new Set(activos().map((a) => a.potrero).filter((x) => x && !l.some((p) => p.nombre === x)))];
  const ok = (e) => { e.preventDefault(); const nombre = (v.nombre || '').trim(); if (!nombre) return aviso('Escribe el nombre.', true);
    if (l.some((p) => p.nombre.toLowerCase() === nombre.toLowerCase())) return aviso('Ese potrero ya está.', true);
    if (hacer(() => guardar(['potreros', { id: nuevoId(), nombre, ha: num(v.ha) }]), 'Potrero agregado')) setV({}); };
  const quitar = async (p) => { if (await confirmar(`¿Quitar ${p.nombre}?`, 'Los animales conservan el nombre del potrero en su ficha.', 'Quitar')) hacer(() => guardar(['potreros', p.id, null]), 'Potrero quitado'); };
  const fila = (nombre, ha, p) => <li><button class="renglon" onClick={() => ir('ganado?potrero=' + encodeURIComponent(nombre))}><span class="quien"><b>{nombre}</b><span>{ha ? `${ha} ha · ${(n(nombre) / ha).toFixed(1)} cabezas por hectárea` : 'Sin medida'}</span></span><span class="dato">{n(nombre)}</span></button>{p && <button class="icono" aria-label={'Quitar ' + nombre} onClick={() => quitar(p)}><Icono n="basura" /></button>}</li>;
  return <><Barra titulo="Potreros" /><main>{l.length + sueltos.length > 0 && <ul class="lista conboton">{l.map((p) => fila(p.nombre, p.ha, p))}{sueltos.map((x) => fila(x))}</ul>}
    <form onSubmit={ok}><h2>Agregar potrero</h2><div class="dos"><Campo t="Nombre"><Texto {...{ v, pon, k: 'nombre' }} placeholder="El Roble" /></Campo><Campo t="Hectáreas"><Numero {...{ v, pon, k: 'ha' }} /></Campo></div><button class="boton">Agregar</button></form></main></>;
}
function Botiquin() {
  useDatos(); const nuevo = { clase: 'Vacuna', unidad: 'ml' }, [v, pon, setV] = useForma(null), h = D.hoy();
  const l = [...datos.medicinas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const ok = (e) => { e.preventDefault(); const nombre = (v.nombre || '').trim(); if (!nombre) return aviso('Escribe el nombre del producto.', true);
    if (hacer(() => guardar(['medicinas', { id: v.id || nuevoId(), nombre, clase: v.clase, unidad: v.unidad, existencia: num(v.existencia) || 0, caducidad: v.caducidad || null, retiro: num(v.retiro) }]), 'Guardado')) setV(null); };
  const quitar = async () => { if (await confirmar(`¿Quitar ${v.nombre}?`, 'Lo que ya aplicaste se queda en el historial de cada animal.', 'Quitar') && hacer(() => guardar(['medicinas', v.id, null]), 'Producto quitado')) setV(null); };
  const est = (m) => (m.caducidad && m.caducidad < h ? 'Caducado' : m.caducidad ? `Caduca el ${D.fechaCorta(m.caducidad)}` : m.clase);
  return <><Barra titulo="Botiquín" /><main>{!v ? <>{l.length ? <ul class="lista">{l.map((m) => <Opcion titulo={m.nombre} sub={est(m)} urgente={m.caducidad && D.dias(h, m.caducidad) <= 30} dato={`${m.existencia} ${m.unidad}`} onClick={() => setV(m)} />)}</ul> : <p class="vacio">Anota lo que tienes en el botiquín. Cada vez que apliques algo, la app lo descuenta.</p>}
    <button class="boton" onClick={() => setV(nuevo)}><Icono n="mas" />Agregar producto</button></> : <form onSubmit={ok}>
    <Campo t="Producto"><Texto {...{ v, pon, k: 'nombre' }} /></Campo><Campo t="Tipo"><Elegir {...{ v, pon, k: 'clase' }} ops={OpcionesDe('clases', v.clase)} /></Campo>
    <div class="dos"><Campo t="Cuánto hay"><Numero {...{ v, pon, k: 'existencia' }} /></Campo><Campo t="Unidad"><Elegir {...{ v, pon, k: 'unidad' }} ops={OpcionesDe('unidades', v.unidad)} /></Campo></div>
    <Campo t="Caducidad"><Fecha futuro {...{ v, pon, k: 'caducidad' }} /></Campo><Campo t="Días de retiro para carne" ayuda="Vienen en la etiqueta."><Numero {...{ v, pon, k: 'retiro' }} /></Campo>
    <div class="pie"><button class="boton">Guardar</button><button type="button" class="boton hueco" onClick={() => setV(null)}>Cancelar</button>{v.id && <button type="button" class="boton hueco" onClick={quitar}><Icono n="basura" />Quitar producto</button>}</div></form>}</main></>;
}
function Plan() {
  useDatos(); const c = config(), [v, pon, setV] = useForma(null);
  const poner = (r) => guardarConfig({ plan: c.plan.some((x) => x.id === r.id) ? c.plan.map((x) => (x.id === r.id ? r : x)) : [...c.plan, r] });
  const cuando = (r) => `${r.desde >= 60 ? `Desde los ${Math.round(r.desde / 30.4)} meses` : 'Recién nacidos'}${r.hasta ? (r.hasta >= 60 ? ` hasta los ${Math.round(r.hasta / 30.4)}` : ` hasta ${r.hasta} días`) : ''} · ${r.cada ? `cada ${r.cada} días` : 'una sola vez'}`;
  const editar = (r) => setV({ ...r, desdeM: r.desde < 60 ? 0 : Math.round(r.desde / 30.4), hastaM: r.hasta == null ? '' : Math.round(r.hasta / 30.4), _d: r.desde, _h: r.hasta });
  const ok = (e) => { e.preventDefault(); const nombre = (v.nombre || '').trim(); if (!nombre) return aviso('Escribe el nombre.', true);
    const { desdeM, hastaM, _d, _h, ...r } = v, dm = num(desdeM) || 0, hm = num(hastaM), igual = v.id && editarIgual(v);
    const doc = { ...r, id: v.id || nuevoId(), nombre, cada: num(v.cada) || 0, refuerzo: num(v.refuerzo) || 0, ...(igual ? {} : { desde: Math.round(dm * 30.4), hasta: hm ? Math.round(hm * 30.4) : null }) };
    if (hacer(() => poner(doc), 'Plan guardado')) setV(null); };
  const editarIgual = (x) => String(x.desdeM) === String(x._d < 60 ? 0 : Math.round(x._d / 30.4)) && String(x.hastaM) === String(x._h == null ? '' : Math.round(x._h / 30.4));
  if (v) return <><header class="barra"><button class="icono" aria-label="Regresar" onClick={() => setV(null)}><Icono n="atras" /></button><h1>{v.id ? 'Editar' : 'Agregar al plan'}</h1></header><main><form onSubmit={ok}>
    <Campo t="Nombre"><Texto {...{ v, pon, k: 'nombre' }} /></Campo><Campo t="Tipo"><Elegir {...{ v, pon, k: 'clase' }} ops={OpcionesDe('clases', v.clase)} /></Campo>
    <Campo t="¿A quién?"><Elegir {...{ v, pon, k: 'sexo' }} vacio="Hembras y machos" ops={[['H', 'Solo hembras'], ['M', 'Solo machos']]} /></Campo>
    <div class="dos"><Campo t="Desde (meses)"><Numero {...{ v, pon, k: 'desdeM' }} /></Campo><Campo t="Hasta (meses)"><Numero {...{ v, pon, k: 'hastaM' }} placeholder="Siempre" /></Campo></div>
    <div class="dos"><Campo t="Repetir cada (días)" ayuda="0 si es una sola vez."><Numero {...{ v, pon, k: 'cada' }} /></Campo><Campo t="Refuerzo (días)" ayuda="Después de la primera."><Numero {...{ v, pon, k: 'refuerzo' }} /></Campo></div>
    <Campo t="Notas"><Texto {...{ v, pon, k: 'nota' }} /></Campo><div class="pie"><button class="boton">Guardar</button></div></form></main></>;
  return <><Barra titulo="Plan de salud" /><main><p class="nota">Es una guía para trópico húmedo. Revísala con tu médico veterinario y cambia lo que haga falta.</p>
    <ul class="plan">{c.plan.map((r) => <li class={r.activo ? '' : 'apagada'}><label class="palomear"><input type="checkbox" checked={r.activo} aria-label={'Activar ' + r.nombre} onChange={(e) => hacer(() => poner({ ...r, activo: e.target.checked }))} /></label>
      <button class="renglon" onClick={() => editar(r)}><span class="quien"><b>{r.nombre}</b><span>{cuando(r)}</span></span><Icono n="lapiz" /></button></li>)}</ul>
    <button class="boton hueco" onClick={() => setV({ activo: true, clase: 'Vacuna', sexo: '', cada: 180, desdeM: 3, hastaM: '' })}><Icono n="mas" />Agregar otro</button></main></>;
}
function Respaldo() {
  useDatos(); const c = config(), [oc, setO] = useState(false);
  window.alTerminar = (tipo, error) => { setO(false);
    if (error) return error !== 'cancelado' && aviso(error, true);
    if (tipo === 'restaurar') { aviso('Respaldo recuperado'); return ir('inicio', true); }
    hacer(() => guardarConfig({ ultimoRespaldo: D.hoy() }), 'Respaldo guardado en Descargas'); };
  const restaurar = async () => { if (datos.animales.size && !(await confirmar('¿Cambiar todo por el respaldo?', `Se borran los ${datos.animales.size} animales que hay ahora y se ponen los del respaldo.`, 'Sí, recuperar'))) return; setO(true); nativo.restaurar(); };
  return <><Barra titulo="Respaldo" /><main><p>Un respaldo es un archivo con todo tu ganado, historial y fotos. Mándatelo por WhatsApp o guárdalo en otro teléfono.</p>
    <dl class="datos"><dt>Último respaldo</dt><dd>{c.ultimoRespaldo ? D.fechaCorta(c.ultimoRespaldo) : 'Ninguno'}</dd></dl>
    {enApp ? <><button class="boton" disabled={oc} onClick={() => { setO(true); nativo.respaldar(); }}><Icono n="silo" />{oc ? 'Espera…' : 'Hacer respaldo'}</button><button class="boton hueco" disabled={oc} onClick={restaurar}>Recuperar un respaldo</button></> : <p class="vacio">Los respaldos se hacen desde la app instalada.</p>}</main></>;
}
export const AJUSTES = { rancho: Rancho, potreros: Potreros, botiquin: Botiquin, plan: Plan, respaldo: Respaldo };
