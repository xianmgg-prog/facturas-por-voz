const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const HOY = iso(new Date()), T = trimestreEn(HOY), CLAVE = 'legaxo-gestoria-1';

/* ---------- Datos ---------- */
function datosIniciales() {
  const ref = HOY < T.fin ? HOY : T.fin;
  return {
    dia: HOY, limite: limitePapeles(T, HOY), sig: 100,
    clientes: CLIENTES.map(c => ({ ...c, tiene: [...c.tiene], ultimo: c.avisos ? masDias(HOY, -c.ultimo) : '' })),
    facturas: facturasDe(n => masDias(ref, -n)).map((txt, i) => ({ id: i + 1, txt, d: null, estado: 'nueva' })),
    mensajes: MENSAJES.map(([cliente, txt], i) => ({ id: i + 1, cliente, txt, hecha: false })), guardadas: []
  };
}
let S;
try { S = JSON.parse(localStorage.getItem(CLAVE)); } catch { /* sin almacenamiento */ }
if (!S || S.dia !== HOY) S = datosIniciales();
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch { /* la demo sigue en memoria */ } };
const cliente = id => S.clientes.find(c => c.id === id);
const factura = id => S.facturas.find(f => f.id === +id);

let vista = 'papeles', filtro = 'falta', cola = [], abierta = null;

/* ---------- Piezas ---------- */
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove('ver'), 3200); }
function abrir(html) { const h = $('#hoja'); h.innerHTML = `<button class="cerrar" data-ir="cerrar" aria-label="Cerrar">✕</button>${html}`; if (!h.open) h.showModal(); h.scrollTop = 0; }
const cerrar = () => $('#hoja').close();
const opciones = (lista, v, vacio) => (vacio ? `<option value="">${vacio}</option>` : '') + lista.map(([a, b]) => `<option value="${esc(a)}"${a === v ? ' selected' : ''}>${esc(b)}</option>`).join('');
const whatsapp = t => 'https://wa.me/?text=' + encodeURIComponent(t);
const envio = (ir, id) => `<div class="fila"><button class="principal" data-ir="${ir}" data-id="${id}" data-v="wa">Abrir WhatsApp</button><button class="segundo" data-ir="${ir}" data-id="${id}" data-v="correo">Abrir correo</button><button class="segundo" data-ir="${ir}" data-id="${id}" data-v="copiar">Copiar</button></div><p class="pie">Eliges tú el destinatario y pulsas enviar. La demo no envía nada sola.</p>`;
async function mandar(como, texto, asunto) {
  if (como === 'wa') open(whatsapp(texto), '_blank', 'noopener');
  else if (como === 'correo') location.href = `mailto:?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`;
  else try { await navigator.clipboard.writeText(texto); } catch { $('#texto').select(); avisar('No se ha podido copiar. El texto está seleccionado, cópialo tú.'); return false; }
  return true;
}

