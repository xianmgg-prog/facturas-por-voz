// Incidencias, archivo de albaranes y reclamaciones. Usa las piezas de app.js y gestion.js.
function reclamacionesIniciales(enc, hoy) {
  const con = enc.filter(e => e.estado === 'entregado' && e.prueba);
  return QUEJAS.map(([tipo, dias, peso, fotos, valor, nota], i) => { const e = con[con.length - 6 - i * 13]; return { id: i + 1, encargo: e.id, tipo, fecha: [masDias(e.fecha, dias), hoy].sort()[0], peso, fotos, valor, nota, cerrada: false }; });
}

/* ---------- Incidencias ---------- */
const apartados = () => deHoy().filter(e => e.aparcado && e.estado !== 'entregado');
const verApartados = () => apartados().length ? `<h2 class="aparte">Apartados por una incidencia</h2><ul class="lista">${apartados().map(e => `<li><div><strong>${esc(e.dest || cliente(e))}</strong><span>${INCIDENCIAS[e.incidencia.tipo][0]}, a las ${e.incidencia.hora}</span></div><div class="acciones"><button class="enlace" data-ir="a-la-ruta" data-id="${e.id}">Volver a ponerlo en la ruta</button></div></li>`).join('')}</ul>` : '';
function textoIncidencia(e, tipo, hora) {
  return `Hola${e.dest ? ', ' + e.dest : ''}. ` + INCIDENCIAS[tipo][1].replace('{c}', cliente(e)).replace('{h}', hora ? `Ahora calculamos llegar sobre las ${hora}. ` : '') + ` ${EMPRESA.nombre}`;
}
function verIncidencia(id, tipo) {
  const e = encargo(id), r = ruta(), i = r.paradas.findIndex(p => p.id === id && p.que === 'entregar'), hora = i < 0 ? '' : reloj(r.horas[i]);
  tipo ||= e.incidencia?.tipo || 'ausente';
  abrir(`<h2 id="hoja-titulo">¿Qué ha pasado?</h2><form id="incidencia" data-id="${id}">
    <div class="opciones">${Object.entries(INCIDENCIAS).map(([k, [n]]) => `<label class="marca"><input type="radio" name="tipo" value="${k}"${k === tipo ? ' checked' : ''}>${n}</label>`).join('')}</div>
    <label>Aviso para quien recibe<textarea name="texto" id="texto-incidencia" rows="5" data-hora="${hora}">${esc(textoIncidencia(e, tipo, hora))}</textarea></label>
    <div class="fila"><button class="principal" value="wa">Guardar y abrir WhatsApp</button><button class="segundo" value="">Solo guardar</button>${e.incidencia ? `<button type="button" class="segundo" data-ir="resuelta" data-id="${id}">Ya está resuelta</button>` : ''}</div>
    <p class="pie">Queda anotada con la hora y se ve en el seguimiento. Un golpe abre también una reclamación.</p></form>`);
}

