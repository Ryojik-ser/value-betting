import { useState } from 'preact/hooks';
import * as D from './dominio.js';
import { activos, config, datos, eventosDe, guardar, nativo, nombreDe, nuevoId, urlFoto, useDatos } from './db.js';
import { Arete, aviso, Barra, buscar, Buscador, Campo, CampoPotrero, confirmar, Elegir, Fecha, Fichas, Foto, hacer, Icono, ir, Lista, num, Numero, Renglon, Sugerencias, Texto, UnAnimal, useForma, volver } from './comun.jsx';
import { entregar } from './reportes-ui.jsx';

// ── Lista ──────────────────────────────────────────────────────────
export function Ganado({ p }) {
  useDatos();
  const [q, setQ] = useState(''), [cat, setCat] = useState(p.cat || ''), [pot, setPot] = useState(p.potrero || '');
  const salidas = cat === 'salidas';
  const base = salidas ? [...datos.animales.values()].filter((a) => a.estado === 'baja') : activos();
  const cuenta = {}; for (const a of activos()) { const c = D.categoria(a, eventosDe(a.id)); cuenta[c] = (cuenta[c] || 0) + 1; }
  const pots = {}; for (const a of base) if (a.potrero) pots[a.potrero] = (pots[a.potrero] || 0) + 1;
  const l = buscar(base.filter((a) => (salidas || !cat || D.categoria(a, eventosDe(a.id)) === cat) && (!pot || a.potrero === pot)), q);
  return <>
    <header class="barra raiz"><h1>Ganado</h1><button class="icono" aria-label="Animal nuevo" onClick={() => ir('alta')}><Icono n="mas" /></button></header>
    <main>
      <Buscador q={q} pon={setQ} texto="Arete o nombre" autofocus={p.buscar ? true : undefined} />
      <div class="dos">
        <select aria-label="Categoría" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Todos ({activos().length})</option>
          {D.CATEGORIAS.filter((c) => cuenta[c]).map((c) => <option value={c}>{D.PLURAL[c]} ({cuenta[c]})</option>)}<option value="salidas">Ya salieron</option></select>
        <select aria-label="Potrero" value={pot} onChange={(e) => setPot(e.target.value)}><option value="">Potrero</option>{Object.keys(pots).sort().map((x) => <option value={x}>{x} ({pots[x]})</option>)}</select>
      </div>
      <Lista l={l} vacio={q ? `No hay ningún arete con «${q}».` : 'No hay animales aquí.'} render={(a) => <Renglon key={a.id} a={a} {...(salidas ? { sub: `${D.MOTIVOS[a.baja.motivo]} · ${D.fechaCorta(a.baja.fecha)}` } : seña(a))} />} />
    </main></>;
}
function seña(a) {
  const e = eventosDe(a.id);
  if (D.enfermedadActiva(e)) return { dato: <span class="rojo">Enfermo</span> };
  if (D.retiroHasta(e)) return { dato: <span class="rojo">En retiro</span> };
  if (a.sexo === 'H' && D.reproduccion(a, e, config().gestacion).estado === 'cargada') return { dato: 'Cargada' };
  const k = D.engorda(a, e).kg;
  return k ? { dato: `${k} kg` } : {};
}

