{
const $ = s => document.querySelector(s), main = $('#main'), dlg = $('#dlg');
const h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const eur = c => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const fes = s => s ? s.slice(0, 10).split('-').reverse().join('/') : '';
const numero = s => { s = String(s).trim().replace(/\s|€/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = +s; return isFinite(n) ? n : 0; };
const muestra = n => n ? String(n).replace('.', ',') : '';
const redondeo = (a, b) => Math.sign(a) * Math.floor((Math.abs(a) + b / 2) / b);
const masDias = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let E, D, vista = 'nueva', fac, atras = [], dicho = { frase: '', hechos: [], avisos: [] }, filtro = '', porCarpetas = !!window.Demo, marcadas = null, ocupado = false;

let reloj;
const avisa = t => { $('#aviso').textContent = t; clearTimeout(reloj); reloj = setTimeout(() => $('#aviso').textContent = '', 7000); };
async function api(accion, cuerpo = {}) {
  if (window.Demo) { const j = Demo.accion(accion, cuerpo); E = j.estado; D = E.datos; return j; }
  let r, j;
  try {
    r = await fetch('/api/' + accion, { method: 'POST', headers: { 'X-Facturas': '1' }, body: JSON.stringify(cuerpo) });
    j = await r.json();
  } catch { throw Error('La app está cerrada. Vuelve a abrir «Facturas por voz».'); }
  if (j.estado) { E = j.estado; D = E.datos; }
  if (!r.ok) throw Error(j.error);
  return j;
}
// Evita que un doble clic emita, envíe o remese dos veces.
async function hacer(accion, cuerpo, bien) {
  if (ocupado) return;
  ocupado = true; document.body.style.cursor = 'progress';
  try { const r = await api(accion, cuerpo); if (bien) await bien(r); return r; }
  catch (e) { if (D) pinta(); const x = dlg.open && dlg.querySelector('.err'); if (x) x.textContent = e.message; else avisa(e.message); }
  finally { ocupado = false; document.body.style.cursor = ''; }
}
const vacia = () => ({ clienteID: '', fecha: E.hoy, dias: 30, irpf: 0, notas: '', ivaDefecto: 21, lineas: [] });
const cliente = id => D.clientes.find(c => c.id === id);
const recuerda = () => { try { localStorage.borrador = JSON.stringify(fac); } catch {} };
const guardaPaso = () => { atras.push(JSON.stringify(fac)); atras = atras.slice(-40); };

function cuentas(f) {
  const ls = f.lineas.map(l => ({ concepto: l.concepto, cantidad: Math.round(l.cantidad * 1e3), precio: Math.round(l.precio * 1e4), iva: +l.iva })), bases = {};
  let base = 0;
  ls.forEach(l => { l.importe = redondeo(l.cantidad * l.precio, 1e5); base += l.importe; bases[l.iva] = (bases[l.iva] || 0) + l.importe; });
  const cuotas = Object.entries(bases).sort((a, b) => b[0] - a[0]).map(([t, b]) => [t, b, redondeo(b * t, 100)]);
  const ret = redondeo(base * Math.round(f.irpf * 100), 10000);
  return { ls, base, cuotas, ret, total: base + cuotas.reduce((s, c) => s + c[2], 0) - ret };
}

// ---------- Dictado
const nativo = window.SpeechRecognition || window.webkitSpeechRecognition;
const SR = () => window.Demo && !Demo.web ? Demo.voz : nativo;
const ANDROID = /Android/i.test(navigator.userAgent);
let vacios = 0;
let rec, escucha = false;
function para() { escucha = false; try { rec?.stop(); } catch {} pintaMic(); }
function arranca() {
  const Voz_ = SR();
  if (!Voz_) return avisa('Este navegador no tiene dictado. Abre la app con Chrome o Edge, o escribe la frase debajo.');
  rec = new Voz_(); rec.lang = 'es-ES'; rec.continuous = !ANDROID; rec.interimResults = true;
  const esta = rec;
  // Chrome en Android repite resultados y marca como finales algunos parciales (confianza 0).
  let pendiente = '', cerrada = false;
  rec.onresult = e => {
    if (cerrada) return;
    let parcial = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i], t = r[0].transcript;
      if (r.isFinal && !(ANDROID && r[0].confidence === 0)) { parcial = pendiente = ''; vacios = 0; cerrada = ANDROID; entiende(t); if (cerrada) return; }
      else parcial = ANDROID ? t : parcial + t;
    }
    if (parcial) { pendiente = parcial; if ($('#oido')) $('#oido').textContent = parcial; }
  };
  rec.onerror = e => {
    const m = { 'not-allowed': 'El micrófono está bloqueado. Permítelo en el icono que hay junto a la dirección y vuelve a pulsar.', 'service-not-allowed': 'El navegador no deja usar el dictado.', 'audio-capture': 'No encuentro ningún micrófono.', network: 'El dictado necesita internet y ahora no responde. Puedes escribir la frase.' }[e.error];
    if (m) { escucha = false; pintaMic(); avisa(m); }
  };
  // El navegador corta tras un silencio; se reanuda mientras el botón siga activo.
  rec.onend = () => {
    if (esta !== rec) return;
    if (pendiente && !cerrada) { const t = pendiente; pendiente = ''; vacios = 0; entiende(t); } else if (!cerrada) vacios++;
    if (window.Demo && !Demo.web || vacios > 2) { escucha = false; vacios = 0; return pintaMic(); }
    pendiente = ''; cerrada = false;
    if (escucha && esta === rec) setTimeout(() => { if (escucha && esta === rec) try { rec.start(); } catch {} }, 250); };
  try { rec.start(); escucha = true; } catch { avisa('No se pudo encender el micrófono.'); }
  pintaMic();
}
const MIC = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="23" y="6" width="18" height="32" rx="9" fill="currentColor"/><path d="M14 30a18 18 0 0 0 36 0M32 48v10M22 58h20" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>';
const EJEMPLOS = ['Factura para el Restaurante Inventado, 3 horas de soporte y una página web', 'Factura para Mudanzas de Ejemplo, dos sesiones de fotos a ciento ochenta euros y mantenimiento de la web', 'Factura para la cafetería, formación del equipo por 240 euros en total, vence a 15 días'];
function pintaMic() { if ($('#mic')) $('#mic').hidden = !!window.Demo && !SR(); const b = $('#mic'); if (b) { b.setAttribute('aria-pressed', escucha); b.innerHTML = MIC + (escucha ? 'Escuchando. Pulsa para parar' : 'Pulsa y dicta'); } }
// En los ejemplos las palabras van apareciendo como al dictar.
let escribiendo;
function teclea(t) {
  clearInterval(escribiendo); const w = t.split(' '); let i = 0;
  main.querySelector('.ej')?.remove();
  escribiendo = setInterval(() => { const o = $('#oido'); if (!o) return clearInterval(escribiendo); o.textContent = w.slice(0, ++i).join(' '); if (i >= w.length) { clearInterval(escribiendo); entiende(t); } }, 110);
}
function entiende(frase) {
  frase = frase.trim(); if (!frase) return;
  guardaPaso();
  const antes = fac.lineas.length, r = Voz.interpretar(frase, { factura: fac, vacia: vacia(), clientes: D.clientes, conceptos: D.conceptos, hoy: E.hoy });
  fac = r.factura; dicho = { frase, hechos: r.hechos, avisos: r.avisos };
  recuerda(); pinta(antes);
  if (r.clienteNuevo) { para(); fichaCliente({ nombre: r.clienteNuevo }, `No tengo a «${r.clienteNuevo}». Rellena sus datos una vez y la próxima se completará solo.`); }
  else if (r.accion === 'emitir') revisar();
}