/* ---------- Albaranes ---------- */
const archivo = { texto: '', sinFirma: false };
const paraBuscar = e => [numAlbaran(e), cliente(e), e.dest, e.prueba?.quien, zona(e.a), TIPOS[e.tipo], fecha(e.fecha), e.fecha].join(' ');
const hallados = () => buscarAlbaranes(S.encargos, archivo.texto, archivo.sinFirma, paraBuscar).sort((a, b) => b.id - a.id);
function verAlbaranes() {
  const sin = S.encargos.filter(e => e.estado === 'entregado' && !e.prueba).length;
  return `<section><h1>Albaranes</h1><p class="guia">Cada entrega se archiva sola con su firma. Busca por cliente, persona, zona o día.</p>
    <label class="solo-lector" for="buscar">Buscar</label><input type="search" id="buscar" value="${esc(archivo.texto)}" placeholder="Morfeo Carmen, o el número">
    <label class="marca"><input type="checkbox" id="sin-firma"${archivo.sinFirma ? ' checked' : ''}>Ver solo los que no tienen firma (${sin})</label>
    <div id="hallados">${listaAlbaranes()}</div></section>`;
}
function listaAlbaranes() {
  const l = hallados();
  return `<div class="cab"><p>${cuantos(l.length, 'albarán', 'albaranes')}</p>${l.length ? '<button class="enlace" data-ir="csv-albaranes">Descargar esta lista</button>' : ''}</div>
    <ul class="lista">${l.slice(0, 20).map(e => `<li><button class="tarjeta" data-ir="albaran" data-id="${e.id}"><span><strong>${esc(e.dest || cliente(e))}</strong><span>${numAlbaran(e)}, ${esc(cliente(e))}</span>${e.prueba ? '' : '<span><em>Falta la firma</em></span>'}</span><span class="der">${fecha(e.fecha)}</span></button></li>`).join('') || '<li>Ningún albarán coincide. Prueba con menos palabras.</li>'}</ul>${l.length > 20 ? '<p class="pie">Se ven los 20 más recientes. Escribe algo más para acotar.</p>' : ''}`;
}
function verAlbaran(id) {
  const e = encargo(id), r = S.reclamaciones.find(x => x.encargo === id);
  abrir(`<article class="papel"><h2 id="hoja-titulo">Albarán ${numAlbaran(e)}</h2><p class="demo">Ejemplo con datos inventados</p>
    <dl class="datos">${[['Cliente', cliente(e)], ['Fecha', fecha(e.fecha)], ['Servicio', TIPOS[e.tipo]], ['Recogida', zona(e.de)], ['Entrega', zona(e.a)], ['Bultos', e.bultos], ['Recibe', e.prueba?.quien || e.dest || 'Sin indicar'], ['Hora', e.prueba?.hora || 'Sin firma']].map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>${e.prueba?.firma ? `<img class="firma" src="${e.prueba.firma}" alt="Firma de quien recibe">` : ''}</article>
    ${e.prueba ? '' : `<p class="nota">No tiene firma. Pide al cliente que confirme la entrega por escrito y guarda su respuesta.</p>`}
    <div class="fila no-papel"><button class="principal" data-ir="imprimir">Guardar en PDF</button>${e.prueba ? '' : `<a class="segundo" target="_blank" rel="noopener" href="${esc(whatsapp(`Hola, ${cliente(e)}. ¿Nos confirmas que ${e.dest || 'el destinatario'} recibió la entrega del ${fecha(e.fecha)} (${numAlbaran(e)})? Nos falta la firma. Gracias.`))}">Pedir confirmación</a>`}
    <button class="segundo" data-ir="${r ? 'reclamacion' : 'reclamar'}" data-id="${r ? r.id : id}">${r ? 'Ver la reclamación' : 'Abrir reclamación'}</button></div>`);
}

