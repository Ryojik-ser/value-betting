// Convierte los reportes en PDF y Excel. Se carga solo cuando se pide un archivo.
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import ExcelJS from 'exceljs/dist/exceljs.min.js';
import * as D from './dominio.js';

import { coloresPapel } from './apariencia.js';
import { nomCampo, propios, valorPropio } from './catalogo.js';
import { urlFoto } from './db.js';

let AZUL, ROJO, DORADO, CREMA, TINTA; // salen de la apariencia que escogió el usuario
function pintar(config) { const c = coloresPapel(config.pers); AZUL = c.azul; ROJO = c.rojo; DORADO = c.oro; CREMA = c.crema; TINTA = c.tinta; }
const nombreRancho = (c) => c.rancho || c.pers?.marca2 || 'Rancho Santa Martha';
const b64 = (buf) => {
  const u = new Uint8Array(buf); let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return btoa(s);
};
const traer = async (url) => (await fetch(url)).arrayBuffer();
const periodo = (r = {}) => (r.desde ? `Del ${D.fechaCorta(r.desde)} al ${D.fechaCorta(r.hasta)}` : 'Todos los registros');
const texto = (c, x) => {
  const v = c.f(x);
  if (v == null || v === '') return '';
  if (c.fecha) return D.fechaCorta(v);
  if (c.dinero) return '$' + Math.round(v).toLocaleString('es-MX');
  return c.num ? v.toLocaleString('es-MX', { minimumFractionDigits: c.dec, maximumFractionDigits: c.dec }) : String(v);
};

