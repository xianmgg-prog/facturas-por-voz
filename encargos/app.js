const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const eur = n => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const num = (n, d = 1) => n.toLocaleString('es-ES', { maximumFractionDigits: d });
const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fecha = s => s ? new Date(s + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }) : 'por confirmar';
const zona = id => ZONAS[id] ? ZONAS[id][0] : 'sin indicar';
const modoCliente = new URLSearchParams(location.search).has('cliente');
let seguido = null, enviada = '';
const CLAVE = 'fardel-encargos-3';

/* ---------- Datos ---------- */
function datosIniciales() {
  const hoy = new Date(), enc = []; let id = 1;
  const ant = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1), mes = ant.getMonth();
  for (let d = new Date(ant), k = 0; d.getMonth() === mes; d.setDate(d.getDate() + 1)) {
    if (d.getDay() === 0) continue;
    for (let n = 0; n < 3; n++, k++) {
      const c = CLIENTES[(k * 7 + n * 2 + d.getDate()) % 5 % (k % 3 ? 3 : 5)], zs = Object.keys(ZONAS).filter(z => z !== c.zona);
      enc.push({ id: id++, fecha: iso(d), cliente: c.id, tipo: c.tipo, de: c.zona, a: zs[(k * 5) % zs.length], dest: DESTINATARIOS[k % 10], hora: '', bultos: 1 + k % 3, precio: TARIFA[c.tipo], estado: 'entregado',
        prueba: k % 23 === 11 ? null : { quien: DESTINATARIOS[k % 10], hora: reloj(570 + n * 95 + k % 40) } });
    }
  }
  for (const [cliente, tipo, de, a, dest, hora, bultos] of HOY) enc.push({ id: id++, fecha: iso(hoy), cliente, tipo, de, a, dest, hora, bultos, precio: TARIFA[tipo], estado: 'pendiente' });
  return {
    dia: iso(hoy), sig: id, encargos: enc, reloj: 540, en: EMPRESA.base, facturado: {}, reclamaciones: reclamacionesIniciales(enc, iso(hoy)), borrador: null, lectura: null, gasto: null, facturas: facturasIniciales(iso(hoy)), gastos: gastosIniciales(iso(hoy)),
    mudanzas: [mudanzaReservada('m0', 'Brais Otero', masDias(iso(hoy), 12)), { id: 'm1', nombre: 'Sofía Barreiro', nueva: true, q: { ...mudanzaVacia(), cosas: { ...PISO_TIPO }, de: 'Rúa do Progreso, Ourense', a: 'A Valenzá, Barbadás', km: 5, pisoDe: 3, ascDe: true, pisoA: 2, ascA: false, montaje: true, fecha: iso(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 12)) } }],
    ahorro: { encargos: 25, dias: 22, minAntes: 3, minDespues: 1, cierreAntes: 8, cierreDespues: 1.5, papelesAntes: 5, papelesDespues: 1.5, mudanzas: 10, sinVisita: 50, minVisita: 60, kmDia: 60, menosKm: 15, euroKm: 0.26, hora: 15, cuota: 120 }
  };
}
function mudanzaReservada(id, nombre, dia) {
  while (cerrado(dia)) dia = masDias(dia, 1);
  return { id, nombre, q: { ...mudanzaVacia(), cosas: { ...PISO_TIPO }, de: 'O Couto, Ourense', a: 'A Ponte, Ourense', fecha: dia }, reserva: { furgon: 'f1', inicio: 8 } };
}
const mudanzaVacia = () => ({ cosas: {}, de: '', a: '', km: 5, pisoDe: 1, ascDe: true, pisoA: 1, ascA: true, montaje: false, fecha: '' });
let S;
try { S = JSON.parse(localStorage.getItem(CLAVE)); } catch { /* sin almacenamiento */ }
if (!S || S.dia !== iso(new Date())) S = datosIniciales();
// Ni el formulario del cliente ni el seguimiento guardan nada
const guardar = () => { if (modoCliente || seguido) return; try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch { /* la demo sigue en memoria */ } };

const deHoy = () => S.encargos.filter(e => e.fecha === S.dia);
const pendientes = () => deHoy().filter(e => e.estado !== 'entregado');
const cliente = e => CLIENTES.find(c => c.id === e.cliente)?.nombre || e.cliente;
const encargo = id => S.encargos.find(e => e.id === id);

let vista = 'apuntar', ordenada = true, mesVisto = null, mudanza = null, escuchando = null;
const sub = { reparto: 'ruta', mudanzas: 'presupuestos', dinero: 'cierre' };

/* ---------- Piezas ---------- */
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove('ver'), 3200); }
function abrir(html) { const h = $('#hoja'); h.innerHTML = `<button class="cerrar" data-ir="cerrar" aria-label="Cerrar">✕</button>${html}`; if (!h.open) h.showModal(); h.scrollTop = 0; }
const cerrar = () => $('#hoja').close();
const opciones = (lista, v, vacio) => (vacio ? `<option value="">${vacio}</option>` : '') + lista.map(([a, b]) => `<option value="${esc(a)}"${a === v ? ' selected' : ''}>${esc(b)}</option>`).join('');
const listaZonas = Object.entries(ZONAS).map(([k, z]) => [k, z[0]]);
async function copiar(t, dicho) { try { await navigator.clipboard.writeText(t); avisar(dicho); } catch { abrir(`<h2 id="hoja-titulo">Copia el texto</h2><textarea rows="10" readonly>${esc(t)}</textarea>`); $('#hoja textarea').select(); } }
const whatsapp = t => 'https://wa.me/?text=' + encodeURIComponent(t);

