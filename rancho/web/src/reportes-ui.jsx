import { useState } from 'preact/hooks';
import * as D from './dominio.js';
import { activos, config, datos, enApp, eventosDe, nativo, nombreDe, urlFoto, useDatos } from './db.js';
import { reportes } from './catalogo.js';
import { armar, REPORTES } from './reportes.js';
import { aviso, Barra, Fecha, Campo, Fichas, Icono, ir, Opcion, Renglon, Lista, useForma } from './comun.jsx';

export const db = () => ({ animales: [...datos.animales.values()], eventosDe, medicinas: [...datos.medicinas.values()], config: config() });
const MIME = { pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
let _hoja = () => {};

/** Arma el archivo, lo guarda en Descargas y ofrece abrirlo o mandarlo. */
export async function entregar(que, tipo, { a, rango } = {}) {
  _hoja({ espera: true });
  try {
    const X = await import('./exportar.js'), c = config();
    let b64, nombre;
    if (que === 'ficha') {
      let foto = null;
      if (a.foto) { const b = await (await fetch(urlFoto(a.foto))).blob(); foto = await new Promise((s) => { const r = new FileReader(); r.onload = () => s(r.result); r.readAsDataURL(b); }); }
      b64 = await X.pdfFicha(a, eventosDe(a.id), c, { foto, nombreDe }); nombre = `Ficha arete ${a.arete}`;
    } else if (que === 'todo') { b64 = await X.excel(reportes().map((r) => armar(r.k, db())), c); nombre = 'Registro completo'; }
    else { const r = armar(que, db(), rango); b64 = tipo === 'pdf' ? await X.pdfReporte(r, c) : await X.excel([r], c); nombre = r.titulo; }
    nombre = `${nombre.replace(/[^\wáéíóúñÁÉÍÓÚÑ -]/g, '')} ${D.hoy()}.${tipo}`;
    if (enApp) {
      const r = JSON.parse(nativo.exportar(nombre, MIME[tipo], b64));
      if (r.error) throw new Error(r.error);
      _hoja({ nombre, uri: r.uri, donde: r.donde, mime: MIME[tipo] });
    } else {
      const l = document.createElement('a'); l.href = `data:${MIME[tipo]};base64,${b64}`; l.download = nombre; l.click();
      _hoja({ nombre, donde: 'Descargas', mime: MIME[tipo] });
    }
  } catch (e) { console.error(e); _hoja(null); aviso('No se pudo hacer el archivo. ' + e.message, true); }
}
export function Entrega() {
  const [h, setH] = useState(null); _hoja = setH;
  if (!h) return null;
  if (h.espera) return <div class="velo"><div class="dialogo"><h2>Haciendo el archivo</h2><p>Tarda unos segundos.</p></div></div>;
  return <div class="velo"><div class="dialogo" role="dialog" aria-label="Archivo listo"><h2>Archivo listo</h2><p><b>{h.nombre}</b><br />Está en {h.donde}.</p>
    {h.uri && <><button class="boton" onClick={() => nativo.compartir(h.uri, h.mime)}><Icono n="cencerro" />Mandar por WhatsApp o correo</button><button class="boton hueco" onClick={() => nativo.abrir(h.uri, h.mime)}>Abrir</button></>}
    <button class="boton hueco" onClick={() => setH(null)}>Cerrar</button></div></div>;
}

export function Reportes() {
  return <><header class="barra raiz"><h1>Reportes</h1></header><main><ul class="lista grande">
    {reportes().map((r) => <Opcion titulo={D.nombreDeItem(r)} sub={r.sub} onClick={() => ir('reporte/' + r.k)} />)}</ul>
    <button class="boton" onClick={() => entregar('todo', 'xlsx')}><Icono n="libreta" />Todo en un solo Excel</button></main></>;
}
export function Reporte({ id }) {
  useDatos();
  const def = REPORTES[id], h = D.hoy(), [v, pon] = useForma({ per: def.periodo ? 'anio' : '', desde: h.slice(0, 5) + '01-01', hasta: h });
  const rango = !def.periodo || v.per === 'todo' ? {} : v.per === 'mes' ? { desde: h.slice(0, 8) + '01', hasta: h } : v.per === 'anio' ? { desde: h.slice(0, 5) + '01-01', hasta: h } : { desde: v.desde, hasta: v.hasta };
  const r = armar(id, db(), rango);
  return <><Barra titulo={r.titulo} /><main>
    {def.periodo && <><Fichas {...{ v, pon, k: 'per' }} t="Periodo" ops={[['mes', 'Este mes'], ['anio', 'Este año'], ['todo', 'Todo'], ['otro', 'Otras fechas']]} />
      {v.per === 'otro' && <div class="dos"><Campo t="Desde"><Fecha {...{ v, pon, k: 'desde' }} /></Campo><Campo t="Hasta"><Fecha {...{ v, pon, k: 'hasta' }} /></Campo></div>}</>}
    <dl class="datos resumen">{r.resumen.map(([t, n]) => <><dt>{t}</dt><dd>{n}</dd></>)}</dl>
    <p class="nota">{r.filas.length ? `El archivo lleva ${r.filas.length} ${r.filas.length === 1 ? 'renglón' : 'renglones'}.` : 'No hay registros para este reporte.'}</p>
    <div class="dos"><button class="boton" onClick={() => entregar(id, 'pdf', { rango })}>PDF</button><button class="boton" onClick={() => entregar(id, 'xlsx', { rango })}>Excel</button></div>
    <button class="enlace" onClick={() => ir('personalizar/columnas?r=' + id)}>Escoger qué columnas lleva</button></main></>;
}

export function Engorda() {
  useDatos();
  const c = config(), [v, pon] = useForma({ g: 'M' });
  const l = activos().map((a) => { const e = eventosDe(a.id), cat = D.categoria(a, e); return { a, cat, g: D.engorda(a, e, c.meta), ret: D.retiroHasta(e) }; }).filter((x) => D.metaDe(x.cat, 1) && x.a.sexo === v.g);
  const con = l.filter((x) => x.g.kg).sort((x, y) => y.g.kg - x.g.kg), sin = l.length - con.length, gan = con.filter((x) => x.g.gdp != null);
  const sub = (x) => (x.ret ? `En retiro hasta el ${D.fechaCorta(x.ret)}` : x.g.listo ? 'Listo para salir' : x.g.fechaMeta ? `Llega el ${D.fechaCorta(x.g.fechaMeta)}` : x.g.gdp != null ? 'No está ganando peso' : 'Falta otro pesaje');
  return <><header class="barra raiz"><h1>Engorda</h1></header><main>
    <Fichas {...{ v, pon, k: 'g' }} ops={[['M', 'Becerros, toretes y novillos'], ['H', 'Becerras y vaquillas']]} />
    <dl class="datos resumen"><dt>Meta</dt><dd><button class="enlace" onClick={() => ir('ajustes/rancho')}>{c.meta} kg</button></dd><dt>Listos para salir</dt><dd>{con.filter((x) => x.g.listo && !x.ret).length}</dd>
      {gan.length > 0 && <><dt>Ganan por día, en promedio</dt><dd>{(gan.reduce((s, x) => s + x.g.gdp, 0) / gan.length).toFixed(2)} kg</dd></>}{sin > 0 && <><dt>Sin pesar</dt><dd>{sin}</dd></>}</dl>
    <Lista l={con} vacio="Pesa a tus animales y aquí verás cuánto ganan por día y cuándo llegan a la meta." render={(x) => <Renglon key={x.a.id} a={x.a} sub={sub(x)} dato={<><b>{x.g.kg} kg</b>{x.g.gdp != null && <small class={x.g.gdp <= 0 ? 'rojo' : ''}>{x.g.gdp > 0 ? '+' : ''}{x.g.gdp.toFixed(2)} al día</small>}</>} />} />
    <button class="boton hueco" onClick={() => ir('anotar/peso')}><Icono n="bascula" />Pesar</button></main></>;
}
