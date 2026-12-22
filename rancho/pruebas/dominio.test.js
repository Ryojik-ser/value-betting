import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../web/src/dominio.js';

const REF = '2026-12-22';
const ev = (tipo, fecha, x = {}) => ({ tipo, fecha, ...x });

test('edad: días, meses y años, con bisiestos y fin de mes', () => {
  assert.equal(D.edadTexto({ nac: '2026-12-21' }, REF), '1 día');
  assert.equal(D.edadTexto({ nac: '2026-01-23' }, REF), '10 meses');
  assert.equal(D.edadTexto({ nac: '2022-08-10', nacAprox: true }, REF), '≈ 4 años 4 m');
  assert.equal(D.meses('2024-02-29', '2025-02-28'), 11);
  assert.equal(D.restarMeses('2026-03-31', 1), '2026-02-28');
  assert.equal(D.restarMeses('2026-12-22', 30), '2024-06-22');
});

test('categorías por sexo, edad, castración y parto', () => {
  const c = (a, e) => D.categoria(a, e, REF);
  assert.equal(c({ sexo: 'H', nac: '2026-06-01' }), 'Becerra');
  assert.equal(c({ sexo: 'H', nac: '2024-12-01' }), 'Vaquilla');
  assert.equal(c({ sexo: 'H', nac: '2024-12-01' }, [ev('repro', '2026-11-01', { clase: 'parto' })]), 'Vaca');
  assert.equal(c({ sexo: 'H', nac: '2020-01-01' }), 'Vaca');
  assert.equal(c({ sexo: 'M', nac: '2025-06-01' }), 'Torete');
  assert.equal(c({ sexo: 'M', nac: '2025-06-01', castrado: true }), 'Novillo');
  assert.equal(c({ sexo: 'M', nac: '2022-06-01' }), 'Toro');
  assert.equal(c({ sexo: 'M', nac: '2022-06-01', categoria: 'Torete' }), 'Torete');
});

test('engorda: ganancia diaria, fecha de meta y pesajes muy seguidos', () => {
  const a = { nac: '2025-01-01' };
  const e = [ev('peso', '2026-10-01', { kg: 300 }), ev('peso', '2026-11-30', { kg: 348 })];
  const r = D.engorda(a, e, 480, REF);
  assert.equal(r.gdp, 0.8);
  assert.equal(r.fechaMeta, D.sumarDias('2026-11-30', 165));
  // un segundo pesaje a los 3 días no debe disparar la ganancia
  const r2 = D.engorda(a, [...e, ev('peso', '2026-12-03', { kg: 360 })], 480, REF);
  assert.ok(Math.abs(r2.gdp - 60 / 63) < 1e-9);
  assert.equal(D.engorda(a, [e[0]], 480, REF).gdp, null);
  assert.equal(D.engorda(a, [], 480, REF).kg, null);
  const baja = D.engorda(a, [ev('peso', '2026-10-01', { kg: 300 }), ev('peso', '2026-11-30', { kg: 290 })], 480, REF);
  assert.equal(baja.fechaMeta, null);
});

test('retiro: cuenta hasta el último día y toma el más largo', () => {
  assert.equal(D.retiroHasta([ev('sanidad', '2026-12-01', { retiro: 21 })], REF), '2026-12-22');
  assert.equal(D.retiroHasta([ev('sanidad', '2026-11-30', { retiro: 21 })], REF), null);
  assert.equal(D.retiroHasta([ev('sanidad', '2026-12-20', { retiro: 5 }), ev('sanidad', '2026-12-01', { retiro: 35 })], REF), '2027-01-05');
});

test('reproducción: servida, cargada, parida y nuevo ciclo', () => {
  const a = { sexo: 'H' };
  const R = (e) => D.reproduccion(a, e, 285, REF);
  assert.equal(R([]).estado, 'vacia');
  const s = R([ev('repro', '2026-09-01', { clase: 'monta' })]);
  assert.equal(s.estado, 'servida');
  assert.equal(s.fpp, '2027-06-13');
  assert.equal(R([ev('repro', '2026-09-01', { clase: 'ia' }), ev('repro', '2026-11-05', { clase: 'palpacion', resultado: 'cargada' })]).estado, 'cargada');
  assert.equal(R([ev('repro', '2026-09-01', { clase: 'ia' }), ev('repro', '2026-11-05', { clase: 'palpacion', resultado: 'vacía' })]).estado, 'vacia');
  // palpación sin servicio registrado: usa los meses que dice el veterinario
  assert.equal(R([ev('repro', '2026-12-01', { clase: 'palpacion', resultado: 'cargada', mesesGest: 5 })]).fpp, D.sumarDias('2026-12-01', 285 - 152));
  const p = R([ev('repro', '2025-10-01', { clase: 'parto' }), ev('repro', '2026-01-01', { clase: 'monta' }), ev('repro', '2026-10-13', { clase: 'parto' })]);
  assert.equal(p.estado, 'vacia');
  assert.equal(p.partos, 2);
  assert.equal(p.intervalo, 377);
  assert.equal(p.diasAbiertos, 70);
});