// ---------- Nueva factura
const opIVA = v => [21, 10, 5, 4, 0].map(t => `<option value="${t}" ${+v === t ? 'selected' : ''}>${t} %</option>`).join('');
function vNueva(desde = 1e9) {
  const c = cliente(fac.clienteID), k = cuentas(fac);
  main.innerHTML = `<div class="nueva"><section class="voz"><h1>Dicta la factura</h1>
  <button id="mic" aria-pressed="false"></button>
  <div id="oido" aria-live="polite">${h(dicho.frase) || (window.Demo ? '' : '«Factura para el Restaurante Inventado, 3 horas de soporte a 35 euros y una web a 800 euros»')}</div>
  ${window.Demo && !dicho.frase ? `<div class="ej"><span class="peq">Prueba con un ejemplo</span>${EJEMPLOS.map((x, i) => `<button data-ej="${i}">${x}</button>`).join('')}</div>` : ''}
  <form id="frase"><label for="txt">${window.Demo && !SR() ? 'Escribe la frase o usa el micrófono del teclado' : 'O escribe la frase'}</label><div class="fila" style="flex-wrap:nowrap"><input id="txt" autocomplete="off"><button class="p">Añadir</button></div></form>
  ${dicho.avisos.length ? `<ul class="mal">${dicho.avisos.map(a => `<li>${h(a)}</li>`).join('')}</ul>` : ''}
  ${dicho.hechos.length ? `<ul>${dicho.hechos.map(a => `<li>${h(a)}</li>`).join('')}</ul>` : ''}
  <div class="fila"><button id="deshacer" ${atras.length ? '' : 'disabled'}>Deshacer</button><button id="limpiar" class="t">Empezar de cero</button></div>
  <p class="peq" style="color:inherit;margin:14px 0 0">También puedes decir «IVA 10», «quita la última», «vence a 15 días», «nota…» o «emite la factura».</p></section>
  <section class="hoja"><h2>Factura</h2><div class="partes"><div><label for="fcli">Cliente</label><select id="fcli"><option value="">Elige un cliente</option>${D.clientes.map(x => `<option value="${h(x.id)}" ${x.id === fac.clienteID ? 'selected' : ''}>${h(x.nombre)}</option>`).join('')}<option value="+">Añadir cliente…</option></select>
  ${c ? `<p style="margin-top:10px">NIF ${h(c.nif)}<br>${h(c.direccion)}<br>${h(c.cp)} ${h(c.ciudad)}<br>${h(c.email) || '<span class="err">Sin correo</span>'}</p>` : ''}</div>
  <div class="g"><label class="m">Fecha<input type="date" id="ffecha" max="${E.hoy}" value="${fac.fecha}"></label><label class="m">Días para pagar<input type="number" id="fdias" min="0" max="365" value="${fac.dias}"></label><label class="m">Retención IRPF %<input id="firpf" inputmode="decimal" value="${muestra(fac.irpf)}" placeholder="0"></label><p class="m peq" id="vence" style="align-self:end">Vence el ${fes(masDias(fac.fecha, fac.dias))}</p></div></div>
  <div class="lin cab"><span>Concepto</span><span>Cantidad</span><span>Precio sin IVA</span><span>IVA</span><span class="num">Importe</span><span></span></div>
  ${fac.lineas.map((l, i) => `<div class="lin ${i >= desde ? 'ya' : ''}" data-i="${i}"><input class="con" list="conceptos" data-k="concepto" aria-label="Concepto" value="${h(l.concepto)}"><input data-k="cantidad" inputmode="decimal" aria-label="Cantidad" value="${muestra(l.cantidad)}"><input data-k="precio" inputmode="decimal" aria-label="Precio" value="${muestra(l.precio)}" placeholder="0,00"><select data-k="iva" aria-label="IVA">${opIVA(l.iva)}</select><output class="num">${eur(k.ls[i].importe)}</output><button data-quita="${i}" aria-label="Quitar línea" title="Quitar línea">×</button></div>`).join('')}
  <datalist id="conceptos">${D.conceptos.map(x => `<option value="${h(x.nombre)}">`).join('')}</datalist>
  <button id="mas" class="t">Añadir línea</button><div class="tot" id="tot"></div>
  <label for="fnotas">Notas</label><textarea id="fnotas" rows="2">${h(fac.notas)}</textarea>
  <div class="fila barra"><b id="totb"></b><button id="emitir" class="p">Revisar y emitir</button></div></section></div>`;
  pintaMic(); pintaTot();
  main.querySelectorAll('[data-ej]').forEach(b => b.onclick = () => teclea(EJEMPLOS[b.dataset.ej]));
  $('#mic').onclick = () => escucha ? para() : arranca();
  $('#frase').onsubmit = e => { e.preventDefault(); const t = $('#txt').value; entiende(t); $('#txt')?.focus(); };
  $('#deshacer').onclick = () => { fac = JSON.parse(atras.pop()); dicho = { frase: '', hechos: ['Deshecho'], avisos: [] }; recuerda(); pinta(); };
  $('#limpiar').onclick = () => { guardaPaso(); fac = vacia(); dicho = { frase: '', hechos: [], avisos: [] }; recuerda(); pinta(); };
  $('#fcli').onchange = e => {
    if (e.target.value === '+') { pinta(); return fichaCliente({}); }
    guardaPaso(); fac.clienteID = e.target.value; const x = cliente(fac.clienteID);
    if (x) { Object.assign(fac, { dias: x.dias, irpf: x.irpf, ivaDefecto: x.iva }); fac.lineas.forEach(l => { if (!l.ivaDicho) l.iva = x.iva; }); }
    recuerda(); pinta();
  };
  const campo = (id, fn) => $(id).oninput = e => { fn(e.target.value); recuerda(); pintaTot(); };
  campo('#ffecha', v => { if (v) fac.fecha = v; }); campo('#fdias', v => fac.dias = Math.min(365, Math.max(0, Math.round(+v) || 0)));
  campo('#firpf', v => fac.irpf = numero(v)); campo('#fnotas', v => fac.notas = v);
  $('#mas').onclick = () => { guardaPaso(); fac.lineas.push({ concepto: '', cantidad: 1, precio: 0, iva: fac.ivaDefecto }); recuerda(); pinta(); main.querySelectorAll('.con')[fac.lineas.length - 1].focus(); };
  main.querySelectorAll('.lin[data-i]').forEach(d => {
    const l = fac.lineas[d.dataset.i];
    d.oninput = e => {
      const q = e.target.dataset.k; if (!q) return;
      l[q] = q === 'concepto' ? e.target.value : q === 'iva' ? +e.target.value : numero(e.target.value);
      if (q === 'iva') l.ivaDicho = true;
      const x = q === 'concepto' && !l.precio && D.conceptos.find(x => x.nombre === l.concepto);
      if (x) { l.precio = x.precio / 1e4; d.querySelector('[data-k=precio]').value = muestra(l.precio); }
      d.querySelector('output').textContent = eur(cuentas(fac).ls[d.dataset.i].importe); recuerda(); pintaTot();
    };
    d.querySelector('button').onclick = () => { guardaPaso(); fac.lineas.splice(d.dataset.i, 1); recuerda(); pinta(); };
  });
  $('#emitir').onclick = revisar;
}
const totales = k => `<div><span>Base imponible</span><span class="num">${eur(k.base)}</span></div>${k.cuotas.map(([t, b, q]) => `<div><span>IVA ${t} %</span><span class="num">${eur(q)}</span></div>`).join('')}${k.ret ? `<div><span>Retención IRPF</span><span class="num">${eur(-k.ret)}</span></div>` : ''}<div class="t"><span>Total</span><span class="num">${eur(k.total)}</span></div>`;
function pintaTot() { const k = cuentas(fac); $('#tot').innerHTML = totales(k); $('#totb').textContent = eur(k.total); $('#vence').textContent = 'Vence el ' + fes(masDias(fac.fecha, fac.dias)); }