/* ---------- Apuntar ---------- */
function verApuntar() {
  const l = S.lectura, hoy = deHoy();
  return `<div class="dos"><section>
    <h1>Apuntar un encargo</h1>
    <p class="guia">Pega el mensaje del cliente o díctalo. La ficha se rellena sola y tú la confirmas.</p>
    <label class="solo-lector" for="msj">Mensaje del cliente</label>
    <textarea id="msj" rows="4" placeholder="Pega aquí el mensaje de WhatsApp">${esc(S.borrador || '')}</textarea>
    <div class="fila">
      <button class="principal" data-ir="leer">Rellenar la ficha</button>
      ${window.SpeechRecognition || window.webkitSpeechRecognition ? `<button class="segundo" data-ir="dictar" aria-pressed="${!!escuchando}">${escuchando ? 'Parar' : 'Dictar'}</button>` : ''}
    </div>
    <p class="ejemplos">Mensajes de ejemplo: ${MENSAJES.map((m, i) => `<button class="enlace" data-ir="ejemplo" data-v="${i}">${m[0]}</button>`).join(' ')}</p>
    ${l ? ficha(l) : ''}
  </section>
  <section><h2>Encargos de hoy</h2><ul class="lista">${hoy.slice().reverse().map(e => `<li>
      <div><strong>${esc(cliente(e))}</strong><span>${zona(e.de)} → ${zona(e.a)}${e.dest ? ', ' + esc(e.dest) : ''}</span></div>
      <div class="der">${e.hora ? `<b>${e.hora}</b>` : ''}<span class="estado ${e.estado}">${e.estado}</span></div>
      <div class="acciones"><button class="enlace" data-ir="seguimiento" data-id="${e.id}">Seguimiento</button>${e.estado === 'entregado' ? '' : `<button class="enlace" data-ir="incidencia" data-id="${e.id}">${e.incidencia ? INCIDENCIAS[e.incidencia.tipo][0] : 'Incidencia'}</button>`}${e.tipo === 'voluminoso' ? `<button class="enlace" data-ir="deca" data-id="${e.id}">Documento de transporte</button>` : ''}</div></li>`).join('')}</ul></section></div>`;
}
function ficha(l) {
  const falta = c => !l[c] ? ' class="falta"' : '';
  return `<form id="ficha" class="etiqueta">
    <h2>${l.mudanza ? 'Parece una mudanza' : 'Revisa la ficha'}</h2>
    ${l.mudanza ? '<p>Las mudanzas se presupuestan por inventario. <button type="button" class="enlace" data-ir="nueva-mudanza">Hacer el presupuesto</button></p>' : ''}
    <div class="campos">
      <label${!l.cliente && !l.nuevo ? ' class="falta"' : ''}>Cliente<select name="cliente">${opciones(CLIENTES.map(c => [c.id, c.nombre]), l.cliente, 'Cliente nuevo')}</select></label>
      <label${!l.cliente && !l.nuevo ? ' class="falta"' : ''} id="campo-nuevo"${l.cliente ? ' hidden' : ''}>Nombre del cliente nuevo<input name="nuevo" value="${esc(l.nuevo)}" autocomplete="off"></label>
      <label${falta('de')}>Recoger en<select name="de" required>${opciones(listaZonas, l.de, 'Elige zona')}</select></label>
      <label${falta('a')}>Entregar en<select name="a" required>${opciones(listaZonas, l.a, 'Elige zona')}</select></label>
      <label>A nombre de<input name="dest" value="${esc(l.dest)}" autocomplete="off"></label>
      <label>Entregar antes de<input type="time" name="hora" value="${l.hora}"></label>
      <label>Tipo<select name="tipo">${opciones(Object.entries(TIPOS), l.tipo)}</select></label>
      <label>Bultos<input type="number" name="bultos" min="1" max="99" value="${l.bultos}" required></label>
      <label>Precio, sin IVA<input type="number" name="precio" min="0" step="0.01" value="${TARIFA[l.tipo]}" required></label>
    </div>
    <p class="nota" id="deca"${l.tipo === 'voluminoso' ? '' : ' hidden'}>Este bulto puede no moverlo una sola persona. Comprueba si el porte necesita el documento digital de transporte (DeCA).</p>
    <div class="fila"><button class="principal">Guardar en el reparto</button><button type="button" class="segundo" data-ir="descartar">Descartar</button></div>
  </form>`;
}
function dictar() {
  if (escuchando) return escuchando.stop();
  const R = window.SpeechRecognition || window.webkitSpeechRecognition, r = new R();
  r.lang = 'es-ES'; r.interimResults = true;
  r.onresult = e => { S.borrador = [...e.results].map(x => x[0].transcript).join(' '); $('#msj') && ($('#msj').value = S.borrador); };
  r.onerror = e => avisar(e.error === 'not-allowed' ? 'El navegador no tiene permiso para usar el micrófono.' : 'No se ha podido escuchar. Prueba otra vez.');
  r.onend = () => { escuchando = null; if (S.borrador && vista === 'apuntar') leer(); else pintar(); };
  escuchando = r; r.start(); pintar();
}
function leer() {
  S.borrador = $('#msj') ? $('#msj').value.trim() : S.borrador;
  if (!S.borrador) { avisar('Pega o dicta un mensaje primero.'); return pintar(); }
  S.lectura = { ...leerMensaje(S.borrador), mudanza: /mudanza|mudar/.test(llano(S.borrador)) };
  pintar(); $('#ficha').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/* ---------- Reparto ---------- */
function ruta() {
  const p = paradasDe(pendientes().filter(e => !e.aparcado)), entrada = recorrer(p, S.reloj, S.en), orden = ordenar(p, S.reloj, S.en), mejor = recorrer(orden, S.reloj, S.en);
  return ordenada ? { paradas: orden, ...mejor, entrada, mejor } : { paradas: p, ...entrada, entrada, mejor };
}
const PX = (la, lo) => [(lo + 7.905) / 0.070 * 360, (42.3585 - la) / 0.0575 * 400];
const xy = z => PX(ZONAS[z][1], ZONAS[z][2]);
function mapa(r) {
  const usadas = new Map(); r.paradas.forEach((p, i) => usadas.set(p.zona, [...(usadas.get(p.zona) || []), i + 1]));
  const linea = [S.en, ...r.paradas.map(p => p.zona), EMPRESA.base].map(z => xy(z).map(Math.round).join(',')).join(' ');
  return `<svg class="mapa" viewBox="0 0 360 400" role="img" aria-label="Esquema del recorrido por las zonas de reparto">
    <polyline class="rio" points="${RIO.map(p => PX(...p).join(',')).join(' ')}"/><text class="rio-n" x="52" y="66">Miño</text>
    <polyline class="recorrido" points="${linea}"/>
    ${Object.keys(ZONAS).map(z => { const [x, y] = xy(z), n = usadas.get(z), izq = x > 255 || ['portugal', 'couto', 'habana'].includes(z);
      return `<g class="${n ? 'activa' : ''}"><circle cx="${x}" cy="${y}" r="${n ? 11 : 4}"/>${n ? `<text class="n" x="${x}" y="${y + 4}">${n[0]}</text>` : ''}<text class="z" x="${x + (izq ? -1 : 1) * (n ? 15 : 8)}" y="${y + 4}" text-anchor="${izq ? 'end' : 'start'}">${ZONAS[z][0].replace('Avenida', 'Av.').replace('Zona del hospital', 'Hospital').replace('Polígono de San Cibrao', 'Polígono')}</text></g>`; }).join('')}
  </svg>`;
}
function verReparto() {
  const pest = subtabs('reparto', sub.reparto, [['ruta', 'Ruta'], ['albaranes', 'Albaranes'], ['reclamaciones', 'Reclamaciones']]);
  return pest + { ruta: verRuta, albaranes: verAlbaranes, reclamaciones: verReclamaciones }[sub.reparto]();
}
function verRuta() {
  const r = ruta(), hechas = deHoy().filter(e => e.estado === 'entregado').length, total = deHoy().length;
  if (!r.paradas.length && apartados().length) return `<section><h1>Reparto de hoy</h1><p class="guia">La ruta está hecha. Quedan encargos apartados por una incidencia.</p>${verApartados()}</section>`;
  if (!r.paradas.length) return `<section><h1>Reparto de hoy</h1><p class="guia">Todo entregado: ${cuantos(hechas, 'encargo', 'encargos')}. Los próximos que apuntes aparecerán aquí ya ordenados.</p><button class="principal" data-ir="vista" data-v="dinero">Ver el cierre de mes</button></section>`;
  const menos = r.entrada.km - r.mejor.km;
  return `<div class="dos reparto"><section>
    <h1>Reparto de hoy</h1>
    <div class="marcador"><p><b>${num(r.km)} km</b><span>${ordenada ? (menos > 0.1 ? `${num(menos)} km menos que en orden de entrada` : 'El orden de entrada ya era bueno') : 'haciéndolos según entraron'}</span></p><p><b>${hechas} de ${total}</b><span>encargos entregados</span></p></div>
    <div class="cambio" role="group" aria-label="Orden de las paradas"><button data-ir="orden" data-v="1" aria-pressed="${ordenada}">Mejor orden</button><button data-ir="orden" data-v="" aria-pressed="${!ordenada}">Orden de entrada</button></div>
    ${mapa(r)}<p class="pie">Esquema con distancias aproximadas. La jornada de la demo empieza a las 9:00.</p>
  </section><section><h2>Paradas</h2><ol class="paradas">${r.paradas.map((p, i) => { const e = encargo(p.id), tarde = p.limite && r.horas[i] > minutos(p.limite);
    return `<li class="${i ? '' : 'ahora'}"><span class="orden">${i + 1}</span><div class="cuerpo">
      <p class="que">${p.que === 'recoger' ? 'Recoger' : 'Entregar'} <span>en ${zona(p.zona)}</span></p>
      <p class="det">${esc(cliente(e))}${p.que === 'entregar' && e.dest ? ', para ' + esc(e.dest) : ''}, ${cuantos(e.bultos, 'bulto', 'bultos')}</p>
      ${i ? '' : `<div class="fila"><button class="principal" data-ir="${p.que}" data-id="${e.id}">${p.que === 'recoger' ? 'Recogido' : 'Entregar y firmar'}</button>
        <a class="segundo" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(zona(p.zona) + ', Ourense')}">Cómo llegar</a>
        ${p.que === 'entregar' ? `<a class="segundo" target="_blank" rel="noopener" href="${esc(whatsapp(`Hola, somos ${EMPRESA.nombre}. Vamos de camino con tu entrega de ${cliente(e)}. Llegamos sobre las ${reloj(r.horas[i])}. ¿Hay alguien para recibirla? Puedes ver cómo va aquí: ${enlaceSeguimiento(e.id)}`))}">Avisar</a>` : ''}<button class="segundo" data-ir="incidencia" data-id="${e.id}">Incidencia</button></div>`}
    </div><div class="der"><b>${reloj(r.horas[i])}</b>${p.limite ? `<span class="${tarde ? 'tarde' : ''}">${tarde ? 'tarde, era a las' : 'antes de las'} ${p.limite}</span>` : ''}</div></li>`; }).join('')}</ol>${verApartados()}</section></div>`;
}
function hecha(id, que) {
  const r = ruta(), i = r.paradas.findIndex(p => p.id === id && p.que === que);
  S.reloj = r.horas[i] + 4; S.en = r.paradas[i].zona;
  encargo(id).estado = que === 'recoger' ? 'recogido' : 'entregado';
  return reloj(r.horas[i]);
}
function pedirFirma(id) {
  const e = encargo(id);
  abrir(`<h2 id="hoja-titulo">Entrega a ${esc(e.dest || 'quien recibe')}</h2><form id="firma" data-id="${id}">
    <label>Nombre de quien recibe<input name="quien" value="${esc(e.dest)}" required autocomplete="off"></label>
    <p class="rotulo">Firma con el dedo</p><canvas width="640" height="260" aria-label="Espacio para firmar"></canvas>
    <div class="fila"><button class="principal">Guardar entrega</button><button type="button" class="segundo" data-ir="borrar-firma">Borrar firma</button></div></form>`);
  const c = $('#hoja canvas'), x = c.getContext('2d'); x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#1D2A6B';
  const pos = ev => { const b = c.getBoundingClientRect(); return [(ev.clientX - b.left) * c.width / b.width, (ev.clientY - b.top) * c.height / b.height]; };
  c.onpointerdown = ev => { c.setPointerCapture(ev.pointerId); c.dataset.hay = '1'; x.beginPath(); x.moveTo(...pos(ev)); };
  c.onpointermove = ev => { if (c.hasPointerCapture(ev.pointerId)) { x.lineTo(...pos(ev)); x.stroke(); } };
}

/* ---------- Mudanzas ---------- */
function verMudanzas() {
  if (mudanza) return verMudanza();
  const base = enlace('?cliente'), pest = subtabs('mudanzas', sub.mudanzas, [['presupuestos', 'Presupuestos'], ['agenda', 'Agenda']]);
  if (sub.mudanzas === 'agenda') return `<section>${pest}${verAgenda()}</section>`;
  return `${pest}<div class="dos"><section><h1>Presupuestos de mudanza</h1>
    <p class="guia">El cliente marca sus muebles desde su móvil y el presupuesto sale calculado, sin ir a ver el piso.</p>
    <div class="fila"><button class="principal" data-ir="nueva-mudanza">Nuevo presupuesto</button><a class="segundo" href="?cliente" target="_blank">Ver lo que ve el cliente</a><button class="segundo" data-ir="copiar" data-v="${esc(base)}">Copiar enlace</button></div>
    <p class="pie">El cliente te devuelve la solicitud por WhatsApp. Al abrir su enlace, aparece aquí.</p></section>
    <section><h2>Solicitudes</h2><ul class="lista">${S.mudanzas.slice().reverse().map(m => { const p = presupuesto(m.q); return `<li><button class="tarjeta" data-ir="abrir-mudanza" data-id="${esc(m.id)}"><span><strong>${esc(m.nombre || 'Sin nombre')}</strong><span>${num(p.m3)} m³, ${esc(m.q.de || 'origen por indicar')} → ${esc(m.q.a || 'destino por indicar')}</span></span><span class="der"><b>${eur(p.total)}</b>${m.reserva ? '<span class="estado entregado">con día</span>' : m.nueva ? '<span class="estado pendiente">nueva</span>' : ''}</span></button></li>`; }).join('')}</ul></section></div>`;
}
function verMudanza() {
  const { q } = mudanza, sitio = (t, k) => `<fieldset><legend>${t}</legend>
      <label>Dirección<input name="${k.toLowerCase()}" value="${esc(q[k.toLowerCase()])}" autocomplete="off"></label>
      <div class="fila"><label class="corto">Piso<input type="number" min="0" max="30" name="piso${k}" value="${q['piso' + k]}"></label><label class="marca"><input type="checkbox" name="asc${k}"${q['asc' + k] ? ' checked' : ''}>Hay ascensor</label></div></fieldset>`;
  return `<form id="mudanza" class="dos"><section>
    ${modoCliente ? `<h1>Cuéntanos tu mudanza</h1><p class="guia">Marca lo que te llevas. Te enviaremos el presupuesto por escrito.</p>` : `<button type="button" class="enlace" data-ir="volver">Todas las solicitudes</button><h1>Mudanza</h1>`}
    <div class="campos"><label>Nombre<input name="nombre" value="${esc(mudanza.nombre)}" autocomplete="off"${modoCliente ? ' required' : ''}></label><label>Fecha<input type="date" name="fecha" value="${q.fecha}"></label></div>
    <div class="campos">${sitio('Desde', 'De')}${sitio('Hasta', 'A')}</div>
    <div class="campos"><label>Kilómetros entre los dos<input type="number" name="km" min="0" max="1500" value="${q.km}"></label><label class="marca"><input type="checkbox" name="montaje"${q.montaje ? ' checked' : ''}>Desmontar y montar muebles</label></div>
    <div class="cab"><h2>Qué se lleva</h2><button type="button" class="enlace" data-ir="piso-tipo">Rellenar un piso de 3 habitaciones</button></div>
    ${MUEBLES.map(([h, l]) => `<h3>${h}</h3><ul class="cosas">${l.map(([n]) => `<li><span>${n}</span><span class="cuenta"><button type="button" data-ir="menos" data-v="${n}" aria-label="Quitar ${n}">−</button><output>${q.cosas[n] || 0}</output><button type="button" data-ir="mas" data-v="${n}" aria-label="Añadir ${n}">+</button></span></li>`).join('')}</ul>`).join('')}
    </section><aside id="resumen">${resumen()}</aside></form>`;
}
function resumen() {
  const p = presupuesto(mudanza.q), max = TARIFA_MUDANZA.cubo * p.viajes;
  const van = `<div class="furgon" role="img" aria-label="${num(p.m3)} de ${max} metros cúbicos"><i style="width:${Math.min(100, p.m3 / max * 100)}%"></i></div><p><b>${num(p.m3)} m³</b> de ${max} m³${p.viajes > 1 ? `, ${p.viajes} viajes` : ', un viaje'}</p>`;
  if (modoCliente) return `${van}<button class="principal"${p.objetos ? '' : ' disabled'}>Preparar solicitud</button>`;
  if (!p.objetos) return `${van}<p class="guia">Añade muebles para ver el precio.</p>`;
  return `${van}<dl><div><dt>${p.equipo} personas, ${num(p.duracion)} horas</dt><dd>${eur(p.mano)}</dd></div><div><dt>Furgón</dt><dd>${eur(p.furgon)}</dd></div><div><dt>Desplazamiento</dt><dd>${eur(p.ruta)}</dd></div><div><dt>IVA, ${TARIFA_MUDANZA.iva} %</dt><dd>${eur(p.iva)}</dd></div><div class="total"><dt>Total</dt><dd>${eur(p.total)}</dd></div></dl><button type="button" class="principal" data-ir="ver-presupuesto">Ver presupuesto</button>${notaReserva(mudanza)}<div class="fila">${mudanza.reserva ? `<a class="segundo" target="_blank" rel="noopener" href="${esc(whatsapp(parte(mudanza)))}">Parte al equipo</a><button type="button" class="segundo" data-ir="liberar">Liberar el día</button>` : '<button type="button" class="segundo" data-ir="reservar">Aceptada, reservar</button>'}</div>`;
}
function documento() {
  const { q, nombre } = mudanza, p = presupuesto(q), acc = (n, a) => `piso ${n}, ${a ? 'con' : 'sin'} ascensor`;
  abrir(`<article class="papel"><h2 id="hoja-titulo">Presupuesto de mudanza</h2><p class="demo">Ejemplo con datos inventados, sin validez</p>
    <div class="campos"><p><b>${EMPRESA.nombre}</b><br>NIF ${EMPRESA.nif}<br>${EMPRESA.domicilio}</p><p><b>${esc(nombre || 'Cliente sin nombre')}</b><br>Mudanza: ${fecha(q.fecha)}<br>Presupuesto del ${fecha(S.dia)}</p></div>
    <p><b>Recogida:</b> ${esc(q.de || 'por indicar')}, ${acc(q.pisoDe, q.ascDe)}<br><b>Entrega:</b> ${esc(q.a || 'por indicar')}, ${acc(q.pisoA, q.ascA)}</p>
    <h3>Inventario, ${num(p.m3)} m³</h3><p>${Object.entries(q.cosas).map(([n, c]) => `${c} × ${n}`).join(', ')}.</p>
    <p>${q.montaje ? 'Incluye desmontar y montar los muebles.' : 'No incluye desmontar ni montar muebles.'} El embalaje de cajas corre a cargo del cliente.</p>
    <dl><div><dt>Equipo de ${p.equipo} personas, ${num(p.duracion)} horas estimadas</dt><dd>${eur(p.mano)}</dd></div><div><dt>Furgón</dt><dd>${eur(p.furgon)}</dd></div><div><dt>Desplazamiento</dt><dd>${eur(p.ruta)}</dd></div><div><dt>Base</dt><dd>${eur(p.base)}</dd></div><div><dt>IVA, ${TARIFA_MUDANZA.iva} %</dt><dd>${eur(p.iva)}</dd></div><div class="total"><dt>Total</dt><dd>${eur(p.total)}</dd></div></dl>
    <p>Seguro: aquí van la compañía y la cobertura de cada empresa. Los daños no visibles se pueden reclamar por escrito en los 7 días siguientes a la entrega.</p></article>
    <div class="fila no-papel"><button class="principal" data-ir="imprimir">Guardar en PDF</button><a class="segundo" target="_blank" rel="noopener" href="${esc(whatsapp(`Hola${nombre ? ', ' + nombre : ''}. Tu mudanza de ${num(p.m3)} m³ con ${p.equipo} personas sale en ${eur(p.total)}, IVA incluido. Te envío el presupuesto detallado. ${EMPRESA.nombre}`))}">Enviar por WhatsApp</a></div>`);
}

/* ---------- Cierre de mes ---------- */
function descargar(nombre, filas) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv(filas)], { type: 'text/csv' })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function meses() { return [...new Set(S.encargos.filter(e => e.estado === 'entregado').map(e => e.fecha.slice(0, 7)))].sort().reverse(); }
function nombreMes(m) { return new Date(m + '-15T12:00').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }); }
function grupos(m) {
  const g = new Map();
  for (const e of S.encargos) if (e.estado === 'entregado' && e.fecha.startsWith(m)) g.set(e.cliente, [...(g.get(e.cliente) || []), e]);
  return [...g].map(([id, l]) => ({ id, nombre: cliente(l[0]), l, sin: l.filter(e => !e.prueba), total: redondo(l.reduce((t, e) => t + e.precio, 0)), hecho: !!S.facturado[m + id] })).sort((a, b) => b.total - a.total);
}
function verDinero() {
  const pest = subtabs('dinero', sub.dinero, [['cierre', 'Cierre'], ['cobros', 'Cobros'], ['gastos', 'Gastos']]);
  return `${pest}${{ cierre: verCierre, cobros: () => `<section>${verCobros()}</section>`, gastos: verGastos }[sub.dinero]()}`;
}
function verCierre() {
  const ms = meses(), anterior = ms.find(m => m < S.dia.slice(0, 7)); mesVisto = ms.includes(mesVisto) ? mesVisto : anterior || ms[0];
  const g = grupos(mesVisto), sin = g.reduce((t, x) => t + x.sin.length, 0), listo = g.every(x => x.hecho);
  return `<section><div class="cab"><h1>Cierre de mes</h1><label class="corto"><span class="solo-lector">Mes</span><select id="mes">${opciones(ms.map(m => [m, nombreMes(m)]), mesVisto)}</select></label></div>
    <p class="guia">Cada entrega ya está sumada a su cliente. Revisa, descarga el detalle y pásalo a tu programa de facturas.</p>
    <div class="marcador"><p><b>${eur(g.reduce((t, x) => t + x.total, 0))}</b><span>sin IVA, ${cuantos(g.reduce((t, x) => t + x.l.length, 0), 'servicio', 'servicios')}</span></p><p><b>${sin}</b><span>${sin === 1 ? 'entrega sin firma, revísala' : 'entregas sin firma' + (sin ? ', revísalas' : '')}</span></p></div>
    <ul class="cierre">${g.map(x => `<li><details><summary><span><strong>${esc(x.nombre)}</strong><span>${cuantos(x.l.length, 'servicio', 'servicios')}${x.sin.length ? `, <em>${x.sin.length} sin firma</em>` : ''}</span></span><b>${eur(x.total)}</b></summary>
      <div class="tabla"><table><thead><tr><th>Día</th><th>Servicio</th><th>Recibe</th><th>Importe</th></tr></thead><tbody>${x.l.map(e => `<tr><td>${+e.fecha.slice(8)}</td><td>${TIPOS[e.tipo]}, ${zona(e.a)}</td><td>${e.prueba ? `${esc(e.prueba.quien)}, ${e.prueba.hora}${e.prueba.firma ? `<img src="${e.prueba.firma}" alt="Firma">` : ''}` : '<em>Falta la firma</em>'}</td><td>${eur(e.precio)}</td></tr>`).join('')}</tbody></table></div></details>
      <button class="segundo" data-ir="facturado" data-v="${esc(x.id)}" aria-pressed="${x.hecho}">${x.hecho ? 'Facturado ✓' : 'Marcar facturado'}</button></li>`).join('')}</ul>
    <div class="fila"><button class="principal" data-ir="csv">Descargar detalle para Excel</button></div>
    <p class="pie">${listo ? 'Mes cerrado. ' : ''}La demo prepara los datos, no emite facturas.</p></section>`;
}

