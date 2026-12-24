const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const CLAVE = 'socalco-vina-1', hoy = () => iso(new Date());
const viticultor = id => VITICULTORES.find(v => v.id === id);
const fechaCorta = f => new Date(f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', ...(f.slice(0, 4) !== hoy().slice(0, 4) && { year: 'numeric' }) });

/* ---------- Datos ---------- */
function datosIniciales() {
  return { sig: 100, vit: 'carme', lengua: 'es-ES',
    pendientes: NOTAS.map(([vit, dias, texto], i) => ({ id: i + 1, vit, fecha: masDias(hoy(), -dias), texto })),
    registros: APUNTADOS.map(([vit, parcela, dias, producto, motivo, dosis], i) => { const v = viticultor(vit), f = masDias(hoy(), -dias);
      return { id: i + 1, vit, parcela, ha: v.parcelas.find(p => p.id === parcela).ha, fecha: f, hora: '', producto, motivo, dosis, unidad: PRODUCTOS.find(p => p.id === producto).unidad, aplicador: v.nombre, equipo: v.equipo, resultado: 'Bueno', anotado: f }; }) };
}
let S;
try { S = JSON.parse(localStorage.getItem(CLAVE)); } catch { /* sin almacenamiento */ }
if (!S?.registros || !viticultor(S.vit)) S = datosIniciales();
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch { /* la demo sigue en memoria */ } };

let vista = 'dictar', borrador = null, cola = [], oido = '', notas = [], leyendo = false, filtro = '';
const vit = () => viticultor(S.vit);
const limpiar = () => { borrador = null; cola = []; oido = ''; notas = []; };