function revisar() {
  para();
  const c = cliente(fac.clienteID), k = cuentas(fac);
  if (!c) return avisa('Falta elegir el cliente.');
  if (!fac.lineas.length) return avisa('La factura no tiene ninguna línea.');
  const sin = fac.lineas.find(l => !l.precio || !l.concepto.trim());
  if (sin) return avisa(sin.concepto ? `Falta el precio de «${sin.concepto}».` : 'Hay una línea sin concepto.');
  const auto = D.correo.automatico, real = D.correo.real;
  abre(`<h2>¿Emitir esta factura?</h2><p><b>${h(c.nombre)}</b>, ${fes(fac.fecha)}, vence el ${fes(masDias(fac.fecha, fac.dias))}</p>
  <table><tbody>${fac.lineas.map((l, i) => `<tr><td>${h(muestra(l.cantidad))} × ${h(l.concepto)}</td><td class="num">${eur(k.ls[i].importe)}</td></tr>`).join('')}</tbody></table><div class="tot">${totales(k)}</div>
  <p>${window.Demo ? (auto ? `Se guardará en su carpeta y se enviará a <b>${h(c.email)}</b>. En esta demo el envío es simulado.` : 'Se guardará en su carpeta. El envío automático está apagado.') : !auto ? 'Se guardará en su carpeta. El envío automático está apagado.' : real ? `Se guardará en su carpeta y se enviará a <b>${h(c.email) || 'nadie, porque falta su correo'}</b>.` : 'Se guardará en su carpeta. El correo está en modo prueba, así que no saldrá nada: quedará una copia en «Correos de prueba».'}</p>
  <p class="peq">Después de emitirla ya no se puede cambiar. Si hay un error se anula con una rectificativa.</p><p class="err" role="alert"></p>
  <div class="fila" style="justify-content:flex-end"><button data-cerrar>Seguir editando</button><button class="p" id="si">${auto && (real || window.Demo) ? 'Emitir y enviar' : 'Emitir'}</button></div>`);
  $('#si').onclick = () => hacer('emitir', { factura: { cliente: { id: c.id }, fecha: fac.fecha, vencimiento: masDias(fac.fecha, fac.dias), irpf: fac.irpf, notas: fac.notas, lineas: k.ls } }, r => {
    dlg.close(); const f = D.facturas.find(x => x.id === r.id);
    fac = vacia(); atras = []; dicho = { frase: '', hechos: [], avisos: [] }; recuerda(); marcadas = null; ir('facturas'); if (window.Demo && f.enviada) verCorreo(f);
    if (!window.Demo || !f.enviada) avisa(r.avisoEnvio ? `Factura ${f.numero} emitida, pero no se envió: ${r.avisoEnvio}` : `Factura ${f.numero} emitida` + (f.enviada ? (window.Demo ? ` y enviada a ${f.enviadaA} (simulado).` : f.envioPrueba ? '. Correo de prueba guardado.' : ` y enviada a ${f.enviadaA}.`) : '.'));
  });
}