/* ---------- Ahorro ---------- */
const CAMPOS = [
  ['Apuntar encargos', [['encargos', 'Encargos al día'], ['dias', 'Días de trabajo al mes'], ['minAntes', 'Minutos por encargo hoy'], ['minDespues', 'Minutos por encargo con la app']]],
  ['Cerrar el mes', [['cierreAntes', 'Horas hoy'], ['cierreDespues', 'Horas con la app']]],
  ['Gastos y cobros', [['papelesAntes', 'Horas al mes hoy'], ['papelesDespues', 'Horas al mes con la app']]],
  ['Presupuestar mudanzas', [['mudanzas', 'Presupuestos al mes'], ['minVisita', 'Minutos por visita, con el viaje'], ['sinVisita', 'Se resuelven sin visita (%)']]],
  ['Conducir', [['kmDia', 'Kilómetros al día'], ['menosKm', 'Kilómetros que se evitan (%)'], ['euroKm', 'Coste por kilómetro (€)']]],
  ['Dinero', [['hora', 'Coste de una hora de trabajo (€)'], ['cuota', 'Tu cuota mensual (€)']]]
];
function balance() {
  const a = ahorro(S.ahorro), neto = a.total - S.ahorro.cuota, max = Math.max(a.apuntar, a.cierre, a.papeles, a.visitas, 0.1);
  return `<p class="gordo">${num(a.horas, 0)} horas al mes</p><p>${eur(a.total)} al mes entre tiempo y kilómetros. ${neto >= 0 ? `Quedan ${eur(neto)} tras pagar la cuota.` : `Faltan ${eur(-neto)} para cubrir la cuota.`}</p>
    <ul class="barras">${[['Apuntar', a.apuntar], ['Cierre', a.cierre], ['Papeles', a.papeles], ['Visitas', a.visitas]].map(([n, v]) => `<li><span>${n}</span><i style="width:${v / max * 100}%"></i><b>${num(v)} h</b></li>`).join('')}</ul><p>Además, ${num(a.kmMes, 0)} km menos: ${eur(a.eurosKm)}.</p>`;
}
const verAhorro = () => `<form id="ahorro" class="dos"><section><h1>Cuánto se ahorra</h1><p class="guia">Pregunta estas cifras al cliente y cámbialas delante de él. Las que ves son supuestos de partida, no datos medidos.</p>
  ${CAMPOS.map(([t, l]) => `<fieldset><legend>${t}</legend><div class="campos">${l.map(([k, n]) => `<label>${n}<input type="number" min="0" step="any" inputmode="decimal" name="${k}" value="${S.ahorro[k]}"></label>`).join('')}</div></fieldset>`).join('')}
  <p class="pie">Los 0,26 € por kilómetro son la <a href="https://www.lamoncloa.gob.es/serviciosdeprensa/notasprensa/hacienda/paginas/2023/170723-hacienda-actualiza-compensacion-kilometraje.aspx" target="_blank" rel="noopener">referencia de Hacienda</a> para vehículo propio.</p>
  <button type="button" class="enlace" data-ir="reiniciar">Volver a empezar la demo</button></section><aside id="balance">${balance()}</aside></form>`;

