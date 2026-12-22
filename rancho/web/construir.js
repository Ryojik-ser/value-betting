// Arma web/salida/: lo mismo que va dentro del APK en assets/web.
import { build } from 'esbuild';
import { cpSync, readFileSync, rmSync } from 'node:fs';
const en = (p) => new URL(p, import.meta.url).pathname;
rmSync(en('salida'), { recursive: true, force: true });
await build({
  entryPoints: [en('src/main.jsx')], outdir: en('salida'), bundle: true, splitting: true, format: 'esm', minify: true, target: 'chrome80',
  jsx: 'automatic', jsxImportSource: 'preact', loader: { '.svg': 'text' }, legalComments: 'none',
  external: ['html2canvas', 'dompurify', 'canvg'], // extras de jsPDF que no se usan
  define: { __VERSION__: JSON.stringify(JSON.parse(readFileSync(en('../package.json'))).version) },
});
for (const f of ['index.html', 'estilo.css']) cpSync(en(f), en('salida/' + f));
cpSync(en('estatico'), en('salida'), { recursive: true });
cpSync(en('../marca/logo-blanco.svg'), en('salida/logo-blanco.svg'));
