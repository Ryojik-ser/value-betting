// Recorre la app como la usaría el ganadero y guarda capturas. Uso: NODE_PATH=$(npm root -g) node pruebas/recorrido.js [carpeta]
// NAVEGADOR=/ruta/chrome lo corre en un Chromium viejo, como el WebView de un teléfono sin actualizar (probado en 83; antes del 81 Playwright no puede manejarlo).
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { servir } from './servidor.js';
import { hoy, sumarDias, restarMeses } from '../web/src/dominio.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = process.argv[2] || 'pruebas/capturas'; mkdirSync(dir, { recursive: true });
const s = await servir(+process.env.PUERTO || 8123), b = await chromium.launch(process.env.NAVEGADOR ? { executablePath: process.env.NAVEGADOR } : {});
const cx = await b.newContext({ viewport: { width: 360, height: 740 }, locale: 'es-MX', acceptDownloads: true });
const pg = await cx.newPage(), fallas = [];
pg.setDefaultTimeout(5000);
pg.on('pageerror', (e) => fallas.push('pageerror ' + e.message)); pg.on('console', (m) => m.type() === 'error' && fallas.push('consola ' + m.text()));
let n = 0;
const foto = async (nombre, full) => { await pg.waitForTimeout(80);
  const x = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(x <= 0, `${nombre}: se sale ${x}px a la derecha`);
  await pg.screenshot({ path: `${dir}/${String(++n).padStart(2, '0')}-${nombre}.png`, fullPage: !!full }); };
const boton = (t, exact = false) => pg.getByRole('button', { name: t, exact }).first();
const pone = (t, v) => pg.getByLabel(t).first().fill(v);
const va = async (r) => { await pg.evaluate((x) => (location.hash = '#/' + x), r); await pg.waitForTimeout(60); };
const db = () => pg.evaluate(() => JSON.parse(localStorage.getItem('rancho') || '{}'));
const val = (o) => Object.values(o || {});

await pg.goto(`http://localhost:${process.env.PUERTO || 8123}/`); await foto('vacio');

// 1. Alta rápida, dos seguidos
await boton('Registrar animal').click();
await pg.click('text=Guardar >> nth=0'); await pg.waitForSelector('text=Falta el número de arete');
await pone('Número de arete', '1042'); await pone('Años', '4'); await pone('Potrero', 'El Roble'); await pone('Raza', 'Suizo x Cebú'); await foto('alta', true);
await boton('Guardar y registrar otro').click();
assert.equal(await pg.getByLabel('Potrero').inputValue(), 'El Roble', 'conserva potrero para el siguiente');
await pone('Número de arete', '1042'); await boton('Guardar', true).click(); await pg.waitForSelector('text=ya lo tiene otro animal');
await pone('Número de arete', '310'); await boton('Macho').click(); await pone('Años', '1'); await pone('Meses', '6'); await pone('Peso de hoy', '380'); await boton('Guardar', true).click();
await pg.waitForSelector('text=Torete');

// 2. Foto (imagen de prueba)
await va('ganado'); await pg.locator('.renglon', { hasText: '1042' }).click(); await boton('Editar').click();
const png = await pg.screenshot(); await pg.locator('input[type=file]').nth(1).setInputFiles({ name: 'v.png', mimeType: 'image/png', buffer: png });
await pg.waitForSelector('img[alt="Foto del animal"]'); await boton('Guardar', true).click(); await pg.waitForSelector('.cara.con');

// 3. Potrero, botiquín y vacuna que descuenta
await va('ajustes/potreros'); await pone('Nombre', 'El Roble'); await pone('Hectáreas', '4'); await boton('Agregar').click(); await pg.waitForSelector('text=cabezas por hectárea');
await va('ajustes/botiquin'); await boton('Agregar producto').click(); await pone('Producto', 'Ivermectina 1%'); await pone('Cuánto hay', '50'); await pone('Días de retiro', '35'); await boton('Guardar').click(); await pg.waitForSelector('text=50 ml');
await va('anotar/sanidad?plan=despAdultos'); await pg.getByLabel('Producto del botiquín').selectOption({ index: 1 }); await pone('Dosis por animal', '10');
await pg.waitForSelector('text=Quedan 40'); await foto('medicina', true); await boton('Guardar en 1 animal').click(); await pg.waitForTimeout(100);
let d = await db(); assert.equal(val(d.medicinas)[0].existencia, 40); assert.equal(val(d.eventos).find((e) => e.tipo === 'sanidad').retiro, 35);

// 4. Pesaje en serie
await va('anotar/peso'); await pone('Buscar animal', '1042'); await pg.click('.selector .renglon'); await pone('Peso (kg)', '455,5'); await boton('Guardar peso').click();
await pg.waitForSelector('text=1 animal en este pesaje'); await pone('Buscar animal', '310'); await pg.click('.selector .renglon'); await pone('Peso (kg)', '392'); await boton('Guardar peso').click();
await pg.waitForSelector('text=2 animales en este pesaje'); await foto('pesaje'); d = await db(); assert.equal(d.animales[val(d.eventos).find((e) => e.kg === 455.5).animalId].arete, '1042', 'acepta coma decimal y va al animal correcto');

