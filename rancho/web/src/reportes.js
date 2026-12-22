// Cada reporte es una tabla: { titulo, resumen, columnas, filas }. exportar.js la vuelve PDF o Excel.
import * as D from './dominio.js';

const T = (t, ancho, f) => ({ t, ancho, f });
const N = (t, ancho, f, dec = 0) => ({ t, ancho, f, num: true, dec });
const F = (t, f) => ({ t, ancho: 13, f, fecha: true });
const dinero = (t, f) => ({ t, ancho: 12, f, num: true, dinero: true });
const orden = (a, b) => a.arete.localeCompare(b.arete, 'es', { numeric: true });
const suma = (l, f) => l.reduce((s, x) => s + (f(x) || 0), 0);
const pesosMx = (n) => '$' + Math.round(n).toLocaleString('es-MX');

const contar = (l, f) => {
  const m = new Map();
  for (const x of l) m.set(f(x), (m.get(f(x)) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
};

export const REPORTES = {
  inventario: { titulo: 'Inventario de ganado', que: 'Cada animal con edad, categoría, potrero y peso', periodo: false },
  sanidad: { titulo: 'Salud', que: 'Vacunas, desparasitaciones, baños y enfermedades', periodo: true },
  engorda: { titulo: 'Pesos y engorda', que: 'Último peso, ganancia diaria y fecha para llegar a la meta', periodo: false },
  repro: { titulo: 'Reproducción', que: 'Vacas cargadas, partos y días abiertos', periodo: false },
  movimientos: { titulo: 'Entradas y salidas', que: 'Compras, nacimientos, ventas, carnicería y muertes', periodo: true },
  trabajos: { titulo: 'Otros trabajos', que: 'Los trabajos que agregaste en Personalizar', periodo: true },
  medicinas: { titulo: 'Botiquín', que: 'Existencias y caducidad de medicinas', periodo: false },
};

const TIPO = { numero: (c) => N(c.nombre, 11, (a) => a.extra?.[c.k], 1), fecha: (c) => F(c.nombre, (a) => a.extra?.[c.k]), sino: (c) => T(c.nombre, 9, (a) => (a.extra?.[c.k] ? 'Sí' : '')) };
/** db = { animales:[], eventosDe, medicinas:[], config } ; rango = { desde, hasta }. Aplica el nombre, el orden y las columnas que escogió el usuario. */
export function armar(id, db, rango = {}, ref = D.hoy()) {
  const r = tabla(id, db, rango, ref), p = db.config.pers || {}, mio = (p.reportes || []).find((x) => x.k === id);
  return { ...r, titulo: mio?.nombre || r.titulo, columnas: columnas(r, p).filter((c) => c.si !== false).map((c) => ({ ...c, t: D.nombreDeItem(c) })) };
}
// Si al dato se le cambió el nombre o se quitó del formulario, el reporte lo sigue.
const DATO = { Nombre: 'nombre', Raza: 'raza', Potrero: 'potrero', SINIIGA: 'siniiga', Madre: 'madre', Padre: 'padre' };
const columnas = (r, p) => D.ordenar(r.columnas.map((c) => { const x = (p.campos || []).find((y) => y.k === DATO[c.t]); return { ...c, k: c.t, t: x?.nombre || c.t, ...(x?.donde === 'no' && { si: false }) }; }), p.columnas?.[r.id]);
/** Todas las columnas de un reporte, también las ocultas, para la pantalla de Personalizar. */
export const columnasDe = (id, db) => columnas(tabla(id, db, {}, D.hoy()), db.config.pers || {}).map(({ k, t, si, nombre }) => ({ k, t, si, nombre }));
function tabla(id, db, rango, ref) {
  const vivos = db.animales.filter((a) => a.estado === 'activo').sort(orden);
  const E = db.eventosDe, c = db.config;
  const cat = (a) => D.categoria(a, E(a.id), ref);
  const en = (f) => f && (!rango.desde || f >= rango.desde) && (!rango.hasta || f <= rango.hasta);
  const nombre = (x) => db.animales.find((a) => a.id === x)?.arete || '';
  const base = { id, titulo: REPORTES[id].titulo, rango };

  if (id === 'inventario') {
    return { ...base,
      resumen: [['Total de cabezas', vivos.length], ...contar(vivos, cat).map(([k, n]) => [D.nomCat(k, 2), n])],
      extra: contar(vivos, (a) => a.potrero || 'Sin potrero').map(([k, n]) => [k, n]),
      columnas: [T('Arete', 12, (a) => a.arete), T('Nombre', 14, (a) => a.nombre), T('Categoría', 11, (a) => D.nomCat(cat(a))), T('Sexo', 9, (a) => (a.sexo === 'H' ? 'Hembra' : 'Macho')),
        T('Raza', 14, (a) => a.raza), F('Nacimiento', (a) => a.nac), T('Edad', 15, (a) => D.edadTexto(a, ref)), T('Potrero', 13, (a) => a.potrero),
        N('Peso kg', 9, (a) => D.engorda(a, E(a.id), c.meta, ref).kg), T('SINIIGA', 14, (a) => a.siniiga), T('Madre', 11, (a) => nombre(a.madreId) || a.madre), T('Padre', 11, (a) => nombre(a.padreId) || a.padre),
        ...(c.pers?.campos || []).filter((x) => x.propio && x.donde !== 'no').map((x) => ({ ...(TIPO[x.tipo] || ((y) => T(y.nombre, 14, (a) => a.extra?.[y.k])))(x) }))],
      filas: vivos };
  }
  if (id === 'engorda') {
    const l = vivos.map((a) => ({ a, g: D.engorda(a, E(a.id), D.metaDe(cat(a), c.meta), ref) })).filter((x) => x.g.kg);
    const g = l.filter((x) => x.g.gdp != null);
    return { ...base,
      resumen: [['Animales pesados', l.length], ['Listos para salir', l.filter((x) => x.g.listo).length], ['Meta', c.meta + ' kg'],
        ['Ganancia diaria promedio', g.length ? (suma(g, (x) => x.g.gdp) / g.length).toFixed(2) + ' kg' : 'Falta otro pesaje']],
      columnas: [T('Arete', 12, (x) => x.a.arete), T('Categoría', 11, (x) => D.nomCat(cat(x.a))), T('Edad', 15, (x) => D.edadTexto(x.a, ref)), T('Potrero', 14, (x) => x.a.potrero),
        F('Último pesaje', (x) => x.g.fecha), N('Peso kg', 10, (x) => x.g.kg), N('Ganancia kg/día', 13, (x) => x.g.gdp, 2), F('Llega a la meta', (x) => x.g.fechaMeta),
        F('En retiro hasta', (x) => D.retiroHasta(E(x.a.id), ref))],
      filas: l.sort((x, y) => !!D.metaDe(cat(y.a), 1) - !!D.metaDe(cat(x.a), 1) || y.g.kg - x.g.kg) }; // vacas y toros al final
  }
  if (id === 'sanidad') {
    const l = db.animales.flatMap((a) => E(a.id).filter((e) => (e.tipo === 'sanidad' || e.tipo === 'enfermedad') && en(e.fecha)).map((e) => ({ a, e }))).sort((x, y) => -D.porFecha(x.e, y.e));
    return { ...base,
      resumen: [['Aplicaciones', l.filter((x) => x.e.tipo === 'sanidad').length], ['Enfermos', l.filter((x) => x.e.tipo === 'enfermedad').length],
        ['Siguen en tratamiento', l.filter((x) => x.e.tipo === 'enfermedad' && !x.e.alta).length]],
      columnas: [F('Fecha', (x) => x.e.fecha), T('Arete', 12, (x) => x.a.arete), T('Trabajo', 13, (x) => (x.e.tipo === 'enfermedad' ? 'Enfermedad' : x.e.clase)),
        T('Detalle', 26, (x) => x.e.nombre || x.e.diagnostico), T('Producto', 18, (x) => x.e.producto), T('Dosis', 9, (x) => x.e.dosis && `${x.e.dosis} ${x.e.unidad || 'ml'}`),
        N('Retiro días', 8, (x) => x.e.retiro || null), F('Curado', (x) => x.e.alta), T('Notas', 20, (x) => x.e.nota)],
      filas: l };
  }
  if (id === 'repro') {
    const l = vivos.filter((a) => a.sexo === 'H' && ['Vaca', 'Vaquilla'].includes(cat(a))).map((a) => ({ a, r: D.reproduccion(a, E(a.id), c.gestacion, ref) }));
    const n = (s) => l.filter((x) => x.r.estado === s).length;
    const ESTADO = { cargada: 'Cargada', servida: 'Servida, falta palpar', vacia: 'Vacía' };
    const i = l.filter((x) => x.r.intervalo);
    return { ...base,
      resumen: [['Vientres', l.length], ['Cargadas', n('cargada')], ['Servidas sin palpar', n('servida')], ['Vacías', n('vacia')],
        ...(i.length ? [['Días entre partos', Math.round(suma(i, (x) => x.r.intervalo) / i.length)]] : [])],
      columnas: [T('Arete', 12, (x) => x.a.arete), T('Nombre', 14, (x) => x.a.nombre), T('Edad', 15, (x) => D.edadTexto(x.a, ref)), T('Estado', 19, (x) => ESTADO[x.r.estado]),
        F('Último servicio', (x) => x.r.servicio), F('Parto esperado', (x) => x.r.fpp), N('Partos', 8, (x) => x.r.partos), F('Último parto', (x) => x.r.ultimoParto),
        N('Días abiertos', 10, (x) => x.r.diasAbiertos ?? null), N('Días entre partos', 11, (x) => x.r.intervalo ?? null)],
      filas: l };
  }
  if (id === 'movimientos') {
    const l = [];
    for (const a of db.animales) {
      const f = a.origen === 'comprado' ? a.ingreso : a.nac;
      if (a.origen !== 'inicial' && en(f)) l.push({ a, f, t: a.origen === 'comprado' ? 'Compra' : 'Nacimiento', monto: a.costo, quien: a.vendedor });
      const b = a.baja;
      if (a.estado === 'baja' && en(b.fecha)) l.push({ a, f: b.fecha, t: D.motivo(b.motivo), sale: true, monto: b.precio, kg: b.peso, canal: b.canal, quien: b.comprador, guia: b.guia, nota: b.causa });
    }
    l.sort((x, y) => (x.f < y.f ? 1 : -1));
    const ventas = suma(l.filter((x) => x.sale), (x) => x.monto), compras = suma(l.filter((x) => !x.sale), (x) => x.monto);
    return { ...base,
      resumen: [['Entraron', l.filter((x) => !x.sale).length], ['Salieron', l.filter((x) => x.sale).length], ['Compras', pesosMx(compras)], ['Ventas', pesosMx(ventas)]],
      columnas: [F('Fecha', (x) => x.f), T('Movimiento', 17, (x) => x.t), T('Arete', 12, (x) => x.a.arete), T('Categoría', 11, (x) => D.nomCat(D.categoria(x.a, E(x.a.id), x.f))),
        N('Peso kg', 9, (x) => x.kg || null), N('Canal kg', 9, (x) => x.canal || null), N('Rinde %', 9, (x) => (x.canal && x.kg ? (x.canal / x.kg) * 100 : null), 1),
        dinero('Monto', (x) => x.monto || null), T('Comprador o vendedor', 19, (x) => x.quien), T('Guía', 13, (x) => x.guia), T('Causa', 17, (x) => x.nota)],
      filas: l };
  }
  if (id === 'trabajos') {
    const l = db.animales.flatMap((a) => E(a.id).filter((e) => e.tipo === 'propio' && en(e.fecha)).map((e) => ({ a, e }))).sort((x, y) => -D.porFecha(x.e, y.e));
    return { ...base, resumen: contar(l, (x) => x.e.nombre),
      columnas: [F('Fecha', (x) => x.e.fecha), T('Trabajo', 20, (x) => x.e.nombre), T('Arete', 12, (x) => x.a.arete), T('Categoría', 11, (x) => D.nomCat(cat(x.a))), N('Medida', 10, (x) => x.e.valor, 1), T('Unidad', 9, (x) => (x.e.valor != null ? x.e.unidad : '')), T('Notas', 26, (x) => x.e.nota)],
      filas: l };
  }
  const l = [...db.medicinas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return { ...base,
    resumen: [['Productos', l.length], ['Caducados', l.filter((m) => m.caducidad && m.caducidad < ref).length], ['Agotados', l.filter((m) => !(m.existencia > 0)).length]],
    columnas: [T('Producto', 24, (m) => m.nombre), T('Tipo', 15, (m) => m.clase), N('Existencia', 11, (m) => m.existencia, 1), T('Unidad', 9, (m) => m.unidad), F('Caduca', (m) => m.caducidad), N('Retiro días', 10, (m) => m.retiro ?? null)],
    filas: l };
}
