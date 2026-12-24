// Motor de la demo web: hace en el navegador lo que en Windows hace el programa. No envía nada.
{
const CLAVE = 'facturas-voz-demo-1', pad = (n, k = 2) => String(n).padStart(k, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoy = () => iso(new Date()), dias = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => pad(b.toString(16))).join('');
const limpio = s => String(s || '').replace(/[\s.\-]/g, '').toUpperCase();
const falla = m => { throw Error(m); };
const red = (a, b) => Math.sign(a) * Math.floor((Math.abs(a) + b / 2) / b);
const fes = s => s.split('-').reverse().join('/');
const mod97 = s => [...s].reduce((r, c) => /\d/.test(c) ? (r * 10 + +c) % 97 : (r * 100 + c.charCodeAt(0) - 55) % 97, 0);
const ibanOK = s => { s = limpio(s); return /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s) && (!s.startsWith('ES') || s.length === 24) && mod97(s.slice(4) + s.slice(0, 4)) === 1; };
function nifOK(s) {
  s = limpio(s); if (s.length !== 9) return false;
  const n = s.slice(0, 8).replace(/^[XKLM]/, '0').replace(/^Y/, '1').replace(/^Z/, '2');
  if (/^\d{8}$/.test(n)) return s[8] === 'TRWAGMYFPDXBNJZSQVHLCKE'[n % 23];
  if (!/^[ABCDEFGHJNPQRSUVW]\d{7}/.test(s)) return false;
  let t = 0; for (let i = 1; i < 8; i++) { let d = +s[i]; if (i % 2) { d *= 2; d = Math.floor(d / 10) + d % 10; } t += d; }
  const c = (10 - t % 10) % 10; return s[8] === String(c) || s[8] === 'JABCDEFGHI'[c];
}
const correoOK = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const acreedor = e => `ES${pad(98 - mod97(limpio(e.nif) + 'ES00'))}${e.sufijo}${limpio(e.nif)}`;
function habil(s) {
  const d = new Date(s + 'T12:00'), y = d.getFullYear();
  if (d.getDay() % 6 === 0 || ['01-01', '05-01', '12-25', '12-26'].includes(s.slice(5))) return false;
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - Math.floor(b / 4) - g + 15) % 30,
    l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  const p = `${y}-${pad(Math.floor(n / 31))}-${pad(n % 31 + 1)}`;
  return s !== dias(p, -2) && s !== dias(p, 1);
}
const masHabiles = (s, n) => { while (n) { s = dias(s, 1); if (habil(s)) n--; } return s; };
const faltaSEPA = c => !ibanOK(c.iban) ? 'el IBAN' : !c.mandato ? 'la referencia del mandato' : !c.fechaMandato ? 'la fecha de firma del mandato' : '';