/* ---------- Papeles ---------- */
function verPapeles() {
  const orden = { rosa: 0, amarilla: 1, verde: 2 }, l = S.clientes.slice().sort((a, b) => orden[estadoDe(a)] - orden[estadoDe(b)] || b.avisos - a.avisos);
  const con = l.filter(c => faltanDe(c).length), hoy = con.filter(c => c.ultimo !== HOY), dias = diasEntre(HOY, T.retenciones), plazo = dias >= 0 ? T.retenciones : T.iva;
  return `<h1>Papeles del ${T.n}.º trimestre de ${T.ano}</h1>
    <p class="guia">${con.length ? `Faltan papeles de ${con.length} de ${l.length} clientes.` : 'Tienes los papeles de todos.'} El primer plazo acaba el ${fecha(plazo)}, dentro de ${cuantos(diasEntre(HOY, plazo), 'día', 'días')}.</p>
    <div class="estante">${S.clientes.map(c => { const e = estadoDe(c); return `<button class="lomo ${e}" data-ir="cliente" data-id="${c.id}" aria-label="${esc(c.nombre)}, ${c.tiene.length} de ${c.pide.length} papeles"><span class="rotulo">${esc(c.corto)}</span><span class="van">${c.tiene.length}/${c.pide.length}</span><i></i></button>`; }).join('')}</div>
    <ul class="leyenda"><li class="verde">Completo</li><li class="amarilla">Falta algo</li><li class="rosa">Nada todavía</li></ul>
    <div class="cab"><h2>A quién reclamar</h2><label class="corto">Pedir los papeles antes del<input type="date" id="limite" value="${S.limite}" min="${HOY}" max="${T.iva}"></label></div>
    ${hoy.length ? `<button class="principal" data-ir="reclamar-todos">Reclamar a ${cuantos(hoy.length, 'cliente', 'clientes')}, uno tras otro</button>` : con.length ? '<p class="nota">Hoy ya has reclamado a todos los que faltan.</p>' : ''}
    <ul class="lista">${con.map(c => `<li><div class="crece"><button class="nombre" data-ir="cliente" data-id="${c.id}">${esc(c.nombre)}</button><span>${enLista(faltanDe(c).map((d, i) => i ? llanoInicial(DOCS[d]) : DOCS[d]))}</span><span>${c.avisos ? `${cuantos(c.avisos, 'aviso', 'avisos')}, el último ${c.ultimo === HOY ? 'hoy' : `hace ${cuantos(diasEntre(c.ultimo, HOY), 'día', 'días')}`}` : 'Sin avisar todavía'}</span></div><button class="segundo" data-ir="reclamar" data-id="${c.id}">Reclamar</button></li>`).join('') || '<li>No hay nada que reclamar.</li>'}</ul>
    <h2>Plazos</h2><dl class="datos"><div><dt>Retenciones, modelos 111 y 115</dt><dd>${fecha(T.retenciones)}</dd></div><div><dt>IVA${T.n === 4 ? ', resumen anual' : ''} y pago a cuenta, modelos 303${T.n === 4 ? ', 390' : ''} y 130</dt><dd>${fecha(T.iva)}</dd></div></dl>
    <p class="pie">Si el último día cae en fin de semana, pasa al lunes. Comprueba los festivos en el calendario de la Agencia Tributaria.</p>
    <button class="enlace" data-ir="reiniciar">Volver a empezar la demo</button>`;
}
function verCliente(id) {
  const c = cliente(id), f = faltanDe(c);
  abrir(`<h2 id="hoja-titulo">${esc(c.nombre)}</h2><p class="guia">${c.nif}. Marca lo que vaya llegando.</p>
    ${f.length ? '' : `<p class="sello">Completo<small>${corta(HOY)}</small></p>`}
    <ul class="marcas">${c.pide.map(d => `<li><label class="marca"><input type="checkbox" data-doc="${d}" data-id="${id}"${c.tiene.includes(d) ? ' checked' : ''}>${DOCS[d]}</label></li>`).join('')}</ul>
    ${f.length ? `<div class="fila"><button class="principal" data-ir="reclamar" data-id="${id}">Reclamar lo que falta</button></div>` : ''}`);
}
function verReclamar(id) {
  const c = cliente(id);
  abrir(`<h2 id="hoja-titulo">Mensaje para ${esc(c.nombre)}</h2><p class="guia">${['Primer aviso, en tono cercano.', 'Segundo aviso.', 'Ya van varios avisos. Este recuerda el plazo.'][Math.min(c.avisos, 2)]}</p>
    <label>Mensaje<textarea id="texto" rows="11">${esc(reclamacion(c, T, S.limite))}</textarea></label>${envio('reclamado', id)}
    ${cola.length ? `<button class="enlace" data-ir="saltar">Saltar y ver el siguiente, ${cuantos(cola.length, 'queda', 'quedan')}</button>` : ''}`);
}