// ---------- Diálogos y formularios
function abre(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.querySelectorAll('[data-cerrar]').forEach(b => b.onclick = () => dlg.close()); }
function confirma(t, texto, boton, fn) {
  abre(`<h2>${h(t)}</h2><p>${h(texto)}</p><p class="err" role="alert"></p><div class="fila" style="justify-content:flex-end"><button data-cerrar>Cancelar</button><button class="p" id="si">${h(boton)}</button></div>`);
  $('#si').onclick = fn;
}
const campoF = (o, k, t, cl = '', ex = '') => `<label class="${cl}">${t}<input name="${k}" value="${h(typeof o[k] === 'number' ? muestra(o[k]) || 0 : o[k])}" ${ex}></label>`;
const lee = f => Object.fromEntries([...f.elements].filter(e => e.name).map(e => [e.name, e.type === 'checkbox' ? e.checked : e.dataset.n !== undefined ? numero(e.value) : e.value.trim()]));
function fichaCliente(c, texto = '') {
  c = { iva: 21, irpf: 0, dias: 30, ...c };
  abre(`<form id="fc" novalidate><h2>${c.id ? h(c.nombre) : 'Cliente nuevo'}</h2>${texto ? `<p>${h(texto)}</p>` : ''}<div class="g">
  ${campoF(c, 'nombre', 'Nombre o razón social', 'm')}${campoF(c, 'alias', 'Otras formas de decirlo, separadas por comas', 'm')}
  ${campoF(c, 'nif', 'NIF')}${campoF(c, 'email', 'Correo para las facturas', '', 'type="email"')}${campoF(c, 'dias', 'Días para pagar', '', 'data-n inputmode="numeric"')}
  ${campoF(c, 'direccion', 'Dirección', 'x')}${campoF(c, 'cp', 'Código postal')}${campoF(c, 'ciudad', 'Población')}${campoF(c, 'provincia', 'Provincia')}
  <label class="m">IVA habitual<select name="iva" data-n>${opIVA(c.iva)}</select></label>${campoF(c, 'irpf', 'Retención IRPF %', 'm', 'data-n inputmode="decimal"')}</div>
  <h2 style="margin-top:22px">Recibo SEPA</h2><p class="peq">Para cobrarle por el banco necesitas la orden de domiciliación firmada por el cliente.</p><div class="g">
  ${campoF(c, 'iban', 'IBAN', 'x')}${campoF(c, 'mandato', 'Referencia del mandato', 'm')}${campoF(c, 'fechaMandato', 'Fecha de firma', 'm', `type="date" max="${E.hoy}"`)}</div>
  <label class="c"><input type="checkbox" name="pagoUnico" ${c.pagoUnico ? 'checked' : ''}>El mandato es para un solo cobro</label>
  <p class="err" role="alert"></p><div class="fila" style="justify-content:flex-end">${c.id ? '<button type="button" class="t" id="borra">Borrar cliente</button>' : ''}<button type="button" data-cerrar>Cancelar</button><button class="p">Guardar cliente</button></div></form>`);
  $('#fc').onsubmit = e => {
    e.preventDefault();
    hacer('cliente', { cliente: { ...lee(e.target), id: c.id || '' } }, r => {
      dlg.close();
      if (vista === 'nueva') { const x = cliente(r.id); Object.assign(fac, { clienteID: x.id, dias: x.dias, irpf: x.irpf, ivaDefecto: x.iva }); fac.lineas.forEach(l => { if (!l.ivaDicho) l.iva = x.iva; }); recuerda(); }
      pinta(); avisa('Cliente guardado.');
    });
  };
  if (c.id) $('#borra').onclick = () => confirma('¿Borrar este cliente?', `Se borrará la ficha de ${c.nombre}. Sus facturas y su carpeta se conservan.`, 'Borrar cliente', () => hacer('borrarCliente', { id: c.id }, () => { dlg.close(); if (fac.clienteID === c.id) fac.clienteID = ''; pinta(); }));
}

