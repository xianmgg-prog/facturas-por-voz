// Cobros, gastos, agenda, enlaces y documento de transporte. Usa las piezas de app.js.
const subtabs = (vistaActual, actual, items) => `<div class="cambio" role="group" aria-label="Apartados">${items.map(([k, n]) => `<button data-ir="sub" data-v="${vistaActual}:${k}" aria-pressed="${k === actual}">${n}</button>`).join('')}</div>`;
const horaDe = h => reloj(Math.round(h * 60));
const enlace = parte => (location.origin === 'null' ? '' : location.href.split(/[?#]/)[0]) + parte;
const furgon = id => FLOTA.find(f => f.id === id)?.nombre || '';

/* ---------- Datos de partida ---------- */
const facturasIniciales = hoy => FACTURAS.map(([c, dias, importe, aviso], i) => ({ n: `F-${101 + i}`, cliente: c, vence: masDias(hoy, -dias), importe, aviso: aviso === null ? '' : masDias(hoy, -aviso), pagada: false }));
const gastosIniciales = hoy => TIQUES.map(([d, proveedor, cat, f, total, nif], i) => ({ id: i + 1, fecha: masDias(hoy, -d), proveedor, cat, furgon: f, total, nif }));

/* ---------- Cobros ---------- */
function verCobros() {
  const l = S.facturas.filter(f => !f.pagada).sort((a, b) => a.vence < b.vence ? -1 : 1), tarde = l.filter(f => f.vence < S.dia), suma = x => redondo(x.reduce((t, f) => t + f.importe, 0));
  return `<h1>Cobros</h1><p class="guia">Lo que falta por cobrar, con el recordatorio ya escrito. El tono sube con el retraso y tú decides si se envía.</p>
    <div class="marcador"><p><b>${eur(suma(tarde))}</b><span>vencidos, ${cuantos(tarde.length, 'factura', 'facturas')}</span></p><p><b>${eur(suma(l))}</b><span>pendientes en total</span></p></div>
    <ul class="cierre">${l.map(f => { const d = diasEntre(f.vence, S.dia); return `<li><div class="crece"><strong>${esc(cliente(f))}</strong><span class="det">${esc(f.n)}, ${d > 0 ? `<em>venció hace ${cuantos(d, 'día', 'días')}</em>` : d ? `vence en ${cuantos(-d, 'día', 'días')}` : 'vence hoy'}${f.aviso ? `. Último aviso: ${fecha(f.aviso)}` : ''}</span></div><b class="importe">${eur(f.importe)}</b>
      <div class="fila"><button class="segundo" data-ir="recordar" data-id="${esc(f.n)}">Recordar</button><button class="segundo" data-ir="cobrada" data-id="${esc(f.n)}">Cobrada</button></div></li>`; }).join('') || '<li>No queda nada por cobrar.</li>'}</ul>
    <p class="pie">Al marcar un cliente como facturado en el cierre, su importe con IVA aparece aquí con vencimiento a 30 días.</p>`;
}
function recordar(n) {
  const f = S.facturas.find(x => x.n === n);
  abrir(`<h2 id="hoja-titulo">Recordatorio a ${esc(cliente(f))}</h2><label>Mensaje<textarea id="texto-aviso" rows="7">${esc(recordatorio(f, cliente(f), S.dia, eur, fecha))}</textarea></label>
    <div class="fila"><button class="principal" data-ir="enviar-aviso" data-v="wa" data-id="${esc(n)}">Abrir WhatsApp</button><button class="segundo" data-ir="enviar-aviso" data-v="correo" data-id="${esc(n)}">Abrir correo</button></div><p class="pie">Eliges tú el destinatario y pulsas enviar. La app no envía nada sola.</p>`);
}

/* ---------- Gastos ---------- */
function verGastos() {
  const g = S.gasto, l = S.gastos.slice().sort((a, b) => a.fecha < b.fecha ? 1 : -1), total = redondo(l.reduce((t, x) => t + x.total, 0)), sin = l.filter(x => !x.nif).length;
  const por = [...FLOTA.map(f => [f.nombre, l.filter(x => x.furgon === f.id)]), ['General', l.filter(x => !x.furgon)]].map(([n, x]) => [n, redondo(x.reduce((t, y) => t + y.total, 0))]), max = Math.max(...por.map(x => x[1]), 1);
  return `<div class="dos"><section><h1>Gastos</h1><p class="guia">Apunta el tique al momento, con una frase y una foto. A fin de mes la gestoría recibe la lista ordenada.</p>
    <label class="solo-lector" for="frase">Gasto</label><textarea id="frase" rows="2" placeholder="Gasoil en Gasolinera Ponte, 62,40 euros, furgón 1"></textarea>
    <div class="fila"><button class="principal" data-ir="leer-gasto">Rellenar el gasto</button></div>
    <p class="ejemplos">Ejemplos: ${['Gasoil', 'Taller', 'Aparcamiento'].map((n, i) => `<button class="enlace" data-ir="ejemplo-gasto" data-v="${i}">${n}</button>`).join(' ')}</p>
    ${g ? `<form id="gasto" class="etiqueta"><h2>Revisa el gasto</h2><div class="campos">
      <label${g.total ? '' : ' class="falta"'}>Total con IVA<input type="number" name="total" min="0.01" step="0.01" value="${g.total}" required></label>
      <label${g.proveedor ? '' : ' class="falta"'}>Proveedor<input name="proveedor" value="${esc(g.proveedor)}" required autocomplete="off"></label>
      <label>Tipo<select name="cat">${opciones(Object.entries(GASTOS), g.cat)}</select></label>
      <label>Vehículo<select name="furgon">${opciones(FLOTA.map(f => [f.id, f.nombre]), g.furgon, 'Ninguno')}</select></label>
      <label>Fecha<input type="date" name="fecha" value="${S.dia}" max="${S.dia}" required></label>
      <label>Foto del tique<input type="file" name="foto" accept="image/*"></label></div>
      <label class="marca"><input type="checkbox" name="nif"${g.nif ? ' checked' : ''}>Es factura, con el NIF de la empresa</label>
      <div class="fila"><button class="principal">Guardar gasto</button><button type="button" class="segundo" data-ir="descartar-gasto">Descartar</button></div></form>` : ''}
    </section><section><h2>Últimos gastos</h2><div class="marcador"><p><b>${eur(total)}</b><span>${cuantos(l.length, 'gasto', 'gastos')}</span></p><p><b>${sin}</b><span>sin factura con NIF</span></p></div>
    <ul class="barras euros">${por.map(([n, v]) => `<li><span>${n}</span><i style="width:${v / max * 100}%"></i><b>${eur(v)}</b></li>`).join('')}</ul>
    <ul class="lista">${l.map(x => `<li><div><strong>${esc(x.proveedor)}</strong><span>${fecha(x.fecha)}, ${GASTOS[x.cat].toLowerCase()}${x.furgon ? ', ' + furgon(x.furgon).toLowerCase() : ''}</span>${x.nif ? '' : '<span><em>Pide factura para poder deducir el IVA</em></span>'}</div><div class="der"><b>${eur(x.total)}</b>${x.foto ? `<img src="${x.foto}" alt="Foto del tique">` : ''}</div></li>`).join('')}</ul>
    <div class="fila"><button class="principal" data-ir="csv-gastos">Descargar para la gestoría</button></div><p class="pie">La base se calcula con un IVA del 21 %. La gestoría decide qué se puede deducir.</p></section></div>`;
}
async function encoger(archivo) {
  if (!archivo || !archivo.size) return '';
  try { const b = await createImageBitmap(archivo), k = Math.min(1, 480 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.6); }
  catch { avisar('Esa foto no se puede leer. El gasto se guarda sin ella.'); return ''; }
}
async function guardarGasto(f) {
  const d = Object.fromEntries(new FormData(f)), g = { id: Date.now(), fecha: d.fecha, proveedor: d.proveedor.trim(), cat: d.cat, furgon: d.furgon, total: +d.total, nif: !!d.nif };
  if (repetido(g, S.gastos) && f.dataset.visto !== '1') { f.dataset.visto = '1'; return avisar('Ya hay un gasto igual ese día. Pulsa otra vez si es otro distinto.'); }
  g.foto = await encoger(d.foto); S.gastos.push(g); S.gasto = null; pintar(); avisar('Gasto guardado.');
}

/* ---------- Agenda ---------- */
function verAgenda() {
  const con = S.mudanzas.filter(m => m.reserva), sin = S.mudanzas.filter(m => !m.reserva), dias = [...new Set([...Array(14).keys()].map(i => masDias(S.dia, i)).concat(con.map(m => m.q.fecha).filter(d => d >= S.dia)))].sort();
  return `<div class="cab"><h1>Agenda de mudanzas</h1></div><p class="guia">Cada mudanza aceptada reserva furgón y equipo. Hay ${PLANTILLA} personas y ${FLOTA.length} furgones para repartir.</p>
    <table class="agenda"><thead><tr><th>Día</th>${FLOTA.map(f => `<th>${f.nombre}</th>`).join('')}</tr></thead><tbody>${dias.map(d => { const rs = reservas(con, d), mal = choques(con, d), dd = new Date(d + 'T12:00');
      return `<tr${cerrado(d) ? ' class="cerrado"' : ''}><th scope="row">${dd.toLocaleDateString('es-ES', { weekday: 'short' })} <b>${dd.getDate()}</b></th>${FLOTA.map(f => `<td>${rs.filter(r => r.furgon === f.id).sort((a, b) => a.de - b.de).map(r => `<button class="${mal.has(r.m.id) ? 'mal' : ''}" data-ir="abrir-mudanza" data-id="${esc(r.m.id)}"><strong>${esc(r.m.nombre || 'Sin nombre')}</strong><span>${horaDe(r.de)} a ${horaDe(r.a)}, ${r.gente} personas</span>${mal.has(r.m.id) ? '<span>Choca con otra</span>' : ''}</button>`).join('')}</td>`).join('')}</tr>`; }).join('')}</tbody></table>
    <p class="pie">${sin.length ? `${cuantos(sin.length, 'presupuesto', 'presupuestos')} sin reservar. Ábrelos en «Presupuestos» para darles día.` : 'Todas las mudanzas tienen día.'}</p>`;
}
const notaReserva = m => !m.reserva ? '' : `<p class="nota">Reservada: ${fecha(m.q.fecha)} a las ${horaDe(m.reserva.inicio)}, ${furgon(m.reserva.furgon).toLowerCase()}.${choques(S.mudanzas, m.q.fecha).has(m.id) ? ' <em>Choca con otra mudanza.</em>' : ''}</p>`;
function reservar() {
  const m = mudanza, manana = masDias(S.dia, 1), pedida = m.q.fecha && m.q.fecha > S.dia ? m.q.fecha : '';
  const h = pedida && hueco(S.mudanzas, m, pedida), otro = h ? null : primerHueco(S.mudanzas, m, pedida || manana);
  if (h) { m.reserva = h; pintar(); return avisar(`Reservada el ${fecha(pedida)} a las ${horaDe(h.inicio)}.`); }
  if (!otro) return avisar('No hay hueco en los próximos 90 días.');
  const texto = `Hola${m.nombre ? ', ' + m.nombre : ''}. ${pedida ? `El ${fecha(pedida)} no podemos hacer tu mudanza. ` : ''}Podemos hacerla el ${fecha(otro.fecha)} a las ${horaDe(otro.inicio)}. ¿Te viene bien? ${EMPRESA.nombre}`;
  abrir(`<h2 id="hoja-titulo">${pedida ? `El ${fecha(pedida)} no hay hueco` : 'Falta elegir día'}</h2><p>El primer día libre para este equipo es el <b>${fecha(otro.fecha)} a las ${horaDe(otro.inicio)}</b>, con el ${furgon(otro.furgon).toLowerCase()}.</p>
    <div class="fila"><button class="principal" data-ir="reservar-en" data-v="${otro.fecha}">Reservar ese día</button><a class="segundo" target="_blank" rel="noopener" href="${esc(whatsapp(texto))}">Preguntar al cliente</a></div>`);
}
const parte = m => { const p = presupuesto(m.q); return `Mudanza de ${m.nombre || 'cliente'}, ${fecha(m.q.fecha)} a las ${horaDe(m.reserva.inicio)}. ${furgon(m.reserva.furgon)}, ${p.equipo} personas, ${num(p.duracion)} horas.\nRecogida: ${m.q.de || 'por indicar'}, piso ${m.q.pisoDe}, ${m.q.ascDe ? 'con' : 'sin'} ascensor.\nEntrega: ${m.q.a || 'por indicar'}, piso ${m.q.pisoA}, ${m.q.ascA ? 'con' : 'sin'} ascensor.\n${Object.entries(m.q.cosas).map(([n, c]) => `${c} × ${n}`).join('\n')}${m.q.montaje ? '\nHay que desmontar y montar.' : ''}`; };

/* ---------- Enlace de seguimiento ---------- */
function enlaceSeguimiento(id) {
  const e = encargo(id), r = ruta(), i = r.paradas.findIndex(p => p.id === id && p.que === 'entregar');
  return enlace('#s=' + empaquetar({ e: e.estado, c: cliente(e), z: e.a, h: e.estado === 'entregado' ? e.prueba?.hora || '' : i < 0 ? '' : reloj(r.horas[i]), t: reloj(S.reloj), i: e.estado === 'entregado' ? '' : e.incidencia?.tipo || '' }));
}
function compartirSeguimiento(id) {
  const url = enlaceSeguimiento(id), e = encargo(id);
  abrir(`<h2 id="hoja-titulo">Seguimiento de la entrega</h2><p>Quien recibe abre el enlace y ve por dónde va, sin llamar por teléfono.</p>
    <div class="fila"><a class="principal" target="_blank" rel="noopener" href="${esc(whatsapp(`Hola${e.dest ? ', ' + e.dest : ''}. Aquí puedes ver cómo va tu entrega de ${cliente(e)}: ${url}`))}">Enviar por WhatsApp</a><button class="segundo" data-ir="copiar" data-v="${esc(url)}">Copiar enlace</button><a class="segundo" target="_blank" href="${esc(url)}">Verlo</a></div>
    <p class="pie">En la demo, el enlace enseña la situación de este momento. Con un cliente real se actualizaría solo.</p>`);
}
function verSeguimiento(s) {
  const pasos = ['pendiente', 'recogido', 'entregado'], n = pasos.indexOf(s.e);
  return `<section class="seguir"><p class="guia">Tu entrega de ${esc(s.c)}</p><h1>${s.e === 'entregado' ? `Entregada${s.h ? ` a las ${s.h}` : ''}` : s.h ? `Llega sobre las ${s.h}` : s.i ? 'Entrega pendiente' : 'En preparación'}</h1>
    ${s.i ? `<p class="nota"><b>${INCIDENCIAS[s.i][2]}.</b> Te avisaremos en cuanto se resuelva.</p>` : ''}<ol class="pasos">${['Encargo apuntado', 'Recogido, va de camino', `Entregado${s.z ? ' en ' + zona(s.z) : ''}`].map((t, i) => `<li class="${i <= n ? 'hecho' : ''}"${i === n ? ' aria-current="step"' : ''}>${t}</li>`).join('')}</ol>
    <p class="pie">Situación a las ${s.t || 'hora desconocida'}. Demo de ${EMPRESA.nombre}, empresa ficticia.</p></section>`;
}

/* ---------- Documento de transporte ---------- */
function decaDe(e) {
  const c = CLIENTES.find(x => x.id === e.cliente);
  return { cargador: cliente(e), nifCargador: '', domicilio: c ? zona(c.zona) + ', Ourense' : '', transportista: EMPRESA.nombre, nifTransportista: EMPRESA.nif, origen: zona(e.de) + ', Ourense', destino: zona(e.a) + ', Ourense', mercancia: '', peso: '', fecha: e.fecha, matricula: FLOTA[0].matricula, ...e.deca };
}
function verDeca(id) {
  const d = decaDe(encargo(id)), f = faltanDeca(d);
  abrir(`<h2 id="hoja-titulo">Documento de transporte</h2><form id="deca" data-id="${id}"><p>La ficha del encargo ya rellena casi todo. ${f.length ? `<em id="faltan">Falta: ${f.join(', ')}.</em>` : ''}</p>
    <div class="campos">${DECA.map(([k, n, t]) => `<label${String(d[k]).trim() ? '' : ' class="falta"'}>${n}<input name="${k}" type="${t || 'text'}" value="${esc(d[k])}" autocomplete="off"${k === 'peso' ? ' inputmode="decimal"' : ''}></label>`).join('')}</div>
    <div class="fila"><button class="principal">Ver el borrador</button></div><p class="pie">El reparto de pocos bultos que maneja una persona y las mudanzas están exentos. Ante la duda, consulta a un asesor de transporte.</p></form>`);
}
function borradorDeca(id) {
  const d = decaDe(encargo(id));
  abrir(`<article class="papel"><h2 id="hoja-titulo">Documento de control, borrador</h2><p class="nota"><b>No sirve para circular.</b> El válido es un PDF digital con código QR y enlace público, que esta demo no genera.</p>
    <dl class="datos">${DECA.map(([k, n]) => `<div><dt>${n}</dt><dd>${esc(k === 'fecha' ? fecha(d[k]) : d[k])}</dd></div>`).join('')}</dl></article><div class="fila no-papel"><button class="segundo" data-ir="deca" data-id="${id}">Corregir</button><button class="principal" data-ir="imprimir">Guardar borrador</button></div>`);
}

const HACER_GESTION = {
  sub: b => { const [v, k] = b.dataset.v.split(':'); sub[v] = k; pintar(); $(`[data-ir="sub"][data-v="${b.dataset.v}"]`).focus(); },
  recordar: b => recordar(b.dataset.id),
  cobrada: b => { S.facturas.find(f => f.n === b.dataset.id).pagada = true; pintar(); avisar('Marcada como cobrada.'); },
  'enviar-aviso': b => {
    const f = S.facturas.find(x => x.n === b.dataset.id), t = $('#texto-aviso').value;
    if (b.dataset.v === 'wa') open(whatsapp(t), '_blank', 'noopener'); else location.href = `mailto:?subject=${encodeURIComponent('Factura ' + f.n)}&body=${encodeURIComponent(t)}`;
    f.aviso = S.dia; cerrar(); pintar();
  },
  'leer-gasto': () => { const t = $('#frase').value.trim(); if (!t) return avisar('Escribe o dicta el gasto primero.'); S.gasto = leerGasto(t); pintar(); $('#gasto').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  'ejemplo-gasto': b => { $('#frase').value = FRASES_GASTO[b.dataset.v]; HACER_GESTION['leer-gasto'](); },
  'descartar-gasto': () => { S.gasto = null; pintar(); },
  'csv-gastos': () => descargar(`gastos-${S.dia}.csv`, [['Fecha', 'Proveedor', 'Tipo', 'Vehículo', 'Factura con NIF', 'Base (21 %)', 'IVA', 'Total'], ...S.gastos.map(g => { const b = sinIva(g.total); return [g.fecha, g.proveedor, GASTOS[g.cat], furgon(g.furgon), g.nif ? 'Sí' : 'No', b, redondo(g.total - b), g.total]; })]),
  reservar,
  'reservar-en': b => { mudanza.q.fecha = b.dataset.v; mudanza.reserva = hueco(S.mudanzas, mudanza, b.dataset.v); cerrar(); pintar(); avisar('Reservada en la agenda.'); },
  liberar: () => { delete mudanza.reserva; pintar(); avisar('Quitada de la agenda.'); },
  seguimiento: b => compartirSeguimiento(+b.dataset.id),
  deca: b => verDeca(+b.dataset.id)
};