test('plan sanitario: edades, refuerzo, repetición y una sola vez', () => {
  const regla = (id) => D.PLAN_BASE.find((r) => r.id === id);
  const t = (id, a, e = []) => D.tocaRegla(regla(id), a, e, REF);
  const becerra = { sexo: 'H', nac: '2026-08-15' };
  assert.equal(t('derriengue', becerra).estado, 'sinRegistro');
  assert.equal(t('derriengue', { sexo: 'H', nac: '2026-11-15' }), null);
  assert.equal(t('derriengue', becerra, [ev('sanidad', '2026-12-01', { planId: 'derriengue' })]).estado, 'alDia');
  assert.equal(t('derriengue', { sexo: 'H', nac: '2020-01-01' }, [ev('sanidad', '2025-12-01', { planId: 'derriengue' })]).estado, 'vencida');
  assert.equal(t('clostridios', becerra, [ev('sanidad', '2026-12-02', { planId: 'clostridios' })]).estado, 'proxima');
  assert.equal(t('brucelosis', becerra).estado, 'sinRegistro');
  assert.equal(t('brucelosis', becerra, [ev('sanidad', '2026-12-01', { planId: 'brucelosis' })]), null);
  assert.equal(t('brucelosis', { sexo: 'M', nac: '2026-08-15' }), null);
  assert.equal(t('brucelosis', { sexo: 'H', nac: '2025-08-15' }), null);
  assert.equal(t('garrapata', { sexo: 'H', nac: '2020-01-01' }), null, 'viene apagada');
  // jóvenes y adultos no se enciman: a cada animal le toca solo una desparasitación
  for (const nac of ['2026-09-01', '2024-07-06', '2024-07-05', '2020-01-01', undefined]) {
    const a = { sexo: 'H', nac };
    assert.equal([t('despJovenes', a), t('despAdultos', a)].filter(Boolean).length, 1, String(nac));
  }
});

test('pendientes: agrupa, ordena lo urgente y no repite por parir en por palpar', () => {
  const animales = [
    { id: 'v', sexo: 'H', nac: '2020-01-01' },
    { id: 'c', sexo: 'M', nac: '2026-12-18', origen: 'nacido' },
    { id: 'd', sexo: 'M', nac: '2026-04-20', origen: 'nacido' },
  ];
  const E = { v: [ev('repro', '2026-03-10', { clase: 'monta' })], c: [], d: [ev('enfermedad', '2026-12-20', { diagnostico: 'Diarrea' })] };
  const p = D.pendientes({ animales, eventosDe: (id) => E[id], plan: D.PLAN_BASE, gestacion: 285, ref: REF });
  const ids = p.map((x) => x.id);
  assert.ok(ids.includes('parir') && ids.includes('ombligo') && ids.includes('destetar') && ids.includes('enfermos'));
  assert.ok(!ids.includes('palpar'));
  assert.equal(p[0].urgente, true);
  assert.deepEqual(p.find((x) => x.id === 'ombligo').animales.map((a) => a.id), ['c']);
});

test('reporte de engorda: primero los de engorda, vacas y toros al final y sin contarlos como listos', async () => {
  const { armar } = await import('../web/src/reportes.js');
  const animales = [
    { id: 'v', arete: '1', sexo: 'H', nac: '2018-01-01', estado: 'activo' },
    { id: 't', arete: '2', sexo: 'M', nac: '2025-06-01', estado: 'activo' },
  ];
  const E = { v: [ev('peso', '2026-12-01', { kg: 500 })], t: [ev('peso', '2026-12-01', { kg: 460 })] };
  const r = armar('engorda', { animales, eventosDe: (id) => E[id], medicinas: [], config: { meta: 450, gestacion: 285 } }, {}, REF);
  assert.deepEqual(r.filas.map((x) => x.a.id), ['t', 'v']);
  assert.equal(r.resumen.find((x) => x[0] === 'Listos para salir')[1], 1);
});
