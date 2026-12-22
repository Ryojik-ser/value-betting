import { useState } from 'preact/hooks';
import { ARETES, contraste, colores, esColor, FORMAS, LETRAS, PALETA, TEMAS } from './apariencia.js';
import { BASES, lista, todos } from './catalogo.js';
import { aviso, Arete, Barra, Campo, confirmar, Fichas, Foto, hacer, Icono, ir, LINEA, num, Numero, Opcion, Texto, useForma, volver } from './comun.jsx';
import { borrarFoto, config, guardarConfig, guardarPers, nuevoId, useDatos } from './db.js';
import * as D from './dominio.js';
import { ColorArete } from './ganado.jsx';
import { ESCOGER } from './iconos.js';
import { columnasDe } from './reportes.js';
import { db } from './reportes-ui.jsx';

const poner = (x, listo) => hacer(() => guardarPers(x), listo);

export function Personalizar() {
  useDatos();
  const L = [['colores', 'fierro', 'Colores y letra', 'Temas, tus propios colores, tamaño'], ['marca', 'sombrero', 'Nombre y logo', 'Lo de arriba y lo de tus reportes'], ['aretes', 'areteMas', 'Aretes', 'Forma y color, parejo o por categoría'],
    ['listas', 'vaca', 'Lista del ganado', 'Foto, arete y qué datos salen'], ['campos', 'libreta', 'Datos de cada animal', 'Quita, ordena o agrega los tuyos'], ['trabajos', 'herradura', 'Trabajos', 'Qué anotas y en qué orden'],
    ['inicio', 'porton', 'Pantalla de Inicio', 'Qué ves primero'], ['menu', 'potrero', 'Menú de abajo', 'Hasta cuatro secciones'], ['reportes', 'libreta', 'Reportes', 'Nombres, orden y tamaño de hoja'], ['columnas', 'libreta', 'Columnas de PDF y Excel', 'Qué lleva cada reporte'],
    ['categorias', 'becerro', 'Categorías', 'Cómo les dices: vaquilla, novillona…'], ['opciones', 'zacate', 'Razas y otras listas', 'Enfermedades, medicinas, motivos de salida'], ['reglas', 'pezuna', 'Edades y avisos', 'Cuándo pasa a torete, cuándo destetar…']];
  const quitar = async () => { if (await confirmar('¿Dejar todo como venía?', 'Se quitan tus colores, nombres, orden, y los datos y trabajos que agregaste. Tus animales y su historial no se borran.', 'Sí, dejar como venía')) { const f = config().pers.logo; if (hacer(() => guardarConfig({ pers: {} }), 'Quedó como venía')) borrarFoto(f); } };
  return <><Barra titulo="Personalizar" /><main><ul class="lista">{L.map(([k, i, t, s]) => <Opcion icono={i} titulo={t} sub={s} onClick={() => ir('personalizar/' + k)} />)}</ul>
    <button class="boton hueco" onClick={quitar}>Dejar todo como venía</button></main></>;
}