/* ---------- Reclamaciones ---------- */
function verReclamaciones() {
  const l = ordenarReclamaciones(S.reclamaciones, encargo), n = l.filter(r => !r.cerrada).length;
  return `<section><h1>Reclamaciones</h1><p class="guia">${n ? `${cuantos(n, 'abierta', 'abiertas')}. Cada una lleva su albarán, si llegó en plazo y qué pruebas faltan.` : 'No hay ninguna abierta.'} Para abrir otra, busca su albarán.</p>
    <ul class="lista reclama">${l.map(r => { const e = encargo(r.encargo), x = estudiar(r, e); return `<li><button class="tarjeta" data-ir="reclamacion" data-id="${r.id}"><span><strong>${RECLAMACIONES[r.tipo][0]}, ${esc(cliente(e))}</strong><span>${esc(r.nota)}</span>${r.cerrada ? '' : `<span>${x.falta.length ? `<em>Falta: ${x.falta.join(' y ')}</em>` : 'Tiene todas las pruebas'}</span>`}</span><span class="der"><span class="estado ${r.cerrada ? 'recogido' : x.enPlazo ? 'entregado' : 'pendiente'}">${r.cerrada ? 'cerrada' : x.enPlazo ? 'en plazo' : 'fuera de plazo'}</span></span></button></li>`; }).join('')}</ul>
    <p class="pie">Los plazos son los de la <a href="https://www.boe.es/buscar/act.php?id=BOE-A-2009-18004" target="_blank" rel="noopener">Ley 15/2009</a>: en el momento de la entrega si el daño se ve, 7 días si no se ve y 21 si es por retraso. Ante la duda, consulta a un asesor.</p></section>`;
}
function respuestaReclamacion(r) {
  const e = encargo(r.encargo), x = estudiar(r, e), pide = x.falta.join(' y ');
  return `Hola, ${cliente(e)}. Hemos recibido vuestra reclamación por la entrega del ${fecha(e.fecha)} (albarán ${numAlbaran(e)}). ${x.enPlazo ? '' : `Nos llegó el ${fecha(r.fecha)} y el plazo para avisar terminaba el ${fecha(x.limite)}, pero la revisaremos igualmente. `}${pide ? `Para estudiarla necesitamos: ${pide}.` : 'Tenemos todo lo necesario y os contestaremos en cuanto la revisemos.'} ${EMPRESA.nombre}`;
}
function verReclamacion(id) {
  const r = S.reclamaciones.find(x => x.id === id), e = encargo(r.encargo), x = estudiar(r, e);
  abrir(`<h2 id="hoja-titulo">${RECLAMACIONES[r.tipo][0]}</h2><p>${esc(r.nota)}</p>
    <form id="reclamacion" data-id="${id}"><dl class="datos"><div><dt>Albarán</dt><dd><button type="button" class="enlace" data-ir="albaran" data-id="${e.id}">${numAlbaran(e)}</button></dd></div><div><dt>Entregado</dt><dd>${fecha(e.fecha)}</dd></div><div><dt>Avisaron</dt><dd>${fecha(r.fecha)}</dd></div>${x.limite ? `<div><dt>Podían avisar hasta</dt><dd>${fecha(x.limite)}</dd></div>` : ''}<div><dt>Firma del albarán</dt><dd>${e.prueba ? esc(e.prueba.quien) : '<em>Falta</em>'}</dd></div></dl>
    ${Object.entries(pruebasDe(r)).map(([k, n]) => `<label class="marca"><input type="checkbox" name="${k}"${r[k] ? ' checked' : ''}>Tenemos ${n}</label>`).join('')}
    ${r.tipo === 'retraso' ? '' : `<label class="corto">Kilos afectados<input type="number" name="peso" min="0" step="any" inputmode="decimal" value="${r.peso || ''}"></label>`}
    <p class="nota" id="tope">${topeTexto(r, x)}</p>
    <label>Respuesta<textarea id="texto-reclamacion" rows="6">${esc(respuestaReclamacion(r))}</textarea></label></form>
    <div class="fila"><button class="principal" data-ir="contestar-reclamacion" data-v="wa">Abrir WhatsApp</button><button class="segundo" data-ir="contestar-reclamacion" data-v="">Copiar</button><button class="segundo" data-ir="cerrar-reclamacion" data-id="${id}">${r.cerrada ? 'Volver a abrirla' : 'Cerrarla'}</button></div>`);
}
const topeTexto = (r, x) => `${x.tope === null ? 'Pon los kilos para calcular el límite legal.' : `Límite orientativo de la indemnización: <b>${eur(x.tope)}</b>, ${r.tipo === 'retraso' ? 'el precio del porte' : 'un tercio del IPREM diario por kilo'}. Puede ser otro si se declaró el valor o hubo mala fe.`}`;
function verReclamar(id) {
  const e = encargo(id);
  abrir(`<h2 id="hoja-titulo">Abrir reclamación</h2><p>Albarán ${numAlbaran(e)}, ${esc(cliente(e))}.</p><form id="reclamar" data-id="${id}"><div class="campos"><label>Qué ha pasado<select name="tipo">${opciones(Object.entries(RECLAMACIONES).map(([k, [n]]) => [k, n]), 'oculto')}</select></label><label>Cuándo avisaron<input type="date" name="fecha" min="${e.fecha}" max="${S.dia}" value="${S.dia}" required></label></div><label>Qué cuenta el cliente<textarea name="nota" rows="3" required></textarea></label><div class="fila"><button class="principal">Abrir reclamación</button></div></form>`);
}
function nuevaReclamacion(d) { const r = { id: Math.max(0, ...S.reclamaciones.map(x => x.id)) + 1, peso: 0, fotos: false, valor: false, cerrada: false, ...d }; S.reclamaciones.push(r); return r; }

