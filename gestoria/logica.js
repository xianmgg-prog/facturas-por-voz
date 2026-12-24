// Cálculos de la demo, sin nada de pantalla.
const llano = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const redondo = n => Math.round((n + Number.EPSILON) * 100) / 100;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const partes = s => { const [a, m, d] = s.split('-').map(Number); return [a, m - 1, d]; };
const masDias = (s, n) => { const [a, m, d] = partes(s); return new Date(Date.UTC(a, m, d + n)).toISOString().slice(0, 10); };
const diasEntre = (a, b) => Math.round((Date.UTC(...partes(b)) - Date.UTC(...partes(a))) / 864e5);
const fecha = s => { const [a, m, d] = partes(s); return `${d} de ${MESES[m]}`; };
const corta = s => s.split('-').reverse().join('/');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/* ---------- Trimestre y plazos ---------- */
// Si el último día cae en fin de semana, pasa al lunes. No mira festivos.
const habil = s => { const [a, m, d] = partes(s), sem = new Date(Date.UTC(a, m, d)).getUTCDay(); return masDias(s, sem === 6 ? 2 : sem === 0 ? 1 : 0); };
function trimestre(n, ano) {
  const cuarto = n === 4, mes = cuarto ? `${ano + 1}-01` : `${ano}-${String(n * 3 + 1).padStart(2, '0')}`;
  return { n, ano, inicio: `${ano}-${String(n * 3 - 2).padStart(2, '0')}-01`, fin: masDias(`${mes}-01`, -1), retenciones: habil(`${mes}-20`), iva: habil(`${mes}-${cuarto ? 30 : 20}`) };
}
// Se trabaja en el trimestre anterior mientras su plazo de IVA siga abierto
function trimestreEn(hoy) {
  const [a, m] = partes(hoy), n = Math.floor(m / 3) + 1, ant = n === 1 ? trimestre(4, a - 1) : trimestre(n - 1, a);
  return ant.iva >= hoy ? ant : trimestre(n, a);
}
function limitePapeles(t, hoy) { const l = masDias(t.retenciones, -10), pronto = masDias(hoy, 2); return l > hoy ? l : pronto < t.iva ? pronto : t.iva; }

