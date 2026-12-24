const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CLAVE = 'quenda-1', params = new URLSearchParams(location.search), soloFichar = params.has('fichar');
let S, anterior = null, vista = soloFichar ? 'fichar' : 'hoy', lunes, diaSel, mes, quien, orden = '', previo = null, sesion = null;

function cargar() {
  try { S = JSON.parse(localStorage.getItem(CLAVE)); } catch { S = null; }
  const pide = params.get('negocio');
  if (!S || S.v !== 1 || S.hoy !== diaDemo() || !SECTORES[S.sector]) S = crearDemo(SECTORES[pide] ? pide : 'tienda');
  else if (SECTORES[pide]) S.sector = pide;
  situar();
}
function situar() { lunes = semanaDe(S.hoy); diaSel = S.hoy; mes = S.hoy.slice(0, 7); quien = S.personas[0].id; }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch { /* sin almacenamiento, la demo sigue en memoria */ } };
const puestos = () => SECTORES[S.sector].puestos;
const nombre = id => persona(S, id).nombre;
const boton = (a, texto, clase = '', extra = '') => `<button type="button" class="${clase}" data-a="${a}" ${extra}>${texto}</button>`;
const huecoTxt = h => `${puestos()[h.puesto]} queda ${h.hay ? `solo con ${h.hay}` : 'sin nadie'} de ${hora(h.i)} a ${hora(h.f)}`;
const mayus = s => s[0].toUpperCase() + s.slice(1);

// Los fichajes y sus correcciones no se deshacen: solo se corrigen dejando rastro
function cambiar(N, texto, deshacer = true) { anterior = deshacer ? S : null; S = N; guardar(); pintar(); avisar(texto, deshacer); }
let reloj;
function avisar(texto, deshacer) {
  // Dentro de una hoja abierta el aviso quedaría tapado
  clearTimeout(reloj);
  $('#aviso').innerHTML = `<span>${esc(texto)}</span>${deshacer ? boton('deshacer', 'Deshacer') : ''}`;
  reloj = setTimeout(() => { $('#aviso').innerHTML = ''; }, 7000);
}
function abrir(titulo, html) {
  $('#hoja').innerHTML = `<div class="hoja-cab"><h2 id="hoja-titulo">${titulo}</h2>${boton('cerrar', '×', 'cerrar', 'aria-label="Cerrar"')}</div>${html}`;
  if (!$('#hoja').open) $('#hoja').showModal();
}
const cerrar = () => $('#hoja').open && $('#hoja').close();

// ---- La cinta: un día entero, con lo previsto en contorno y lo fichado relleno ----
const INI = 480, FIN = 1320, pc = m => Math.max(0, Math.min(100, (m - INI) / (FIN - INI) * 100)).toFixed(2);
const tira = (i, f, c) => `<i class="${c}" style="left:${pc(i)}%;width:${(pc(f) - pc(i)).toFixed(2)}%"></i>`;
const cinta = (plan, hecho = [], ahora) => `<span class="cinta" aria-hidden="true">${plan.map(t => tira(t[0], t[1], 'plan')).join('')}${hecho.map(t => tira(t[0], t[1] ?? ahora ?? t[0], 'hecho')).join('')}${ahora ? `<b style="left:${pc(ahora)}%"></b>` : ''}</span>`;
const eje = () => `<div class="eje" aria-hidden="true"><span></span><span class="marcas">${[9, 12, 15, 18, 21].map(h => `<em style="left:${pc(h * 60)}%">${h}</em>`).join('')}</span></div>`;

function textoEstado(id) {
  const e = estado(S, id), r = S.registro[S.hoy]?.[id], t = turnosDe(S, S.hoy, id);
  return { dentro: () => `Trabaja desde las ${hora(r.t.at(-1)[0])}`, pausa: () => `En pausa desde las ${hora(r.t.at(-1)[1])}`, fin: () => `Salió a las ${hora(r.t.at(-1)[1])}`,
    falta: () => `Debía entrar a las ${hora(t[0][0])}`, luego: () => `Entra a las ${hora(t[0][0])}`, libra: () => 'Libra hoy', ausente: () => ausencia(S, S.hoy, id).motivo }[e]();
}