// 5. Monta con parto, cría ligada a la madre
const vaca = val(d.animales).find((a) => a.arete === '1042');
await va('anotar/repro?a=' + vaca.id); await boton('Monta').click(); await pg.getByLabel('Fecha').fill(sumarDias(hoy(), -280)); await boton('Guardar en 1').click(); await pg.waitForTimeout(80);
await va('inicio'); await pg.waitForSelector('text=Por parir');
await va('anotar/parto?a=' + vaca.id); await boton('Macho').click(); await pone('Peso (kg)', '34'); await foto('parto', true); await boton('Guardar parto').click(); await pg.waitForSelector('text=C-1042');
d = await db(); const cria = val(d.animales).find((a) => a.arete === 'C-1042'); assert.equal(cria.madreId, vaca.id); assert.equal(cria.potrero, 'El Roble');
await va('inicio'); assert.equal(await pg.locator('text=Por parir').count(), 0); await pg.waitForSelector('text=Revisar y curar ombligo');

// 6. Enfermedad reportable
await va('anotar/enfermo?a=' + cria.id); await boton('Gusano barrenador').click(); await pg.waitForSelector('text=800 751 2100'); await foto('enfermo', true); await boton('Guardar', true).click(); await pg.waitForTimeout(80);

// 7. Salida: avisa del retiro, cancelar no guarda, confirmar sí
await va('anotar/salida?a=' + vaca.id); await boton('Para la carnicería').click(); await pone('Kg vivo', '455'); await pone('Kg en canal', '236');
await boton('Dar salida a 1').click(); await pg.waitForSelector('text=Traen medicina en la carne'); await foto('retiro');
await boton('Cancelar').click(); d = await db(); assert.equal(d.animales[vaca.id].estado, 'activo');
await boton('Dar salida a 1').click(); await boton('Dar salida de todos modos').click(); await pg.waitForTimeout(100); d = await db(); assert.equal(d.animales[vaca.id].estado, 'baja');
await va('animal/' + vaca.id); await boton('Regresar al inventario').click(); await pg.waitForTimeout(80); d = await db();
assert.equal(d.animales[vaca.id].estado, 'activo'); assert.ok(!val(d.eventos).some((e) => e.tipo === 'baja'));
await boton('Borrar: Monta').click(); await boton('Borrar registro').click(); await pg.waitForTimeout(80); d = await db(); assert.ok(!val(d.eventos).some((e) => e.clase === 'monta'));