/* ---------- Facturas ---------- */
const otras = f => S.facturas.filter(x => x.id !== f.id && x.d && x.id < f.id && x.estado !== 'fuera').map(x => x.d);
const fallos = f => revisar(f.d, T, otras(f));
function clasificar(f) { f.d = leerFactura(f.txt, S.clientes); f.estado = fallos(f).length ? 'falta' : 'lista'; }
function verFacturas() {
  const nuevas = S.facturas.filter(f => f.estado === 'nueva'), listas = S.facturas.filter(f => f.estado === 'lista'), falta = S.facturas.filter(f => ['falta', 'pedida'].includes(f.estado));
  const ver = filtro === 'lista' ? listas : falta;
  return `<h1>Facturas que han llegado</h1><p class="guia">Cada una se asigna a su cliente y a una cuenta contable. Las que tienen algo raro se apartan con el motivo.</p>
    ${nuevas.length ? `<ul class="bandeja">${nuevas.slice(0, 9).map(f => `<li><pre>${esc(f.txt)}</pre></li>`).join('')}</ul><button class="principal" data-ir="clasificar">Clasificar ${cuantos(nuevas.length, 'factura', 'facturas')}</button>` : ''}
    ${listas.length + falta.length ? `<div class="cambio" role="group" aria-label="Qué facturas ver"><button data-ir="filtro" data-v="falta" aria-pressed="${filtro === 'falta'}">Por revisar (${falta.length})</button><button data-ir="filtro" data-v="lista" aria-pressed="${filtro === 'lista'}">Listas (${listas.length})</button></div>
    <ul class="lista">${ver.map(f => { const { d } = f, c = cliente(d.cliente), p = fallos(f); return `<li><div class="crece"><button class="nombre" data-ir="factura" data-id="${f.id}">${esc(d.emisor || 'Sin nombre')}</button><span>${c ? esc(c.nombre) : 'Cliente sin identificar'}${d.cuenta ? `, ${d.cuenta} ${llanoInicial(CUENTAS[d.cuenta])}` : ''}</span>${p.map(x => `<em>${esc(x.que)}</em>`).join('')}${f.estado === 'pedida' ? '<span>Ya se lo has pedido al cliente</span>' : ''}</div><b class="importe">${d.total === null ? 'Sin total' : eur(d.total)}</b></li>`; }).join('') || `<li>${filtro === 'lista' ? 'Todavía no hay ninguna lista.' : 'No queda ninguna por revisar.'}</li>`}</ul>
    ${listas.length ? '<div class="fila"><button class="segundo" data-ir="csv">Descargar las listas para Excel</button></div>' : ''}` : ''}
    <form id="pegar"><h2>Probar con otra factura</h2><label>Texto de la factura<textarea name="txt" rows="5" required placeholder="Pega aquí el texto de una factura"></textarea></label><div class="fila"><button class="segundo">Leer esta factura</button></div>
    <p class="pie">La demo lee texto. Para leer fotos y PDF escaneados se añade un servicio de lectura. No pegues aquí facturas reales de clientes.</p></form>`;
}
function verFactura(id) {
  const f = factura(id), { d } = f, p = fallos(f); abierta = f.id;
  const n = (k, t) => `<label>${t}<input name="${k}" type="number" step="0.01" value="${d[k] ?? ''}"></label>`;
  abrir(`<h2 id="hoja-titulo">${esc(d.emisor || 'Factura')}</h2>
    ${p.length ? `<ul class="fallos">${p.map(x => `<li>${esc(x.que)}</li>`).join('')}</ul>` : '<p class="bien">Todo cuadra.</p>'}
    <pre class="papel">${esc(f.txt)}</pre>
    <form id="ficha" data-id="${id}"><div class="campos">
      <label>Cliente<select name="cliente">${opciones(S.clientes.map(c => [c.id, c.nombre]), d.cliente, 'Elige cliente')}</select></label>
      <label>Cuenta<select name="cuenta">${opciones(Object.entries(CUENTAS).map(([k, v]) => [k, `${k} ${v}`]), d.cuenta, 'Elige cuenta')}</select></label>
      <label>Número<input name="numero" value="${esc(d.numero)}" autocomplete="off"></label><label>Fecha<input type="date" name="fecha" value="${d.fecha}"></label>
      <label>NIF de quien la emite<input name="nif" value="${esc(d.nif)}" autocomplete="off"></label>${n('base', 'Base')}
      <label>IVA (%)<input name="tipo" type="number" min="0" max="21" value="${d.tipo ?? ''}"></label>${n('retencion', 'Retención')}${n('total', 'Total')}
      ${d.sentido === 'recibida' ? `<label class="marca"><input type="checkbox" name="conNif"${d.conNif ? ' checked' : ''}>Lleva el NIF del cliente</label>` : ''}</div>
      <div class="fila"><button class="${p.length ? 'segundo' : 'principal'}">Guardar los cambios</button></div></form>
    ${p.some(x => x.pide) ? `<h3>Pedírselo al cliente</h3><label>Mensaje<textarea id="texto" rows="6">${esc(mensajeFactura(d, cliente(d.cliente), p))}</textarea></label>${envio('pedida', id)}` : ''}
    <div class="fila">${p.length ? `<button class="enlace" data-ir="aceptar" data-id="${id}">Darla por buena así</button>` : ''}<button class="enlace" data-ir="quitar" data-id="${id}">${p.some(x => /otra igual/.test(x.que)) ? 'Quitar la repetida' : 'Quitarla de la lista'}</button></div>`);
}

