// Reglas del rancho: edades, categorías, pesos, reproducción y plan sanitario.
// Aquí no hay interfaz ni base de datos; todo se prueba en pruebas/dominio.test.js

// ── Fechas ('AAAA-MM-DD', hora local) ──────────────────────────────
export const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hoy = () => iso(new Date());
const utc = (f) => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d); };
export const dias = (desde, hasta) => Math.round((utc(hasta) - utc(desde)) / 864e5);
export const sumarDias = (f, n) => new Date(utc(f) + n * 864e5).toISOString().slice(0, 10);
export const restarMeses = (f, n) => {
  const [a, m, d] = f.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m - n, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 - n, Math.min(d, ultimo))).toISOString().slice(0, 10);
};
export const meses = (nac, ref) => {
  const [a, m, d] = nac.split('-').map(Number), [A, M, D] = ref.split('-').map(Number);
  return (A - a) * 12 + (M - m) - (D < d ? 1 : 0);
};
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const fechaCorta = (f) => (f ? `${+f.slice(8)} ${MES[+f.slice(5, 7) - 1]} ${f.slice(0, 4)}` : '');

export function edadTexto(a, ref = hoy()) {
  if (!a.nac) return 'Edad sin registrar';
  const d = dias(a.nac, ref), m = meses(a.nac, ref), aprox = a.nacAprox ? '≈ ' : '';
  if (d < 60) return `${aprox}${d} ${d === 1 ? 'día' : 'días'}`;
  if (m < 24) return `${aprox}${m} meses`;
  const r = m % 12;
  return `${aprox}${Math.floor(m / 12)} años${r ? ` ${r} m` : ''}`;
}

// ── Lo que cada rancho cambia a su modo ────────────────────────────
export const REGLAS_BASE = { becerro: 12, vaquilla: 36, torete: 30, destete: 7, palpar: 60, avisoParto: 15, entrePesajes: 14 };
export const reglas = { ...REGLAS_BASE };
let nombres = {};
/** Pone las reglas y los nombres del rancho. db.js la llama cada vez que cambia la configuración. */
export function usar({ reglas: x = {}, categorias = {} } = {}) { Object.assign(reglas, REGLAS_BASE, x); nombres = categorias; }
/** Nombre de la categoría como le dicen en el rancho; con n distinto de 1, en plural. */
export const nomCat = (k, n = 1) => (n === 1 ? nombres[k]?.[0] || k : nombres[k]?.[1] || PLURAL[k] || k);
/** Junta la lista original con el orden, los nombres y lo oculto que guardó el usuario. Lo nuevo de una versión nueva sale al final. */
export function ordenar(base, guardado = []) {
  const m = new Map(base.map((x) => [x.k, x]));
  return [...guardado.filter((g) => g.propio || m.has(g.k)).map((g) => ({ ...m.get(g.k), ...g })), ...base.filter((b) => !guardado.some((g) => g.k === b.k))];
}
export const nombreDeItem = (x) => x.nombre || x.t;

// ── Categorías ─────────────────────────────────────────────────────
export const CATEGORIAS = ['Vaca', 'Vaquilla', 'Becerra', 'Toro', 'Torete', 'Novillo', 'Becerro'];
export const metaDe = (cat, meta) => (cat === 'Vaca' || cat === 'Toro' ? null : meta);
export const PLURAL = {
  Vaca: 'Vacas', Vaquilla: 'Vaquillas', Becerra: 'Becerras', Toro: 'Toros',
  Torete: 'Toretes', Novillo: 'Novillos', Becerro: 'Becerros',
};
export function categoria(a, evs = [], ref = hoy()) {
  if (a.categoria) return a.categoria;
  const m = a.nac ? meses(a.nac, ref) : 999;
  if (a.sexo === 'H') {
    if (m < reglas.becerro) return 'Becerra';
    if (m < reglas.vaquilla && !evs.some((e) => e.tipo === 'repro' && e.clase === 'parto')) return 'Vaquilla';
    return 'Vaca';
  }
  if (m < reglas.becerro) return 'Becerro';
  if (a.castrado) return 'Novillo';
  return m < reglas.torete ? 'Torete' : 'Toro';
}