// ── Apariencia ─────────────────────────────────────────────────────
function Muestras({ t, k, v, pon }) {
  const [otro, setOtro] = useState('');
  return <fieldset class="muestras"><legend>{t}</legend><div>{PALETA[k].map((c) => <button type="button" aria-label={c} aria-pressed={v === c} style={{ background: c }} onClick={() => pon(c)} />)}
    <input type="text" aria-label={'Código de color para ' + t} placeholder="#A1B2C3" maxLength="7" value={otro || (PALETA[k].includes(v) ? '' : v)} onInput={(e) => { setOtro(e.target.value); if (esColor(e.target.value)) { pon(e.target.value.toUpperCase()); setOtro(''); } }} /></div></fieldset>;
}
function Colores() {
  useDatos(); const p = config().pers, mio = { ...TEMAS.santa, ...p.propio };
  const color = (k) => <Muestras t={{ principal: 'Color principal', alerta: 'Avisos y peligro', detalle: 'Detalles', fondo: 'Fondo' }[k]} k={k} v={mio[k]} pon={(c) => poner({ propio: { principal: mio.principal, alerta: mio.alerta, detalle: mio.detalle, fondo: mio.fondo, [k]: c } })} />;
  const cambio = p.tema === 'propio' && (colores(p).azul !== mio.principal || contraste(mio.alerta, mio.fondo) < 4.5);
  return <><Barra titulo="Colores y letra" /><main>
    <div class="tema">{[...Object.entries(TEMAS), ['propio', { ...mio, t: 'Mis colores' }]].map(([k, t]) => <button aria-pressed={p.tema === k} onClick={() => poner({ tema: k })}>
      <i style={{ background: t.principal, borderColor: t.detalle }}>Rancho</i><span style={{ background: t.fondo, color: colores({ tema: 'propio', propio: t }).tinta }}>{t.t}</span></button>)}</div>
    {p.tema === 'propio' && <>{['principal', 'fondo', 'detalle', 'alerta'].map(color)}{cambio && <p class="nota">Ajusté un poco el tono para que las letras se puedan leer.</p>}</>}
    <Fichas t="Tamaño de letra" v={p} k="letra" pon={(k, x) => poner({ letra: x })} ops={LETRAS} />
    <Fichas t="Títulos" v={p} k="titulos" pon={(k, x) => poner({ titulos: x })} ops={[['rotulo', 'De rótulo'], ['sencilla', 'Sencillos']]} />
    <Fichas t="Esquinas de los botones" v={p} k="esquina" pon={(k, x) => poner({ esquina: x })} ops={[[0, 'Rectas'], [6, 'Poco redondas'], [18, 'Redondas']]} /></main></>;
}
function Marca() {
  useDatos(); const p = config().pers, [v, pon] = useForma({ marca1: p.marca1, marca2: p.marca2, rancho: config().rancho });
  const logo = (x) => { const viejo = config().pers.logo; if (poner({ logo: x }, x ? 'Logo cambiado' : 'Regresó el logo de Santa Martha')) borrarFoto(viejo); };
  const ok = (e) => { e.preventDefault(); if (!v.marca2.trim()) return aviso('Escribe el nombre.', true); if (hacer(() => guardarConfig({ rancho: v.rancho.trim(), pers: { ...config().pers, marca1: v.marca1.trim(), marca2: v.marca2.trim() } }), 'Guardado')) volver(); };
  return <><Barra titulo="Nombre y logo" /><main>
    <Foto suelta t="Logo o fierro del rancho" id={p.logo} pon={logo} />{!p.logo && <p class="nota">Ahora sale el de Santa Martha. Si pones una foto de tu fierro, sale en Inicio y en los reportes.</p>}
    <form onSubmit={ok}><Campo t="Renglón chico"><Texto {...{ v, pon, k: 'marca1' }} maxLength="24" /></Campo><Campo t="Nombre grande"><Texto {...{ v, pon, k: 'marca2' }} maxLength="18" /></Campo><Campo t="Nombre en los reportes"><Texto {...{ v, pon, k: 'rancho' }} maxLength="40" /></Campo><div class="pie"><button class="boton">Guardar</button></div></form></main></>;
}
function Aretes() {
  useDatos(); const a = config().pers.arete, pon = (x) => poner({ arete: { ...a, ...x } });
  return <><Barra titulo="Aretes" /><main>
    <fieldset class="fichas aretes"><legend>Forma</legend><div>{FORMAS.map(([k, t]) => <button type="button" class="muestra" aria-label={t} aria-pressed={a.forma === k} onClick={() => pon({ forma: k })}><Arete n="1042" forma={k} fondo={ARETES[a.color]} /></button>)}</div></fieldset>
    <Fichas t="Color" v={a} k="modo" pon={(k, x) => pon({ modo: x })} ops={[['uno', 'Todos iguales'], ['sexo', 'Hembras y machos'], ['categoria', 'Por categoría']]} />
    {a.modo === 'uno' && <ColorArete t="Color de todos" vacio="" v={a.color} pon={(x) => pon({ color: x })} />}
    {a.modo === 'sexo' && <><ColorArete t="Hembras" vacio="" v={a.H} pon={(x) => pon({ H: x })} /><ColorArete t="Machos" vacio="" v={a.M} pon={(x) => pon({ M: x })} /></>}
    {a.modo === 'categoria' && D.CATEGORIAS.map((c) => <ColorArete t={D.nomCat(c, 2)} vacio="" v={a.cat?.[c] || a.color} pon={(x) => pon({ cat: { ...a.cat, [c]: x } })} />)}
    <p class="nota">Si uno trae otro color, cámbialo solo en ese animal, en «Color del arete».</p></main></>;
}
function Listas() {
  useDatos(); const f = config().pers.fila, pon = (x) => poner({ fila: { ...f, ...x } });
  const ops = [...LINEA, ...todos('campos').filter((c) => c.propio).map((c) => [c.k, c.nombre])];
  const tog = (k) => pon({ linea: f.linea.includes(k) ? f.linea.filter((x) => x !== k) : [...f.linea, k] });
  return <><Barra titulo="Lista del ganado" /><main>
    <Fichas t="Cómo se reconoce cada animal" v={f} k="foto" pon={(k, x) => pon({ foto: x })} ops={[['junto', 'Foto y arete'], ['grande', 'Foto grande'], ['arete', 'Solo arete']]} />
    <fieldset class="fichas"><legend>Segundo renglón</legend><div>{ops.map(([k, t]) => <button type="button" aria-pressed={f.linea.includes(k)} onClick={() => tog(k)}>{t}</button>)}</div></fieldset>
    <Fichas t="A la derecha" v={f} k="dato" pon={(k, x) => pon({ dato: x })} ops={[['auto', 'Lo más importante'], ['peso', 'Peso'], ['edad', 'Edad'], ['potrero', 'Potrero'], ['nada', 'Nada']]} />
    <p class="nota">«Lo más importante» avisa si está enfermo, en retiro o cargada; si no, pone el peso.</p></main></>;
}