/* ---------- Piezas ---------- */
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove('ver'), 3600); }
function abrir(html) { const h = $('#hoja'); h.innerHTML = `<button class="cerrar" data-ir="cerrar" aria-label="Cerrar">✕</button>${html}`; if (!h.open) h.showModal(); h.scrollTop = 0; }
const opciones = (lista, v, vacio) => (vacio ? `<option value="">${vacio}</option>` : '') + lista.map(x => `<option value="${esc(x.id)}"${x.id === v ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('');
const MIC = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="23" y="6" width="18" height="32" rx="9" fill="currentColor"/><path d="M14 30a18 18 0 0 0 36 0M32 48v10M22 58h20" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>';

// La viña en bancales: cada parcela es un escalón y su emparrado se tiñe al sulfatarla
function emparrado(n) {
  let hojas = '', postes = '';
  for (let i = 0; i < n; i++) { const x = i * 26; postes += `<path d="M${x + 13} 18V44"/>`; for (const [dx, y, r] of [[4, 17, 8], [13, 12, 9], [22, 17, 8], [13, 22, 7]]) hojas += `<circle cx="${x + dx}" cy="${y + (i * 7 + dx) % 3}" r="${r}"/>`; }
  return `<svg viewBox="0 0 ${n * 26} 44" width="${n * 26}" height="44" aria-hidden="true"><g class="postes">${postes}</g><g class="hojas">${hojas}</g></svg>`;
}
function bancales() {
  const ps = vit().parcelas, n = ps.length;
  return `<div class="ladera" role="group" aria-label="Parcelas de ${esc(vit().nombre)}">${ps.map((p, i) => {
    const puesta = borrador?.parcelas.some(x => x.id === p.id), u = S.registros.filter(r => r.parcela === p.id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    const dias = u && diasEntre(u.fecha, hoy());
    return `<button class="bancal paso-${n - 1 - i}" id="p-${p.id}" data-ir="parcela" data-id="${p.id}" aria-pressed="${!!puesta}">${emparrado(Math.max(4, Math.round(p.ha * 14)))}<span class="muro"><b>${esc(p.nombre)}</b> <span>${num(p.ha)} ha</span> <small>${u ? (dias > 0 ? `Tratada hace ${cuantos(dias, 'día', 'días')}` : 'Tratada hoy') : 'Sin tratamientos'}</small></span></button>`; }).join('')}</div>`;
}

/* ---------- Dictar ---------- */
function vistaDictar() {
  const r = borrador && revisar(borrador, vit(), hoy()), conIA = !!ajustesIA().clave;
  return `<h1>Di qué echaste y dónde</h1>
  <label class="corto">Viticultor<select id="vit" data-pon="vit">${opciones(VITICULTORES, S.vit)}</select></label>
  ${bancales()}
  <div class="dictado">
    <p class="pregunta" aria-live="polite">${leyendo ? 'Leyendo…' : !borrador ? 'Pulsa y cuéntalo como se lo dirías a un vecino.' : r.falta.length ? esc(r.falta[0][1]) : 'Está completo. Revísalo y guárdalo.'}</p>
    <button id="mic" class="mic" data-ir="mic" aria-pressed="${escucha}">${MIC}<span>${escucha ? 'Escuchando. Pulsa para acabar' : borrador ? 'Seguir dictando' : 'Dictar tratamiento'}</span></button>
    <p id="oido">${esc(oido)}</p>
    <div class="lengua" role="group" aria-label="Idioma del dictado"><button data-ir="lengua" data-v="es-ES" aria-pressed="${S.lengua === 'es-ES'}">Castellano</button><button data-ir="lengua" data-v="gl-ES" aria-pressed="${S.lengua === 'gl-ES'}">Galego</button></div>
  </div>
  ${borrador ? ficha(r) : `<h2>Prueba con una de estas</h2><ul class="ejemplos">${HABITUALES[S.vit].map((f, i) => `<li><button data-ir="ejemplo" data-v="${i}">«${esc(f)}»</button></li>`).join('')}</ul>`}
  <form id="escrito" class="escribir"><label for="frase">O escríbelo</label><div><input id="frase" autocomplete="off" maxlength="400" placeholder="${borrador ? 'Dos kilos por hectárea' : 'Ayer eché cobre en…'}"><button class="segundo">Leer</button></div></form>
  <div class="foto"><label class="segundo subir">Leer una foto del cuaderno<input type="file" id="foto" accept="image/*"></label><p class="pie">${conIA ? 'Gemini lee la hoja y prepara un tratamiento por cada nota.' : 'Para las fotos hace falta una clave de Gemini. Se pone en Ajustes.'}</p></div>`;
}
function ficha({ falta, ojo }) {
  const b = borrador, v = vit(), mal = k => falta.some(f => f[0] === k) ? ' aria-invalid="true"' : '', p = PRODUCTOS.find(x => x.id === b.producto);
  return `<section id="ficha"><h2>${b.id ? 'Corregir tratamiento' : 'Lo que se va a apuntar'}</h2>
  ${cola.length ? `<p class="nota">Después ${cola.length === 1 ? 'queda 1 nota más' : `quedan ${cola.length} notas más`} de la foto.</p>` : ''}
  ${b.duda ? `<div class="duda"><p>¿${num(b.duda.n, 3)} ${b.duda.unidad} por hectárea o en total?</p><button class="segundo" data-ir="base" data-v="ha">Por hectárea</button><button class="segundo" data-ir="base" data-v="total">En total</button></div>` : ''}
  <div class="campos">
    <label>Producto<select id="producto" data-pon="producto"${mal('producto')}>${opciones(PRODUCTOS, b.producto, 'Elige')}</select>${p ? `<small>N.º de registro ${p.numero}</small>` : ''}</label>
    <label>Dosis, ${p ? p.unidad : b.unidad || 'kg o l'}/ha<input id="dosis" data-pon="dosis" inputmode="decimal" value="${b.dosis ? num(b.dosis, 3) : ''}"${mal('dosis')}>${b.total && b.dosis ? `<small>${num(b.total, 3)} ${b.unidad} en ${num(superficie(b))} ha</small>` : ''}</label>
    <label>Contra<select id="motivo" data-pon="motivo"${mal('motivo')}>${opciones(MOTIVOS, b.motivo, 'Elige')}</select></label>
    <label>Fecha<input id="fecha" data-pon="fecha" type="date" max="${hoy()}" value="${b.fecha}"${mal('fecha')}></label>
    <label>Hora de inicio, si importa<input id="hora" data-pon="hora" type="time" value="${b.hora}"></label>
    ${b.parcelas.map(x => { const o = v.parcelas.find(q => q.id === x.id); return `<label>Hectáreas en ${esc(o.nombre)}<input id="ha-${x.id}" data-pon="ha" data-id="${x.id}" inputmode="decimal" value="${x.ha ? num(x.ha, 3) : ''}"${mal('parcelas')}><small>Mide ${num(o.ha)} ha</small></label>`; }).join('')}
    <label>Lo aplicó<input id="aplicador" data-pon="aplicador" list="personas" maxlength="60" value="${esc(b.aplicador)}"${mal('aplicador')}></label>
    <label>Con<select id="equipo" data-pon="equipo"${mal('equipo')}>${opciones(EQUIPOS, b.equipo, 'Elige')}</select></label>
    <label>Resultado<select id="resultado" data-pon="resultado">${opciones(['Bueno', 'Regular', 'Malo'].map(x => ({ id: x, nombre: x })), b.resultado, 'Todavía no se sabe')}</select></label>
  </div><datalist id="personas">${v.personas.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
  <p class="pie">Quién lo aplicó y con qué equipo salen de lo habitual de ${esc(v.nombre.split(' ')[0])}. Cámbialo si no fue así.</p>
  ${falta.length ? `<ul class="falta">${falta.map(f => `<li>${esc(f[1])}</li>`).join('')}</ul>` : ''}
  ${ojo.length || notas.length ? `<ul class="nota">${[...notas, ...ojo].map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  <div class="fila"><button class="principal" data-ir="guardar">${b.id ? 'Guardar cambios' : b.parcelas.length > 1 ? `Guardar en ${b.parcelas.length} parcelas` : 'Guardar en el cuaderno'}</button><button class="enlace" data-ir="descartar">Descartar</button></div></section>`;
}

/* ---------- Por apuntar ---------- */
function vistaPendientes() {
  const l = S.pendientes.map(p => ({ ...p, quedan: PLAZO_PAPEL - diasEntre(p.fecha, hoy()) })).sort((a, b) => a.quedan - b.quedan);
  return `<h1>Notas en papel sin pasar</h1><p class="guia">Lo que se apunta en papel tiene ${PLAZO_PAPEL} días para pasar al cuaderno electrónico. Arriba, lo más urgente.</p>
  ${l.length ? `<ul class="notas">${l.map(p => { const v = viticultor(p.vit); return `<li class="${p.quedan < 0 ? 'tarde' : p.quedan <= 7 ? 'pronto' : ''}"><p class="plazo">${p.quedan < 0 ? `Pasado hace ${cuantos(-p.quedan, 'día', 'días')}` : p.quedan === 0 ? 'Último día' : p.quedan === 1 ? 'Queda 1 día' : `Quedan ${p.quedan} días`}</p><div><h2>${esc(v.nombre)}</h2><p>«${esc(p.texto)}»</p><p class="pie">Tratamiento del ${fechaCorta(p.fecha)}</p><div class="fila"><button class="principal" data-ir="pasar" data-id="${p.id}">Pasar al cuaderno</button><button class="segundo" data-ir="recordar" data-id="${p.id}">Recordárselo</button></div></div></li>`; }).join('')}</ul>` : '<p class="vacio">No queda ninguna nota en papel. Está todo en el cuaderno.</p>'}`;
}

/* ---------- Cuaderno ---------- */
const filtrados = () => S.registros.filter(r => !filtro || r.vit === filtro).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
function vistaCuaderno() {
  const l = filtrados(), dias = [...new Set(l.map(r => r.fecha))];
  return `<h1>Cuaderno</h1><div class="cab"><label class="corto">Ver<select id="filtro" data-pon="filtro">${opciones(VITICULTORES, filtro, 'Todos los viticultores')}</select></label>${l.length ? `<div class="fila"><button class="principal" data-ir="csv">Descargar para Excel</button><button class="segundo" data-ir="json">Descargar JSON</button></div>` : ''}</div>
  ${l.length ? dias.map(f => `<section class="dia"><h2>${fechaCorta(f)}</h2><ul>${l.filter(r => r.fecha === f).map(r => { const v = viticultor(r.vit), x = v.parcelas.find(p => p.id === r.parcela), p = PRODUCTOS.find(q => q.id === r.producto), hasta = masDias(r.fecha, p.plazo);
    return `<li><div class="crece"><h3>${esc(x.nombre)}, ${esc(v.nombre)}</h3><p>${esc(p.nombre)}, ${num(r.dosis, 3)} ${r.unidad}/ha en ${num(r.ha, 3)} ha</p><p class="pie">Contra ${MOTIVOS.find(m => m.id === r.motivo).nombre.toLowerCase()}. Lo aplicó ${esc(r.aplicador)}${r.hora ? ` a las ${r.hora}` : ''}.${hasta > hoy() ? ` <strong>Plazo de seguridad hasta el ${fechaCorta(hasta)}.</strong>` : ''}</p></div><div class="fila"><button class="enlace" data-ir="corregir" data-id="${r.id}" aria-label="Corregir ${esc(x.nombre)}, ${fechaCorta(r.fecha)}">Corregir</button><button class="enlace" data-ir="borrar" data-id="${r.id}" aria-label="Borrar ${esc(x.nombre)}, ${fechaCorta(r.fecha)}">Borrar</button></div></li>`; }).join('')}</ul></section>`).join('') : '<p class="vacio">Aquí no hay tratamientos todavía. Dicta el primero.</p>'}
  <p class="pie">Productos, números y plazos de ejemplo. El archivo enseña qué datos se guardan. No está conectado con XEAGA ni sirve como registro oficial.</p>`;
}

/* ---------- Ajustes ---------- */
function ajustes() {
  const a = ajustesIA();
  abrir(`<h2 id="hoja-titulo">Ajustes</h2><p>Sin clave, la demo entiende frases sencillas y no usa Gemini. Con clave de Gemini entiende frases más libres y fotos del cuaderno.</p>
  <form id="f-ajustes"><label>Clave de Gemini<input name="clave" type="password" autocomplete="off" value="${esc(a.clave)}"></label><label>Modelo<select name="modelo">${opciones(Object.entries(MODELOS).map(([id, nombre]) => ({ id, nombre })), a.modelo)}</select></label>
  <p class="pie">Es la misma clave que usa la demo de asesorías y solo se guarda en este navegador. En el nivel gratuito, Google puede usar lo que envías para mejorar sus productos. No subas hojas con datos reales. <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Conseguir una clave</a></p>
  <div class="fila"><button class="principal">Guardar ajustes</button></div></form>
  <h2>Dictado</h2><p>La voz la convierte en texto el navegador, y algunos la envían a sus servidores para hacerlo.</p>
  <h2>Empezar de nuevo</h2><p>Vuelven los datos de ejemplo y se pierde lo que hayas apuntado.</p><button class="segundo" data-ir="reiniciar">Restaurar los ejemplos</button>`);
}

/* ---------- Pintar ---------- */
const VISTAS = { dictar: ['Dictar', vistaDictar], papel: ['Por apuntar', vistaPendientes], cuaderno: ['Cuaderno', vistaCuaderno] };
function pinta() {
  const f = document.activeElement?.id, escrito = $('#frase')?.value;
  $('#pestanas').innerHTML = Object.entries(VISTAS).map(([k, [n]]) => `<button data-ir="vista" data-v="${k}"${k === vista ? ' aria-current="page"' : ''}>${n}${k === 'papel' && S.pendientes.length ? ` <b>${S.pendientes.length}</b>` : ''}</button>`).join('');
  $('#app').innerHTML = VISTAS[vista][1]();
  if (escrito && $('#frase')) $('#frase').value = escrito;
  if (f && $('#app').contains(document.getElementById(f))) document.getElementById(f).focus({ preventScroll: true });
}
function ir(v) { para(); vista = v; if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v); pinta(); scrollTo(0, 0); $('#app').focus({ preventScroll: true }); }
const verFicha = () => $('.dictado')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

/* ---------- Entender ---------- */
function meter(d) {
  const r = aplicar(borrador || borradorVacio(vit()), d, vit());
  notas = d.avisos || [];
  if (!r.cambios.length && !notas.length) return avisar('No he entendido ningún dato. Prueba con el producto, la parcela o la dosis.');
  borrador = r.b;
}
async function entiende(frase) {
  frase = frase.trim(); if (!frase || leyendo) return;
  oido = frase; const quien = S.vit;
  if (ajustesIA().clave) {
    leyendo = true; pinta();
    try {
      const l = await fraseConIA(frase, vit(), hoy()); leyendo = false; if (quien !== S.vit) return pinta();
      if (l.length) { meter(l[0]); if (l.length > 1) cola.push(...l.slice(1)); } else meter(leerFrase(frase, vit(), hoy()));
    } catch (e) { leyendo = false; if (quien !== S.vit) return pinta(); avisar(`${e.message} Lo he leído sin Gemini.`); meter(leerFrase(frase, vit(), hoy())); }
  } else meter(leerFrase(frase, vit(), hoy()));
  if (vista === 'dictar') { pinta(); verFicha(); }
}
async function leeFoto(archivo) {
  if (!archivo || leyendo) return;
  if (!ajustesIA().clave) { ajustes(); return; }
  const quien = S.vit; leyendo = true; oido = ''; pinta();
  try {
    const l = await fotoConIA(archivo, vit(), hoy()); leyendo = false; if (quien !== S.vit) return pinta();
    if (!l.length) avisar('No veo ningún tratamiento en esa foto.'); else { borrador = null; cola = l; siguiente(); }
  } catch (e) { leyendo = false; avisar(e instanceof FalloIA ? e.message : 'No se ha podido leer la foto.'); }
  pinta(); if (borrador) verFicha();
}
function siguiente() { borrador = null; notas = []; oido = ''; const d = cola.shift(); if (d) { borrador = borradorVacio(vit()); meter(d); } }

/* ---------- Micrófono ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, escucha = false;
function para() { escucha = false; const r = rec; rec = null; try { r?.abort(); } catch { /* ya parado */ } }
function pintaMic() { const b = $('#mic'); if (b) { b.setAttribute('aria-pressed', escucha); $('span', b).textContent = escucha ? 'Escuchando. Pulsa para acabar' : borrador ? 'Seguir dictando' : 'Dictar tratamiento'; } }
function dicta() {
  if (escucha) { try { rec.stop(); } catch { /* ya parado */ } return; }
  if (leyendo) return;
  if (!SR) return avisar('Este navegador no tiene dictado. Usa Chrome o Edge, o escribe la frase.');
  clearInterval(teclea.t);
  const r = rec = new SR(); let final = '', parcial = '';
  r.lang = S.lengua; r.interimResults = true; r.continuous = false;
  // Se rehace el texto entero en cada aviso: Android repite resultados
  r.onresult = e => { if (r !== rec) return; const t = [...e.results].map(x => x[0].transcript.trim()); final = t.length > 1 && t.at(-1).startsWith(t[0]) ? t.at(-1) : t.join(' '); parcial = final; const o = $('#oido'); if (o) o.textContent = parcial; };
  r.onerror = e => { if (r !== rec) return; const m = { 'not-allowed': 'El micrófono está bloqueado. Permítelo junto a la dirección de la página.', 'service-not-allowed': 'El navegador no deja usar el dictado.', 'audio-capture': 'No encuentro ningún micrófono.', network: 'El dictado necesita internet. Puedes escribir la frase.', 'no-speech': 'No he oído nada. Pulsa y prueba otra vez.', 'language-not-supported': 'Este navegador no dicta en ese idioma. Cambia de idioma o escribe la frase.' }[e.error]; if (m) avisar(m); };
  r.onend = () => { if (r !== rec) return; rec = null; escucha = false; pintaMic(); if (final) entiende(final); };
  try { r.start(); escucha = true; oido = ''; $('#oido').textContent = ''; } catch { rec = null; avisar('No se pudo encender el micrófono.'); }
  pintaMic();
}
// En los ejemplos las palabras aparecen como al dictar
function teclea(t) {
  clearInterval(teclea.t); const w = t.split(' '), o = $('#oido'); let i = 0;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return entiende(t);
  verFicha(); teclea.t = setInterval(() => { if (!o.isConnected) return clearInterval(teclea.t); o.textContent = w.slice(0, ++i).join(' '); if (i >= w.length) { clearInterval(teclea.t); entiende(t); } }, 90);
}

