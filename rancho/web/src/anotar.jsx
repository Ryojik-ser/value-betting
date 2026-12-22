import { useState } from 'preact/hooks';
import * as D from './dominio.js';
import { activos, config, datos, eventosDe, guardar, nuevoId, useDatos } from './db.js';
import { lista, trabajo, trabajos } from './catalogo.js';
import { Arete, aviso, AvisoReportable, Barra, Campo, CampoPotrero, confirmar, Elegir, Fecha, Fichas, Foto, hacer, ir, num, Numero, Opcion, OpcionesDe, Texto, UnAnimal, useForma, VariosAnimales, volver } from './comun.jsx';

export const rutaDe = (t) => (t.k === 'alta' ? 'alta' : t.propio ? 'anotar/propio?t=' + t.k : 'anotar/' + t.k);
export const Anotar = () => <><header class="barra raiz"><h1>¿Qué hiciste hoy?</h1></header><main><ul class="lista grande">
  {trabajos().map((t) => <Opcion icono={t.icono} titulo={D.nombreDeItem(t)} sub={t.sub} onClick={() => ir(rutaDe(t))} />)}
</ul></main></>;

const evento = (animalId, tipo, fecha, x) => ['eventos', { id: nuevoId(), animalId, tipo, fecha: fecha || D.hoy(), creado: Date.now(), ...x }];
const Pie = ({ children }) => <div class="pie"><button class="boton" type="submit">{children}</button></div>;
const enviar = (f) => (e) => { e.preventDefault(); f(); };
const Nota = (p) => <Campo t="Notas"><Texto {...p} k="nota" /></Campo>;
const titulo = (k) => D.nombreDeItem(trabajo(k));
const cabezas = (n) => `${n} ${n === 1 ? 'animal' : 'animales'}`;

// ── Pesaje en serie ────────────────────────────────────────────────
function Peso({ p }) {
  useDatos();
  const [id, setId] = useState(p.a || null), [v, pon] = useForma({ fecha: D.hoy(), kg: '' }), [hechos, setH] = useState([]);
  const a = id && datos.animales.get(id), antes = a && D.engorda(a, eventosDe(id));
  const ok = () => {
    const kg = num(v.kg);
    if (!id) return aviso('Elige el animal.', true);
    if (!kg || kg > 1500) return aviso('Escribe el peso en kilos.', true);
    if (!hacer(() => guardar(evento(id, 'peso', v.fecha, { kg })), `${a.arete}: ${kg} kg`)) return;
    if (p.a) return volver();
    setH([{ a, kg, dif: antes.kg ? kg - antes.kg : null }, ...hechos]); setId(null); pon('kg', '');
  };
  return <><Barra titulo={titulo('peso')} /><main><form onSubmit={enviar(ok)}>
    {a && <><UnAnimal id={id} pon={setId} />
      <Campo t="Peso (kg)" ayuda={antes.kg && `La vez pasada: ${antes.kg} kg, ${D.fechaCorta(antes.fecha)}`}><Numero {...{ v, pon, k: 'kg' }} class="grande" ref={(e) => e && !e.dataset.f && (e.dataset.f = 1, e.focus())} /></Campo>
      <Campo t="Fecha"><Fecha {...{ v, pon }} /></Campo><Pie>Guardar peso</Pie></>}
    {!a && <>{hechos.length > 0 && <section class="hechos"><h2>{cabezas(hechos.length)} en este pesaje</h2><ul>{hechos.slice(0, 5).map((h) => <li><b>{h.a.arete}</b> {h.kg} kg {h.dif != null && <span>{h.dif >= 0 ? '+' : ''}{Math.round(h.dif * 10) / 10}</span>}</li>)}</ul></section>}
      <UnAnimal id={id} pon={setId} t={hechos.length ? '¿Cuál sigue?' : '¿Cuál animal?'} /></>}
  </form></main></>;
}