// 8. Un hato realista para ver las pantallas llenas y los archivos
await pg.evaluate(({ h, S, R }) => {
  let sem = 7; const az = (k) => (sem = (sem * 16807) % 2147483647) % k;
  const A = {}, E = {}, P = {}, M = {}, razas = ['Suizo x Cebú', 'Brahman', 'Gyr', 'Simbrah', 'Sardo Negro'], pots = ['El Roble', 'La Ceiba', 'El Bajo', 'Corral'];
  pots.forEach((p, i) => (P[p] = { id: p, nombre: p, ha: [12, 9, 7.5, 1][i] }));
  let k = 0; const ev = (id, tipo, dias, x) => { const i = 'e' + k++; E[i] = { id: i, animalId: id, tipo, fecha: S[dias], creado: k, ...x }; };
  for (let i = 0; i < 118; i++) {
    const t = i < 52 ? 'v' : i < 66 ? 'q' : i < 88 ? 't' : i < 90 ? 's' : 'c', m = { v: 40 + az(90), q: 14 + az(16), t: 13 + az(15), s: 50, c: 1 + az(10) }[t], id = 'a' + i;
    A[id] = { id, arete: t === 'v' && i % 9 === 0 ? '27' + (12340000 + i * 37) : String(1001 + i * 3), estado: 'activo', sexo: 'vq'.includes(t) || (t === 'c' && i % 2) ? 'H' : 'M', nac: R[m], nacAprox: t !== 'c', raza: razas[az(5)], potrero: pots[t === 't' ? 2 : az(2)], nombre: t === 'v' && i % 6 === 0 ? ['Paloma', 'Mariposa', 'Canela', 'Lucero', 'Golondrina'][i % 5] : '', origen: t === 'c' ? 'nacido' : 'inicial', madreId: t === 'c' ? 'a' + az(52) : null };
    if (t === 't') { const p = 250 + az(170), g = 45 + az(45); ev(id, 'peso', 130, { kg: p - g }); ev(id, 'peso', 65, { kg: p }); ev(id, 'peso', 4, { kg: p + g - 12 }); }
    if (t === 'v') { ev(id, 'peso', 65, { kg: 380 + az(120) }); if (i % 3 === 0) { ev(id, 'repro', 180 + az(90), { clase: 'monta', toro: 'Brahman 1265' }); ev(id, 'repro', 65, { clase: 'palpacion', resultado: 'cargada' }); } else if (i % 3 === 1) ev(id, 'repro', 60 + az(200), { clase: 'parto', criaId: null }); }
    ev(id, 'sanidad', m > 30 ? 200 : 100, { planId: m > 30 ? 'despAdultos' : 'despJovenes', clase: 'Desparasitante', nombre: 'Desparasitar', producto: 'Ivermectina 1%', dosis: 8, unidad: 'ml', retiro: 35 });
    if (m > 3) { ev(id, 'sanidad', i % 11 ? 120 : 280, { planId: 'derriengue', clase: 'Vacuna', nombre: 'Derriengue (rabia paralítica)', producto: '', dosis: 2, unidad: 'ml' }); ev(id, 'sanidad', 180, { planId: 'clostridios', clase: 'Vacuna', nombre: 'Pierna negra y pasterela', dosis: 5, unidad: 'ml' }); ev(id, 'sanidad', 150, { planId: 'clostridios', clase: 'Vacuna', nombre: 'Pierna negra y pasterela', dosis: 5, unidad: 'ml' }); }
  }
  ev('a70', 'sanidad', 6, { clase: 'Medicina', nombre: 'Antibiótico por pata podrida', producto: 'Oxitetraciclina', dosis: 20, unidad: 'ml', retiro: 28 }); ev('a95', 'enfermedad', 2, { diagnostico: 'Diarrea', nota: 'Suero y sombra' });
  ['a1', 'a71', 'a72'].forEach((id, i) => { A[id].estado = 'baja'; A[id].baja = [{ motivo: 'venta', fecha: S[20], peso: 430, precio: 23650, comprador: 'Comprador de prueba', guia: 'F-0193' }, { motivo: 'rastro', fecha: S[12], peso: 462, canal: 245 }, { motivo: 'muerte', fecha: S[40], causa: 'Mordida de víbora' }][i]; ev(id, 'baja', 12, { motivo: A[id].baja.motivo }); });
  M.x = { id: 'x', nombre: 'Ivermectina 1%', clase: 'Desparasitante', existencia: 180, unidad: 'ml', caducidad: S[-20], retiro: 35 }; M.y = { id: 'y', nombre: 'Vacuna derriengue', clase: 'Vacuna', existencia: 40, unidad: 'dosis', caducidad: S[-300], retiro: 21 };
  localStorage.setItem('rancho', JSON.stringify({ animales: A, eventos: E, potreros: P, medicinas: M, config: { config: { id: 'config', rancho: 'Rancho Santa Martha', municipio: 'Comalcalco, Tabasco', upp: '', meta: 450 } } }));
}, { h: hoy(), S: Object.fromEntries(Array.from({ length: 701 }, (_, i) => [i - 300, sumarDias(hoy(), 300 - i)])), R: Array.from({ length: 140 }, (_, i) => restarMeses(hoy(), i)) });
await va('inicio'); await pg.reload(); await foto('inicio'); await foto('inicio-completo', true);
await boton('Buscar un arete').click(); await foto('ganado'); await pone('Buscar animal', '1211'); await foto('buscar');
await va('animal/a70'); await foto('ficha', true); await va('animal/a0'); await foto('ficha-vaca', true);
for (const [r, t] of [['anotar', 'anotar'], ['engorda', 'engorda'], ['reportes', 'reportes'], ['reporte/inventario', 'reporte'], ['pendiente/despAdultos', 'pendiente'], ['ajustes', 'ajustes'], ['ajustes/plan', 'plan'], ['ajustes/potreros', 'potreros'], ['ajustes/botiquin', 'botiquin'], ['anotar/potrero', 'mover'], ['anotar/salida?a=a73', 'salida']]) { await va(r); await foto(t); }
// El archivo se toma del enlace: los navegadores viejos no avisan de la descarga a Playwright
await pg.evaluate(() => { HTMLAnchorElement.prototype.click = function () { window.bajado = this.href; }; });
const baja = async (ruta, t, nombre) => { await va(ruta); await boton(t, true).click(); await boton('Cerrar').click({ timeout: 20000 }); writeFileSync(`${dir}/${nombre}`, await pg.evaluate(() => window.bajado.split(',')[1]), 'base64'); };
for (const r of ['inventario', 'sanidad', 'engorda', 'repro', 'movimientos', 'medicinas']) await baja('reporte/' + r, 'PDF', r + '.pdf');
await baja('reportes', 'Todo en un solo Excel', 'todo.xlsx'); await baja('animal/a70', 'Ficha en PDF', 'ficha.pdf');

// 9. Atrás regresa a la lista en el mismo lugar
await va('ganado'); await pg.evaluate(() => scrollTo(0, 1500)); await pg.waitForTimeout(80); await pg.locator('.renglon').nth(24).scrollIntoViewIfNeeded(); await pg.waitForTimeout(80); const antes = await pg.evaluate(() => scrollY); assert.ok(antes > 800); await pg.locator('.renglon').nth(24).evaluate((e) => e.click()); await pg.waitForSelector('.ficha'); await pg.goBack(); await pg.waitForTimeout(100);
assert.ok(Math.abs(await pg.evaluate(() => scrollY) - antes) < 5, 'vuelve al mismo lugar de la lista');
await b.close(); s.close();
assert.deepEqual(fallas, []);
console.log('RECORRIDO COMPLETO', n, 'capturas');
