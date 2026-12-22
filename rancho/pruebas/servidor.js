// Sirve web/salida en http://localhost:8123 para probar en un navegador de escritorio.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
export const servir = (puerto = 8123) => new Promise((ok) => {
  const s = createServer(async (q, r) => {
    const p = new URL(q.url, 'http://x').pathname;
    try { const d = await readFile(new URL('../web/salida' + (p === '/' ? '/index.html' : p), import.meta.url)); r.writeHead(200, { 'content-type': T[extname(p) || '.html'] || 'application/octet-stream' }).end(d); }
    catch { r.writeHead(404).end(); }
  }).listen(puerto, () => ok(s));
});
if (process.argv[1]?.endsWith('servidor.js')) { await servir(); console.log('http://localhost:8123'); }