/* ---------- Acciones ---------- */
function descargar(nombre, tipo, texto) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([texto], { type: tipo })); a.href = u; a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); avisar(`Descargado ${nombre}`); }
const nombreArchivo = ext => `cuaderno-${filtro ? llano(viticultor(filtro).nombre).replace(/ /g, '-') : 'todos'}-${hoy()}.${ext}`;
const ACC = {
  vista: b => ir(b.dataset.v), ajustes, cerrar: () => $('#hoja').close(), mic: dicta,
  lengua: b => { para(); S.lengua = b.dataset.v; guardar(); pinta(); },
  ejemplo: b => { para(); teclea(HABITUALES[S.vit][b.dataset.v]); },
  parcela: b => {
    borrador ||= borradorVacio(vit()); const id = b.dataset.id, l = borrador.parcelas;
    if (borrador.id) borrador.parcelas = [{ id, ha: vit().parcelas.find(p => p.id === id).ha }];
    else borrador.parcelas = l.some(p => p.id === id) ? l.filter(p => p.id !== id) : [...l, { id, ha: vit().parcelas.find(p => p.id === id).ha }];
    repartir(borrador); pinta();
  },
  base: b => { resolverDosis(borrador, b.dataset.v); pinta(); },
  descartar: () => { const v = borrador?.nota ? 'papel' : ''; if (cola.length) siguiente(); else limpiar(); v ? ir(v) : pinta(); },
  guardar: () => {
    const { falta } = revisar(borrador, vit(), hoy()); if (falta.length) { avisar(falta[0][1]); $('#ficha [aria-invalid]')?.focus(); return; }
    const b = borrador, rs = registros(b, vit(), S.sig, hoy());
    if (b.id) { const i = S.registros.findIndex(r => r.id === b.id); if (i >= 0) S.registros[i] = { ...rs[0], id: b.id }; }
    else { S.registros.push(...rs); S.sig += rs.length; if (b.nota) S.pendientes = S.pendientes.filter(p => p.id !== b.nota); }
    guardar(); avisar(b.id ? 'Cambios guardados' : rs.length > 1 ? `Guardado en ${rs.length} parcelas` : 'Guardado en el cuaderno');
    if (cola.length) { siguiente(); pinta(); verFicha(); } else { limpiar(); filtro = S.vit; ir('cuaderno'); }
  },
  pasar: b => { const p = S.pendientes.find(x => x.id === +b.dataset.id); limpiar(); S.vit = p.vit; guardar(); borrador = aplicar({ ...borradorVacio(vit()), nota: p.id }, { ...leerFrase(p.texto, vit(), hoy()), fecha: p.fecha }, vit()).b; oido = p.texto; ir('dictar'); verFicha(); },
  recordar: b => { const p = S.pendientes.find(x => x.id === +b.dataset.id), v = viticultor(p.vit), lim = masDias(p.fecha, PLAZO_PAPEL), t = `Hola, ${v.nombre.split(' ')[0]}. Tienes en papel el tratamiento del ${fechaCorta(p.fecha)} («${p.texto}»). ${lim < hoy() ? `El plazo para pasarlo al cuaderno acabó el ${fechaCorta(lim)}. ¿Me das los datos que faltan y lo pasamos hoy?` : `Hay que pasarlo al cuaderno antes del ${fechaCorta(masDias(lim, 1))}. ¿Me confirmas los datos?`}`;
    abrir(`<h2 id="hoja-titulo">Mensaje para ${esc(v.nombre)}</h2><p class="mensaje">${esc(t)}</p><div class="fila"><a class="principal boton" href="https://wa.me/?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">Abrir WhatsApp</a></div><p class="pie">Eliges tú el contacto y pulsas enviar. La demo no envía nada sola.</p>`); },
  corregir: b => { const r = S.registros.find(x => x.id === +b.dataset.id); limpiar(); S.vit = r.vit; guardar(); borrador = { ...borradorVacio(vit()), id: r.id, fecha: r.fecha, hora: r.hora, parcelas: [{ id: r.parcela, ha: r.ha }], producto: r.producto, motivo: r.motivo, dosis: r.dosis, unidad: r.unidad, aplicador: r.aplicador, equipo: r.equipo, resultado: r.resultado }; ir('dictar'); verFicha(); },
  borrar: b => { const r = S.registros.find(x => x.id === +b.dataset.id), x = viticultor(r.vit).parcelas.find(p => p.id === r.parcela); abrir(`<h2 id="hoja-titulo">¿Borrar este tratamiento?</h2><p>${esc(x.nombre)}, ${fechaCorta(r.fecha)}. No se puede recuperar.</p><div class="fila"><button class="principal" data-ir="borrarya" data-id="${r.id}">Borrar tratamiento</button><button class="segundo" data-ir="cerrar">Conservar</button></div>`); },
  borrarya: b => { S.registros = S.registros.filter(r => r.id !== +b.dataset.id); guardar(); $('#hoja').close(); pinta(); avisar('Tratamiento borrado'); },
  csv: () => descargar(nombreArchivo('csv'), 'text/csv;charset=utf-8', aCSV(filtrados())), json: () => descargar(nombreArchivo('json'), 'application/json', JSON.stringify(aFilas(filtrados()), null, 2)),
  reiniciar: () => { S = datosIniciales(); guardar(); limpiar(); filtro = ''; $('#hoja').close(); ir('dictar'); avisar('Ejemplos restaurados'); }
};
const decimal = t => { const n = Number(String(t).trim().replace(',', '.')); return n > 0 && Number.isFinite(n) ? redondo(n) : null; };
const PON = {
  vit: v => { para(); limpiar(); S.vit = v; guardar(); }, filtro: v => { filtro = v; },
  dosis: v => { borrador.dosis = decimal(v); borrador.duda = null; borrador.total = null; borrador.unidad = PRODUCTOS.find(p => p.id === borrador.producto)?.unidad || borrador.unidad; },
  producto: v => { borrador.producto = v; const p = PRODUCTOS.find(x => x.id === v); if (p && !borrador.unidad) borrador.unidad = p.unidad; },
  ha: (v, e) => { borrador.parcelas.find(p => p.id === e.dataset.id).ha = decimal(v); repartir(borrador); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) ACC[b.dataset.ir](b); });