const HACER_ARCHIVO = {
  incidencia: b => verIncidencia(+b.dataset.id),
  resuelta: b => { const e = encargo(+b.dataset.id); delete e.incidencia; delete e.aparcado; cerrar(); pintar(); avisar('Incidencia resuelta.'); },
  'a-la-ruta': b => { const e = encargo(+b.dataset.id); delete e.aparcado; delete e.incidencia; e.hora = ''; pintar(); avisar('Vuelve a estar en la ruta.'); },
  albaran: b => verAlbaran(+b.dataset.id),
  'csv-albaranes': () => descargar('albaranes.csv', [['Albarán', 'Fecha', 'Cliente', 'Servicio', 'Entrega', 'Recibe', 'Hora', 'Firmado'], ...hallados().map(e => [numAlbaran(e), e.fecha, cliente(e), TIPOS[e.tipo], zona(e.a), e.prueba?.quien || e.dest, e.prueba?.hora || '', e.prueba ? 'Sí' : 'No'])]),
  reclamar: b => verReclamar(+b.dataset.id),
  reclamacion: b => verReclamacion(+b.dataset.id),
  'contestar-reclamacion': b => { const t = $('#texto-reclamacion').value; b.dataset.v ? open(whatsapp(t), '_blank', 'noopener') : copiar(t, 'Respuesta copiada.'); },
  'cerrar-reclamacion': b => { const r = S.reclamaciones.find(x => x.id === +b.dataset.id); r.cerrada = !r.cerrada; cerrar(); pintar(); avisar(r.cerrada ? 'Reclamación cerrada.' : 'Reclamación abierta otra vez.'); }
};
document.addEventListener('input', e => {
  const c = e.target;
  if (c.id === 'buscar' || c.id === 'sin-firma') { archivo.texto = $('#buscar').value; archivo.sinFirma = $('#sin-firma').checked; $('#hallados').innerHTML = listaAlbaranes(); }
  else if (c.form?.id === 'incidencia' && c.name === 'tipo') { const t = $('#texto-incidencia'); t.value = textoIncidencia(encargo(+c.form.dataset.id), c.value, t.dataset.hora); }
  else if (c.form?.id === 'reclamacion' && c.name) {
    const r = S.reclamaciones.find(x => x.id === +c.form.dataset.id); r[c.name] = c.type === 'checkbox' ? c.checked : Math.max(0, +c.value || 0);
    $('#tope').innerHTML = topeTexto(r, estudiar(r, encargo(r.encargo))); $('#texto-reclamacion').value = respuestaReclamacion(r); pintar();
  }
});
document.addEventListener('submit', e => {
  const f = e.target, d = Object.fromEntries(new FormData(f));
  if (f.id === 'incidencia') {
    const x = encargo(+f.dataset.id), hora = reloj(S.reloj); x.incidencia = { tipo: d.tipo, hora }; if (INCIDENCIAS[d.tipo][3]) x.aparcado = true; else delete x.aparcado;
    if (d.tipo === 'golpe' && !S.reclamaciones.some(r => r.encargo === x.id)) nuevaReclamacion({ encargo: x.id, tipo: 'visible', fecha: S.dia, nota: `Golpe anotado en el reparto a las ${hora}` });
    if (e.submitter?.value === 'wa') open(whatsapp(d.texto), '_blank', 'noopener');
    cerrar(); pintar(); avisar(x.aparcado ? 'Anotada. La parada sale de la ruta.' : 'Incidencia anotada.');
  } else if (f.id === 'reclamar') { const r = nuevaReclamacion({ encargo: +f.dataset.id, tipo: d.tipo, fecha: d.fecha, nota: d.nota.trim() }); sub.reparto = 'reclamaciones'; vista = 'reparto'; pintar(); verReclamacion(r.id); }
});