/* ---------- Reclamar papeles ---------- */
const enLista = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`;
const faltanDe = c => c.pide.filter(d => !c.tiene.includes(d));
function reclamacion(c, t, limite) {
  const f = faltanDe(c), que = f.map(d => '• ' + DOCS[d]).join('\n'), n = c.avisos, tri = `${t.n}.º trimestre`;
  return [
    `Hola, ${c.contacto}. Estamos preparando los impuestos del ${tri} y nos falta esto:\n${que}\n\n¿Nos lo mandas antes del ${fecha(limite)}? Vale una foto o el PDF por aquí. Gracias.`,
    `Hola, ${c.contacto}. Te recordamos que para el ${tri} todavía nos falta:\n${que}\n\nLo necesitamos antes del ${fecha(limite)}. Si algo no lo tienes o este trimestre no hay, dínoslo y lo quitamos de la lista.`,
    `Hola, ${c.contacto}. Seguimos sin recibir:\n${que}\n\nEl plazo del IVA termina el ${fecha(t.iva)}. Si no nos llega antes del ${fecha(limite)}, quizá no podamos revisar todo a tiempo, y presentar tarde lleva recargo. ¿Te llamamos y lo vemos?`
  ][Math.min(n, 2)];
}
const estadoDe = c => { const f = faltanDe(c).length; return !f ? 'verde' : c.tiene.length ? 'amarilla' : 'rosa'; };

/* ---------- NIF ---------- */
const letraDni = n => 'TRWAGMYFPDXBNJZSQVHLCKE'[n % 23];
function digitoCif(siete) {
  let s = 0;
  [...siete].forEach((c, i) => { const d = +c * (i % 2 ? 1 : 2); s += d > 9 ? d - 9 : d; });
  return (10 - s % 10) % 10;
}
const dni = n => String(n).padStart(8, '0') + letraDni(n);
const cif = n => { const s = String(n).padStart(7, '0'); return 'B' + s + digitoCif(s); };
function nifValido(v) {
  let m = v.match(/^([XYZ]?)(\d{7,8})([A-Z])$/);
  if (m && (m[1] ? m[2].length === 7 : m[2].length === 8)) return letraDni(+((m[1] ? 'XYZ'.indexOf(m[1]) : '') + m[2])) === m[3];
  m = v.match(/^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/);
  if (!m) return false;
  const d = digitoCif(m[2]);
  return m[3] === String(d) || m[3] === 'JABCDEFGHI'[d];
}

/* ---------- Leer una factura ---------- */
// 1.234,56 · 1234,56 · 1234.56
function importe(t) {
  if (!t) return null;
  t = t.replace(/[.,]$/, '');
  const m = t.match(/^(.*?)(?:[.,](\d{1,2}))?$/);
  return +(m[1].replace(/[.,]/g, '') + '.' + (m[2] || '0'));
}
function leerFecha(t) {
  let m = t.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/), d, me, a;
  if (m) [, d, me, a] = m.map(Number);
  else if ((m = llano(t).match(new RegExp(`\\b(\\d{1,2}) de (${MESES.join('|')}) (?:de |del )?(\\d{4})`)))) { d = +m[1]; me = MESES.indexOf(m[2]) + 1; a = +m[3]; }
  if (!m || me < 1 || me > 12 || d < 1 || d > new Date(a, me, 0).getDate()) return '';
  return `${a}-${String(me).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const N = '(-?\\d[\\d.,]*)';
function leerFactura(txt, clientes) {
  const f = { emisor: '', nif: '', cliente: '', conNif: false, sentido: 'recibida', numero: '', fecha: leerFecha(txt), base: null, tipo: null, cuota: null, retencion: 0, total: null, exenta: /\bexent[ao]\b/i.test(txt), cuenta: '' };
  // Los NIF que van detrás de «Cliente» son de quien recibe la factura
  for (const m of txt.matchAll(/\b([ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]|[XYZ]\d{7}[A-Z]|\d{8}[A-Z])\b/g)) {
    const recibe = /(cliente|facturar a|destinatario)\b/i.test(txt.slice(0, m.index)), c = clientes.find(x => x.nif === m[1]);
    if (recibe) { if (c) { f.cliente = c.id; f.conNif = true; } else if (f.sentido === 'emitida') f.conNif = true; }
    else if (c) { f.cliente = c.id; f.sentido = 'emitida'; f.nif = m[1]; }
    else if (!f.nif) f.nif = m[1];
  }
  if (!f.cliente) { const t = llano(txt), c = clientes.find(x => t.includes(llano(x.corto))); if (c) f.cliente = c.id; }
  f.emisor = (txt.trim().split('\n')[0] || '').trim().slice(0, 60);
  f.numero = (txt.match(/(?:factura|ticket|tique)(?: simplificada)?(?:\s*(?:n[.º°o]*|n[uú]m(?:ero)?\.?))?\s*:?\s*((?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]*)/i) || ['', ''])[1];
  const cifra = re => { const m = txt.match(re); return m ? importe(m[1]) : null; };
  f.base = cifra(new RegExp(`\\bbase(?: imponible)?[^\\d\\n-]*${N}`, 'i'));
  const iva = txt.match(new RegExp(`\\bIVA\\s*\\(?\\s*(\\d{1,2})\\s*%\\)?[^\\d\\n-]*${N}?`, 'i'));
  if (iva) { f.tipo = +iva[1]; f.cuota = importe(iva[2]); }
  if (f.exenta) { f.tipo = 0; f.cuota = 0; }
  const ret = txt.match(new RegExp(`\\b(?:retenci[oó]n|IRPF)[^\\d\\n]*\\d{1,2}\\s*%[^\\d\\n-]*${N}`, 'i'));
  if (ret) f.retencion = Math.abs(importe(ret[1].replace('-', '')));
  f.total = cifra(new RegExp(`(?:^|\\n)\\s*total[^\\d\\n-]*${N}`, 'i'));
  f.cuenta = f.sentido === 'emitida' ? (/venta|producto|articulo/.test(llano(txt)) ? '700' : '705') : (CLAVES.find(([, re]) => re.test(llano(txt))) || [''])[0];
  return f;
}
// Repasa los datos (leídos o corregidos a mano). «pide» es lo que habría que decirle al cliente.
function revisar(f, t, otras = []) {
  const p = [], di = (que, pide) => p.push({ que, pide }), lineas = f.ivas || [f];
  if (f.dudas?.length) di(`Se lee mal, compruébalo: ${f.dudas.join(', ')}`);
  if (!f.cliente) di('No se sabe de qué cliente es');
  if (!f.numero) di('Falta el número de factura', 'le falta el número de factura. Pide al proveedor una copia completa');
  if (!f.fecha) di('Falta la fecha', 'no lleva fecha. ¿Nos la puedes mandar completa?');
  else if (f.fecha < t.inicio || f.fecha > t.fin) di(`La fecha no es del ${t.n}.º trimestre`, `tiene fecha del ${corta(f.fecha)}, que no es de este trimestre. ¿Es correcta?`);
  if (!f.nif) di('Falta el NIF de quien la emite', 'no lleva el NIF de quien la emite. Pide una copia completa');
  else if (!nifValido(f.nif)) di('El NIF de quien la emite no es válido', `tiene un NIF que no es válido (${f.nif}). ¿Puedes pedir que lo corrijan?`);
  if (f.sentido === 'recibida' && !f.conNif) di('No lleva el NIF del cliente', 'no lleva tu NIF y así no podemos deducir el IVA. Pide que te hagan la factura con tus datos');
  if (f.total === null) di('Falta el total', 'no se lee el total. ¿Nos mandas otra foto?');
  if (lineas.some(x => x.base === null || x.tipo === null)) di('No separa la base y el IVA', 'no separa la base y el IVA. Pide la factura con el desglose');
  else {
    const cuotaDe = x => x.cuota ?? redondo(x.base * x.tipo / 100), raro = lineas.find(x => ![0, 4, 10, 21].includes(x.tipo));
    if (raro) di(`Un IVA del ${raro.tipo} % no es habitual`, `lleva un IVA del ${raro.tipo} %. ¿Puedes confirmarlo con el proveedor?`);
    const bien = redondo(lineas.reduce((s, x) => s + x.base + cuotaDe(x), 0) - f.retencion);
    if (lineas.some(x => Math.abs(redondo(x.base * x.tipo / 100) - cuotaDe(x)) > 0.02)) di('El IVA no corresponde a la base', 'tiene mal calculado el IVA. Pide que la corrijan');
    else if (f.total !== null && Math.abs(bien - f.total) > 0.02) di(`El total no cuadra: debería ser ${eur(bien)}`, `no cuadra: el total debería ser ${eur(bien)} y pone ${eur(f.total)}. Pide que la corrijan`);
  }
  if (f.sentido === 'recibida' && f.cuenta === '621' && !f.retencion) di('Alquiler sin retención', 'es de alquiler y no lleva retención. ¿Tiene el propietario un certificado que lo exima?');
  if (!f.cuenta) di('No hay cuenta clara, elígela tú');
  if (f.numero && otras.some(o => llano(o.numero) === llano(f.numero) && o.nif === f.nif)) di('Ya hay otra igual', 'parece repetida. ¿Es la misma factura?');
  return p;
}
const mensajeFactura = (f, c, p) => { const l = p.filter(x => x.pide).map(x => x.pide); return `Hola${c ? ', ' + c.contacto : ''}. La factura${f.numero ? ' ' + f.numero : ''}${f.emisor ? ' de ' + f.emisor : ''}${f.fecha ? ' del ' + corta(f.fecha) : ''} ${l.length > 1 ? 'tiene varias cosas por arreglar:\n• ' + l.join('\n• ') : l[0] || 'está pendiente de revisar'}.${l.length > 1 ? '\n' : ' '}Gracias.`; };

/* ---------- Consultas ---------- */
const VACIAS = new Set('hola buenos buenas dias tardes gracias para pero como cuando donde tengo puedo puede quiero esto esta este porque sobre desde hasta tambien necesito saber una unas unos los las del con que por favor duda pregunta hacer'.split(' '));
const claves = t => [...new Set(llano(t).match(/[a-zñ]{4,}/g) || [])].filter(p => !VACIAS.has(p));
function buscarRespuesta(txt, guardadas) {
  const t = llano(txt), fija = RESPUESTAS.find(r => r.persona && r.re.test(t));
  if (fija) return fija;
  const mias = claves(txt), g = guardadas.map(x => ({ x, n: x.claves.filter(c => mias.includes(c)).length })).sort((a, b) => b.n - a.n)[0];
  if (g && g.n >= 2) return { id: 'guardada', titulo: 'Respuesta guardada', fuente: 'La escribió la asesoría en otra consulta', texto: () => g.x.texto };
  return RESPUESTAS.find(r => r.re.test(t)) || null;
}

function csv(filas) {
  const c = v => typeof v === 'number' ? v.toFixed(2).replace('.', ',') : '"' + String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
  return '\ufeff' + filas.map(f => f.map(c).join(';')).join('\r\n');
}
const eur = n => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