// ── Vacunas, desparasitantes, baños ────────────────────────────────
const tocan = (regla) => activos().filter((a) => ['vencida', 'proxima', 'sinRegistro'].includes(D.tocaRegla(regla, a, eventosDe(a.id))?.estado)).map((a) => a.id);
function Sanidad({ p }) {
  const plan = config().plan.filter((r) => r.activo);
  const [v, pon, setV] = useForma({ fecha: D.hoy(), plan: p.plan || '', clase: lista('clases').includes('Medicina') ? 'Medicina' : lista('clases')[0], unidad: lista('unidades')[0], med: '' });
  const [sel, setSel] = useState(() => new Set(p.a ? [p.a] : p.plan && plan.some((r) => r.id === p.plan) ? tocan(plan.find((r) => r.id === p.plan)) : []));
  const meds = [...datos.medicinas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), med = datos.medicinas.get(v.med);
  const elegirPlan = (k, x) => { pon(k, x); const r = plan.find((y) => y.id === x); if (r && !p.a) setSel(new Set(tocan(r))); };
  const elegirMed = (k, x) => { const m = datos.medicinas.get(x); setV((o) => ({ ...o, med: x, ...(m ? { unidad: m.unidad, retiro: m.retiro ?? '' } : {}) })); };
  const regla = plan.find((r) => r.id === v.plan), dosis = num(v.dosis), gasto = med && dosis ? dosis * sel.size : 0;
  const ok = () => {
    if (!v.plan) return aviso('Elige qué le pusiste.', true);
    if (!regla && !(v.nombre || '').trim()) return aviso('Escribe para qué es.', true);
    if (!sel.size) return aviso('Marca por lo menos un animal.', true);
    const x = { planId: regla?.id || null, clase: regla?.clase || v.clase, nombre: regla?.nombre || v.nombre.trim(), producto: med?.nombre || (v.producto || '').trim(), dosis, unidad: v.unidad, retiro: num(v.retiro), nota: (v.nota || '').trim() };
    const c = [...sel].map((id) => evento(id, 'sanidad', v.fecha, x));
    if (gasto) c.push(['medicinas', { ...med, existencia: Math.max(0, Math.round(((med.existencia || 0) - gasto) * 100) / 100) }]);
    if (hacer(() => guardar(...c), `Anotado en ${cabezas(sel.size)}`)) volver();
  };
  return <><Barra titulo={titulo('sanidad')} /><main><form onSubmit={enviar(ok)}>
    <Fichas {...{ v, k: 'plan' }} pon={elegirPlan} t="¿Qué le pusiste?" ops={[...plan.map((r) => [r.id, r.nombre]), ['otra', 'Otra cosa']]} />
    {regla && <p class="nota">{regla.nota}</p>}
    {v.plan === 'otra' && <><Fichas {...{ v, pon, k: 'clase' }} ops={lista('clases')} /><Campo t="¿Para qué?"><Texto {...{ v, pon, k: 'nombre' }} placeholder="Antibiótico por mastitis" /></Campo></>}
    {meds.length > 0 && <Campo t="Producto del botiquín"><Elegir v={v} k="med" pon={elegirMed} vacio="Otro producto" ops={meds.map((m) => [m.id, `${m.nombre} (${m.existencia ?? 0} ${m.unidad})`])} /></Campo>}
    {!med && <Campo t="Producto"><Texto {...{ v, pon, k: 'producto' }} placeholder="Marca o nombre" /></Campo>}
    <div class="dos"><Campo t="Dosis por animal"><Numero {...{ v, pon, k: 'dosis' }} /></Campo><Campo t="Unidad"><Elegir {...{ v, pon, k: 'unidad' }} ops={OpcionesDe('unidades', v.unidad)} /></Campo></div>
    {gasto > 0 && <p class={'nota' + (gasto > (med.existencia || 0) ? ' rojo' : '')}>Se gastan {gasto} {med.unidad}. {gasto > (med.existencia || 0) ? `En el botiquín solo hay ${med.existencia || 0}.` : `Quedan ${Math.round((med.existencia - gasto) * 100) / 100}.`}</p>}
    <Campo t="Días de retiro para carne" ayuda="Vienen en la etiqueta. La app te avisa si quieres mandarlo a la carnicería antes."><Numero {...{ v, pon, k: 'retiro' }} placeholder="0" /></Campo>
    <Campo t="Fecha"><Fecha {...{ v, pon }} /></Campo><Nota {...{ v, pon }} />
    <VariosAnimales sel={sel} pon={setSel} />
    <Pie>{sel.size ? `Guardar en ${cabezas(sel.size)}` : 'Guardar'}</Pie></form></main></>;
}