// ---------- Facturas
function estadoF(f) {
  if (f.rectifica) return ['Rectifica ' + f.rectifica, '']; if (f.rectificada) return ['Anulada', ''];
  if (f.cobrada) return ['Cobrada', 'ok']; if (f.remesa) return ['En remesa', 'oro']; if (f.devuelta) return ['Recibo devuelto', 'mal'];
  return f.vencimiento < E.hoy ? ['Vencida', 'mal'] : ['Pendiente', 'oro'];
}
const envioF = f => window.Demo && f.enviada && !f.errorEnvio ? `<span class="e ok">Enviada ${fes(f.enviada)}</span>` : f.errorEnvio ? `<span class="e mal" title="${h(f.errorEnvio)}">Envío fallido</span>` : f.enviada ? `<span class="e ${f.envioPrueba ? '' : 'ok'}" title="${h(f.enviadaA)}">${f.envioPrueba ? 'Correo de prueba' : 'Enviada ' + fes(f.enviada)}</span>` : '<span class="e">Sin enviar</span>';
function tablaF(fs) {
  return `<table><thead><tr><th>Factura</th><th>Cliente</th><th>Estado</th><th class="num">Total</th><th></th></tr></thead><tbody>${fs.map(f => { const [t, k] = estadoF(f); return `<tr><td><b>${h(f.numero)}</b><br><span class="peq">${fes(f.fecha)}</span></td><td>${h(f.cliente.nombre)}</td><td><div class="fila"><span class="e ${k}">${h(t)}</span>${envioF(f)}</div></td><td class="num">${eur(f.total)}</td><td><button data-ver="${f.id}">Ver</button></td></tr>`; }).join('')}</tbody></table>`;
}
function vFacturas() {
  const q = filtro.toLowerCase(), fs = D.facturas.filter(f => (f.numero + ' ' + f.cliente.nombre + ' ' + f.lineas.map(l => l.concepto).join(' ')).toLowerCase().includes(q)).reverse();
  const pend = D.facturas.filter(f => !f.cobrada && !f.rectifica && !f.rectificada).reduce((s, f) => s + f.total, 0);
  const g = {}; fs.forEach(f => { const k = f.archivo.split(/[\\/]/).slice(1, 3).join(' / '); (g[k] ||= []).push(f); });
  const cuerpo = !D.facturas.length ? '<div class="vacio"><h2>Aún no hay facturas</h2><p>Dicta la primera y aparecerá aquí, ya guardada en la carpeta de su cliente.</p><button class="p" id="ira">Dictar una factura</button></div>'
    : !fs.length ? '<div class="vacio"><p>Ninguna factura coincide con la búsqueda.</p></div>'
    : porCarpetas ? `<div class="car">${Object.entries(g).sort().map(([k, v], n) => `<details ${n < 2 || filtro ? 'open' : ''}><summary>${h(k)} (${v.length})</summary>${tablaF(v)}</details>`).join('')}</div>` : tablaF(fs);
  main.innerHTML = `<div class="fila sep"><div><h1>Facturas</h1><p style="margin:6px 0 0">Pendiente de cobro: <b>${eur(pend)}</b></p></div><div class="fila"><input id="q" class="mini" type="search" aria-label="Buscar facturas" placeholder="Buscar" value="${h(filtro)}"><button id="modo" aria-pressed="${porCarpetas}">${porCarpetas ? 'Ver en lista' : 'Ver por carpetas'}</button>${window.Demo ? '' : '<button id="abrir">Abrir carpeta</button>'}</div></div><div class="caja">${cuerpo}</div>`;
  $('#q').oninput = e => { filtro = e.target.value; const p = e.target.selectionStart; vFacturas(); $('#q').focus(); $('#q').setSelectionRange(p, p); };
  $('#modo').onclick = () => { porCarpetas = !porCarpetas; pinta(); };
  if ($('#abrir')) $('#abrir').onclick = () => hacer('carpeta');
  if ($('#ira')) $('#ira').onclick = () => ir('nueva');
  main.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => ficha(b.dataset.ver));
}
const hoja = f => `<div class="papel"><div class="partes"><div><span class="peq">De</span><br><b>${h(f.emisor.nombre)}</b><br>NIF ${h(f.emisor.nif)}</div><div><span class="peq">Para</span><br><b>${h(f.cliente.nombre)}</b><br>NIF ${h(f.cliente.nif)}</div></div><p class="peq">Fecha ${fes(f.fecha)}, vence ${fes(f.vencimiento)}</p>${f.lineas.map(l => `<div class="ren"><span>${h(muestra(l.cantidad / 1e3))} × ${h(l.concepto)}</span><span class="num">${eur(l.importe)}</span></div>`).join('')}<div class="tot">${totales({ base: f.base, cuotas: f.cuotas.map(c => [c.tipo, c.base, c.cuota]), ret: f.retencion, total: f.total })}</div>${f.notas ? `<p>${h(f.notas)}</p>` : ''}</div>`;
function verCorreo(f) {
  const m = Demo.correoDe(f);
  abre(`<h2>Correo enviado</h2><p class="peq">Simulado: en la demo no sale ningún correo.</p><p><span class="peq">Para</span><br>${h(m.para)}</p><p><span class="peq">Asunto</span><br><b>${h(m.asunto)}</b></p><p class="papel" style="white-space:pre-line">${h(m.texto)}</p><p><span class="e oro">Factura ${h(f.numero)}.pdf</span></p><div class="fila" style="justify-content:flex-end"><button id="vf">Ver factura</button><button class="p" data-cerrar>Cerrar</button></div>`);
  $('#vf').onclick = () => ficha(f.id);
}
async function baja(nombre, fn) {
  try { await Demo.guardar(nombre, await fn()); }
  catch (e) { if (e?.code !== 'declined') avisa(e?.code === 'host_unavailable' ? 'Aquí no se pueden guardar archivos. Abre el enlace en Chrome.' : 'No se pudo descargar el archivo.'); }
}
function ficha(id) {
  const f = D.facturas.find(x => x.id === id), [t, k] = estadoF(f), viva = !f.rectifica && !f.rectificada;
  abre(`<div class="fila sep"><h2 style="margin:0">${h(f.numero)} · ${h(f.cliente.nombre)}</h2><button data-cerrar>Cerrar</button></div>
  <div class="fila"><span class="e ${k}">${h(t)}</span>${envioF(f)}<b>${eur(f.total)}</b></div>${f.errorEnvio ? `<p class="err">${h(f.errorEnvio)}</p>` : ''}
  ${window.Demo ? hoja(f) : `<iframe src="/pdf/${f.id}#view=FitH" title="PDF de la factura" style="width:100%;height:46vh;border:1px solid var(--raya);margin:14px 0"></iframe>`}
  <p class="peq">${h(f.archivo)}</p><p class="err" role="alert"></p>
  <div class="fila"><button class="p" id="env">${f.enviada && !f.envioPrueba ? 'Volver a enviar' : 'Enviar por correo'}</button>${window.Demo ? `${f.enviada ? '<button id="vc">Ver correo</button>' : ''}${Demo.guardar ? '<button id="pdf">Descargar PDF</button>' : ''}` : '<button id="carp">Abrir carpeta</button>'}
  ${viva ? `<button id="cob">${f.cobrada ? 'Marcar como pendiente' : 'Marcar como cobrada'}</button>` : ''}${viva && f.remesa ? '<button id="dev">Recibo devuelto</button>' : ''}${viva ? '<button class="t" id="rec">Anular con rectificativa</button>' : ''}</div>`);
  const sigue = m => () => { pinta(); ficha(id); avisa(m); };
  $('#env').onclick = () => hacer('enviar', { id }, sigue(window.Demo ? 'Envío simulado. No ha salido ningún correo.' : D.correo.real ? 'Factura enviada.' : 'Correo de prueba guardado. No ha salido nada.'));
  if ($('#vc')) $('#vc').onclick = () => verCorreo(f);
  if ($('#pdf')) $('#pdf').onclick = () => baja(`${f.numero}.pdf`, () => Demo.pdf(f));
  if ($('#carp')) $('#carp').onclick = () => hacer('carpeta', { id });
  if ($('#cob')) $('#cob').onclick = () => hacer('cobrada', { id }, sigue('Estado cambiado.'));
  if ($('#dev')) $('#dev').onclick = () => hacer('devuelta', { id }, sigue('Marcada como devuelta. Ya puedes incluirla en otra remesa.'));
  if ($('#rec')) $('#rec').onclick = () => confirma('¿Anular esta factura?', `Se emitirá una rectificativa por ${eur(-f.total)}${D.correo.automatico && D.correo.real ? ' y se enviará al cliente' : ''}. No se puede deshacer.`, 'Emitir rectificativa', () => hacer('rectificar', { id }, r => { dlg.close(); pinta(); avisa(r.avisoEnvio ? 'Rectificativa emitida, pero no se envió: ' + r.avisoEnvio : 'Rectificativa emitida.'); }));
}