function vistaHoy() {
  const filas = [...S.personas].sort((a, b) => a.puesto - b.puesto), cuenta = filas.filter(p => estado(S, p.id) === 'dentro').length;
  const faltan = filas.filter(p => estado(S, p.id) === 'falta'), asuntos = [];
  for (const p of faltan) {
    const h = huecos(S, S.hoy, { sin: p.id, desde: S.reloj })[0];
    asuntos.push(`<li class="rojo"><h3>${p.nombre} no ha fichado</h3><p>Debía entrar a las ${hora(turnosDe(S, S.hoy, p.id)[0][0])}. ${h ? `Si no viene, ${huecoTxt(h)}.` : 'Aun así, los puestos quedan cubiertos.'}</p>
      <div class="fila">${h ? boton('cubrir', 'Buscar quién cubre', 'pri', `data-h='${JSON.stringify({ ...h, sin: p.id })}'`) : ''}${boton('preguntar', 'Preguntarle', 'sec', `data-id="${p.id}"`)}</div></li>`);
  }
  for (const x of incompletas(S)) asuntos.push(`<li><h3>Falta la salida de ${nombre(x.pid)}</h3><p>${mayus(diaCorto(S, x.fecha))} fichó la entrada a las ${hora(x.r.t[0][0])} y no la salida.</p>
      <div class="fila">${boton('corregir', 'Completar el registro', 'pri', `data-id="${x.pid}" data-d="${x.fecha}"`)}</div></li>`);
  for (const q of S.peticiones) {
    const N = aplicar(S, { tipo: 'ausencia', pids: [q.pid], fechas: [q.desde, q.hasta], motivo: q.motivo }), h = rango(q.desde, q.hasta).flatMap(d => huecos(N, d).filter(x => !JSON.stringify(huecos(S, d)).includes(JSON.stringify(x))));
    asuntos.push(`<li><h3>${nombre(q.pid)} pide ${q.motivo.toLowerCase()}</h3><p>${mayus(q.desde === q.hasta ? diaLargo(q.desde) : `del ${diaLargo(q.desde)} al ${diaLargo(q.hasta)}`)}. ${h.length ? `Si lo apruebas, ${huecoTxt(h[0])}${h.length > 1 ? ' y quedan más huecos' : ''}.` : 'Los puestos quedan cubiertos.'}</p>
      <div class="fila">${boton('aprobar', 'Aprobar', 'pri', `data-q="${q.id}"`)}${boton('denegar', 'Denegar', 'sec', `data-q="${q.id}"`)}</div></li>`);
  }
  for (const h of rango(S.hoy, mas(S.hoy, 14)).flatMap(d => huecos(S, d, d === S.hoy ? { desde: S.reloj } : {}))) asuntos.push(liHueco(h));
  return `<h1>${cuenta === 1 ? 'Una persona trabajando' : `${cuenta} personas trabajando`}${faltan.length ? `, falta ${enLista(faltan.map(p => p.nombre))}` : ''}</h1>
  <section class="tablero" aria-label="El día de cada persona">${eje()}<ul>${filas.map(p => `<li class="e-${estado(S, p.id)}"><span class="quien"><strong>${p.nombre}</strong> <span>${puestos()[p.puesto]}</span></span>${cinta(turnosDe(S, S.hoy, p.id), S.registro[S.hoy]?.[p.id]?.t, S.reloj)}<span class="est">${textoEstado(p.id)}</span></li>`).join('')}</ul>
  <p class="clave"><i class="plan"></i> Previsto <i class="hecho"></i> Fichado</p></section>
  <h2>${asuntos.length ? 'Por resolver' : 'Nada por resolver'}</h2>${asuntos.length ? `<ul class="asuntos">${asuntos.join('')}</ul>` : '<p class="guia">Aquí aparecen los retrasos, los fichajes sin cerrar, las peticiones y los huecos de los próximos 14 días.</p>'}
  <details class="ajustes"><summary>Ajustes de la demo</summary><div class="campos">
    <label>Tipo de negocio<select data-c="sector">${Object.entries(SECTORES).map(([k, v]) => `<option value="${k}" ${k === S.sector ? 'selected' : ''}>${v.nombre}</option>`).join('')}</select></label>
    ${puestos().map((x, k) => `<label>Mínimo en ${x}<select data-c="minimo" data-k="${k}">${[0, 1, 2, 3].map(n => `<option ${n === S.minimos[k] ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}</div>
    <div class="fila">${S.reloj < 1380 ? boton('hora', 'Adelantar una hora', 'sec') : ''}${boton('reiniciar', 'Empezar de cero', 'sec')}</div></details>`;
}
const liHueco = h => `<li><h3>${mayus(diaCorto(S, h.fecha))}, ${huecoTxt(h)}</h3><div class="fila">${boton('cubrir', 'Buscar quién cubre', 'pri', `data-h='${JSON.stringify(h)}'`)}</div></li>`;

function vistaFichar() {
  return `<div class="tornos"><div class="hora-grande"><time>${hora(S.reloj)}</time><p>${mayus(diaLargo(S.hoy))}</p></div>
  <div><h1>Toca tu nombre</h1><ul class="nombres">${S.personas.map(p => `<li>${boton('pin', `<strong>${p.nombre}</strong><span>${estado(S, p.id) === 'ausente' ? 'No trabaja hoy' : textoEstado(p.id)}</span>`, 'e-' + estado(S, p.id), `data-id="${p.id}"`)}</li>`).join('')}</ul>
  ${soloFichar ? '' : '<p class="guia">Esta pantalla se deja en una tableta en la entrada o la abre cada persona en su móvil. <a href="?fichar">Abrir solo esta pantalla</a></p>'}</div></div>`;
}
function hojaPin(id, mal) {
  sesion = { id, pin: '' };
  abrir(nombre(id), `<p id="pin-txt" role="status">${mal ? 'Ese PIN no es correcto. Prueba otra vez.' : 'Escribe tu PIN'}</p><p class="puntos" aria-hidden="true">${'<i></i>'.repeat(4)}</p>
  <div class="teclas">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => boton('tecla', n)).join('')}<span></span>${boton('tecla', 0)}${boton('borrar', '⌫', '', 'aria-label="Borrar"')}</div><p class="guia">En la demo, el PIN de todos es ${PIN_DEMO}.</p>`);
}
function tecla(n) {
  if (!sesion || sesion.pin.length > 3) return;
  sesion.pin += n; puntos();
  if (sesion.pin.length === 4) setTimeout(() => { if (!sesion) return; sesion.pin === PIN_DEMO ? hojaPersona(sesion.id) : hojaPin(sesion.id, true); }, 150);
}
const puntos = () => document.querySelectorAll('.puntos i').forEach((x, k) => x.classList.toggle('on', k < sesion.pin.length));

function hojaPersona(id) {
  sesion = null;
  const e = estado(S, id), l = semanaDe(S.hoy), pend = Object.entries(S.registro).filter(([, r]) => r[id]?.corr.length && r[id].corr.at(-1).ok === null);
  const ac = { dentro: [['pausa', 'Empezar pausa', 'sec'], ['salir', 'Salir', 'pri']], pausa: [['entrar', 'Volver de la pausa', 'pri'], ['salir', 'Salir', 'sec']] }[e] || [['entrar', e === 'fin' ? 'Volver a entrar' : 'Entrar', 'pri']];
  abrir(nombre(id), `<p>${textoEstado(id)}</p><div class="fila grande">${ac.map(([a, t, c]) => boton('fichar', t, c, `data-id="${id}" data-x="${a}"`)).join('')}</div>
  ${pend.map(([d, r]) => { const c = r[id].corr.at(-1); return `<div class="nota"><h3>Han corregido tu registro</h3><p>${mayus(diaLargo(d))}. Antes ponía ${textoMarcas(c.antes)} y ahora ${textoMarcas(r[id].t)}. Motivo: ${esc(c.motivo)}</p><div class="fila">${boton('conforme', 'Es correcto', 'pri', `data-id="${id}" data-d="${d}" data-x="1"`)}${boton('conforme', 'No es correcto', 'sec', `data-id="${id}" data-d="${d}" data-x=""`)}</div></div>`; }).join('')}
  <h3>Tu semana</h3><ul class="lista">${rango(l, mas(l, 6)).filter(abierto).map(d => `<li><span>${mayus(DIAS[fecha(d).getDay()])} ${fecha(d).getDate()}</span><span>${ausencia(S, d, id)?.motivo || mayus(textoTurno(turnosDe(S, d, id)))}</span></li>`).join('')}</ul>
  <form data-f="pedir" data-id="${id}"><h3>Pedir días</h3><div class="campos"><label>Desde<input type="date" name="desde" required min="${mas(S.hoy, 1)}"></label><label>Hasta<input type="date" name="hasta" min="${mas(S.hoy, 1)}"></label><label>Motivo<select name="motivo"><option>Día libre</option><option>Vacaciones</option></select></label></div><p class="error" role="alert"></p><button class="sec">Enviar petición</button></form>`);
}

function vistaTurnos() {
  const dias = rango(lunes, mas(lunes, 6)), h = dias.filter(d => d >= S.hoy).flatMap(d => huecos(S, d, d === S.hoy ? { desde: S.reloj } : {}));
  const celda = (d, p) => { const a = ausencia(S, d, p.id), t = turnosDe(S, d, p.id); return `<button type="button" data-a="celda" data-id="${p.id}" data-d="${d}" aria-label="${p.nombre}, ${diaLargo(d)}: ${a ? a.motivo : textoTurno(t)}" class="${a ? 'aus' : t.length ? '' : 'nada'}">${a ? a.motivo : t.length ? t.map(x => `<span>${hora(x[0])} a ${hora(x[1])}</span>`).join('') + cinta(t) : abierto(d) ? 'Libra' : ''}</button>`; };
  const dSel = dias.includes(diaSel) ? diaSel : dias[0];
  const Voz = window.SpeechRecognition || window.webkitSpeechRecognition;
  return `<h1>Turnos</h1><form data-f="orden" class="orden"><label for="orden">Escribe el cambio como lo dirías</label>
    <div class="fila"><input id="orden" name="t" value="${esc(orden)}" autocomplete="off" placeholder="Luis libra el sábado"><button class="pri">Ver el cambio</button>${Voz ? boton('dictar', 'Dictar', 'sec') : ''}</div><p class="error" role="alert"></p>
    <p class="ejemplos">Prueba con ${['Marta de vacaciones del 28 al 30', 'Bruno el lunes de 8 a 19', 'cambia a Luis por Noa el martes'].map(x => boton('ejemplo', x, 'enlace')).join(' ')}</p></form>
  <div class="semana"><button type="button" data-a="semana" data-n="-7" aria-label="Semana anterior">‹</button><h2>Del ${fecha(lunes).getDate()}${lunes.slice(5, 7) !== dias[6].slice(5, 7) ? ` de ${MESES[fecha(lunes).getMonth()]}` : ''} al ${fecha(dias[6]).getDate()} de ${MESES[fecha(dias[6]).getMonth()]}</h2><button type="button" data-a="semana" data-n="7" aria-label="Semana siguiente">›</button></div>
  ${h.length ? `<ul class="asuntos">${h.map(liHueco).join('')}</ul>` : ''}
  <div class="chips">${dias.map(d => `<button type="button" data-a="dia" data-d="${d}" aria-pressed="${d === dSel}" aria-label="${diaLargo(d)}"><span>${DIAS[fecha(d).getDay()].slice(0, 3)}</span>${fecha(d).getDate()}</button>`).join('')}</div>
  <table class="cuadrante"><thead><tr><th>Persona</th>${dias.map(d => `<th class="${d === S.hoy ? 'hoy' : ''} ${d === dSel ? 'sel' : ''}">${mayus(DIAS[fecha(d).getDay()])} ${fecha(d).getDate()}${abierto(d) ? '' : '<small>Cerrado</small>'}</th>`).join('')}</tr></thead>
  <tbody>${[0, 1].flatMap(k => S.personas.filter(p => p.puesto === k)).map(p => `<tr><th>${boton('enviar', p.nombre, 'enlace', `data-id="${p.id}" aria-label="Enviar la semana a ${p.nombre}"`)}<small>${puestos()[p.puesto]}, ${dura(horasSemana(S, lunes, p.id))} de ${p.horas}</small></th>${dias.map(d => `<td class="${d === dSel ? 'sel' : ''} ${abierto(d) ? '' : 'cerrado'}">${celda(d, p)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <p class="guia">Toca un turno para cambiarlo o un nombre para enviarle su semana.</p>`;
}
function hojaCambio(N, fechas, titulo, volver = '') {
  const c = comparar(S, N, fechas);
  previo = { N, fechas };
  if (!c.cambios.length) return abrir(titulo, '<p>No cambia ningún turno. Esos días ya están así o el negocio cierra.</p>');
  abrir(titulo, `<ul class="lista cambios">${c.cambios.slice(0, 14).map(x => `<li><span><strong>${x.p.nombre}</strong> ${mayus(DIAS[fecha(x.fecha).getDay()])} ${fecha(x.fecha).getDate()}</span><span><s>${mayus(x.antes)}</s> ${mayus(x.despues)}</span></li>`).join('')}</ul>${c.cambios.length > 14 ? `<p>Y ${c.cambios.length - 14} cambios más.</p>` : ''}
  ${c.avisos.length || c.huecos.length ? `<div class="nota"><h3>Antes de guardar</h3><ul>${c.avisos.map(a => `<li>${a.p.nombre}. ${a.texto}</li>`).join('')}${c.huecos.slice(0, 6).map(h => `<li>${mayus(diaCorto(S, h.fecha))}, ${huecoTxt(h)}.</li>`).join('')}${c.huecos.length > 6 ? `<li>Y ${c.huecos.length - 6} huecos más.</li>` : ''}</ul></div>` : '<p class="bien">Respeta los descansos y no deja huecos.</p>'}
  <div class="fila">${boton('guardar', c.avisos.length || c.huecos.length ? 'Guardar igualmente' : 'Guardar cambio', 'pri')}${volver || boton('cerrar', 'Cancelar', 'sec')}</div>`);
}
function hojaCelda(id, d) {
  const t = turnosDe(S, d, id), v = m => m == null ? '' : `${dos(Math.floor(m / 60))}:${dos(m % 60)}`;
  abrir(`${nombre(id)}, ${diaLargo(d)}`, `<form data-f="celda" data-id="${id}" data-d="${d}"><div class="campos horas">${[0, 1].map(k => `<label>${k ? 'Segunda entrada' : 'Entrada'}<input type="time" name="i${k}" value="${v(t[k]?.[0])}"></label><label>${k ? 'Segunda salida' : 'Salida'}<input type="time" name="f${k}" value="${v(t[k]?.[1])}"></label>`).join('')}</div><p class="guia">Deja la segunda entrada vacía si no hace turno partido.</p><p class="error" role="alert"></p><div class="fila"><button class="pri">Ver el cambio</button>${t.length ? boton('libra', 'Dejar libre', 'sec', `data-id="${id}" data-d="${d}"`) : ''}</div></form>`);
}
function leerTramos(f, n) {
  const m = x => { const v = f[x]?.value; return v ? +v.slice(0, 2) * 60 + +v.slice(3, 5) : null; }, t = [];
  for (let k = 0; k < n; k++) { const a = m('i' + k), b = m('f' + k); if (a == null && b == null) continue; if (a == null || b == null) return 'Falta una hora en uno de los tramos.'; if (b <= a) return 'La salida tiene que ser posterior a la entrada.'; t.push([a, b]); }
  t.sort((a, b) => a[0] - b[0]);
  return t.some((x, k) => k && x[0] < t[k - 1][1]) ? 'Los tramos se pisan.' : t.length ? t : 'Escribe la entrada y la salida.';
}
function hojaCubrir(h) {
  const c = candidatos(S, h);
  abrir('Quién puede cubrir', `<p>${mayus(diaCorto(S, h.fecha))}, ${puestos()[h.puesto]} de ${hora(h.i)} a ${hora(h.f)}.</p>${c.length ? `<ul class="cand">${c.map((x, k) => `<li><h3>${x.p.nombre}${k === 0 && !grave(x) ? ' <span class="mejor">Mejor opción</span>' : ''}</h3><p>${x.p.puesto === h.puesto ? `Su puesto es ${puestos()[h.puesto]}` : `Es de ${puestos()[x.p.puesto]}, pero también sabe hacerlo`}. ${turnosDe(S, h.fecha, x.p.id).length ? `Ese día trabaja ${textoTurno(turnosDe(S, h.fecha, x.p.id))}.` : 'Ese día libra.'}</p>${x.avisos.map(a => `<p class="ojo">${a}</p>`).join('')}${boton('asignar', `Asignar a ${x.p.nombre}`, k ? 'sec' : 'pri', `data-id="${x.p.id}" data-h='${JSON.stringify(h)}'`)}</li>`).join('')}</ul>` : '<p>Nadie del equipo está libre a esas horas para este puesto. Prueba a repartir el hueco editando dos turnos.</p>'}`);
}
function hojaMensaje(titulo, intro, texto) {
  abrir(titulo, `${intro}<label>Mensaje<textarea id="msj" rows="6">${esc(texto)}</textarea></label><p class="guia">Se abre WhatsApp con el texto escrito. Tú eliges el contacto y lo envías.</p><div class="fila"><a class="pri" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(texto)}">Abrir WhatsApp</a>${boton('cerrar', 'Cerrar', 'sec')}</div>`);
}

function vistaRegistro() {
  const p = persona(S, quien), dias = Object.keys(S.registro).filter(d => d.startsWith(mes) && S.registro[d][quien]?.t.length).sort();
  const meses = [...new Set(Object.keys(S.registro).map(d => d.slice(0, 7)))].sort().reverse(), nomMes = m => `${MESES[+m.slice(5) - 1]} de ${m.slice(0, 4)}`;
  const cerr = dias.filter(d => d < S.hoy), hecho = cerr.reduce((a, d) => a + suma(S.registro[d][quien].t), 0);
  const sin = cerr.filter(d => incompleta(S, d, S.registro[d][quien])).length;
  return `<h1>Registro de jornada</h1><div class="campos noprint"><label>Persona<select data-c="quien">${S.personas.map(x => `<option value="${x.id}" ${x.id === quien ? 'selected' : ''}>${x.nombre}</option>`).join('')}</select></label><label>Mes<select data-c="mes">${meses.map(m => `<option value="${m}" ${m === mes ? 'selected' : ''}>${nomMes(m)}</option>`).join('')}</select></label></div>
  <p class="solo-papel">${SECTORES[S.sector].empresa} (empresa ficticia). ${p.nombre}, contrato de ${p.horas} h semanales. ${mayus(nomMes(mes))}.</p>
  <p class="resumen"><strong>${dura(hecho)}</strong> trabajadas en ${cerr.length} días${mes === S.hoy.slice(0, 7) ? ', hasta ayer' : ''}.${sin ? ` <span class="ojo">${sin === 1 ? 'Un día está' : `${sin} días están`} sin cerrar.</span>` : ''}</p>
  <div class="fila noprint">${boton('imprimir', 'Imprimir o guardar en PDF', 'pri')}${boton('csv', 'Descargar el mes de todos (CSV)', 'sec')}</div>
  <table class="registro"><thead><tr><th>Día</th><th>Entrada</th><th>Descansos</th><th>Salida</th><th>Horas</th><th class="noprint"><span class="solo-lector">Corregir</span></th></tr></thead><tbody>${dias.map(d => {
    const r = S.registro[d][quien], c = r.corr.at(-1), curso = d === S.hoy && !r.fin, mal = incompleta(S, d, r);
    return `<tr class="${mal ? 'mal' : ''}"><td>${DIAS[fecha(d).getDay()].slice(0, 3)} ${fecha(d).getDate()}</td><td>${hora(r.t[0][0])}</td><td>${r.t.slice(1).map((t, k) => `${hora(r.t[k][1])} a ${hora(t[0])}`).join('<br>') || 'Ninguno'}</td><td>${mal ? 'Falta' : curso ? 'En curso' : hora(r.t.at(-1)[1])}</td><td>${mal || curso ? '' : hora(suma(r.t))}</td><td class="noprint">${d < S.hoy ? boton('corregir', mal ? 'Completar' : 'Corregir', 'enlace', `data-id="${quien}" data-d="${d}" aria-label="${mal ? 'Completar' : 'Corregir'} ${diaLargo(d)}"`) : ''}</td></tr>${c ? `<tr class="traza"><td colspan="6">Corregido. Antes ponía ${textoMarcas(r.corr[0].antes)}. Motivo: ${esc(c.motivo)} ${c.ok === true ? `${p.nombre} está conforme.` : c.ok === false ? `${p.nombre} no está conforme.` : `Pendiente de que ${p.nombre} lo confirme al fichar.`}</td></tr>` : ''}`; }).join('')}</tbody></table>
  ${dias.length ? '' : '<p class="guia">No hay fichajes en este mes.</p>'}
  <div class="firmas solo-papel"><p>Firma de la empresa</p><p>Firma de ${p.nombre}</p></div>
  <details class="noprint"><summary>Qué exige la ley</summary><p>Toda empresa debe registrar cada día la hora de inicio y de fin de cada persona, guardar esos registros cuatro años y tenerlos a disposición de la plantilla, sus representantes y la Inspección de Trabajo. Lo dice el <a href="https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430#a34" target="_blank" rel="noopener">artículo 34.9 del Estatuto de los Trabajadores</a>.</p><p>El decreto que obligaría a llevarlo en formato digital seguía sin aprobarse el 24 de diciembre de 2026. Hoy el papel sigue siendo válido.</p><p>Los descansos no se cuentan aquí como tiempo trabajado. Algunos convenios sí los cuentan.</p></details>`;
}
function hojaCorregir(id, d) {
  const r = S.registro[d]?.[id], v = m => m == null ? '' : `${dos(Math.floor(m / 60))}:${dos(m % 60)}`, n = Math.max(2, r.t.length), plan = turnosDe(S, d, id).at(-1);
  abrir(`${nombre(id)}, ${diaLargo(d)}`, `<p>Fichado: ${textoMarcas(r.t)}.${plan ? ` Su turno acababa a las ${hora(plan[1])}.` : ''}</p><form data-f="corregir" data-id="${id}" data-d="${d}" data-n="${n}"><div class="campos horas">${Array.from({ length: n }, (_, k) => `<label>${k ? 'Vuelve' : 'Entrada'}<input type="time" name="i${k}" value="${v(r.t[k]?.[0])}"></label><label>${k === n - 1 ? 'Salida' : 'Sale'}<input type="time" name="f${k}" value="${v(r.t[k]?.[1])}"></label>`).join('')}</div>
  <label>Motivo de la corrección<input name="motivo" required maxlength="120" placeholder="Olvidó fichar al salir"></label><p class="guia">Lo que había no se borra. ${nombre(id)} verá el cambio al fichar y podrá decir si está conforme.</p><p class="error" role="alert"></p><button class="pri">Guardar corrección</button></form>`);
}

function pintar() {
  $('#cabecera').innerHTML = `<div><b>Quenda</b><span>${SECTORES[S.sector].empresa}, demo con datos inventados</span><time>${DIAS[fecha(S.hoy).getDay()].slice(0, 3)} ${fecha(S.hoy).getDate()}, ${hora(S.reloj)}</time></div>`;
  $('#app').innerHTML = { hoy: vistaHoy, fichar: vistaFichar, turnos: vistaTurnos, registro: vistaRegistro }[vista]();
  $('#app').className = 'v-' + vista;
  $('#pestanas').innerHTML = soloFichar ? '' : [['hoy', 'Hoy'], ['fichar', 'Fichar'], ['turnos', 'Turnos'], ['registro', 'Registro']].map(([k, t]) => boton('ir', t, '', `data-v="${k}" ${k === vista ? 'aria-current="page"' : ''}`)).join('');
}

const acciones = {
  ir: d => { vista = d.v; pintar(); scrollTo(0, 0); $('#app').focus({ preventScroll: true }); },
  cerrar, deshacer: () => { if (anterior) { S = anterior; anterior = null; guardar(); pintar(); avisar('Deshecho'); } },
  pin: d => hojaPin(d.id), tecla: (d, b) => tecla(b.textContent), borrar: () => { if (sesion) { sesion.pin = sesion.pin.slice(0, -1); puntos(); } },
  fichar: d => { cerrar(); cambiar(fichar(S, d.id, d.x), `${nombre(d.id)}: ${{ entrar: 'entrada', pausa: 'pausa', salir: 'salida' }[d.x]} a las ${hora(S.reloj)}`, false); },
  conforme: d => { const N = copia(S); N.registro[d.d][d.id].corr.at(-1).ok = !!d.x; cambiar(N, d.x ? 'Corrección confirmada' : 'Queda anotado que no estás conforme', false); hojaPersona(d.id); },
  cubrir: d => hojaCubrir(JSON.parse(d.h)),
  asignar: d => {
    const h = JSON.parse(d.h), p = nombre(d.id);
    cambiar(aplicar(S, { tipo: 'cubrir', dentro: d.id, fuera: h.sin, h }), `${p} cubre ${puestos()[h.puesto]}`);
    hojaMensaje(`${p} cubre el hueco`, `<p>El turno ya está cambiado. Falta que ${p} lo confirme.</p>`, `Hola, ${p}. ¿Puedes venir ${diaCorto(S, h.fecha)} de ${hora(h.i)} a ${hora(h.f)} a ${puestos()[h.puesto]}? Dime si te va bien. Gracias.`);
  },
  preguntar: d => hojaMensaje(`Preguntar a ${nombre(d.id)}`, '', `Hola, ${nombre(d.id)}. Tu turno empezaba a las ${hora(turnosDe(S, S.hoy, d.id)[0][0])} y no te vemos fichar. ¿Va todo bien?`),
  corregir: d => hojaCorregir(d.id, d.d),
  aprobar: d => { const q = S.peticiones.find(x => x.id === +d.q), N = aplicar(S, { tipo: 'ausencia', pids: [q.pid], fechas: [q.desde, q.hasta], motivo: q.motivo }); N.peticiones = N.peticiones.filter(x => x.id !== q.id); cambiar(N, `Petición de ${nombre(q.pid)} aprobada`); },
  denegar: d => { const N = copia(S), q = N.peticiones.find(x => x.id === +d.q); N.peticiones = N.peticiones.filter(x => x !== q); cambiar(N, `Petición de ${nombre(q.pid)} denegada`); },
  hora: () => { const N = copia(S); N.reloj = Math.min(1439, N.reloj + 60); S = N; guardar(); pintar(); $('.ajustes').open = true; },
  reiniciar: () => { const N = crearDemo(S.sector); cambiar(N, 'Demo como al principio'); situar(); },
  semana: d => { lunes = mas(lunes, +d.n); diaSel = lunes; pintar(); }, dia: d => { diaSel = d.d; pintar(); $('.chips [aria-pressed=true]').focus(); },
  ejemplo: (d, b) => { orden = b.textContent; pedirOrden(); },
  dictar: (d, b) => {
    const r = new (window.SpeechRecognition || window.webkitSpeechRecognition)(); r.lang = 'es-ES'; b.disabled = true; b.textContent = 'Escuchando';
    r.onresult = e => { orden = e.results[0][0].transcript; }; r.onerror = e => avisar(e.error === 'not-allowed' ? 'Permite el micrófono en el navegador para dictar.' : 'No se ha oído bien. Prueba otra vez o escríbelo.');
    r.onend = () => { if (vista !== 'turnos') return; const hay = orden && orden !== $('#orden').value; hay ? pedirOrden() : pintar(); }; r.start();
  },
  celda: d => hojaCelda(d.id, d.d), libra: d => hojaCambio(aplicar(S, { tipo: 'turno', pids: [d.id], fechas: [d.d], tramos: [] }), [d.d], 'Revisa el cambio'),
  guardar: () => { const { N, fechas } = previo; if (!fechas.some(d => d >= lunes && d <= mas(lunes, 6))) lunes = semanaDe(fechas[0]); diaSel = fechas.find(d => d >= lunes) || lunes; orden = ''; cerrar(); cambiar(N, 'Turnos guardados'); },
  enviar: d => hojaMensaje(`La semana de ${nombre(d.id)}`, '', `Hola, ${nombre(d.id)}. Tus turnos del ${diaLargo(lunes)} al ${diaLargo(mas(lunes, 6))}:\n` + rango(lunes, mas(lunes, 6)).filter(abierto).map(x => `${mayus(DIAS[fecha(x).getDay()])} ${fecha(x).getDate()}: ${ausencia(S, x, d.id)?.motivo.toLowerCase() || textoTurno(turnosDe(S, x, d.id))}`).join('\n')),
  imprimir: () => print(),
  csv: () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([csv(S, mes)], { type: 'text/csv;charset=utf-8' })); a.href = u; a.download = `registro-jornada-${mes}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); avisar('Registro descargado'); },
};
function pedirOrden() {
  const o = interpretar(S, orden); pintar();
  if (o.error) { $('.orden .error').textContent = o.error; $('#orden').focus(); return; }
  hojaCambio(aplicar(S, o), o.fechas, 'Revisa el cambio');
}
const formularios = {
  orden: f => { orden = f.t.value.trim(); if (orden) pedirOrden(); },
  celda: f => { const t = leerTramos(f, 2); if (typeof t === 'string') return t; hojaCambio(aplicar(S, { tipo: 'turno', pids: [f.dataset.id], fechas: [f.dataset.d], tramos: t }), [f.dataset.d], 'Revisa el cambio'); },
  corregir: f => { const t = leerTramos(f, +f.dataset.n); if (typeof t === 'string') return t; const m = f.motivo.value.trim(); if (!m) return 'Escribe el motivo.'; cerrar(); cambiar(corregir(S, f.dataset.d, f.dataset.id, t, /[.!?]$/.test(m) ? m : m + '.'), 'Registro corregido', false); },
  pedir: f => { const a = f.desde.value, b = f.hasta.value || a; if (b < a) return 'La fecha final es anterior a la inicial.'; const N = copia(S); N.peticiones.push({ id: Math.max(0, ...N.peticiones.map(q => q.id)) + 1, pid: f.dataset.id, desde: a, hasta: b, motivo: f.motivo.value }); cerrar(); cambiar(N, 'Petición enviada', false); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acciones[b.dataset.a](b.dataset, b); else if (e.target === $('#hoja')) cerrar(); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target, er = formularios[f.dataset.f](f); if (er) f.querySelector('.error').textContent = er; });
document.addEventListener('change', e => {
  const c = e.target.dataset.c; if (!c) return;
  if (c === 'quien') quien = e.target.value; else if (c === 'mes') mes = e.target.value;
  else { if (c === 'sector') S.sector = e.target.value; else S.minimos[+e.target.dataset.k] = +e.target.value; guardar(); }
  pintar(); if (c === 'sector' || c === 'minimo') $('.ajustes').open = true;
  $(`[data-c="${c}"]${e.target.dataset.k ? `[data-k="${e.target.dataset.k}"]` : ''}`).focus();
});
document.addEventListener('input', e => { if (e.target.id === 'msj') $('#wa').href = 'https://wa.me/?text=' + encodeURIComponent(e.target.value); if (e.target.id === 'orden') orden = e.target.value; });
document.addEventListener('keydown', e => { if (sesion && $('#hoja').open) { if (/^\d$/.test(e.key)) tecla(e.key); else if (e.key === 'Backspace') acciones.borrar(); } });
$('#hoja').addEventListener('close', () => { sesion = null; });
// El reloj de la demo avanza de verdad mientras la página está abierta
setInterval(() => {
  if (S.reloj >= 1439) return; S.reloj++; guardar();
  if ((vista === 'hoy' || vista === 'fichar') && !$('#hoja').open && !$('.ajustes')?.open) pintar(); else $('#cabecera time').textContent = `${DIAS[fecha(S.hoy).getDay()].slice(0, 3)} ${fecha(S.hoy).getDate()}, ${hora(S.reloj)}`;
}, 60000);
cargar(); guardar(); pintar();