function Enfermo({ p }) {
  const [id, setId] = useState(p.a || null), [v, pon] = useForma({ fecha: D.hoy() });
  const ok = () => {
    const d = v.d === 'Otra' ? (v.otra || '').trim() : v.d;
    if (!id) return aviso('Elige el animal.', true);
    if (!d) return aviso('Elige qué tiene.', true);
    if (hacer(() => guardar(evento(id, 'enfermedad', v.fecha, { diagnostico: d, nota: (v.nota || '').trim() })), 'Anotado. Queda en tratamiento.')) volver();
  };
  return <><Barra titulo={titulo('enfermo')} /><main><form onSubmit={enviar(ok)}><UnAnimal id={id} pon={setId} />
    {id && <><Fichas {...{ v, pon, k: 'd' }} t="¿Qué tiene?" ops={[...lista('enfermedades'), 'Otra']} />{v.d === 'Otra' && <Campo t="¿Cuál?"><Texto {...{ v, pon, k: 'otra' }} /></Campo>}<AvisoReportable d={v.d} />
      <Campo t="Desde cuándo"><Fecha {...{ v, pon }} /></Campo><Campo t="Señas y qué se le puso"><textarea rows="3" value={v.nota || ''} onInput={(e) => pon('nota', e.target.value)} /></Campo><Pie>Guardar</Pie></>}</form></main></>;
}

function Parto({ p }) {
  const id = p.a, m = id && datos.animales.get(id), setId = (x) => ir('anotar/parto' + (x ? '?a=' + x : ''), true);
  const [v, pon] = useForma({ fecha: D.hoy(), viva: 'si', sexo: 'H' });
  const arete = v.arete ?? (m ? 'C-' + m.arete : '');
  const ok = () => {
    if (!m) return aviso('Elige a la madre.', true);
    const cid = nuevoId(), viva = v.viva === 'si', c = [evento(id, 'repro', v.fecha, { clase: 'parto', criaId: viva ? cid : null, nota: (v.nota || '').trim() })];
    if (viva) {
      if (!arete.trim()) return aviso('Ponle un número a la cría.', true);
      if (activos().some((a) => a.arete.toLowerCase() === arete.trim().toLowerCase())) return aviso(`El arete ${arete} ya existe.`, true);
      c.push(['animales', { id: cid, estado: 'activo', creado: Date.now(), arete: arete.trim(), sexo: v.sexo, nac: v.fecha || D.hoy(), nacAprox: false, origen: 'nacido', raza: m.raza || '', potrero: m.potrero || '',
        madreId: id, padre: (v.toro || '').trim(), pesoNacer: num(v.peso), foto: v.foto || null }]);
    }
    if (hacer(() => guardar(...c), viva ? 'Parto y cría registrados' : 'Parto anotado')) viva ? ir('animal/' + cid, true) : volver();
  };
  return <><Barra titulo={titulo('parto')} /><main><form onSubmit={enviar(ok)}><UnAnimal id={id} pon={setId} t="¿Cuál vaca parió?" filtro={(a) => a.sexo === 'H' && D.categoria(a, eventosDe(a.id)) !== 'Becerra'} />
    {m && <><Campo t="Fecha del parto"><Fecha {...{ v, pon }} /></Campo><Fichas {...{ v, pon, k: 'viva' }} t="La cría" ops={[['si', 'Nació viva'], ['no', 'Nació muerta']]} />
      {v.viva === 'si' && <><Fichas {...{ v, pon, k: 'sexo' }} t="Sexo" ops={[['H', 'Hembra'], ['M', 'Macho']]} />
        <Campo t="Arete de la cría" ayuda="Déjalo así si todavía no la areteas; luego lo cambias."><input type="text" class="grande" value={arete} onInput={(e) => pon('arete', e.target.value)} /></Campo>
        <div class="dos"><Campo t="Peso (kg)"><Numero {...{ v, pon, k: 'peso' }} placeholder="35" /></Campo><Campo t="Padre"><Texto {...{ v, pon, k: 'toro' }} placeholder="Toro" /></Campo></div>
        <Foto t="Foto de la cría" id={v.foto} pon={(x) => pon('foto', x)} /></>}<Nota {...{ v, pon }} /><Pie>Guardar parto</Pie></>}</form></main></>;
}