// Al salir de un campo hay que repintar, pero no mientras se está pulsando un botón: se perdería la pulsación
let pulsado = false, toca = false;
const repinta = () => setTimeout(() => { if (toca && !pulsado) { toca = false; pinta(); } });
document.addEventListener('pointerdown', () => { pulsado = true; }); for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { pulsado = false; if (toca) setTimeout(repinta, 30); });
document.addEventListener('change', e => {
  const c = e.target, k = c.dataset.pon;
  if (c.id === 'foto') { leeFoto(c.files[0]); c.value = ''; return; }
  if (!k) return;
  if (PON[k]) PON[k](c.value, c); else borrador[k] = c.value;
  toca = true; repinta();
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'escrito') { const t = $('#frase').value; $('#frase').value = ''; entiende(t); }
  if (f.id === 'f-ajustes') { try { localStorage.setItem(CLAVE_IA, JSON.stringify({ clave: f.clave.value.trim(), modelo: f.modelo.value })); } catch { return avisar('Este navegador no deja guardar la clave.'); } $('#hoja').close(); pinta(); avisar('Ajustes guardados'); }
});
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (Object.hasOwn(VISTAS, v) && v !== vista) ir(v); });
if (Object.hasOwn(VISTAS, location.hash.slice(1))) vista = location.hash.slice(1);
pinta();