// ── PDF ────────────────────────────────────────────────────────────
async function lienzo(horizontal, config) {
  pintar(config);
  const doc = new jsPDF({ orientation: horizontal ? 'landscape' : 'portrait', unit: 'mm', format: config.pers?.papel || 'letter', compress: true });
  for (const [f, fam, est] of [['AlfaSlabOne-Regular', 'Alfa', 'normal'], ['SourceSans3-Regular', 'Source', 'normal'], ['SourceSans3-Bold', 'Source', 'bold']]) {
    doc.addFileToVFS(f + '.ttf', b64(await traer(`/fuentes/${f}.ttf`)));
    doc.addFont(f + '.ttf', fam, est);
  }
  doc.logo = config.pers?.logo ? 'data:image/jpeg;base64,' + b64(await traer(urlFoto(config.pers.logo))) : 'data:image/png;base64,' + b64(await traer('/logo-blanco.png'));
  return doc;
}
function membrete(doc, titulo, config, sub) {
  const W = doc.internal.pageSize.getWidth();
  doc.setFillColor(AZUL).rect(0, 0, W, 26, 'F').setFillColor(DORADO).rect(0, 26, W, 1.2, 'F');
  const p = doc.getImageProperties(doc.logo), k = Math.min(18 / p.width, 20 / p.height), w = p.width * k, h = p.height * k; // logo propio de cualquier proporción
  doc.addImage(doc.logo, p.fileType, 12 + (18 - w) / 2, 3 + (20 - h) / 2, w, h);
  doc.setTextColor('#FFFFFF').setFont('Alfa', 'normal').setFontSize(17).text(titulo, 34, 13);
  doc.setFont('Source', 'normal').setFontSize(10).text(sub, 34, 19.5);
  doc.setFont('Source', 'bold').text(nombreRancho(config), W - 12, 10, { align: 'right' });
  doc.setFont('Source', 'normal').setFontSize(9);
  [config.propietario, config.upp && `UPP ${config.upp}`, config.municipio].filter(Boolean).forEach((t, i) => doc.text(t, W - 12, 14.5 + i * 4, { align: 'right' }));
}
function pies(doc) {
  const n = doc.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i).setFont('Source', 'normal').setFontSize(8.5).setTextColor('#555555');
    doc.text(`Impreso el ${D.fechaCorta(D.hoy())}`, 12, H - 7).text(`Página ${i} de ${n}`, W - 12, H - 7, { align: 'right' });
  }
}
const estilos = () => ({
  theme: 'plain', margin: { left: 12, right: 12, top: 14, bottom: 14 },
  styles: { font: 'Source', fontSize: 9, textColor: TINTA, cellPadding: { top: 1.7, bottom: 1.7, left: 1.5, right: 1.5 }, overflow: 'linebreak', lineColor: '#D8CFBD', lineWidth: { bottom: 0.2 } },
  headStyles: { fontStyle: 'bold', fillColor: CREMA, textColor: TINTA, lineColor: TINTA, lineWidth: { bottom: 0.5 }, valign: 'bottom' },
});
function resumen(doc, pares, y) {
  let x = 12; const W = doc.internal.pageSize.getWidth();
  for (const [t, v] of pares) {
    doc.setFont('Alfa', 'normal').setFontSize(14);
    const w1 = doc.getTextWidth(String(v));
    doc.setFont('Source', 'normal').setFontSize(9);
    const w = Math.max(w1, doc.getTextWidth(t)) + 8;
    if (x + w > W - 8) { x = 12; y += 13; }
    doc.setTextColor(ROJO).setFont('Alfa', 'normal').setFontSize(14).text(String(v), x, y);
    doc.setTextColor(TINTA).setFont('Source', 'normal').setFontSize(9).text(t, x, y + 4.5);
    x += w;
  }
  return y + 9;
}
export async function pdfReporte(r, config) {
  const doc = await lienzo(r.columnas.length > 6, config);
  membrete(doc, r.titulo, config, REP_SUB(r));
  let y = resumen(doc, r.resumen, 36);
  if (r.extra?.length) {
    doc.setFont('Source', 'bold').setFontSize(9).setTextColor(TINTA).text('Por potrero', 12, y + 1);
    doc.setFont('Source', 'normal');
    const l = doc.splitTextToSize(r.extra.map(([k, n]) => `${k}: ${n}`).join('     '), doc.internal.pageSize.getWidth() - 46);
    doc.text(l, 34, y + 1); y += l.length * 4 + 2;
  }
  const cols = r.columnas.filter((c) => r.filas.some((f) => texto(c, f) !== ''));
  if (r.filas.length) {
    const total = cols.reduce((s, c) => s + c.ancho, 0), W = doc.internal.pageSize.getWidth() - 24;
    autoTable(doc, { ...estilos(), startY: y + 1, head: [cols.map((c) => c.t)], body: r.filas.map((f) => cols.map((c) => texto(c, f))),
      columnStyles: Object.fromEntries(cols.map((c, i) => [i, { cellWidth: (c.ancho / total) * W, halign: c.num ? 'right' : 'left', ...(c.num ? { cellPadding: { top: 1.7, bottom: 1.7, left: 1.5, right: 5 } } : {}), fontStyle: c.k === 'Arete' ? 'bold' : 'normal' }])),
      didParseCell: (d) => { if (d.section === 'head' && cols[d.column.index].num) { d.cell.styles.halign = 'right'; d.cell.styles.cellPadding = { top: 1.7, bottom: 1.7, left: 1.5, right: 5 }; } } });
  } else doc.setFontSize(11).text('No hay registros en este periodo.', 12, y + 6);
  pies(doc);
  return b64(doc.output('arraybuffer'));
}
const REP_SUB = (r) => (r.rango?.desde ? periodo(r.rango) : `Al ${D.fechaCorta(D.hoy())}`);