function Repro({ p }) {
  const [v, pon] = useForma({ fecha: D.hoy(), clase: '', resultado: 'cargada' });
  const [sel, setSel] = useState(new Set(p.a ? [p.a] : p.ids ? p.ids.split(',') : []));
  const ok = () => {
    if (!v.clase) return aviso('Elige qué pasó.', true);
    if (!sel.size) return aviso('Marca por lo menos un animal.', true);
    if (v.clase !== 'destete' && [...sel].some((id) => datos.animales.get(id).sexo !== 'H')) return aviso('Hay machos marcados. Quítalos para guardar.', true);
    const x = { clase: v.clase, nota: (v.nota || '').trim() };
    if (v.clase === 'monta' || v.clase === 'ia') x.toro = (v.toro || '').trim();
    if (v.clase === 'palpacion') { x.resultado = v.resultado; x.mesesGest = v.resultado === 'cargada' ? num(v.mesesGest) : null; }
    if (hacer(() => guardar(...[...sel].map((id) => evento(id, 'repro', v.fecha, x))), `Anotado en ${cabezas(sel.size)}`)) volver();
  };
  return <><Barra titulo={titulo('repro')} /><main><form onSubmit={enviar(ok)}>
    <Fichas {...{ v, pon, k: 'clase' }} t="¿Qué pasó?" ops={['celo', 'monta', 'ia', 'palpacion', 'aborto', 'destete'].map((k) => [k, D.CLASES_REPRO[k]])} />
    {(v.clase === 'monta' || v.clase === 'ia') && <Campo t={v.clase === 'ia' ? 'Semen de' : 'Toro'}><Texto {...{ v, pon, k: 'toro' }} /></Campo>}
    {v.clase === 'palpacion' && <><Fichas {...{ v, pon, k: 'resultado' }} t="Resultado" ops={['cargada', 'vacía']} />{v.resultado === 'cargada' && <Campo t="Meses de cargada" ayuda="Los que dijo el médico. Con eso se calcula el parto."><Numero {...{ v, pon, k: 'mesesGest' }} /></Campo>}</>}
    <Campo t="Fecha"><Fecha {...{ v, pon }} /></Campo><Nota {...{ v, pon }} /><VariosAnimales sel={sel} pon={setSel} /><Pie>{sel.size ? `Guardar en ${cabezas(sel.size)}` : 'Guardar'}</Pie></form></main></>;
}

function Potrero({ p }) {
  const [v, pon] = useForma({ fecha: D.hoy() }), [sel, setSel] = useState(new Set(p.a ? [p.a] : []));
  const ok = () => {
    const a = (v.a || '').trim();
    if (!a) return aviso('Escribe a qué potrero van.', true);
    if (!sel.size) return aviso('Marca por lo menos un animal.', true);
    const c = [...sel].flatMap((id) => { const x = datos.animales.get(id); return [['animales', { ...x, potrero: a }], evento(id, 'potrero', v.fecha, { de: x.potrero || '', a })]; });
    if (hacer(() => guardar(...c), `${cabezas(sel.size)} en ${a}`)) volver();
  };
  return <><Barra titulo={titulo('potrero')} /><main><form onSubmit={enviar(ok)}><CampoPotrero t="¿A cuál potrero van?" {...{ v, pon, k: 'a' }} /><Campo t="Fecha"><Fecha {...{ v, pon }} /></Campo><VariosAnimales sel={sel} pon={setSel} /><Pie>{sel.size ? `Mover ${cabezas(sel.size)}` : 'Mover'}</Pie></form></main></>;
}