function persona(q, p) {
  if (!p.nombre?.trim()) falla(`Falta el nombre de ${q}.`);
  if (!nifOK(p.nif)) falla(`El NIF de ${q} no es válido.`);
  if (!p.direccion?.trim() || !p.cp?.trim() || !p.ciudad?.trim()) falla(`Falta la dirección completa de ${q}.`);
}
function emitir(D, f) {
  persona('tu empresa', D.empresa);
  if (!/^\d{4}-\d\d-\d\d$/.test(f.fecha) || f.fecha > hoy()) falla('La fecha de la factura no puede ser futura.');
  if (!(f.vencimiento >= f.fecha)) falla('El vencimiento tiene que ser igual o posterior a la fecha de la factura.');
  if (!f.lineas.length) falla('La factura no tiene ninguna línea.');
  f.irpf ||= 0; f.notas ||= '';
  if (f.irpf < 0 || f.irpf > 50) falla('La retención de IRPF no es válida.');
  const bases = {}; f.base = 0;
  f.lineas = f.lineas.map(l => {
    if (!l.concepto.trim()) falla('Hay una línea sin concepto.');
    if (!l.cantidad) falla(`La cantidad de «${l.concepto}» es cero.`);
    if (!(l.precio > 0)) falla(`Falta el precio de «${l.concepto}».`);
    if (Math.abs(l.cantidad) > 1e8 || l.precio > 1e8) falla(`Revisa la cantidad y el precio de «${l.concepto}».`);
    if (l.iva === 0 && !f.notas.trim()) falla('Hay una línea sin IVA. Escribe en Notas el motivo de la exención.');
    const importe = red(l.cantidad * l.precio, 1e5); f.base += importe; bases[l.iva] = (bases[l.iva] || 0) + importe;
    return { ...l, importe };
  });
  f.cuotas = Object.entries(bases).sort((a, b) => b[0] - a[0]).map(([t, b]) => ({ tipo: +t, base: b, cuota: red(b * t, 100) }));
  f.iva = f.cuotas.reduce((s, c) => s + c.cuota, 0); f.retencion = red(f.base * Math.round(f.irpf * 100), 1e4); f.total = f.base + f.iva - f.retencion;
  const pre = (f.rectifica ? 'R' : '') + D.empresa.serie + f.fecha.slice(0, 4) + '-', de = D.facturas.filter(o => o.numero.startsWith(pre));
  const post = de.find(o => o.fecha > f.fecha);
  if (post) falla(`Ya hay una factura posterior, la ${post.numero} del ${fes(post.fecha)}. La numeración tiene que seguir el orden de fechas.`);
  const carpeta = f.cliente.nombre.replace(/[<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').trim();
  f.id = id(); f.numero = pre + pad(Math.max(0, ...de.map(o => +o.numero.slice(pre.length))) + 1, 4); f.emisor = structuredClone(D.empresa); f.cliente = structuredClone(f.cliente);
  f.archivo = `Facturas/${carpeta}/${f.fecha.slice(0, 4)}/${f.numero} - ${carpeta}.pdf`;
  Object.assign(f, { enviada: '', enviadaA: '', errorEnvio: '', remesa: '', cobrada: '', devuelta: '', rectificada: '', rectifica: f.rectifica || '' });
  D.facturas.push(f); return f;
}
function enviar(D, f, cuando = hoy()) {
  const para = D.clientes.find(c => c.id === f.cliente.id)?.email || f.cliente.email;
  if (!correoOK(para || '')) { f.errorEnvio = 'El cliente no tiene un correo válido.'; return f.errorEnvio; }
  Object.assign(f, { enviada: cuando, enviadaA: para, envioPrueba: true, errorEnvio: '' }); return '';
}
const eur = c => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const correoDe = (D, f) => { const p = s => s.replace(/\{(\w+)\}/g, (m, k) => ({ numero: f.numero, cliente: f.cliente.nombre, total: eur(f.total), fecha: fes(f.fecha), vencimiento: fes(f.vencimiento), empresa: f.emisor.nombre })[k] ?? m); return { para: f.enviadaA, asunto: p(D.correo.asunto), texto: p(D.correo.texto) }; };

const sepaTxt = (s, n) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, '+').replace(/[^A-Za-z0-9/\-?:().,'+ ]/g, ' ').replace(/\/{2,}/g, '/').replace(/\s+/g, ' ').trim().slice(0, n).replace(/^[/ ]+|[/ ]+$/g, '');
function sepa(D, rid, version, cobro, fs, agrupar) {
  const e = D.empresa, x = s => sepaTxt(s, 140).replace(/'/g, '&apos;'), imp = n => (n / 100).toFixed(2), v2 = version.endsWith('02');
  if (!nifOK(e.nif) || !ibanOK(e.iban)) falla('Completa el NIF y el IBAN de tu empresa en Ajustes.');
  if (!cobro || !habil(cobro)) falla('La fecha de cobro cae en fin de semana o festivo bancario.');
  if (cobro < masHabiles(hoy(), 1)) falla(`La fecha de cobro tiene que ser el ${fes(masHabiles(hoy(), 1))} o posterior.`);
  if (!fs.length) falla('Elige al menos una factura.');
  const grupos = {}, por = {};
  for (const f of fs) {
    const c = D.clientes.find(c => c.id === f.cliente.id) || falla(`El cliente de ${f.numero} ya no existe.`), q = faltaSEPA(c);
    if (q) falla(`A ${c.nombre} le falta ${q}.`);
    if (por[c.id] && (agrupar || c.pagoUnico)) { por[c.id].imp += f.total; por[c.id].txt += ', ' + f.numero; continue; }
    (grupos[c.pagoUnico ? 'OOFF' : 'RCUR'] ||= []).push(por[c.id] = { c, imp: f.total, txt: 'Factura ' + f.numero, ref: f.numero });
  }
  const todos = Object.values(grupos).flat(), suma = r => r.reduce((s, y) => s + y.imp, 0), A = `<Othr><Id>${acreedor(e)}</Id><SchmeNm><Prtry>SEPA</Prtry></SchmeNm></Othr>`, NP = '<FinInstnId><Othr><Id>NOTPROVIDED</Id></Othr></FinInstnId>', b = v2 ? 'BIC' : 'BICFI';
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:${version}">
<CstmrDrctDbtInitn>
<GrpHdr><MsgId>${rid}</MsgId><CreDtTm>${hoy()}T${new Date().toTimeString().slice(0, 8)}</CreDtTm><NbOfTxs>${todos.length}</NbOfTxs><CtrlSum>${imp(suma(todos))}</CtrlSum><InitgPty><Nm>${x(e.nombre)}</Nm><Id><OrgId>${A}</OrgId></Id></InitgPty></GrpHdr>
${Object.entries(grupos).map(([s, g]) => `<PmtInf><PmtInfId>${rid}-${s}</PmtInfId><PmtMtd>DD</PmtMtd><BtchBookg>true</BtchBookg><NbOfTxs>${g.length}</NbOfTxs><CtrlSum>${imp(suma(g))}</CtrlSum>
<PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl><LclInstrm><Cd>CORE</Cd></LclInstrm><SeqTp>${s}</SeqTp></PmtTpInf><ReqdColltnDt>${cobro}</ReqdColltnDt>
<Cdtr><Nm>${x(e.nombre)}</Nm></Cdtr><CdtrAcct><Id><IBAN>${limpio(e.iban)}</IBAN></Id></CdtrAcct><CdtrAgt>${e.bic ? `<FinInstnId><${b}>${e.bic}</${b}></FinInstnId>` : NP}</CdtrAgt><ChrgBr>SLEV</ChrgBr>
<CdtrSchmeId><Id><PrvtId>${A}</PrvtId></Id></CdtrSchmeId>
${g.map(r => `<DrctDbtTxInf><PmtId><EndToEndId>${r.ref}</EndToEndId></PmtId><InstdAmt Ccy="EUR">${imp(r.imp)}</InstdAmt>
<DrctDbtTx><MndtRltdInf><MndtId>${x(r.c.mandato)}</MndtId><DtOfSgntr>${r.c.fechaMandato}</DtOfSgntr></MndtRltdInf></DrctDbtTx>
<DbtrAgt>${NP}</DbtrAgt><Dbtr><Nm>${x(r.c.nombre.slice(0, 70))}</Nm></Dbtr><DbtrAcct><Id><IBAN>${limpio(r.c.iban)}</IBAN></Id></DbtrAcct>
<RmtInf><Ustrd>${x(r.txt)}</Ustrd></RmtInf></DrctDbtTxInf>`).join('\n')}
</PmtInf>`).join('\n')}
</CstmrDrctDbtInitn>
</Document>
`;
  return { xml, recibos: todos.length, total: suma(todos) };
}

function ejemplo() {
  const e = ['Rúa de Exemplo, 1', '32001', 'Ourense', 'Ourense'];
  const cli = (i, nombre, alias, nif, direccion, cp, ciudad, email, iban, mandato, ex = {}) => ({ id: i, nombre, alias, nif, direccion, cp, ciudad, provincia: 'Ourense', email, iva: 21, irpf: 0, dias: 30, iban, mandato, fechaMandato: mandato ? dias(hoy(), -120) : '', pagoUnico: false, demo: true, ...ex });
  const D = {
    empresa: { nombre: 'Empresa de prueba', nif: 'B00000000', direccion: e[0], cp: e[1], ciudad: e[2], provincia: e[3], email: 'facturas@empresa.example', telefono: '600 000 000', iban: 'ES9121000418450200051332', bic: 'CAIXESBBXXX', sufijo: '000', serie: '' },
    correo: { automatico: true, real: false, asunto: 'Factura {numero} de {empresa}', texto: 'Hola:\n\nTe adjuntamos la factura {numero}, de {total}, con vencimiento el {vencimiento}.\n\nGracias y un saludo,\n{empresa}' },
    clientes: [
      cli('restaurante', 'Restaurante Inventado', 'inventado, el restaurante', 'B00000018', 'Rúa Inventada, 12', '32400', 'Ourense', 'administracion@restaurante.example', 'ES7921000813610123456789', 'RESTAURANTE-001'),
      cli('mudanzas', 'Mudanzas de Ejemplo', 'mudanzas, mudanzas ejemplo', 'B00000026', 'Avenida Inventada, 48', '32002', 'Ourense', 'facturacion@mudanzas.example', 'ES6000491500051234567892', 'MUDANZAS-001'),
      cli('cafe', 'Cafetería Ficticia', 'cafetería', 'B00000034', 'Praza Inventada, 3', '32005', 'Ourense', 'hola@cafeteria.example', 'ES9121000418450200051332', 'CAFE-001', { dias: 15 }),
      cli('taller', 'Taller Imaginario', 'taller', 'B00000042', 'Polígono Inventado, 7', '32901', 'San Cibrao das Viñas', 'taller@imaginario.example', '', ''),
      cli('clinica', 'Clínica de Muestra', 'clínica', 'B00000059', 'Rúa Inventada, 90', '32003', 'Ourense', 'admin@clinica.example', 'ES7921000813610123456789', 'CLINICA-001')],
    facturas: [], remesas: [],
    conceptos: [['Mantenimiento de la web', 45], ['Hora de soporte', 35], ['Automatización de facturas', 120], ['Página web', 800], ['Formación del equipo', 60], ['Sesión de fotos', 180]].map(([nombre, p]) => ({ nombre, precio: p * 1e4, iva: 21 })),
  };
  const v = [[84, 'restaurante', [['Página web', 1], ['Sesión de fotos', 1]], 'c'], [80, 'cafe', [['Mantenimiento de la web', 1], ['Hora de soporte', 2]], 'c'], [71, 'mudanzas', [['Automatización de facturas', 1], ['Formación del equipo', 3]], 'c'],
    [58, 'clinica', [['Página web', 1]], 'c'], [52, 'taller', [['Hora de soporte', 4]], 'v'], [44, 'restaurante', [['Mantenimiento de la web', 1]], 'c'], [40, 'cafe', [['Mantenimiento de la web', 1]], 'v'],
    [30, 'mudanzas', [['Automatización de facturas', 1]], 'c'], [22, 'clinica', [['Sesión de fotos', 1], ['Hora de soporte', 1.5]], ''], [13, 'restaurante', [['Mantenimiento de la web', 1], ['Hora de soporte', 3]], ''], [9, 'mudanzas', [['Automatización de facturas', 1], ['Mantenimiento de la web', 1]], ''], [3, 'cafe', [['Mantenimiento de la web', 1]], '']];
  for (const [n, c, ls, s] of v) {
    const k = D.clientes.find(x => x.id === c), fecha = dias(hoy(), -n);
    const f = emitir(D, { cliente: k, fecha, vencimiento: dias(fecha, k.dias), lineas: ls.map(([q, m]) => ({ concepto: q, cantidad: m * 1e3, precio: D.conceptos.find(y => y.nombre === q).precio, iva: 21 })) });
    enviar(D, f, fecha); if (s === 'c') f.cobrada = dias(fecha, 20);
  }
  return D;
}
const leer = () => { try { const d = JSON.parse(localStorage.getItem(CLAVE)); if (d?.facturas && d.empresa) return d; } catch {} return null; };
let D = leer() || ejemplo();
const guardar = d => { D = d; try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch {} };
const fac = (d, i) => d.facturas.find(f => f.id === i) || falla('No encuentro esa factura.');
const viva = f => { if (f.rectifica || f.rectificada) falla('Esa factura está rectificada.'); };

const A = {
  emitir(d, p, r) {
    const c = d.clientes.find(c => c.id === p.factura.cliente.id) || falla('Elige un cliente guardado.'); persona(c.nombre, c);
    const f = emitir(d, { ...p.factura, cliente: c }); r.id = f.id;
    f.lineas.forEach(l => { const k = d.conceptos.find(x => x.nombre.toLowerCase() === l.concepto.toLowerCase()); k ? Object.assign(k, { precio: l.precio, iva: l.iva }) : d.conceptos.push({ nombre: l.concepto, precio: l.precio, iva: l.iva }); });
    if (d.correo.automatico) r.avisoEnvio = enviar(d, f);
  },
  rectificar(d, p, r) {
    const f = fac(d, p.id); viva(f); if (f.remesa && !f.cobrada) falla(`Está en la remesa ${f.remesa}. Anula la remesa o marca el recibo como devuelto antes de rectificar.`);
    const n = emitir(d, { cliente: f.cliente, fecha: hoy(), vencimiento: hoy(), irpf: f.irpf, rectifica: f.numero, notas: `Rectificación por anulación de la factura ${f.numero}, de fecha ${fes(f.fecha)}.`, lineas: f.lineas.map(l => ({ ...l, cantidad: -l.cantidad })) });
    f.rectificada = n.numero; r.id = n.id; if (d.correo.automatico) r.avisoEnvio = enviar(d, n);
  },
  enviar(d, p) { const m = enviar(d, fac(d, p.id)); if (m) falla(m); },
  cobrada(d, p) { const f = fac(d, p.id); viva(f); f.cobrada = f.cobrada ? '' : hoy(); },
  devuelta(d, p) { const f = fac(d, p.id); if (!f.remesa) falla('Esa factura no está en ninguna remesa.'); Object.assign(f, { remesa: '', cobrada: '', devuelta: hoy() }); },
  cliente(d, p, r) {
    const c = { ...p.cliente, nif: limpio(p.cliente.nif), iban: limpio(p.cliente.iban) }; persona('el cliente', c);
    if (c.email && !correoOK(c.email)) falla('El correo del cliente no es válido.');
    if (c.iban && !ibanOK(c.iban)) falla('El IBAN del cliente no es válido. Revisa que no falte ninguna cifra.');
    if (c.mandato && (c.mandato.length > 35 || sepaTxt(c.mandato, 35) !== c.mandato)) falla('La referencia del mandato admite hasta 35 letras o números, sin tildes.');
    if (c.dias < 0 || c.dias > 365) falla('Los días de vencimiento van de 0 a 365.');
    const o = d.clientes.find(x => x.id !== c.id && x.nif === c.nif); if (o) falla(`Ya tienes un cliente con ese NIF: ${o.nombre}.`);
    const i = d.clientes.findIndex(x => x.id === c.id); if (i >= 0) d.clientes[i] = c; else { c.id = id(); d.clientes.push(c); } r.id = c.id;
  },
  borrarCliente(d, p) { if (d.facturas.some(f => f.cliente.id === p.id && !f.cobrada && !f.rectifica && !f.rectificada)) falla('Ese cliente tiene facturas pendientes de cobro.'); d.clientes = d.clientes.filter(c => c.id !== p.id); },
  empresa(d, p) {
    const e = { ...d.empresa, ...p.empresa }; e.nif = limpio(e.nif); e.iban = limpio(e.iban); e.bic = limpio(e.bic); e.serie = e.serie.toUpperCase(); persona('tu empresa', e);
    if (e.iban && !ibanOK(e.iban)) falla('El IBAN de tu empresa no es válido.'); if (!/^\d{3}$/.test(e.sufijo)) falla('El sufijo SEPA tiene tres cifras. Lo habitual es 000.');
    if (e.bic && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(e.bic)) falla('El BIC no es válido. Tiene 8 u 11 caracteres.');
    if (!/^[A-Z]{0,4}$/.test(e.serie) || e.serie.startsWith('R')) falla('La serie admite hasta cuatro letras y no puede empezar por R.'); d.empresa = e;
  },
  correo(d, p) { Object.assign(d.correo, { automatico: p.correo.automatico, asunto: p.correo.asunto, texto: p.correo.texto }); },
  remesa(d, p, r) {
    const fs = p.facturas.map(i => fac(d, i)); fs.forEach(f => { viva(f); if (f.cobrada || f.remesa) falla(`${f.numero} ya está cobrada o en otra remesa.`); });
    const n = new Date(), rid = `REM-${hoy().replace(/-/g, '')}-${n.toTimeString().slice(0, 8).replace(/:/g, '')}`; if (d.remesas.some(x => x.id === rid)) falla('Espera un segundo y vuelve a intentarlo.');
    const s = sepa(d, rid, p.version, p.cobro, fs, p.agrupar); fs.forEach(f => { f.remesa = rid; f.devuelta = ''; });
    d.remesas.push({ id: rid, creada: hoy(), cobro: p.cobro, version: p.version, facturas: p.facturas, recibos: s.recibos, total: s.total, archivo: `Remesas SEPA/${rid.slice(4, 8)}/${rid}.xml`, anulada: false, xml: s.xml }); r.id = rid;
  },
  cobrarRemesa(d, p) { d.facturas.forEach(f => { if (f.remesa === p.id && !f.cobrada) f.cobrada = hoy(); }); },
  anularRemesa(d, p) { const fs = d.facturas.filter(f => f.remesa === p.id); if (fs.some(f => f.cobrada)) falla('Hay recibos cobrados en esa remesa, así que ya no se puede anular.'); fs.forEach(f => f.remesa = ''); d.remesas.find(r => r.id === p.id).anulada = true; },
  reiniciar(d) { for (const k in d) delete d[k]; Object.assign(d, ejemplo()); },
};
const estado = () => ({ datos: structuredClone(D), hoy: hoy(), faltaSEPA: Object.fromEntries(D.clientes.map(c => [c.id, faltaSEPA(c)])), acreedor: acreedor(D.empresa), cobro: masHabiles(hoy(), 3), carpeta: '' });

// PDF con el mismo aspecto que el del programa de Windows.
function pdf(f) {
  const p = new jspdf.jsPDF(), t = (s, x, y, o) => p.text(String(s), x, y, o), der = { align: 'right' }; let y;
  const g = n => p.setTextColor(n), b = (s, w = 'normal') => p.setFont('helvetica', w).setFontSize(s), oro = () => p.setFillColor(255, 210, 63);
  oro(); p.rect(0, 0, 210, 7, 'F'); b(24, 'bold'); t(f.rectifica ? 'Factura rectificativa' : 'Factura', 18, 27); b(10); t(`${f.numero}   ·   Fecha ${fes(f.fecha)}${f.rectifica ? `   ·   Anula la ${f.rectifica}` : `   ·   Vence ${fes(f.vencimiento)}`}`, 18, 34);
  const bl = (x, k, o) => { let y = 48; b(9); g(100); t(k, x, y); g(20); b(11, 'bold'); for (const l of p.splitTextToSize(o.nombre, 82)) t(l, x, y += 5.5); b(10); for (const s of ['NIF ' + o.nif, o.direccion, `${o.cp} ${o.ciudad}`, o.email]) if (s) for (const l of p.splitTextToSize(s, 82)) t(l, x, y += 5); return y; };
  y = Math.max(bl(18, 'De', f.emisor), bl(110, 'Para', f.cliente)) + 10;
  const cab = () => { p.setFillColor(28, 28, 26); p.rect(18, y, 174, 8, 'F'); b(9, 'bold'); g(255); t('Concepto', 20, y + 5.3); t('Cantidad', 121, y + 5.3, der); t('Precio', 148, y + 5.3, der); t('IVA', 164, y + 5.3, der); t('Importe', 190, y + 5.3, der); y += 8; b(10); g(20); };
  cab();
  for (const l of f.lineas) { const c = p.splitTextToSize(l.concepto, 80); if (y + c.length * 5 > 265) { p.addPage(); y = 18; cab(); } t(c, 20, y + 5.5); t(String(l.cantidad / 1e3).replace('.', ','), 121, y + 5.5, der); t(eur(l.precio / 100), 148, y + 5.5, der); t(l.iva + ' %', 164, y + 5.5, der); t(eur(l.importe), 190, y + 5.5, der); y += c.length * 5 + 3; p.setDrawColor(210); p.line(18, y, 192, y); }
  if (y > 220) { p.addPage(); y = 18; } y += 9;
  const fila = (a, v) => { t(a, 108, y); t(v, 190, y, der); y += 6; };
  fila('Base imponible', eur(f.base)); f.cuotas.forEach(c => fila(`IVA ${c.tipo} % de ${eur(c.base)}`, eur(c.cuota))); if (f.retencion) fila(`Retención IRPF ${f.irpf} %`, eur(-f.retencion));
  oro(); p.rect(106, y - 2, 86, 11, 'F'); b(13, 'bold'); t('Total', 109, y + 5.3); t(eur(f.total), 190, y + 5.3, der); y += 20; b(10);
  if (!f.rectifica) { t(f.cliente.iban && f.cliente.mandato ? `Forma de pago: recibo domiciliado en la cuenta terminada en ${f.cliente.iban.slice(-4)}.` : `Forma de pago: transferencia a ${f.emisor.iban.replace(/(.{4})/g, '$1 ').trim()}`, 18, y); y += 7; }
  if (f.notas) { t(p.splitTextToSize(f.notas, 174), 18, y); }
  b(8); g(100); t('Factura de demostración con datos inventados. Sin validez.', 18, 288);
  return p.output('blob');
}
window.Demo = {
  estado, correoDe: f => correoDe(D, f), pdf,
  accion(n, p) { const d = structuredClone(D), r = {}; A[n](d, p, r); guardar(d); return { ...r, estado: estado() }; },
  zip(nombre, txt) { const z = new JSZip(); z.file(nombre, txt); return z.generateAsync({ type: 'blob' }); },
};
if (typeof window.claude?.use !== 'function') {
  // Web independiente: dictado y descargas del propio navegador.
  Demo.web = true;
  Demo.guardar = async (nombre, blob) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
} else {
  claude.use('downloads').then(d => { if (d) Demo.guardar = (filename, data) => d.save({ filename, data }); }).catch(() => {});
  claude.use('dictation').then(d => {
    if (!d) return Demo.sinVoz?.();
    // Mismo manejo que el dictado del navegador, para compartir las pantallas.
    let act; d.onPartial(e => e.text && act?.onresult?.(res(e.text, false))); d.onFinal(e => act?.onresult?.(res(e.text, true))); d.onState(e => { if (e.state === 'idle') { const a = act; act = null; a?.onend?.(); if (e.reason === 'unavailable') { Demo.voz = null; Demo.sinVoz?.(); } } });
    const res = (t, f) => ({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: f })] });
    Demo.voz = class { start() { act = this; d.start({ language: 'es' }).catch(e => this.onerror?.({ error: { not_granted: 'not-allowed', unavailable: 'service-not-allowed', upstream_error: 'network', rate_limited: 'network' }[e.code] || e.code })); } stop() { d.stop().catch(() => {}); } };
    Demo.conVoz?.();
  }).catch(() => Demo.sinVoz?.());
}
}
