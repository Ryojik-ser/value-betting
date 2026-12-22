// Corre JavaScript dentro de la app instalada (versión DEPURAR=1). Uso: node pruebas/cdp.js 'expresión'
import { execFileSync } from 'node:child_process';
const ADB = process.env.ADB || 'adb', adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8' }).trim();
const pid = adb('shell', 'pidof', 'mx.santamartha.rancho');
adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
const [p] = await (await fetch('http://127.0.0.1:9333/json')).json(), ws = new WebSocket(p.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(async()=>{${process.argv[2]}})()`, awaitPromise: true, returnByValue: true, userGesture: true } }));
const r = await new Promise((ok) => (ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === 1) ok(d.result); }));
console.log(r.exceptionDetails ? 'ERROR ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) : typeof r.result.value === 'string' ? r.result.value : JSON.stringify(r.result.value));
ws.close();