// Lo facturado pasa a cobros; si se desmarca, se quita
function apuntarCobro(k, id) {
  S.facturas = S.facturas.filter(f => f.origen !== k);
  if (S.facturado[k]) S.facturas.push({ n: `F-${Math.max(100, ...S.facturas.map(f => +f.n.slice(2))) + 1}`, origen: k, cliente: id, vence: masDias(S.dia, 30), importe: redondo(grupos(mesVisto).find(g => g.id === id).total * 1.21), aviso: '', pagada: false });
}

/* ---------- Pantalla ---------- */
const VISTAS = { apuntar: ['Apuntar', verApuntar], reparto: ['Reparto', verReparto], mudanzas: ['Mudanzas', verMudanzas], dinero: ['Dinero', verDinero], ahorro: ['Ahorro', verAhorro] };
function pintar(arriba) {
  guardar();
  document.body.classList.toggle('suelta', modoCliente || !!seguido);
  if (seguido) { $('#cabecera').innerHTML = '<p><b>Fardel</b> <span>Recados y mudanzas. Empresa ficticia.</span></p>'; $('#pestanas').innerHTML = ''; $('#app').innerHTML = verSeguimiento(seguido); return; }
  $('#cabecera').innerHTML = `<p><b>Fardel</b> <span>${modoCliente ? 'Recados y mudanzas. Empresa ficticia.' : 'Demo con datos inventados'}</span></p>`;
  $('#pestanas').innerHTML = modoCliente ? '' : Object.entries(VISTAS).map(([k, [n]]) => `<button data-ir="vista" data-v="${k}"${k === vista ? ' aria-current="page"' : ''}>${n}</button>`).join('');
  $('#app').innerHTML = modoCliente ? (mudanza ? verMudanza() : '<section><h1>Tu solicitud está lista</h1><p class="guia">Solo falta mandársela a la empresa. El mensaje ya lleva tu lista.</p><div class="fila"><a class="principal" target="_blank" rel="noopener" href="' + esc(whatsapp(`Hola, os mando los datos de mi mudanza: ${enviada}`)) + '">Enviar por WhatsApp</a><button class="segundo" data-ir="copiar" data-v="' + esc(enviada) + '">Copiar enlace</button></div></section>') : VISTAS[vista][1]();
  document.body.dataset.vista = modoCliente ? 'cliente' : vista;
  if (arriba) { scrollTo(0, 0); $('#app').focus({ preventScroll: true }); }
}
function abrirMudanza(m) { mudanza = m; vista = 'mudanzas'; m.nueva = false; pintar(true); }