/* ---------- Consultas ---------- */
function verConsultas() {
  const l = S.mensajes.filter(m => !m.hecha), hechas = S.mensajes.length - l.length;
  return `<h1>Consultas de clientes</h1><p class="guia">Las preguntas de siempre ya traen la respuesta escrita con los datos de cada cliente. Tú la lees y la envías.</p>
    <ul class="consultas">${l.map(m => { const r = buscarRespuesta(m.txt, S.guardadas), c = cliente(m.cliente); return `<li><blockquote>${esc(m.txt)}</blockquote><p>${esc(c.nombre)}</p><div class="fila"><button class="${r && !r.persona ? 'principal' : 'segundo'}" data-ir="responder" data-id="${m.id}">${r ? r.persona ? 'Ver acuse de recibo' : 'Ver respuesta' : 'Escribir respuesta'}</button><span class="${r && !r.persona ? '' : 'ojo'}">${r ? r.persona ? 'La tiene que mirar un asesor' : esc(r.titulo) : 'No hay una respuesta preparada'}</span></div></li>`; }).join('') || '<li>No queda ninguna por contestar.</li>'}</ul>
    ${hechas ? `<p class="pie">${cuantos(hechas, 'consulta contestada', 'consultas contestadas')} hoy.</p>` : ''}
    <form id="pregunta"><h2>Probar con otra pregunta</h2><div class="campos"><label>Cliente<select name="cliente">${opciones(S.clientes.map(c => [c.id, c.nombre]), 'brisa')}</select></label></div><label>Pregunta<textarea name="txt" rows="3" required placeholder="¿Me vale un tique para el IVA?"></textarea></label><div class="fila"><button class="segundo">Buscar respuesta</button></div></form>`;
}
function verResponder(id) {
  const m = S.mensajes.find(x => x.id === +id), c = cliente(m.cliente), r = buscarRespuesta(m.txt, S.guardadas);
  abrir(`<h2 id="hoja-titulo">Respuesta para ${esc(c.nombre)}</h2><blockquote>${esc(m.txt)}</blockquote>
    <p class="${r && !r.persona ? 'guia' : 'nota'}">${r ? esc(r.fuente) : 'No hay respuesta preparada. Escríbela y guárdala para la próxima vez.'}</p>
    <label>Respuesta<textarea id="texto" rows="9">${esc(r ? r.texto(c, T, S.limite) : `Hola, ${c.contacto}. `)}</textarea></label>${envio('contestada', id)}
    ${r ? '' : `<button class="enlace" data-ir="aprender" data-id="${id}">Guardar como respuesta habitual</button>`}`);
}

/* ---------- Pantalla ---------- */
const VISTAS = { papeles: ['Papeles', verPapeles], facturas: ['Facturas', verFacturas], consultas: ['Consultas', verConsultas] };
function pintar(arriba) {
  guardar();
  $('#pestanas').innerHTML = Object.entries(VISTAS).map(([k, [n]]) => `<button data-ir="vista" data-v="${k}"${k === vista ? ' aria-current="page"' : ''}>${n}</button>`).join('');
  $('#app').innerHTML = VISTAS[vista][1]();
  if (arriba) { scrollTo(0, 0); $('#app').focus({ preventScroll: true }); }
}
function siguiente() { const id = cola.shift(); if (id) verReclamar(id); else { cerrar(); pintar(); } }

