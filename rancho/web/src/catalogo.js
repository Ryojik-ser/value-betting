// Todo lo que el usuario puede ordenar, renombrar u ocultar. Aquí está como viene de fábrica; lo cambiado se guarda en config().pers
import * as D from './dominio.js';
import { config } from './db.js';
import { REPORTES } from './reportes.js';

const MENU = [
  { k: 'inicio', t: 'Inicio', icono: 'porton', fijo: true }, { k: 'ganado', t: 'Ganado', icono: 'vaca' }, { k: 'engorda', t: 'Engorda', icono: 'engorda' }, { k: 'reportes', t: 'Reportes', icono: 'libreta' },
  { k: 'ajustes/potreros', t: 'Potreros', icono: 'potrero', si: false }, { k: 'ajustes/botiquin', t: 'Botiquín', icono: 'frasco', si: false }, { k: 'ajustes', t: 'Mi rancho', icono: 'fierro', si: false },
];
const SECCIONES = [{ k: 'buscar', t: 'Buscar un arete' }, { k: 'atajos', t: 'Anotar rápido', si: false }, { k: 'pendientes', t: 'Por atender' }, { k: 'conteo', t: 'Cuántos hay' }, { k: 'potreros', t: 'Por potrero', si: false }];
const TRABAJOS = [
  { k: 'peso', t: 'Pesar', corto: 'Peso', icono: 'bascula', sub: 'Uno tras otro, en el corral' },
  { k: 'sanidad', t: 'Vacuna o medicina', corto: 'Medicina', icono: 'jeringa', sub: 'A uno o a todo un potrero' },
  { k: 'enfermo', t: 'Enfermo o herido', corto: 'Enfermo', icono: 'enferma', sub: 'Gusano, garrapata, mastitis…' },
  { k: 'parto', t: 'Parto', corto: 'Parto', icono: 'becerro', sub: 'Registra a la cría de una vez', sexo: 'H' },
  { k: 'repro', t: 'Reproducción', corto: 'Repro', icono: 'toro', sub: 'Celo, monta, palpación, destete', sexo: 'H' },
  { k: 'potrero', t: 'Cambio de potrero', corto: 'Mover', icono: 'potrero' },
  { k: 'salida', t: 'Salida', corto: 'Salida', icono: 'jaula', sub: 'Venta, carnicería, muerte o robo' },
  { k: 'alta', t: 'Animal nuevo', icono: 'areteMas' },
];
// donde: arriba = a la vista en Animal nuevo · mas = en «más datos» · no = no se usa
const CAMPOS = [
  { k: 'foto', t: 'Foto del animal', donde: 'arriba' }, { k: 'peso', t: 'Peso de hoy (kg)', donde: 'arriba' }, { k: 'potrero', t: 'Potrero', donde: 'arriba' }, { k: 'raza', t: 'Raza', donde: 'arriba' },
  { k: 'colorArete', t: 'Color del arete', donde: 'mas' }, { k: 'origen', t: '¿De dónde viene?', donde: 'mas' }, { k: 'nombre', t: 'Nombre', donde: 'mas' }, { k: 'color', t: 'Color y señas', donde: 'mas' },
  { k: 'siniiga', t: 'Arete SINIIGA', donde: 'mas' }, { k: 'pesoNacer', t: 'Peso al nacer (kg)', donde: 'mas' }, { k: 'categoria', t: 'Categoría', donde: 'mas' },
  { k: 'madre', t: 'Madre', donde: 'mas' }, { k: 'padre', t: 'Padre', donde: 'mas' }, { k: 'notas', t: 'Notas', donde: 'mas' },
];
export const BASES = { menu: MENU, inicio: SECCIONES, trabajos: TRABAJOS, campos: CAMPOS, reportes: Object.entries(REPORTES).map(([k, r]) => ({ k, t: r.titulo, sub: r.que })) };
export const todos = (que) => D.ordenar(BASES[que], config().pers[que]);
const a_la_vista = (que) => todos(que).filter((x) => x.si !== false);

export const menu = () => { const l = a_la_vista('menu').slice(0, 4); return l.some((x) => x.k === 'inicio') ? l : [MENU[0], ...l.slice(0, 3)]; };
export const secciones = () => a_la_vista('inicio');
export const trabajos = () => a_la_vista('trabajos');
export const trabajo = (k) => todos('trabajos').find((x) => x.k === k) || {};
export const corto = (x) => x.nombre || x.corto || x.t;
export const campos = (donde) => todos('campos').filter((x) => (donde ? x.donde === donde : x.donde !== 'no'));
export const propios = () => todos('campos').filter((x) => x.propio);
export const nomCampo = (k) => D.nombreDeItem(todos('campos').find((x) => x.k === k));
export const reportes = () => a_la_vista('reportes').filter((r) => r.k !== 'trabajos' || todos('trabajos').some((x) => x.propio));
export const lista = (k) => config().pers.listas[k] || { razas: D.RAZAS, enfermedades: D.ENFERMEDADES.filter((x) => x !== 'Otra'), clases: D.CLASES, unidades: D.UNIDADES, motivos: [] }[k];
/** Valor de un campo propio, listo para leerse. */
export const valorPropio = (a, c) => { const v = a.extra?.[c.k]; return v == null || v === '' ? '' : c.tipo === 'fecha' ? D.fechaCorta(v) : c.tipo === 'sino' ? (v ? 'Sí' : '') : String(v); };