// ── Ficha ──────────────────────────────────────────────────────────
export function Animal({ id }) {
  useDatos();
  const a = datos.animales.get(id);
  if (!a) return <><Barra titulo="Animal" /><main><p class="vacio">Este animal ya no está en el registro.</p></main></>;
  const evs = eventosDe(id), c = config(), cat = D.categoria(a, evs), g = D.engorda(a, evs, D.metaDe(cat, c.meta));
  const r = a.sexo === 'H' ? D.reproduccion(a, evs, c.gestacion) : null, ret = D.retiroHasta(evs), enf = D.enfermedadActiva(evs);
  const crias = [...datos.animales.values()].filter((x) => x.madreId === id || x.padreId === id);
  const pes = D.pesos(a, evs).reverse();
  const padre = (idp, txt, foto) => idp && datos.animales.has(idp)
    ? <button class="enlace" onClick={() => ir('animal/' + idp)}>{nombreDe(idp)}</button> : txt ? <>{txt}{foto && <img class="mini" src={urlFoto(foto)} alt={'Foto de ' + txt} />}</> : foto && <img class="mini" src={urlFoto(foto)} alt="Foto" />;
  const pares = [['Raza', a.raza], ['Color y señas', a.color], ['Nació', a.nac && D.fechaCorta(a.nac) + (a.nacAprox ? ' (aproximado)' : '')], ['Arete SINIIGA', a.siniiga], ['Potrero', a.potrero],
    ['Madre', padre(a.madreId, a.madre, a.fotoMadre)], ['Padre', padre(a.padreId, a.padre, a.fotoPadre)],
    ['Comprado', a.origen === 'comprado' && [D.fechaCorta(a.ingreso), a.vendedor, a.costo && '$' + a.costo.toLocaleString('es-MX')].filter(Boolean).join(' · ')],
    ['Partos', r?.partos], ['Días entre partos', r?.intervalo], ['Días abiertos', r?.diasAbiertos], ['Notas', a.notas]].filter((x) => x[1]);
  const borrarEv = async (e) => {
    if (!(await confirmar('¿Borrar este registro?', `${D.describir(e, nombreDe)}, ${D.fechaCorta(e.fecha)}.`, 'Borrar registro'))) return;
    hacer(() => guardar(['eventos', e.id, null]), 'Registro borrado');
  };
  const borrar = async () => {
    if (!(await confirmar(`¿Borrar el arete ${a.arete}?`, 'Se borra con todo su historial y no se puede recuperar. Si lo vendiste o murió, mejor anótalo como salida.', 'Borrar para siempre'))) return;
    if (hacer(() => guardar(['animales', id, null], ...evs.map((e) => ['eventos', e.id, null])), 'Animal borrado')) {
      [a.foto, a.fotoMadre, a.fotoPadre].filter(Boolean).forEach((f) => nativo.borrarFoto(f));
      volver();
    }
  };
  const regresar = () => hacer(() => { const { baja, ...x } = a; guardar(['animales', { ...x, estado: 'activo' }], ...evs.filter((e) => e.tipo === 'baja').map((e) => ['eventos', e.id, null])); }, 'Ya está de vuelta en el inventario');
  const curar = () => hacer(() => guardar(['eventos', { ...enf, alta: D.hoy() }]), 'Anotado como curado');
  return <>
    <Barra titulo={a.nombre || cat}><button class="icono" aria-label="Editar" onClick={() => ir('editar/' + id)}><Icono n="lapiz" /></button></Barra>
    <main class="ficha">
      <section class={'cara' + (a.foto ? ' con' : '')}>
        {a.foto && <img src={urlFoto(a.foto)} alt={'Foto del arete ' + a.arete} />}
        <Arete n={a.arete} />
        <div><b>{cat}</b><span>{D.edadTexto(a)}</span>{g.kg && <span>{g.kg} kg el {D.fechaCorta(g.fecha)}</span>}</div>
      </section>
      {a.estado === 'baja' && <div class="llamado"><Icono n="camion" /><div><b>{D.MOTIVOS[a.baja.motivo]}, {D.fechaCorta(a.baja.fecha)}</b>
        <p>{[a.baja.peso && a.baja.peso + ' kg vivo', a.baja.canal && a.baja.canal + ' kg en canal', a.baja.precio && '$' + a.baja.precio.toLocaleString('es-MX'), a.baja.comprador, a.baja.guia && 'Guía ' + a.baja.guia, a.baja.causa].filter(Boolean).join(' · ')}</p>
        <button class="boton hueco" onClick={regresar}>Regresar al inventario</button></div></div>}
      {enf && <div class="llamado"><Icono n="curita" /><div><b>{enf.diagnostico} desde el {D.fechaCorta(enf.fecha)}</b>{enf.nota && <p>{enf.nota}</p>}<button class="boton hueco" onClick={curar}>Ya se curó</button></div></div>}
      {ret && a.estado === 'activo' && <div class="llamado"><Icono n="alerta" /><div><b>En retiro hasta el {D.fechaCorta(ret)}</b><p>Su carne todavía trae medicina. No lo mandes a la carnicería antes.</p></div></div>}
      {r && r.estado !== 'vacia' && a.estado === 'activo' && <div class="llamado calmo"><Icono n="calendario" /><div><b>{r.estado === 'cargada' ? 'Cargada' : 'Servida, falta palpar'}</b>{r.fpp && <p>{r.estado === 'cargada' ? 'Pare' : 'Si pegó, pare'} cerca del {D.fechaCorta(r.fpp)}.</p>}</div></div>}
      {a.estado === 'activo' && <nav class={'acciones' + (r ? '' : ' cinco')} aria-label="Anotar">
        {[['peso', 'bascula', 'Peso'], ['sanidad', 'jeringa', 'Medicina'], ['enfermo', 'curita', 'Enfermo'], ...(r ? [['repro', 'genero', 'Repro'], ['parto', 'cria', 'Parto']] : []), ['potrero', 'cerca', 'Mover'], ['salida', 'camion', 'Salida']]
          .map(([k, i, t]) => <button onClick={() => ir(`anotar/${k}?a=${id}`)}><Icono n={i} />{t}</button>)}</nav>}
      <dl class="datos">{pares.map(([t, v]) => <><dt>{t}</dt><dd>{v}</dd></>)}</dl>
      {pes.length > 0 && <><h2>Pesos</h2>
        {g.gdp != null && <p>Gana <b>{g.gdp.toFixed(2)} kg por día</b>.{g.fechaMeta && ` Llega a ${c.meta} kg cerca del ${D.fechaCorta(g.fechaMeta)}.`}{g.listo && ` Ya pasó la meta de ${c.meta} kg.`}</p>}
        <table class="tabla"><tbody>{pes.slice(0, 12).map((x, i) => { const y = pes[i + 1], d = y && D.dias(y.fecha, x.fecha);
          return <tr><td>{D.fechaCorta(x.fecha)}</td><td><b>{x.kg} kg</b></td><td>{d > 0 ? `${((x.kg - y.kg) / d).toFixed(2)} kg/día` : ''}</td></tr>; })}</tbody></table></>}
      {crias.length > 0 && <><h2>Crías</h2><Lista l={crias} render={(x) => <Renglon key={x.id} a={x} />} /></>}
      <h2>Historial</h2>
      {evs.length ? <ul class="historial">{[...evs].reverse().map((e) => <li><time>{D.fechaCorta(e.fecha)}</time><span>{D.describir(e, nombreDe)}{e.nota && <small>{e.nota}</small>}</span>
        {e.tipo !== 'baja' && <button class="icono" aria-label={'Borrar: ' + D.describir(e, nombreDe)} onClick={() => borrarEv(e)}><Icono n="basura" /></button>}</li>)}</ul> : <p class="vacio">Sin registros todavía.</p>}
      <button class="boton" onClick={() => entregar('ficha', 'pdf', { a })}><Icono n="hoja" />Ficha en PDF</button>
      <button class="boton hueco" onClick={borrar}><Icono n="basura" />Borrar animal</button>
    </main></>;
}