const HACER = {
  ...HACER_GESTION, ...HACER_ARCHIVO,
  cerrar, leer, dictar,
  vista: b => { $('#aviso').classList.remove('ver'); vista = b.dataset.v; mudanza = null; pintar(true); },
  ejemplo: b => { S.borrador = MENSAJES[b.dataset.v][1]; $('#msj').value = S.borrador; leer(); },
  descartar: () => { S.lectura = S.borrador = null; pintar(); },
  orden: b => { ordenada = !!b.dataset.v; pintar(); $(`[data-ir="orden"][data-v="${b.dataset.v}"]`).focus(); },
  recoger: b => { hecha(+b.dataset.id, 'recoger'); pintar(); avisar('Recogido. Siguiente parada.'); },
  entregar: b => pedirFirma(+b.dataset.id),
  'borrar-firma': () => { const c = $('#hoja canvas'); c.getContext('2d').clearRect(0, 0, c.width, c.height); delete c.dataset.hay; },
  'nueva-mudanza': () => { const m = { id: 'm' + Date.now(), nombre: '', q: mudanzaVacia() }; S.mudanzas.push(m); S.lectura = S.borrador = null; abrirMudanza(m); },
  'abrir-mudanza': b => abrirMudanza(S.mudanzas.find(m => m.id === b.dataset.id)),
  volver: () => { mudanza = null; pintar(true); },
  mas: b => contar(b, 1), menos: b => contar(b, -1),
  'piso-tipo': () => { mudanza.q.cosas = { ...PISO_TIPO }; pintar(); },
  'ver-presupuesto': documento, imprimir: () => print(),
  copiar: b => copiar(b.dataset.v, 'Enlace copiado.'),
  facturado: b => { const k = mesVisto + b.dataset.v; S.facturado[k] = !S.facturado[k]; apuntarCobro(k, b.dataset.v); b.setAttribute('aria-pressed', S.facturado[k]); b.textContent = S.facturado[k] ? 'Facturado ✓' : 'Marcar facturado'; guardar(); },
  csv: () => {
    const filas = [['Cliente', 'Fecha', 'Servicio', 'Recogida', 'Entrega', 'Recibe', 'Hora', 'Importe sin IVA'], ...grupos(mesVisto).flatMap(g => g.l.map(e => [g.nombre, e.fecha, TIPOS[e.tipo], zona(e.de), zona(e.a), e.prueba?.quien || 'SIN FIRMA', e.prueba?.hora || '', e.precio]))];
    descargar(`servicios-${mesVisto}.csv`, filas);
  },
  reiniciar: () => { S = datosIniciales(); vista = 'apuntar'; pintar(true); avisar('Demo reiniciada.'); }
};
function contar(b, n) {
  const c = mudanza.q.cosas, k = b.dataset.v, v = Math.min(200, (c[k] || 0) + n);
  if (v > 0) c[k] = v; else delete c[k];
  b.parentNode.querySelector('output').textContent = c[k] || 0; $('#resumen').innerHTML = resumen(); guardar();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) HACER[b.dataset.ir](b); else if (e.target === $('#hoja')) cerrar(); });