// ── Ordenar, renombrar, ocultar y agregar ──────────────────────────
const LIMPIO = ({ k, si, nombre, icono, donde, propio, tipo, ops, medida, unidad, sub }, base) => {
  const x = { k }; if (si !== undefined) x.si = si; if (nombre) x.nombre = nombre; if (donde) x.donde = donde;
  if (icono && icono !== base?.icono) x.icono = icono;
  return propio ? { ...x, propio, tipo, ops, medida, unidad, sub } : x;
};
const DONDE = [['arriba', 'A la vista'], ['mas', 'En «más datos»'], ['no', 'No sale']];
/** l = lista completa ya ordenada; guarda(l) la recibe con los cambios. */
function Orden({ l, base, guarda, donde, iconos, nota, tope, titulo, agregar, extra }) {
  const [v, pon, setV] = useForma(null);
  const salva = (n, listo) => hacer(() => guarda(n.map((x) => LIMPIO(x, base.find((b) => b.k === x.k)))), listo);
  const mueve = (i, d) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; salva(n); };
  const activos = l.filter((x) => x.si !== false).length;
  /** Devuelve si quedó marcado. */
  const marca = (x) => { const si = x.si !== false; if (x.fijo) { aviso('Inicio siempre va en el menú.', true); return true; } if (!si && tope && activos >= tope) { aviso(`Caben ${tope}. Quita uno primero.`, true); return false; }
    return salva(l.map((y) => (y.k === x.k ? { ...y, si: !si } : y))) ? !si : si; };
  const ok = (e) => { e.preventDefault(); const nombre = (v.nombre || '').trim();
    if (v.propio && !nombre) return aviso('Escribe el nombre.', true);
    const ops = v.tipo === 'opciones' ? String(v.opsT || '').split(/[\n,]/).map((x) => x.trim()).filter(Boolean) : undefined;
    if (v.tipo === 'opciones' && ops.length < 2) return aviso('Escribe por lo menos dos opciones.', true);
    const x = { ...v, nombre: nombre === v.t ? '' : nombre, ops, medida: (v.medida || '').trim(), unidad: (v.unidad || '').trim() }; delete x.opsT;
    if (salva(v.nuevo ? [...l, x] : l.map((y) => (y.k === v.k ? x : y)), 'Guardado')) setV(null); };
  const quitar = async () => { if (await confirmar(`¿Quitar ${v.nombre}?`, 'Lo que ya anotaste se conserva en el historial y en los respaldos, pero deja de salir en los formularios.', 'Quitar') && salva(l.filter((y) => y.k !== v.k), 'Quitado')) setV(null); };
  if (v) return <><header class="barra"><button class="icono" aria-label="Regresar" onClick={() => setV(null)}><Icono n="atras" /></button><h1>{v.nuevo ? 'Agregar' : v.nombre || v.t}</h1></header><main><form onSubmit={ok}>
    <Campo t="Nombre" ayuda={v.t && v.t !== v.nombre ? `De fábrica: ${v.t}` : ''}><Texto {...{ v, pon, k: 'nombre' }} placeholder={v.t || agregar?.ejemplo} /></Campo>
    {donde && <Fichas {...{ v, pon, k: 'donde' }} t="Dónde sale" ops={DONDE} />}
    {v.propio && agregar.campo && <><Fichas {...{ v, pon, k: 'tipo' }} t="Qué se anota" ops={[['texto', 'Letras'], ['numero', 'Un número'], ['fecha', 'Una fecha'], ['sino', 'Sí o no'], ['opciones', 'Escoger de una lista']]} />
      {v.tipo === 'opciones' && <Campo t="Opciones" ayuda="Una por renglón."><textarea rows="4" value={v.opsT || ''} onInput={(e) => pon('opsT', e.target.value)} /></Campo>}</>}
    {v.propio && agregar.trabajo && <div class="dos"><Campo t="Qué se mide" ayuda="Vacío si nada."><Texto {...{ v, pon, k: 'medida' }} placeholder="Litros de leche" /></Campo><Campo t="Unidad"><Texto {...{ v, pon, k: 'unidad' }} placeholder="L" /></Campo></div>}
    {iconos && <fieldset class="fichas escoger"><legend>Dibujo</legend><div>{[...new Set([v.icono, ...ESCOGER])].map((i) => <button type="button" aria-label={i} aria-pressed={v.icono === i} onClick={() => pon('icono', i)}><Icono n={i} /></button>)}</div></fieldset>}
    <div class="pie"><button class="boton">Guardar</button>{v.propio && !v.nuevo && <button type="button" class="boton hueco" onClick={quitar}><Icono n="basura" />Quitar</button>}</div></form></main></>;
  return <><Barra titulo={titulo} /><main>{extra}{nota && <p class="nota">{nota}</p>}
    <ul class="orden">{l.map((x, i) => { const n = D.nombreDeItem(x), fuera = x.si === false || x.donde === 'no'; return <li class={fuera ? 'apagada' : ''}>
      {!donde && <label class="palomear"><input type="checkbox" checked={x.si !== false} aria-label={'Mostrar ' + n} onChange={(e) => { e.target.checked = marca(x); }} /></label>}
      <button class="renglon" aria-label={'Cambiar ' + n} onClick={() => setV({ ...x, opsT: (x.ops || []).join('\n') })}>{iconos && <Icono n={x.icono} />}<span class="quien"><b>{n}</b>{donde && <span>{DONDE.find((d) => d[0] === x.donde)?.[1]}</span>}</span></button>
      <button class="icono" aria-label={'Subir ' + n} disabled={!i} onClick={() => mueve(i, -1)}><Icono n="sube" /></button><button class="icono" aria-label={'Bajar ' + n} disabled={i === l.length - 1} onClick={() => mueve(i, 1)}><Icono n="baja" /></button></li>; })}</ul>
    <p class="nota">Toca el nombre para cambiarlo.</p>
    {agregar && <button class="boton" onClick={() => setV({ k: (agregar.campo ? 'x_' : 'p') + nuevoId(), propio: true, nuevo: true, ...agregar.inicio })}><Icono n="mas" />{agregar.t}</button>}</main></>;
}
const Lista = (que, props) => () => { useDatos(); return <Orden l={todos(que)} base={BASES[que]} guarda={(l) => guardarPers({ [que]: l })} {...props} />; };
const Campos = Lista('campos', { titulo: 'Datos de cada animal', donde: true, nota: 'El arete, el sexo y la edad siempre van: con ellos se hacen las cuentas.', agregar: { t: 'Agregar un dato', campo: true, ejemplo: 'Fierro, dueño, lote…', inicio: { tipo: 'texto', donde: 'arriba' } } });
const Trabajos = Lista('trabajos', { titulo: 'Trabajos', iconos: true, agregar: { t: 'Agregar un trabajo', trabajo: true, ejemplo: 'Ordeña, descorne, herrar…', inicio: { icono: 'lazo' } } });
const Secciones = Lista('inicio', { titulo: 'Pantalla de Inicio' });
const Menu = Lista('menu', { titulo: 'Menú de abajo', iconos: true, tope: 4, nota: 'Caben cuatro. El arete de «Anotar» siempre va en medio.' });
function Reportes() {
  useDatos(); const p = config().pers;
  return <Orden l={todos('reportes')} base={BASES.reportes} guarda={(l) => guardarPers({ reportes: l })} titulo="Reportes"
    extra={<Fichas t="Tamaño de hoja del PDF" v={p} k="papel" pon={(k, x) => poner({ papel: x })} ops={[['letter', 'Carta'], ['legal', 'Oficio'], ['a4', 'A4']]} />} />;
}
function Columnas({ p }) {
  useDatos(); const r = BASES.reportes.some((x) => x.k === p.r) ? p.r : 'inventario', l = columnasDe(r, db());
  return <Orden key={r} l={l} base={l} guarda={(n) => { if (!n.some((x) => x.si !== false)) throw new Error('Deja por lo menos una columna.'); guardarPers({ columnas: { ...config().pers.columnas, [r]: n } }); }} titulo="Columnas"
    extra={<Campo t="Reporte"><select value={r} onChange={(e) => ir('personalizar/columnas?r=' + e.target.value, true)}>{todos('reportes').map((x) => <option value={x.k}>{D.nombreDeItem(x)}</option>)}</select></Campo>} />;
}