// ── Orden y filtros de eventos ─────────────────────────────────────
export const porFecha = (x, y) => (x.fecha < y.fecha ? -1 : x.fecha > y.fecha ? 1 : (x.creado || 0) - (y.creado || 0));
const deTipo = (evs, tipo) => evs.filter((e) => e.tipo === tipo).sort(porFecha);
const ultimo = (l) => l[l.length - 1];

// ── Pesos y engorda ────────────────────────────────────────────────
export function pesos(a, evs) {
  const l = deTipo(evs, 'peso').map((e) => ({ fecha: e.fecha, kg: e.kg }));
  if (a.pesoNacer && a.nac && !a.nacAprox) l.unshift({ fecha: a.nac, kg: a.pesoNacer });
  return l;
}
export function engorda(a, evs, meta, ref = hoy()) {
  const l = pesos(a, evs), u = ultimo(l);
  if (!u) return { kg: null, gdp: null };
  // La ganancia se mide contra el pesaje anterior con al menos 14 días de diferencia (se cambia en Reglas):
  // en menos tiempo, el agua y el pasto en la panza pesan más que la ganancia real.
  const prev = [...l].reverse().find((p) => dias(p.fecha, u.fecha) >= reglas.entrePesajes);
  const gdp = prev ? (u.kg - prev.kg) / dias(prev.fecha, u.fecha) : null;
  const listo = !!meta && u.kg >= meta; // sin meta (vacas y toros) no se calcula salida
  const fechaMeta = meta && !listo && gdp > 0 ? sumarDias(u.fecha, Math.ceil((meta - u.kg) / gdp)) : null;
  return { kg: u.kg, fecha: u.fecha, gdp, listo, fechaMeta, hace: dias(u.fecha, ref) };
}

// ── Retiro de medicamentos ─────────────────────────────────────────
export function retiroHasta(evs, ref = hoy()) {
  const f = evs.filter((e) => e.retiro > 0).map((e) => sumarDias(e.fecha, e.retiro)).sort().pop();
  return f && f >= ref ? f : null;
}
export const enfermedadActiva = (evs) => ultimo(evs.filter((e) => e.tipo === 'enfermedad' && !e.alta).sort(porFecha));

// ── Reproducción ───────────────────────────────────────────────────
export function reproduccion(a, evs, gestacion = 285, ref = hoy()) {
  const l = deTipo(evs, 'repro');
  const partos = l.filter((e) => e.clase === 'parto');
  const iCorte = l.map((e) => e.clase === 'parto' || e.clase === 'aborto').lastIndexOf(true);
  const ciclo = l.slice(iCorte + 1);
  const serv = ultimo(ciclo.filter((e) => e.clase === 'monta' || e.clase === 'ia'));
  const palp = ultimo(ciclo.filter((e) => e.clase === 'palpacion'));
  const uParto = ultimo(partos);
  const r = { partos: partos.length, ultimoParto: uParto && uParto.fecha, estado: 'vacia', fpp: null, servicio: serv && serv.fecha };
  if (partos.length > 1) r.intervalo = Math.round(dias(partos[0].fecha, uParto.fecha) / (partos.length - 1));
  const palpVale = palp && (!serv || palp.fecha >= serv.fecha);
  if (palpVale && palp.resultado === 'cargada') {
    r.estado = 'cargada';
    if (palp.mesesGest) r.fpp = sumarDias(palp.fecha, gestacion - Math.round(palp.mesesGest * 30.4));
    else if (serv) r.fpp = sumarDias(serv.fecha, gestacion);
  } else if (serv && !palpVale) {
    r.estado = 'servida';
    r.fpp = sumarDias(serv.fecha, gestacion);
  }
  if (uParto && r.estado === 'vacia') r.diasAbiertos = dias(uParto.fecha, ref);
  return r;
}