function Salida({ p }) {
  const [v, pon] = useForma({ fecha: D.hoy(), motivo: '' }), [sel, setSel] = useState(new Set(p.a ? [p.a] : [])), [x, setX] = useState({});
  const vende = v.motivo === 'venta' || v.motivo === 'rastro', l = [...sel].map((id) => datos.animales.get(id));
  const enRetiro = vende ? l.map((a) => [a, D.retiroHasta(eventosDe(a.id), v.fecha || D.hoy())]).filter((y) => y[1]) : [];
  const ok = async () => {
    if (!v.motivo) return aviso('Elige el motivo.', true);
    if (!l.length) return aviso('Marca por lo menos un animal.', true);
    if (enRetiro.length && !(await confirmar('Traen medicina en la carne', `${enRetiro.map(([a, f]) => `${a.arete} hasta el ${D.fechaCorta(f)}`).join(', ')}. Lo correcto es esperar a que pase el retiro.`, 'Dar salida de todos modos'))) return;
    const c = l.flatMap((a) => { const y = x[a.id] || {}, t = (k) => (v[k] || '').trim();
      const baja = { motivo: v.motivo, fecha: v.fecha || D.hoy(), ...(vende ? { peso: num(y.peso), guia: t('guia') } : { causa: t('causa') }), ...(v.motivo === 'venta' ? { precio: num(y.precio), comprador: t('comprador') } : {}), ...(v.motivo === 'rastro' ? { canal: num(y.canal) } : {}) };
      return [['animales', { ...a, estado: 'baja', baja }], evento(a.id, 'baja', baja.fecha, { motivo: v.motivo })]; });
    if (hacer(() => guardar(...c), `Salida de ${cabezas(l.length)}`)) p.a ? ir('ganado', true) : volver();
  };
  const cel = (a, k, t) => <Campo t={t}><input type="text" inputmode="decimal" value={x[a.id]?.[k] || ''} onInput={(e) => setX({ ...x, [a.id]: { ...x[a.id], [k]: e.target.value } })} /></Campo>;
  return <><Barra titulo={titulo('salida')} /><main><form onSubmit={enviar(ok)}><Fichas {...{ v, pon, k: 'motivo' }} t="¿Por qué sale?" ops={[...Object.entries(D.MOTIVOS), ...lista('motivos')]} />
    <Campo t="Fecha"><Fecha {...{ v, pon }} /></Campo>
    {v.motivo === 'venta' && <Campo t="Comprador"><Texto {...{ v, pon, k: 'comprador' }} /></Campo>}
    {vende && <Campo t="Folio de la guía"><Texto {...{ v, pon, k: 'guia' }} /></Campo>}
    {v.motivo && !vende && <Campo t={v.motivo === 'muerte' ? 'Causa' : 'Qué pasó'}><Texto {...{ v, pon, k: 'causa' }} /></Campo>}
    <VariosAnimales sel={sel} pon={setSel} />
    {vende && l.length > 0 && <section><h2>Pesos{v.motivo === 'venta' ? ' y precio' : ''}</h2>{l.map((a) => <div class="porcabeza" key={a.id}><Arete a={a} /><div class="dos">{cel(a, 'peso', 'Kg vivo')}{v.motivo === 'venta' ? cel(a, 'precio', 'Precio $') : cel(a, 'canal', 'Kg en canal')}</div></div>)}</section>}
    <Pie>{l.length ? `Dar salida a ${cabezas(l.length)}` : 'Dar salida'}</Pie></form></main></>;
}

/** Los trabajos que inventa cada rancho en Personalizar. */
function Propio({ p }) {
  const t = trabajo(p.t), [v, pon] = useForma({ fecha: D.hoy() }), [sel, setSel] = useState(new Set(p.a ? [p.a] : []));
  if (!t.k) return <><Barra titulo="Anotar" /><main><p class="vacio">Ese trabajo ya no está en tu lista.</p></main></>;
  const ok = () => {
    if (!sel.size) return aviso('Marca por lo menos un animal.', true);
    if (t.medida && num(v.valor) == null) return aviso(`Falta: ${t.medida}.`, true);
    const x = { trabajo: t.k, nombre: t.nombre, valor: t.medida ? num(v.valor) : null, unidad: t.unidad || '', nota: (v.nota || '').trim() };
    if (hacer(() => guardar(...[...sel].map((id) => evento(id, 'propio', v.fecha, x))), `Anotado en ${cabezas(sel.size)}`)) volver();
  };
  return <><Barra titulo={t.nombre} /><main><form onSubmit={enviar(ok)}>
    {t.medida && <Campo t={t.medida + (t.unidad ? ` (${t.unidad})` : '')}><Numero {...{ v, pon, k: 'valor' }} class="grande" /></Campo>}
    <Campo t="Fecha"><Fecha {...{ v, pon }} /></Campo><Nota {...{ v, pon }} /><VariosAnimales sel={sel} pon={setSel} /><Pie>{sel.size ? `Guardar en ${cabezas(sel.size)}` : 'Guardar'}</Pie></form></main></>;
}

export const TRABAJOS = { peso: Peso, sanidad: Sanidad, enfermo: Enfermo, parto: Parto, repro: Repro, potrero: Potrero, salida: Salida, propio: Propio };