export async function pdfFicha(a, evs, config, { foto, nombreDe }) {
  const doc = await lienzo(false, config), W = doc.internal.pageSize.getWidth();
  membrete(doc, `Arete ${a.arete}`, config, [a.nombre, D.nomCat(D.categoria(a, evs)), D.edadTexto(a)].filter(Boolean).join(' · '));
  let x = 12; const y0 = 34; let bajo = y0;
  if (foto) {
    const p = doc.getImageProperties(foto), w = 70, h = Math.min(70, (p.height / p.width) * w);
    doc.addImage(foto, 'JPEG', 12, y0, (p.width / p.height) * h > w ? w : (p.width / p.height) * h, h);
    x = 88; bajo = y0 + h;
  }
  const g = D.engorda(a, evs, config.meta), r = a.sexo === 'H' ? D.reproduccion(a, evs, config.gestacion) : null, ret = D.retiroHasta(evs);
  const f = [['Sexo', a.sexo === 'H' ? 'Hembra' : a.castrado ? 'Macho castrado' : 'Macho'], [nomCampo('raza'), a.raza], [nomCampo('color'), a.color], ['Nacimiento', D.fechaCorta(a.nac) + (a.nacAprox ? ' (aproximado)' : '')],
    [nomCampo('siniiga'), a.siniiga], [nomCampo('potrero'), a.potrero], [nomCampo('madre'), a.madreId ? nombreDe(a.madreId) : a.madre], [nomCampo('padre'), a.padreId ? nombreDe(a.padreId) : a.padre],
    ['Peso', g.kg && `${g.kg} kg el ${D.fechaCorta(g.fecha)}`], ['Ganancia', g.gdp != null && `${g.gdp.toFixed(2)} kg por día`], ['Partos', r && r.partos ? r.partos : ''], ['Parto esperado', r && D.fechaCorta(r.fpp)],
    ['En retiro hasta', ret && D.fechaCorta(ret)], ['Salida', a.baja && `${D.motivo(a.baja.motivo)}, ${D.fechaCorta(a.baja.fecha)}`], ...propios().map((c) => [c.nombre, valorPropio(a, c)]), [nomCampo('notas'), a.notas]].filter((p) => p[1]);
  autoTable(doc, { ...estilos(), margin: { ...estilos().margin, left: x }, startY: y0 - 2, body: f.map((p) => p.map(String)), columnStyles: { 0: { cellWidth: 32, fontStyle: 'bold' } } });
  const y = Math.max(bajo, doc.lastAutoTable.finalY) + 10;
  doc.setFont('Alfa', 'normal').setFontSize(13).setTextColor(TINTA).text('Historial', 12, y);
  if (evs.length) autoTable(doc, { ...estilos(), startY: y + 3, head: [['Fecha', 'Qué se hizo', 'Notas']], body: [...evs].sort(D.porFecha).reverse().map((e) => [D.fechaCorta(e.fecha), D.describir(e, nombreDe), e.nota || '']), columnStyles: { 0: { cellWidth: 28 }, 2: { cellWidth: (W - 24) * 0.35 } } });
  else doc.setFont('Source', 'normal').setFontSize(10).text('Sin registros todavía.', 12, y + 7);
  pies(doc);
  return b64(doc.output('arraybuffer'));
}

// ── Excel ──────────────────────────────────────────────────────────
export async function excel(reportes, config) {
  const wb = new ExcelJS.Workbook();
  pintar(config);
  wb.creator = nombreRancho(config);
  const hojas = new Set(), nombreHoja = (t) => { let n = t.replace(/[[\]:*?/\\]/g, ' ').slice(0, 28).trim() || 'Reporte', i = 2; const o = n; while (hojas.has(n.toLowerCase())) n = `${o} ${i++}`; hojas.add(n.toLowerCase()); return n; };
  const argb = (h) => ({ argb: 'FF' + h.slice(1) });
  for (const r of reportes) {
    const ws = wb.addWorksheet(nombreHoja(r.titulo), { views: [{ state: 'frozen', ySplit: 4 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 1, printTitlesRow: '4:4' } });
    ws.addRow([r.titulo]).font = { bold: true, size: 16, color: argb(AZUL) };
    ws.addRow([[nombreRancho(config), config.upp && 'UPP ' + config.upp, REP_SUB(r)].filter(Boolean).join(' · ')]);
    ws.addRow([r.resumen.map(([t, v]) => `${t}: ${v}`).join('   ')]).font = { bold: true, color: argb(ROJO) };
    const h = ws.addRow(r.columnas.map((c) => c.t));
    h.eachCell((c) => { c.font = { bold: true, color: argb('#FFFFFF') }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: argb(AZUL) }; c.alignment = { vertical: 'middle', wrapText: true }; });
    h.height = 30;
    for (const x of r.filas) ws.addRow(r.columnas.map((c) => {
      const v = c.f(x);
      if (v == null || v === '') return null;
      return c.fecha ? new Date(v + 'T00:00:00Z') : c.num ? Math.round(v * 100) / 100 : String(v);
    }));
    r.columnas.forEach((c, i) => {
      const col = ws.getColumn(i + 1);
      col.width = c.ancho + 3;
      const fmt = c.fecha ? 'dd/mm/yyyy' : c.dinero ? '"$"#,##0' : c.num ? (c.dec ? '#,##0.' + '0'.repeat(c.dec) : '#,##0') : '@';
      for (let f = 5; f <= ws.rowCount; f++) ws.getCell(f, i + 1).numFmt = fmt;
    });
    if (r.filas.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + r.filas.length, column: r.columnas.length } };
  }
  return b64(await wb.xlsx.writeBuffer());
}
