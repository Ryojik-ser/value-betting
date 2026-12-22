// Dibuja el PNG del logo oficial y los íconos de Android. El ícono es un cebú con arete, para no confundirlo con otras apps de Santa Martha. Uso: NODE_PATH=$(npm root -g) node marca/imagenes.js
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const logo = readFileSync(raiz + 'marca/logo-blanco.svg', 'utf8'), icono = readFileSync(raiz + 'marca/icono-app.svg', 'utf8');
const centro = icono.replace('0 0 108 108', '18 18 72 72'); // sin máscara adaptable se ve solo la parte de en medio
const b = await chromium.launch(), pg = await b.newPage();
const dibuja = async (ruta, svg, w, h, alto, fondo) => {
  mkdirSync(ruta.replace(/\/[^/]*$/, ''), { recursive: true });
  await pg.setViewportSize({ width: w, height: h });
  await pg.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;background:${fondo || 'transparent'}}svg{height:${alto}px}</style>${svg}`);
  await pg.screenshot({ path: ruta, omitBackground: !fondo });
};
await dibuja(raiz + 'web/estatico/logo-blanco.png', logo, 262, 300, 300);
for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  await dibuja(`${raiz}android/res/mipmap-${d}/ic_frente.png`, icono, 108 * k, 108 * k, 108 * k);       // adaptable: 108dp, se ven 72dp
  await dibuja(`${raiz}android/res/mipmap-${d}/ic_app.png`, centro, 48 * k, 48 * k, 48 * k, '#F6BE2C');      // Android 7
}
await b.close();