const HACER = {
  cerrar,
  vista: b => { history.replaceState(null, '', '#' + b.dataset.v); vista = b.dataset.v; $('#aviso').classList.remove('ver'); pintar(true); },
  cliente: b => verCliente(b.dataset.id),
  reclamar: b => { cola = []; verReclamar(b.dataset.id); },
  'reclamar-todos': () => { cola = S.clientes.filter(c => faltanDe(c).length && c.ultimo !== HOY).sort((a, b) => b.avisos - a.avisos).map(c => c.id); siguiente(); },
  saltar: siguiente,
  reclamado: async b => { if (!await mandar(b.dataset.v, $('#texto').value, `Papeles del ${T.n}.º trimestre`)) return; const c = cliente(b.dataset.id); if (c.ultimo !== HOY) c.avisos++; c.ultimo = HOY; pintar(); siguiente(); avisar(b.dataset.v === 'copiar' ? 'Copiado y apuntado como avisado.' : 'Apuntado como avisado hoy.'); },
  clasificar: () => { S.facturas.filter(f => f.estado === 'nueva').forEach(clasificar); filtro = 'falta'; pintar(); avisar(`${S.facturas.filter(f => f.estado === 'lista').length} listas y ${S.facturas.filter(f => f.estado === 'falta').length} por revisar.`); },
  filtro: b => { filtro = b.dataset.v; pintar(); $(`[data-ir="filtro"][data-v="${filtro}"]`).focus(); },
  factura: b => verFactura(b.dataset.id),
  aceptar: b => { factura(b.dataset.id).estado = 'lista'; cerrar(); pintar(); avisar('Pasada a listas.'); },
  quitar: b => { factura(b.dataset.id).estado = 'fuera'; cerrar(); pintar(); avisar('Quitada de la lista.'); },
  pedida: async b => { if (!await mandar(b.dataset.v, $('#texto').value, 'Factura por completar')) return; factura(b.dataset.id).estado = 'pedida'; cerrar(); pintar(); avisar('Apuntada como pedida al cliente.'); },
  csv: () => {
    const filas = [['Cliente', 'Tipo', 'Fecha', 'Número', 'Emisor', 'NIF del emisor', 'Cuenta', 'Concepto', 'Base', 'IVA %', 'Cuota', 'Retención', 'Total'], ...S.facturas.filter(f => f.estado === 'lista').map(({ d }) => [cliente(d.cliente)?.nombre, d.sentido, corta(d.fecha), d.numero, d.emisor, d.nif, d.cuenta, CUENTAS[d.cuenta], d.base ?? '', String(d.tipo ?? ''), d.cuota ?? '', d.retencion, d.total ?? ''])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv(filas)], { type: 'text/csv' })); a.download = `facturas-${T.ano}-${T.n}T.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  responder: b => verResponder(b.dataset.id),
  contestada: async b => { if (!await mandar(b.dataset.v, $('#texto').value, 'Tu consulta')) return; S.mensajes.find(m => m.id === +b.dataset.id).hecha = true; cerrar(); pintar(); avisar('Consulta contestada.'); },
  aprender: b => {
    const m = S.mensajes.find(x => x.id === +b.dataset.id), texto = $('#texto').value.trim();
    if (texto.length < 25) { avisar('Escribe primero la respuesta.'); return $('#texto').focus(); }
    S.guardadas.push({ claves: claves(m.txt), texto }); guardar(); b.remove(); avisar('Guardada. Saldrá con preguntas parecidas.');
  },
  reiniciar: () => { S = datosIniciales(); filtro = 'falta'; pintar(true); avisar('Demo reiniciada.'); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) HACER[b.dataset.ir](b); else if (e.target === $('#hoja')) cerrar(); });
document.addEventListener('change', e => {
  const c = e.target;
  if (c.id === 'limite' && c.value) { S.limite = c.value; guardar(); }
  else if (c.dataset.doc) { const x = cliente(c.dataset.id), d = c.dataset.doc; x.tiene = c.checked ? [...x.tiene, d] : x.tiene.filter(y => y !== d); pintar(); verCliente(x.id); $(`[data-doc="${d}"]`).focus(); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)), num = v => v === '' ? null : +v;
  if (f.id === 'pegar') { const n = { id: S.sig++, txt: d.txt.trim() }; if (!n.txt) return; S.facturas.push(n); clasificar(n); filtro = n.estado; pintar(); verFactura(n.id); }
  else if (f.id === 'pregunta') { if (!d.txt.trim()) return; const m = { id: S.sig++, cliente: d.cliente, txt: d.txt.trim(), hecha: false }; S.mensajes.unshift(m); pintar(); verResponder(m.id); }
  else if (f.id === 'ficha') {
    const x = factura(f.dataset.id), base = num(d.base), tipo = num(d.tipo), movido = base !== x.d.base || tipo !== x.d.tipo;
    Object.assign(x.d, { cliente: d.cliente, cuenta: d.cuenta, numero: d.numero.trim(), fecha: d.fecha, nif: d.nif.trim().toUpperCase().replace(/[\s.-]/g, ''), base, tipo, retencion: num(d.retencion) || 0, total: num(d.total), conNif: x.d.sentido === 'emitida' ? x.d.conNif : !!d.conNif });
    if (movido) x.d.cuota = base === null || tipo === null ? null : redondo(base * tipo / 100);
    const p = fallos(x); x.estado = p.length ? 'falta' : 'lista'; pintar();
    if (p.length) { verFactura(x.id); avisar(`Queda por resolver: ${p[0].que.toLowerCase()}.`); } else { cerrar(); avisar('Corregida y pasada a listas.'); }
  }
});
$('#hoja').addEventListener('close', () => { cola = []; });
const deEnlace = () => { const v = location.hash.slice(1); if (VISTAS[v]) vista = v; };
addEventListener('hashchange', () => { deEnlace(); pintar(true); });
deEnlace(); pintar();