// ---------- Clientes
function vClientes() {
  main.innerHTML = `<div class="fila sep"><h1>Clientes</h1><button class="p" id="mas">Añadir cliente</button></div><div class="caja">${D.clientes.length ? `<table><thead><tr><th>Cliente</th><th>Correo</th><th>Recibo SEPA</th><th></th></tr></thead><tbody>${D.clientes.map(c => `<tr><td><b>${h(c.nombre)}</b>${c.demo && !window.Demo ? ' <span class="e">Datos inventados</span>' : ''}<br><span class="peq">${h(c.nif)}</span></td><td>${h(c.email) || 'Sin correo'}</td><td>${E.faltaSEPA[c.id] ? `<span class="e">Falta ${h(E.faltaSEPA[c.id])}</span>` : '<span class="e ok">Listo</span>'}</td><td><button data-c="${h(c.id)}">Editar</button></td></tr>`).join('')}</tbody></table>` : '<div class="vacio"><p>Añade un cliente y se completará solo al dictar su nombre.</p></div>'}</div>`;
  $('#mas').onclick = () => fichaCliente({});
  main.querySelectorAll('[data-c]').forEach(b => b.onclick = () => fichaCliente(cliente(b.dataset.c)));
}

// ---------- SEPA
function verXML(id) {
  const r = D.remesas.find(x => x.id === id);
  abre(`<h2>Fichero para el banco</h2><p>${r.recibos === 1 ? '1 recibo' : r.recibos + ' recibos'} por <b>${eur(r.total)}</b>, con cobro el ${fes(r.cobro)}. Este es el fichero que se subiría a CaixaBankNow.</p><pre class="papel">${h(r.xml)}</pre><div class="fila" style="justify-content:flex-end">${Demo.guardar ? '<button id="bx">Descargar (ZIP)</button>' : ''}<button class="p" data-cerrar>Cerrar</button></div>`);
  if ($('#bx')) $('#bx').onclick = () => baja(r.id + '.zip', () => Demo.zip(r.id + '.xml', r.xml));
}
let cobro, version = 'pain.008.001.08', agrupar = false;
function vSepa() {
  const fs = D.facturas.filter(f => !f.cobrada && !f.remesa && !f.rectifica && !f.rectificada && f.total > 0);
  const falta = f => cliente(f.cliente.id) ? E.faltaSEPA[f.cliente.id] : 'la ficha del cliente';
  marcadas ||= new Set(fs.filter(f => !falta(f)).map(f => f.id));
  cobro ||= E.cobro;
  main.innerHTML = `<div class="fila sep"><div><h1>Remesa SEPA</h1><p style="margin:6px 0 0">Junta facturas pendientes en un fichero de recibos para subirlo a tu banco.</p></div>${window.Demo ? '' : '<button id="abrir">Abrir carpeta de remesas</button>'}</div>
  <div class="caja">${fs.length ? `<table><thead><tr><th style="width:52px"></th><th>Factura</th><th>Cliente</th><th>Vence</th><th class="num">Importe</th></tr></thead><tbody>${fs.map(f => `<tr><td><input type="checkbox" data-f="${f.id}" aria-label="Incluir ${h(f.numero)}" ${marcadas.has(f.id) ? 'checked' : ''} ${falta(f) ? 'disabled' : ''} style="width:22px;min-height:22px;accent-color:#1c1c1a"></td><td><b>${h(f.numero)}</b></td><td>${h(f.cliente.nombre)}${falta(f) ? `<br><span class="e mal">Falta ${h(falta(f))}</span>` : ''}${f.devuelta ? '<br><span class="e mal">Recibo devuelto</span>' : ''}</td><td>${fes(f.vencimiento)}</td><td class="num">${eur(f.total)}</td></tr>`).join('')}</tbody></table>` : '<div class="vacio"><p>No hay facturas pendientes que cobrar.</p></div>'}</div>
  ${fs.length ? `<div class="pie"><div><span id="cuantas"></span><br><b id="suma"></b></div><label>Fecha de cobro<input type="date" id="cobro" value="${cobro}"></label><label>Formato<select id="ver"><option value="pain.008.001.08">pain.008.001.08 (actual)</option><option value="pain.008.001.02" ${version.endsWith('02') ? 'selected' : ''}>pain.008.001.02 (antiguo)</option></select></label><label class="c"><input type="checkbox" id="agr" ${agrupar ? 'checked' : ''}>Un solo recibo por cliente</label><button class="p" id="crear">Crear remesa</button></div>` : ''}
  <div class="caja" style="margin-top:18px"><h2>Remesas creadas</h2>${D.remesas.length ? `<table><thead><tr><th>Remesa</th><th>Cobro</th><th>Recibos</th><th class="num">Total</th><th></th></tr></thead><tbody>${[...D.remesas].reverse().map(r => { const v = D.facturas.filter(f => f.remesa === r.id); const cob = v.length && v.every(f => f.cobrada); return `<tr><td><b>${h(r.id)}</b>${window.Demo ? '' : `<br><span class="peq">${h(r.archivo)}</span>`}</td><td>${fes(r.cobro)}</td><td>${r.recibos}</td><td class="num">${eur(r.total)}</td><td>${r.xml ? `<button data-xml="${r.id}">Ver fichero</button> ` : ''}${r.anulada ? '<span class="e">Anulada</span>' : cob ? '<span class="e ok">Cobrada</span>' : v.length ? `<div class="fila"><button data-cob="${r.id}">Marcar cobrada</button><button class="t" data-anu="${r.id}">Anular</button></div>` : '<span class="e mal">Devuelta</span>'}</td></tr>`; }).join('')}</tbody></table>` : '<p>Todavía no has creado ninguna.</p>'}
  <p class="peq" style="margin-top:14px">En CaixaBankNow, dentro de la banca de empresas, busca la opción de cargar ficheros, elige el XML y firma. La app no se conecta con el banco. Puede que tu oficina tenga que activarte antes la emisión de recibos.</p></div>`;
  const suma = () => { const s = fs.filter(f => marcadas.has(f.id)); if (!$('#suma')) return; $('#suma').textContent = eur(s.reduce((a, f) => a + f.total, 0)); $('#cuantas').textContent = s.length === 1 ? '1 factura' : s.length + ' facturas'; $('#crear').disabled = !s.length; };
  suma();
  main.querySelectorAll('[data-f]').forEach(c => c.onchange = () => { c.checked ? marcadas.add(c.dataset.f) : marcadas.delete(c.dataset.f); suma(); });
  if ($('#abrir')) $('#abrir').onclick = () => hacer('carpeta', { que: 'remesas' });
  main.querySelectorAll('[data-xml]').forEach(b => b.onclick = () => verXML(b.dataset.xml));
  if (fs.length) {
    $('#cobro').onchange = e => cobro = e.target.value; $('#ver').onchange = e => version = e.target.value; $('#agr').onchange = e => agrupar = e.target.checked;
    $('#crear').onclick = () => hacer('remesa', { facturas: fs.filter(f => marcadas.has(f.id)).map(f => f.id), cobro, version, agrupar }, r => { marcadas = null; pinta(); if (window.Demo) verXML(r.id); else avisa(`Remesa ${r.id} creada en «Remesas SEPA».`); });
  }
  main.querySelectorAll('[data-cob]').forEach(b => b.onclick = () => hacer('cobrarRemesa', { id: b.dataset.cob }, () => { pinta(); avisa('Remesa cobrada.'); }));
  main.querySelectorAll('[data-anu]').forEach(b => b.onclick = () => confirma('¿Anular la remesa?', 'Sus facturas volverán a estar pendientes. Hazlo solo si no la has enviado al banco o la has cancelado allí. El archivo XML no se borra.', 'Anular remesa', () => hacer('anularRemesa', { id: b.dataset.anu }, () => { dlg.close(); marcadas = null; pinta(); })));
}