// ── Palabras y reglas ──────────────────────────────────────────────
function Categorias() {
  const c0 = config().pers.categorias, [v, pon] = useForma(() => Object.fromEntries(D.CATEGORIAS.flatMap((c) => [[c + 1, c0[c]?.[0] || ''], [c + 2, c0[c]?.[1] || '']])));
  const ok = (e) => { e.preventDefault(); const n = {}; for (const c of D.CATEGORIAS) { const a = v[c + 1].trim(), b = v[c + 2].trim(); if (a || b) n[c] = [a || c, b || (a ? a + (/[aeiouáéíóú]$/i.test(a) ? 's' : 'es') : D.PLURAL[c])]; } if (poner({ categorias: n }, 'Guardado')) volver(); };
  return <><Barra titulo="Categorías" /><main><form onSubmit={ok}><p class="nota">Escribe solo las que en tu rancho se dicen de otro modo.</p>
    {D.CATEGORIAS.map((c) => <div class="dos"><Campo t={c}><Texto {...{ v, pon, k: c + 1 }} placeholder={c} /></Campo><Campo t="Varios"><Texto {...{ v, pon, k: c + 2 }} placeholder={D.PLURAL[c]} /></Campo></div>)}
    <div class="pie"><button class="boton">Guardar</button></div></form></main></>;
}
const OPCIONES = [['razas', 'Razas'], ['enfermedades', 'Enfermedades'], ['clases', 'Tipos de medicina'], ['unidades', 'Unidades'], ['motivos', 'Motivos de salida']];
function Opciones() {
  useDatos(); const [q, setQ] = useState('razas'), [t, setT] = useState(''), l = lista(q);
  const salva = (n, listo) => poner({ listas: { ...config().pers.listas, [q]: n } }, listo);
  const ok = (e) => { e.preventDefault(); const x = t.trim(); if (!x) return aviso('Escribe el nombre.', true); if ([...l, ...(q === 'motivos' ? Object.values(D.MOTIVOS) : [])].some((y) => y.toLowerCase() === x.toLowerCase())) return aviso('Ya está en la lista.', true); if (salva([...l, x], `${x}, agregado`)) setT(''); };
  const quitar = (x) => (l.length === 1 && q !== 'motivos' ? aviso('Deja por lo menos uno.', true) : salva(l.filter((y) => y !== x), `${x}, quitado`));
  return <><Barra titulo="Razas y otras listas" /><main><Campo t="Lista"><select value={q} onChange={(e) => setQ(e.target.value)}>{OPCIONES.map(([k, n]) => <option value={k}>{n}</option>)}</select></Campo>
    {q === 'motivos' && <p class="nota">Venta, Para la carnicería, Muerte y Robo o extravío ya vienen. Agrega los tuyos.</p>}
    <form onSubmit={ok}><Campo t="Agregar"><input type="text" value={t} onInput={(e) => setT(e.target.value)} /></Campo><button class="boton">Agregar</button></form>
    {l.length > 0 && <ul class="lista conboton">{l.map((x) => <li><span class="renglon"><span class="quien"><b>{x}</b></span></span><button class="icono" aria-label={'Quitar ' + x} onClick={() => quitar(x)}><Icono n="basura" /></button></li>)}</ul>}</main></>;
}
const REGLAS = [['becerro', 'Becerros y becerras hasta los (meses)', '', 4, 24], ['torete', 'Torete hasta los (meses)', 'Después es toro.', 12, 60], ['vaquilla', 'Vaquilla hasta los (meses)', 'O hasta su primer parto. Después es vaca.', 12, 60], ['destete', 'Avisar destete a los (meses)', '', 2, 14],
  ['palpar', 'Avisar palpación a los (días de la monta)', '', 25, 200], ['avisoParto', 'Avisar el parto (días antes)', '', 1, 60], ['entrePesajes', 'Días mínimos entre pesajes', 'Con menos días, lo que traen en la panza engaña la ganancia.', 1, 90]];