document.addEventListener('input', e => {
  const c = e.target, f = c.form?.id;
  if (c.id === 'msj') S.borrador = c.value;
  else if (c.id === 'mes') { mesVisto = c.value; pintar(); $('#mes').focus(); }
  else if (f === 'ahorro') { S.ahorro[c.name] = Math.max(0, +c.value || 0); $('#balance').innerHTML = balance(); guardar(); }
  else if (f === 'mudanza') {
    const v = c.type === 'checkbox' ? c.checked : c.type === 'number' ? Math.min(+c.max, Math.max(0, +c.value || 0)) : c.value;
    if (c.name === 'nombre') mudanza.nombre = v; else mudanza.q[c.name] = v;
    $('#resumen').innerHTML = resumen(); guardar();
  } else if (f === 'ficha') {
    if (c.name === 'cliente') { $('#campo-nuevo').hidden = !!c.value; const cl = CLIENTES.find(x => x.id === c.value); if (cl && !c.form.de.value) c.form.de.value = cl.zona; }
    if (c.name === 'tipo') { c.form.precio.value = TARIFA[c.value]; $('#deca').hidden = c.value !== 'voluminoso'; }
    c.closest('label').classList.toggle('falta', !c.value && ['cliente', 'nuevo', 'de', 'a'].includes(c.name) && c.name !== 'cliente');
  }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f));
  if (f.id === 'ficha') {
    const quien = d.cliente || d.nuevo.trim();
    if (!quien) { avisar('Falta el nombre del cliente.'); return f.nuevo.focus(); }
    if (d.de === d.a) { avisar('La recogida y la entrega son en la misma zona. Revísalo.'); return f.a.focus(); }
    S.encargos.push({ id: S.sig++, fecha: S.dia, cliente: quien, tipo: d.tipo, de: d.de, a: d.a, dest: d.dest.trim(), hora: d.hora, bultos: +d.bultos, precio: +d.precio, estado: 'pendiente' });
    S.lectura = S.borrador = null; vista = 'reparto'; ordenada = true; pintar(true); avisar('Guardado. El reparto se ha reordenado.');
  } else if (f.id === 'firma') {
    const c = $('canvas', f), id = +f.dataset.id;
    const mini = document.createElement('canvas'); mini.width = 160; mini.height = 65; mini.getContext('2d').drawImage(c, 0, 0, 160, 65);
    const hora = hecha(id, 'entregar');
    encargo(id).prueba = c.dataset.hay ? { quien: d.quien, hora, firma: mini.toDataURL() } : null;
    cerrar(); pintar(); avisar(c.dataset.hay ? 'Entrega guardada con firma.' : 'Guardada sin firma. Quedará marcada en el cierre.');
  } else if (f.id === 'gasto') guardarGasto(f);
  else if (f.id === 'deca') { encargo(+f.dataset.id).deca = d; guardar(); if (faltanDeca(d).length) { verDeca(+f.dataset.id); avisar('Faltan datos por rellenar.'); } else borradorDeca(+f.dataset.id); }
  else if (f.id === 'mudanza' && modoCliente) {
    enviada = enlace('#m=' + empaquetar(limpiarSolicitud(mudanza))); mudanza = null; pintar(true);
  }
});
// Con la demo abierta en dos pestañas, manda la última que guardó
addEventListener('storage', e => { if (e.key !== CLAVE || !e.newValue || modoCliente || seguido) return; S = JSON.parse(e.newValue); if (mudanza) mudanza = S.mudanzas.find(m => m.id === mudanza.id) || null; if (!$('#hoja').open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) pintar(); });