// ── Plan sanitario ─────────────────────────────────────────────────
// Guía base para trópico húmedo; se edita en Ajustes con el médico veterinario.
// Fuentes en README.md. Lo que no tiene fuente revisada viene apagado.
export const PLAN_BASE = [
  { id: 'ombligo', nombre: 'Revisar y curar ombligo', clase: 'Curación', desde: 0, hasta: 15, cada: 3, activo: true,
    nota: 'El ombligo del recién nacido es donde más entra el gusano barrenador.' },
  { id: 'derriengue', nombre: 'Derriengue (rabia paralítica)', clase: 'Vacuna', desde: 90, hasta: null, cada: 365, activo: true,
    nota: 'Desde los 3 meses y cada año.' },
  { id: 'clostridios', nombre: 'Pierna negra y pasterela', clase: 'Vacuna', desde: 90, hasta: null, refuerzo: 21, cada: 180, activo: true,
    nota: 'Refuerzo a las 3 semanas de la primera. Conviene ponerla antes de las lluvias.' },
  { id: 'brucelosis', nombre: 'Brucelosis en becerras', clase: 'Vacuna', sexo: 'H', desde: 90, hasta: 182, cada: 0, activo: true,
    nota: 'Una sola vez, de los 3 a los 6 meses. La aplica un médico veterinario autorizado.' },
  { id: 'despJovenes', nombre: 'Desparasitar crías y jóvenes', clase: 'Desparasitante', desde: 60, hasta: 900, cada: 90, activo: true,
    nota: 'De los 2 meses a los 2 años y medio, cada 3 meses.' },
  { id: 'despAdultos', nombre: 'Desparasitar adultos', clase: 'Desparasitante', desde: 901, hasta: null, cada: 180, activo: true,
    nota: 'Dos veces al año.' },
  { id: 'garrapata', nombre: 'Baño contra garrapata', clase: 'Baño', desde: 90, hasta: null, cada: 21, activo: false,
    nota: 'Actívalo en temporada de garrapata. Rota el producto para que no se haga resistente.' },
  { id: 'vitaminas', nombre: 'Vitaminas ADE', clase: 'Vitamina', desde: 60, hasta: null, cada: 180, activo: false,
    nota: 'Actívalo si tu médico veterinario lo recomienda.' },
  { id: 'tuberculosis', nombre: 'Prueba de tuberculosis', clase: 'Prueba', desde: 180, hasta: null, cada: 365, activo: false,
    nota: 'La hace un médico veterinario autorizado.' },
];

export function tocaRegla(regla, a, evs, ref = hoy()) {
  if (!regla.activo || (regla.sexo && regla.sexo !== a.sexo)) return null;
  const edad = a.nac ? dias(a.nac, ref) : 1500; // sin fecha se trata como adulto
  if (edad < regla.desde || (regla.hasta != null && edad > regla.hasta)) return null;
  const hechas = evs.filter((e) => e.planId === regla.id).sort(porFecha);
  if (!hechas.length) return { estado: 'sinRegistro', fecha: null };
  if (hechas.length === 1 && regla.refuerzo) return estadoDe(sumarDias(hechas[0].fecha, regla.refuerzo), ref);
  if (!regla.cada) return null;
  return estadoDe(sumarDias(ultimo(hechas).fecha, regla.cada), ref);
}
const estadoDe = (fecha, ref) => {
  const f = dias(ref, fecha);
  return f < 0 ? { estado: 'vencida', fecha } : f <= 7 ? { estado: 'proxima', fecha } : { estado: 'alDia', fecha };
};

