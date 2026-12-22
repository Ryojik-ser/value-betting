// Colores, letra y arete. Las cuentas de contraste cuidan que lo que escoja el usuario se pueda leer bajo el sol.
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (a) => '#' + a.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase();
const luz = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const mezcla = (a, b, k) => { const B = rgb(b); return hex(rgb(a).map((v, i) => v + (B[i] - v) * k)); };
/** El mismo color, oscurecido o aclarado lo justo para que se lea sobre `fondo`. */
export function legible(c, fondo, min = 4.5) {
  const meta = luz(fondo) > 0.18 ? '#000000' : '#FFFFFF';
  for (let k = 0; k < 1; k += 0.04) { const x = mezcla(c, meta, k); if (contraste(x, fondo) >= min) return x; }
  return meta;
}
export const esColor = (t) => /^#[0-9a-f]{6}$/i.test(t || '');

export const TEMAS = {
  santa: { t: 'Santa Martha', principal: '#102247', alerta: '#B3141C', detalle: '#CA9C57', fondo: '#FBF6EC', fijos: { tinta2: '#3F4C6B', linea: '#DCD2BE', toque: '#F1E8D6' } },
  potrero: { t: 'Potrero', principal: '#1F3D22', alerta: '#A8231B', detalle: '#D9A441', fondo: '#F6F5E8' },
  cacao: { t: 'Cacao', principal: '#3A2117', alerta: '#B3141C', detalle: '#D39B4A', fondo: '#FAF3E7' },
  barro: { t: 'Ladrillo', principal: '#6E2A17', alerta: '#A30F2D', detalle: '#E0B070', fondo: '#FBF4EA' },
  sol: { t: 'A pleno sol', principal: '#000000', alerta: '#B00012', detalle: '#F6BE2C', fondo: '#FFFFFF' },
  noche: { t: 'De noche', principal: '#22386B', alerta: '#D6414A', detalle: '#CA9C57', fondo: '#0D1524', papel: 'santa' },
};
export const PALETA = {
  principal: ['#102247', '#1F3D22', '#3A2117', '#6E2A17', '#000000', '#5B1220', '#0F4C5C', '#3B3B3B', '#4A3B12', '#2B2F6B'],
  alerta: ['#B3141C', '#A8231B', '#C2410C', '#A30F2D', '#8A5A00', '#000000'],
  detalle: ['#CA9C57', '#F6BE2C', '#D9A441', '#E0B070', '#C9CDD2', '#7FA650', '#D8343A', '#4B9CD3'],
  fondo: ['#FBF6EC', '#FFFFFF', '#F6F5E8', '#EEF3F6', '#F3E9D8', '#E9EFE4', '#0D1524', '#1B1512'],
};
export function colores(p = {}) {
  const t = p.tema === 'propio' ? { ...TEMAS.santa, fijos: null, ...p.propio } : TEMAS[p.tema] || TEMAS.santa, f = t.fondo, claro = luz(f) > 0.18;
  const azul = legible(t.principal, '#FFFFFF', 5), tinta = contraste(azul, f) >= 7 ? azul : claro ? '#161616' : '#F7F1E4', hoja = claro ? '#FFFFFF' : mezcla(f, '#FFFFFF', 0.08);
  return { azul, tinta, rojo: legible(t.alerta, '#FFFFFF'), rojot: legible(t.alerta, f), oro: t.detalle, crema: f, hoja, borde: contraste(azul, f) >= 3 ? azul : tinta,
    tinta2: legible(mezcla(tinta, f, 0.2), f, 5), linea: mezcla(f, tinta, 0.18), toque: mezcla(f, tinta, 0.08), ...t.fijos };
}
/** En papel siempre va fondo claro, aunque la pantalla esté de noche. */
export const coloresPapel = (p = {}) => { const c = colores(TEMAS[p.tema]?.papel ? { tema: TEMAS[p.tema].papel } : p);
  return contraste(c.crema, '#FFFFFF') < 1.5 ? c : { ...c, crema: '#F4F1EA', tinta: '#161616' }; };

// ── Aretes ─────────────────────────────────────────────────────────
export const ARETES = { amarillo: '#F6BE2C', naranja: '#F0801E', rojo: '#D8343A', rosa: '#F29ABF', morado: '#8A5BB8', azul: '#2F7BD0', verde: '#46A854', blanco: '#FFFFFF', metal: '#C9CDD2' };
export const FORMAS = [['bandera', 'Bandera'], ['boton', 'Botón'], ['lamina', 'Lámina']];
export const ARETE_BASE = { forma: 'bandera', modo: 'uno', color: 'amarillo', H: 'amarillo', M: 'naranja', cat: {} };
export function colorArete(a, cat, cfg = ARETE_BASE) {
  const k = a?.colorArete || (cfg.modo === 'sexo' && a ? cfg[a.sexo] : cfg.modo === 'categoria' && cat ? cfg.cat?.[cat] : null) || cfg.color;
  return ARETES[k] || ARETES.amarillo;
}
export const tintaArete = (c) => (contraste('#102247', c) >= contraste('#FFFFFF', c) ? '#102247' : '#FFFFFF');

export const LETRAS = [[1, 'Normal'], [1.12, 'Grande'], [1.25, 'Muy grande']];
export function aplicar(p, nativo) {
  const c = colores(p), r = document.documentElement, plastico = colorArete(null, null, p.arete), marca = contraste(plastico, c.azul) >= 3 ? plastico : ARETES.amarillo;
  const pon = (k, v) => r.style.setProperty('--' + k, v);
  for (const [k, v] of Object.entries(c)) pon(k, v);
  pon('plastico', marca); pon('enplastico', tintaArete(marca)); pon('r', (p.esquina ?? 6) + 'px'); pon('zoom', p.letra || 1);
  pon('tf', p.titulos === 'sencilla' ? 'Source, sans-serif' : 'Alfa, serif'); pon('tp', p.titulos === 'sencilla' ? 900 : 400);
  pon('flecha', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 10'><path d='M1 1l7 7 7-7' fill='none' stroke='${c.tinta}' stroke-width='2.5'/></svg>`)}")`);
  document.querySelector('meta[name=theme-color]').content = c.azul;
  if (nativo?.barra) nativo.barra(c.azul, c.crema);
}