// Atajos para enseñar un apartado concreto: #reparto, #albaranes, #reclamaciones y #deca
function abrirAtajo() {
  const a = location.hash.slice(1); if (modoCliente || !['reparto', 'albaranes', 'reclamaciones', 'deca'].includes(a)) return false;
  vista = a === 'deca' ? 'apuntar' : 'reparto'; if (a !== 'deca') sub.reparto = a === 'reparto' ? 'ruta' : a;
  history.replaceState(null, '', location.pathname); pintar(true);
  const e = a === 'deca' && deHoy().find(x => x.tipo === 'voluminoso'); if (e) verDeca(e.id);
  return true;
}
function abrirEnlace() {
  if (abrirAtajo()) return true;
  const m = location.hash.match(/^#([sm])=([\w-]+)$/); if (!m || modoCliente) return false;
  const o = desempaquetar(m[2]);
  if (m[1] === 's') { seguido = limpiarSeguimiento(o); if (!seguido) avisar('El enlace está incompleto. Pide que te lo envíen otra vez.'); pintar(true); return true; }
  history.replaceState(null, '', location.pathname);
  const x = limpiarSolicitud(o); if (!x) { avisar('El enlace está incompleto. Pide que te lo envíen otra vez.'); return false; }
  const ya = S.mudanzas.find(y => y.id === x.id); if (!ya) S.mudanzas.push(x);
  abrirMudanza(ya || x); avisar(ya ? 'Esta solicitud ya estaba guardada.' : 'Solicitud recibida.'); return true;
}
addEventListener('hashchange', abrirEnlace);

if (modoCliente) mudanza = { id: 'c' + Date.now(), nombre: '', q: mudanzaVacia() };
if (!abrirEnlace()) pintar();