// ── Alta y edición ─────────────────────────────────────────────────
export function Forma({ id }) {
  const viejo = id && datos.animales.get(id);
  const [v, pon, setV] = useForma(() => {
    if (!viejo) return { sexo: 'H', origen: 'inicial', ingreso: D.hoy(), comoEdad: 'aprox' };
    const s = { ...viejo, comoEdad: viejo.nac && !viejo.nacAprox ? 'fecha' : 'aprox' };
    if (viejo.nac && viejo.nacAprox) { const m = D.meses(viejo.nac, D.hoy()); s.anios = Math.floor(m / 12) || ''; s.mes = m % 12 || ''; s._a = s.anios; s._m = s.mes; }
    return s;
  });
  const [mas, setMas] = useState(!!viejo), [sub, setSub] = useState(null);
  const guardarlo = (otro) => {
    const arete = (v.arete || '').trim();
    if (!arete) return aviso('Falta el número de arete.', true);
    const rep = [...datos.animales.values()].find((a) => a.arete.toLowerCase() === arete.toLowerCase() && a.id !== id && a.estado === 'activo');
    if (rep) return aviso(`El arete ${arete} ya lo tiene otro animal.`, true);
    const doc = { ...(viejo || { id: nuevoId(), estado: 'activo', creado: Date.now() }) };
    for (const k of ['sexo', 'origen', 'categoria', 'madreId', 'padreId', 'foto', 'fotoMadre', 'fotoPadre']) doc[k] = v[k] || null;
    for (const k of ['nombre', 'raza', 'color', 'potrero', 'siniiga', 'madre', 'padre', 'notas', 'vendedor']) doc[k] = (v[k] || '').trim();
    doc.arete = arete; doc.castrado = v.sexo === 'M' && !!v.castrado;
    doc.pesoNacer = num(v.pesoNacer); doc.costo = num(v.costo); doc.ingreso = v.origen === 'comprado' ? v.ingreso || D.hoy() : null;
    if (v.comoEdad === 'fecha') { if (v.nac > D.hoy()) return aviso('La fecha de nacimiento no puede ser futura.', true); doc.nac = v.nac || null; doc.nacAprox = false; }
    else if (!viejo || v.anios !== v._a || v.mes !== v._m || !viejo.nacAprox) {
      const m = (num(v.anios) || 0) * 12 + (num(v.mes) || 0);
      doc.nac = m ? D.restarMeses(D.hoy(), Math.round(m)) : null; doc.nacAprox = !!m;
    }
    const cambios = [['animales', doc]], kg = num(v.peso);
    if (!viejo && kg) cambios.push(['eventos', { id: nuevoId(), animalId: doc.id, tipo: 'peso', fecha: D.hoy(), kg, creado: Date.now() }]);
    if (!hacer(() => guardar(...cambios), viejo ? 'Cambios guardados' : `Arete ${arete} registrado`)) return;
    if (!otro) return viejo ? volver() : ir('animal/' + doc.id, true);
    setV({ sexo: v.sexo, origen: v.origen, ingreso: v.ingreso, comoEdad: v.comoEdad, raza: v.raza, potrero: v.potrero, vendedor: v.vendedor, castrado: v.castrado });
    scrollTo(0, 0); document.getElementById('arete').focus();
  };
  if (sub) return <><header class="barra"><button class="icono" aria-label="Regresar" onClick={() => setSub(null)}><Icono n="atras" /></button><h1>{sub === 'madreId' ? 'Elegir madre' : 'Elegir padre'}</h1></header>
    <main><UnAnimal t="Búscalo por arete" filtro={(a) => a.id !== id && a.sexo === (sub === 'madreId' ? 'H' : 'M')} pon={(x) => { pon(sub, x); setSub(null); }} /></main></>;
  const progenitor = (k, kid, kf, t) => <div class="progenitor">
    {v[kid] ? <div class="campo"><span>{t}</span><div class="dos"><button type="button" class="boton hueco" onClick={() => setSub(kid)}>Arete {nombreDe(v[kid])}</button><button type="button" class="boton hueco" onClick={() => pon(kid, null)}>Quitar</button></div></div>
      : <><Campo t={t}><Texto {...{ v, pon, k }} placeholder="Arete o nombre" /></Campo><button type="button" class="boton hueco" onClick={() => setSub(kid)}><Icono n="lupa" />Buscar en mi ganado</button><Foto t={'Foto de ' + (k === 'madre' ? 'la madre' : 'el padre')} id={v[kf]} pon={(x) => pon(kf, x)} /></>}</div>;
  return <>
    <Barra titulo={viejo ? 'Editar ' + viejo.arete : 'Animal nuevo'} />
    <main><form onSubmit={(e) => { e.preventDefault(); guardarlo(false); }}>
      <Campo t="Número de arete"><Texto {...{ v, pon, k: 'arete' }} id="arete" class="grande" inputmode="text" placeholder="1042" /></Campo>
      <Fichas {...{ v, pon, k: 'sexo' }} t="Sexo" ops={[['H', 'Hembra'], ['M', 'Macho']]} />
      {v.sexo === 'M' && <label class="palomear"><input type="checkbox" checked={!!v.castrado} onChange={(e) => pon('castrado', e.target.checked)} />Está castrado</label>}
      <Fichas {...{ v, pon, k: 'comoEdad' }} t="Edad" ops={[['aprox', 'Más o menos'], ['fecha', 'Sé la fecha']]} />
      {v.comoEdad === 'fecha' ? <Campo t="Fecha de nacimiento"><Fecha {...{ v, pon, k: 'nac' }} /></Campo>
        : <div class="dos"><Campo t="Años"><Numero {...{ v, pon, k: 'anios' }} placeholder="3" /></Campo><Campo t="Meses"><Numero {...{ v, pon, k: 'mes' }} placeholder="6" /></Campo></div>}
      {!viejo && <Campo t="Peso de hoy (kg)"><Numero {...{ v, pon, k: 'peso' }} placeholder="Si lo pesaste" /></Campo>}
      <CampoPotrero {...{ v, pon, k: 'potrero' }} />
      <Campo t="Raza"><Texto {...{ v, pon, k: 'raza' }} list="razas" placeholder="Suizo x Cebú" /><Sugerencias id="razas" l={D.RAZAS} /></Campo>
      <Foto t="Foto del animal" id={v.foto} pon={(x) => pon('foto', x)} />
      {!mas && <button type="button" class="boton hueco" onClick={() => setMas(true)}><Icono n="mas" />Nombre, padres, compra y más datos</button>}
      {mas && <>
        <Fichas {...{ v, pon, k: 'origen' }} t="¿De dónde viene?" ops={[['inicial', 'Ya estaba'], ['nacido', 'Nació aquí'], ['comprado', 'Comprado']]} />
        {v.origen === 'comprado' && <><div class="dos"><Campo t="Fecha de compra"><Fecha {...{ v, pon, k: 'ingreso' }} /></Campo><Campo t="Costo $"><Numero {...{ v, pon, k: 'costo' }} /></Campo></div><Campo t="Se lo compré a"><Texto {...{ v, pon, k: 'vendedor' }} /></Campo></>}
        <Campo t="Nombre"><Texto {...{ v, pon, k: 'nombre' }} placeholder="Paloma" /></Campo>
        <Campo t="Color y señas"><Texto {...{ v, pon, k: 'color' }} placeholder="Barcina, cuerno izquierdo gacho" /></Campo>
        <Campo t="Arete SINIIGA" ayuda="Si es distinto al número que usas en el rancho."><Texto {...{ v, pon, k: 'siniiga' }} /></Campo>
        <Campo t="Peso al nacer (kg)"><Numero {...{ v, pon, k: 'pesoNacer' }} placeholder="35" /></Campo>
        <Campo t="Categoría" ayuda="La app la saca del sexo y la edad. Cámbiala solo si no coincide."><Elegir {...{ v, pon, k: 'categoria' }} vacio="Automática" ops={D.CATEGORIAS} /></Campo>
        {progenitor('madre', 'madreId', 'fotoMadre', 'Madre')}{progenitor('padre', 'padreId', 'fotoPadre', 'Padre')}
        <Campo t="Notas"><textarea rows="3" value={v.notas || ''} onInput={(e) => pon('notas', e.target.value)} /></Campo></>}
      <div class="pie"><button class="boton" type="submit">Guardar</button>{!viejo && <button class="boton hueco" type="button" onClick={() => guardarlo(true)}>Guardar y registrar otro</button>}</div>
    </form></main></>;
}