/** Todo lo que hay que atender, agrupado para que cada renglón sea un trabajo de corral. */
export function pendientes({ animales, eventosDe, plan, gestacion, ref = hoy() }) {
  const out = [];
  const grupo = (id, titulo, lista, extra) => lista.length && out.push({ id, titulo, animales: lista, ...extra });
  const lista = (f) => animales.filter((a) => f(a, eventosDe(a.id)));

  grupo('enfermos', 'En tratamiento', lista((a, e) => enfermedadActiva(e)), { urgente: true });
  const rep = new Map(animales.filter((a) => a.sexo === 'H').map((a) => [a.id, reproduccion(a, eventosDe(a.id), gestacion, ref)]));
  const porParir = animales
    .filter((a) => rep.get(a.id)?.fpp && dias(ref, rep.get(a.id).fpp) <= reglas.avisoParto)
    .sort((x, y) => (rep.get(x.id).fpp < rep.get(y.id).fpp ? -1 : 1));
  grupo('parir', 'Por parir', porParir, { urgente: porParir.some((a) => rep.get(a.id).fpp <= ref), accion: 'parto' });
  for (const r of plan) {
    const venc = [], prox = [], sin = [];
    for (const a of animales) {
      const t = tocaRegla(r, a, eventosDe(a.id), ref);
      if (t) ({ vencida: venc, proxima: prox, sinRegistro: sin, alDia: [] })[t.estado].push(a);
    }
    grupo(r.id, r.nombre, [...venc, ...sin, ...prox], { regla: r, urgente: venc.length > 0, venc: venc.length, sin: sin.length, prox: prox.length, accion: 'sanidad' });
  }
  grupo('palpar', 'Por palpar', lista((a) => {
    const r = rep.get(a.id);
    return r?.estado === 'servida' && dias(r.servicio, ref) >= reglas.palpar && dias(ref, r.fpp) > reglas.avisoParto;
  }), { accion: 'repro' });
  grupo('destetar', 'Por destetar', lista((a, e) => {
    if (a.origen !== 'nacido' || !a.nac) return false;
    const m = meses(a.nac, ref);
    return m >= reglas.destete && m < Math.max(12, reglas.destete + 5) && !e.some((x) => x.clase === 'destete');
  }), { accion: 'repro' });
  return out.sort((x, y) => (y.urgente ? 1 : 0) - (x.urgente ? 1 : 0));
}

// ── Listas del trópico húmedo ──────────────────────────────────────
export const RAZAS = ['Cebú', 'Brahman', 'Nelore', 'Gyr', 'Guzerat', 'Indubrasil', 'Sardo Negro', 'Suizo', 'Suizo x Cebú',
  'Holstein x Cebú', 'Simmental', 'Simbrah', 'Beefmaster', 'Brangus', 'Charolais', 'Criollo', 'Cruza'];
export const ENFERMEDADES = ['Gusano barrenador', 'Derriengue', 'Garrapata', 'Fiebre por garrapata', 'Pierna negra', 'Mastitis',
  'Diarrea', 'Neumonía', 'Pata podrida', 'Timpanismo', 'Herida', 'Mordida de víbora', 'Placenta retenida', 'Otra'];
export const REPORTABLES = ['Gusano barrenador', 'Derriengue'];
export const MOTIVOS = { venta: 'Venta', rastro: 'Para la carnicería', muerte: 'Muerte', robo: 'Robo o extravío' };
/** Los motivos que agrega el rancho se guardan con su propio nombre. */
export const motivo = (k) => MOTIVOS[k] || k;
export const CLASES = ['Vacuna', 'Desparasitante', 'Garrapaticida', 'Antibiótico', 'Medicina', 'Baño', 'Vitamina', 'Prueba', 'Curación', 'Otro'];
export const UNIDADES = ['ml', 'g', 'dosis', 'pastillas'];
export const CLASES_REPRO = {
  celo: 'Celo', monta: 'Monta', ia: 'Inseminación', palpacion: 'Palpación', parto: 'Parto', aborto: 'Aborto', destete: 'Destete',
};

/** Una línea que cuenta qué pasó; la usan el historial y los reportes. */
export function describir(e, nombreDe = () => '') {
  switch (e.tipo) {
    case 'peso': return `Pesó ${e.kg} kg`;
    case 'sanidad': return [e.nombre || e.clase, e.producto, e.dosis && `${e.dosis} ${e.unidad || 'ml'}`].filter(Boolean).join(' · ');
    case 'enfermedad': return `${e.diagnostico}${e.alta ? ` · curado el ${fechaCorta(e.alta)}` : ' · en tratamiento'}`;
    case 'repro':
      if (e.clase === 'palpacion') return `Palpación: ${e.resultado}${e.mesesGest ? `, ${e.mesesGest} meses` : ''}`;
      if (e.clase === 'parto') return e.criaId ? `Parto: cría ${nombreDe(e.criaId)}` : 'Parto: cría muerta';
      return CLASES_REPRO[e.clase] + (e.toro ? ` · ${e.toro}` : '');
    case 'potrero': return `Pasó a ${e.a}`;
    case 'baja': return `Salida: ${motivo(e.motivo)}`;
    case 'propio': return e.nombre + (e.valor != null ? `: ${e.valor}${e.unidad ? ' ' + e.unidad : ''}` : '');
    default: return e.nota || '';
  }
}
