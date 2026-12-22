// Dibuja los PNG del logo e íconos de Android a partir del SVG oficial. Uso: NODE_PATH=$(npm root -g) node marca/imagenes.js
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('..', import.meta.url).pathname;
const svg = readFileSync(raiz + 'marca/logo-blanco.svg', 'utf8');
const b = await chromium.launch(), pg = await b.newPage();
const dibuja = async (ruta, w, h, alto, fondo) => {
  mkdirSync(ruta.replace(/\/[^/]*$/, ''), { recursive: true });
  await pg.setViewportSize({ width: w, height: h });
  await pg.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;background:${fondo || 'transparent'}}svg{height:${alto}px}</style>${svg}`);
  await pg.screenshot({ path: ruta, omitBackground: !fondo });
};
await dibuja(raiz + 'web/estatico/logo-blanco.png', 262, 300, 300);
for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  await dibuja(`${raiz}android/res/mipmap-${d}/ic_frente.png`, 108 * k, 108 * k, 58 * k);          // adaptable: 108dp, zona segura 66dp
  await dibuja(`${raiz}android/res/mipmap-${d}/ic_app.png`, 48 * k, 48 * k, 40 * k, '#102247');      // Android 7
}
await b.close();
