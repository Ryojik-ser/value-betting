import { render } from 'preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { iniciar, useDatos } from './db.js';
import * as D from './dominio.js';
import { Avisos, aviso, Icono, ir, recuperarBorrador } from './comun.jsx';
import { Ajustes, AJUSTES, Inicio, Pendiente } from './inicio.jsx';
import { Animal, Forma, Ganado } from './ganado.jsx';
import { Anotar, TRABAJOS } from './anotar.jsx';
import { menu } from './catalogo.js';
import { PERSONALIZAR, Personalizar } from './personalizar.jsx';
import { Engorda, Entrega, Reporte, Reportes } from './reportes-ui.jsx';

const leer = () => {
  const [r, q = ''] = location.hash.replace(/^#\/?/, '').split('?'), [ruta = 'inicio', arg] = r.split('/');
  return { ruta: ruta || 'inicio', arg, p: Object.fromEntries(new URLSearchParams(q)), hash: location.hash };
};
const Pestaña = ({ x, en }) => <button aria-current={en === x.k ? 'page' : undefined} onClick={() => ir(x.k)}><Icono n={x.icono} />{D.nombreDeItem(x)}</button>;
const donde = {}; // hasta dónde ibas en cada lista, para volver al mismo lugar

const esRaiz = (r) => ['inicio', 'ganado', 'engorda', 'reportes', 'anotar'].includes(r) || menu().some((x) => x.k === r);

function App() {
  useDatos();
  const [u, setU] = useState(leer);
  useEffect(() => { const f = () => setU(leer()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useLayoutEffect(() => {
    scrollTo(0, donde[u.hash] || 0);
    const f = () => { donde[u.hash] = scrollY; };
    addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  }, [u.hash]);
  const { ruta, arg, p } = u, Trabajo = TRABAJOS[arg], Ajuste = AJUSTES[arg], Pers = PERSONALIZAR[arg];
  const v = { inicio: <Inicio />, ganado: <Ganado p={p} />, animal: <Animal id={arg} />, alta: <Forma />, editar: <Forma id={arg} />, pendiente: <Pendiente id={arg} />,
    anotar: Trabajo ? <Trabajo p={p} /> : <Anotar />, engorda: <Engorda />, reportes: <Reportes />, reporte: <Reporte id={arg} />, personalizar: Pers ? <Pers p={p} /> : <Personalizar />, ajustes: Ajuste ? <Ajuste /> : <Ajustes /> }[ruta] || <Inicio />;
  const m = menu(), aqui = arg ? ruta + '/' + arg : ruta, raiz = esRaiz(aqui), mitad = Math.ceil(m.length / 2);
  return <><div class={'pantalla' + (raiz ? ' con-nav' : '')} key={u.hash}>{v}</div>
    {raiz && <nav class="nav" aria-label="Secciones" style={{ gridTemplateColumns: `repeat(${m.length + 1}, 1fr)` }}>{m.slice(0, mitad).map((x) => <Pestaña x={x} en={aqui} />)}
      <button class="anotar" aria-current={ruta === 'anotar' ? 'page' : undefined} onClick={() => ir('anotar')}><svg viewBox="0 0 64 68" aria-hidden="true"><path fill-rule="evenodd" d="M25 1h14a6 6 0 0 1 6 6v6c0 4 2 5.500 6 6.500 8 1.500 12 4 12 11v28a8 8 0 0 1-8 8H9a8 8 0 0 1-8-8V30.500c0-7 4-9.500 12-11 4-1 6-2.500 6-6.500V7a6 6 0 0 1 6-6zm7 5.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9z" /><path class="cruz" d="M32 29v28M18 43h28" /></svg>Anotar</button>
      {m.slice(mitad).map((x) => <Pestaña x={x} en={aqui} />)}</nav>}
    <Entrega /><Avisos /></>;
}
history.scrollRestoration = 'manual';
window.recargar = iniciar; // la llama Android después de recuperar un respaldo
addEventListener('unhandledrejection', (e) => aviso('Algo falló: ' + (e.reason?.message || e.reason), true));
/** Botón atrás del teléfono: cierra el diálogo abierto, regresa una pantalla o sale desde Inicio. */
window.atras = () => {
  const velo = document.querySelector('.velo');
  if (velo) { const l = velo.querySelectorAll('.boton'); l[l.length - 1]?.click(); return ''; }
  const { ruta, arg } = leer();
  if (ruta === 'inicio') return 'salir';
  if (esRaiz(arg ? ruta + '/' + arg : ruta)) ir('inicio'); else history.back();
  return '';
};
iniciar();
recuperarBorrador();
render(<App />, document.getElementById('app'));
document.querySelector('.tarde').remove(); // aviso de index.html para WebView muy viejo: solo se queda si algo de arriba falló