// ---------- Ajustes
function vAjustes() {
  const e = D.empresa, c = D.correo;
  if (window.Demo) return vAjustesDemo(e, c);
  main.innerHTML = `<h1 style="margin-bottom:18px">Ajustes</h1><form class="caja" id="fe" novalidate><h2>Tu empresa</h2><div class="g">
  ${campoF(e, 'nombre', 'Nombre o razón social', 'm')}${campoF(e, 'nif', 'NIF', 'm')}${campoF(e, 'direccion', 'Dirección', 'x')}${campoF(e, 'cp', 'Código postal')}${campoF(e, 'ciudad', 'Población')}${campoF(e, 'provincia', 'Provincia')}
  ${campoF(e, 'email', 'Correo')}${campoF(e, 'telefono', 'Teléfono')}${campoF(e, 'serie', 'Letras de la serie (opcional)')}
  ${campoF(e, 'iban', 'IBAN donde cobras', 'x')}${campoF(e, 'bic', 'BIC del banco', 'm')}${campoF(e, 'sufijo', 'Sufijo SEPA', 'm')}</div>
  <p class="peq" style="margin-top:12px">Identificador de acreedor calculado: <b>${h(E.acreedor)}</b>. Comprueba que coincide con el de tu contrato con el banco. El BIC de CaixaBank es CAIXESBBXXX.</p><button class="p">Guardar empresa</button></form>
  <form class="caja" id="fm" novalidate><h2>Correo</h2><label class="c"><input type="checkbox" name="automatico" ${c.automatico ? 'checked' : ''}>Enviar cada factura al cliente en cuanto se emite</label>
  <label class="c"><input type="checkbox" name="real" ${c.real ? 'checked' : ''}>Enviar correos de verdad. Apagado, solo se guarda una copia en «Correos de prueba»</label><div class="g">
  ${campoF(c, 'servidor', 'Servidor de salida (SMTP)', 'm')}${campoF(c, 'puerto', 'Puerto', 'm', 'data-n inputmode="numeric"')}${campoF(c, 'usuario', 'Tu correo', 'm', 'type="email"')}
  <label class="m">Contraseña<input type="password" name="clave" autocomplete="off" placeholder="${c.tieneClave ? 'Guardada. Escribe para cambiarla' : ''}"></label>
  ${campoF(c, 'asunto', 'Asunto', 'x')}<label class="x">Mensaje<textarea name="texto" rows="7">${h(c.texto)}</textarea></label></div>
  <p class="peq" style="margin-top:12px">En Gmail no sirve tu contraseña normal: crea una <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">contraseña de aplicación</a>. Se guarda cifrada en este ordenador. Puedes usar {numero}, {cliente}, {total}, {fecha}, {vencimiento} y {empresa}.</p>
  <div class="fila"><button class="p">Guardar correo</button><button type="button" id="prueba">Enviarme una prueba</button></div></form>
  <section class="caja"><h2>Archivos y privacidad</h2><p>Todo se guarda en <b>${h(E.carpeta)}</b>. Haz copia de esa carpeta de vez en cuando.</p><p>Al dictar, el navegador manda el audio a su servicio de reconocimiento de voz (Google en Chrome, Microsoft en Edge). El resto no sale de tu ordenador, salvo los correos que envíes.</p>
  <p><b>Versión de demostración.</b> No cumple todavía VERI*FACTU, así que no la uses ni la vendas para facturar de verdad.</p>
  <div class="fila"><button id="abrir">Abrir carpeta</button><button id="cerrar">Cerrar la app</button></div></section>`;
  $('#fe').onsubmit = ev => { ev.preventDefault(); hacer('empresa', { empresa: lee(ev.target) }, () => { pinta(); avisa('Empresa guardada.'); }); };
  $('#fm').onsubmit = ev => { ev.preventDefault(); hacer('correo', { correo: lee(ev.target) }, () => { pinta(); avisa('Correo guardado.'); }); };
  $('#prueba').onclick = () => hacer('probarCorreo', {}, () => avisa('Prueba enviada a tu propio correo.'));
  $('#abrir').onclick = () => hacer('carpeta');
  $('#cerrar').onclick = () => hacer('cerrar', {}, () => { document.body.innerHTML = '<main class="vacio"><h1>App cerrada</h1><p style="margin-top:14px">Ya puedes cerrar esta ventana.</p></main>'; });
}