function Reglas() {
  const [v, pon] = useForma(() => ({ ...D.reglas }));
  const ok = (e) => { e.preventDefault(); const n = {}; for (const [k, t, , min, max] of REGLAS) { const x = num(v[k]); if (x == null || x < min || x > max) return aviso(`${t}: escribe un número de ${min} a ${max}.`, true); n[k] = Math.round(x); }
    if (n.torete <= n.becerro || n.vaquilla <= n.becerro) return aviso('Torete y vaquilla deben durar más que becerro.', true); if (poner({ reglas: n }, 'Guardado')) volver(); };
  return <><Barra titulo="Edades y avisos" /><main><form onSubmit={ok}>{REGLAS.map(([k, t, a]) => <Campo t={t} ayuda={a}><Numero {...{ v, pon, k }} /></Campo>)}
    <p class="nota">La meta de peso y los días de gestación están en Datos del rancho; las vacunas, en Plan de salud.</p><div class="pie"><button class="boton">Guardar</button></div></form></main></>;
}
export const PERSONALIZAR = { colores: Colores, marca: Marca, aretes: Aretes, listas: Listas, campos: Campos, trabajos: Trabajos, inicio: Secciones, menu: Menu, reportes: Reportes, columnas: Columnas, categorias: Categorias, opciones: Opciones, reglas: Reglas };