function vAjustesDemo(e, c) {
  main.innerHTML = `<h1 style="margin-bottom:18px">Ajustes</h1><form class="caja" id="fe" novalidate><h2>Tu empresa</h2><p>Pon el nombre del negocio al que le enseñas la demo y saldrá en sus facturas.</p><div class="g">${campoF(e, 'nombre', 'Nombre o razón social', 'm')}${campoF(e, 'nif', 'NIF', 'm')}${campoF(e, 'direccion', 'Dirección', 'x')}${campoF(e, 'cp', 'Código postal')}${campoF(e, 'ciudad', 'Población')}${campoF(e, 'telefono', 'Teléfono')}${campoF(e, 'iban', 'IBAN donde cobras', 'x')}</div><button class="p" style="margin-top:16px">Guardar empresa</button></form>
  <form class="caja" id="fm" novalidate><h2>Correo</h2><label class="c"><input type="checkbox" name="automatico" ${c.automatico ? 'checked' : ''}>Enviar cada factura al cliente en cuanto se emite</label><div class="g">${campoF(c, 'asunto', 'Asunto', 'x')}<label class="x">Mensaje<textarea name="texto" rows="6">${h(c.texto)}</textarea></label></div><button class="p" style="margin-top:16px">Guardar correo</button></form>
  <section class="caja"><h2>Demo</h2><p>Todos los datos son inventados y se guardan solo en este navegador. No salen correos ni se conecta con ningún banco. No sirve para facturar de verdad.</p>${Demo.web ? '<p>Al dictar, el navegador puede mandar el audio a su servicio de voz (Google en Chrome, Apple en iPhone).</p>' : ''}<button id="rei">Reiniciar la demo</button></section>`;
  $('#fe').onsubmit = ev => { ev.preventDefault(); hacer('empresa', { empresa: lee(ev.target) }, () => { pinta(); avisa('Empresa guardada.'); }); };
  $('#fm').onsubmit = ev => { ev.preventDefault(); hacer('correo', { correo: lee(ev.target) }, () => { pinta(); avisa('Correo guardado.'); }); };
  $('#rei').onclick = () => confirma('¿Reiniciar la demo?', 'Se borra lo que hayas hecho y vuelven los datos de ejemplo.', 'Reiniciar', () => hacer('reiniciar', {}, () => { dlg.close(); fac = vacia(); atras = []; dicho = { frase: '', hechos: [], avisos: [] }; recuerda(); ir('nueva'); }));
}

const V = { nueva: [window.Demo ? 'Nueva' : 'Nueva factura', vNueva], facturas: ['Facturas', vFacturas], clientes: ['Clientes', vClientes], sepa: ['SEPA', vSepa], ajustes: ['Ajustes', vAjustes] };
function pinta(x) {
  $('#nav').innerHTML = Object.entries(V).map(([k, v]) => `<button data-v="${k}" ${k === vista ? 'aria-current="page"' : ''}>${v[0]}</button>`).join('');
  $('#nav').querySelectorAll('button').forEach(b => b.onclick = () => ir(b.dataset.v));
  V[vista][1](x);
  if (!window.Demo && D.clientes.some(c => c.demo) && (vista === 'clientes' || vista === 'facturas')) main.insertAdjacentHTML('afterbegin', '<p class="demo" style="max-width:none">Hay clientes puestos como ejemplo. Su NIF, dirección, correo e IBAN son inventados.</p>');
}
function ir(v) { if (v !== vista) para(); vista = v; if (v === 'sepa') marcadas = null; pinta(); scrollTo(0, 0); }
(async () => {
  try { E = window.Demo ? Demo.estado() : await (await fetch('/api/estado')).json(); D = E.datos; } catch { main.textContent = 'La app está cerrada. Vuelve a abrir «Facturas por voz».'; return; }
  fac = vacia();
  try { const b = JSON.parse(localStorage.borrador); if (b?.lineas?.length) { fac = { ...fac, ...b }; if (!cliente(fac.clienteID)) fac.clienteID = ''; } } catch {}
  pinta();
  if (window.Demo) { Demo.conVoz = Demo.sinVoz = pintaMic; return; }
  const ping = () => fetch('/api/hola').catch(() => {}); ping(); setInterval(ping, 20000);
})();
}
