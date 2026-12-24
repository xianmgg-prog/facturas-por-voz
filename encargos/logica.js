// Cálculos de la demo, sin nada de pantalla.
const llano = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const redondo = n => Math.round((n + Number.EPSILON) * 100) / 100;

/* ---------- De un mensaje a un encargo ---------- */
const NUMEROS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
const NUM = '(\\d{1,2}|' + Object.keys(NUMEROS).join('|') + ')';
const aNumero = t => t in NUMEROS ? NUMEROS[t] : +t;

function leerHora(t) {
  const m = t.match(new RegExp(`\\ba las? ${NUM}(?::(\\d{2})| y (media|cuarto))?|antes de las? ${NUM}(?::(\\d{2})| y (media|cuarto))?`));
  if (!m) return '';
  let h = aNumero(m[1] || m[4]);
  const min = m[2] || m[5] || ({ media: '30', cuarto: '15' })[m[3] || m[6]] || '00';
  // De 1 a 7 sin decir «mañana» se entiende por la tarde
  if (h < 8 && !/de la manana/.test(t) || /de la (tarde|noche)/.test(t) && h < 12) h += 12;
  return h < 24 && +min < 60 ? String(h).padStart(2, '0') + ':' + min : '';
}

function leerMensaje(txt) {
  const t = llano(txt), r = { cliente: '', nuevo: '', tipo: '', de: '', a: '', dest: '', hora: leerHora(t), bultos: 1 };
  const palabra = c => new RegExp(`(^|[^a-z0-9])${llano(c)}(?![a-z0-9])`).test(t);
  const cli = CLIENTES.find(c => palabra(c.claves[0])) || CLIENTES.find(c => c.claves.some(palabra));
  if (cli) r.cliente = cli.id;
  else r.nuevo = (txt.match(/(?:[Mm]e llamo|[Ss]oy|[Dd]e parte de)\s+((?:\p{Lu}[\p{L}]+\s?){1,3})/u) || ['', ''])[1].trim();

  if (/colchon|sofa|nevera|lavadora|armario|mueble|electrodomestico|frigorifico/.test(t)) r.tipo = 'voluminoso';
  else if (cli) r.tipo = cli.tipo;
  else if (/medic|farmacia|receta/.test(t)) r.tipo = 'farmacia';
  else r.tipo = /paquete|caja|bulto/.test(t) ? 'paquete' : 'recado';

  const b = t.match(new RegExp(`\\b${NUM} (?:paquete|caja|bulto|sobre|bolsa|colchon|mueble)`));
  if (b) r.bultos = aNumero(b[1]);

  // Zonas que aparecen, en orden, sin contar una dentro de otra
  const sitios = [];
  for (const [id, z] of Object.entries(ZONAS)) for (const c of [...z[3]].sort((x, y) => y.length - x.length)) {
    const m = new RegExp(`(^|[^a-z0-9])(${llano(c)})(?![a-z0-9])`).exec(t);
    if (m) { sitios.push({ id, i: m.index + m[1].length, fin: m.index + m[0].length }); break; }
  }
  sitios.sort((x, y) => x.i - y.i || y.fin - x.fin);
  const libres = sitios.filter((s, k) => !sitios.some((o, j) => j !== k && o.i <= s.i && o.fin >= s.fin && o.fin - o.i > s.fin - s.i));
  for (const s of libres) {
    const antes = t.slice(Math.max(0, s.i - 45), s.i).split(/[.;?!]/).pop();
    const recoge = Math.max(antes.lastIndexOf('recog'), antes.lastIndexOf('desde '));
    const lleva = Math.max(antes.lastIndexOf('llev'), antes.lastIndexOf('entreg'), antes.lastIndexOf('hasta '));
    const campo = recoge > lleva ? 'de' : 'a';
    if (!r[campo]) r[campo] = s.id; else if (!r[campo === 'de' ? 'a' : 'de']) r[campo === 'de' ? 'a' : 'de'] = s.id;
  }
  if (!r.de && cli && r.a !== cli.zona) r.de = cli.zona;
  else if (!r.a && cli && r.de !== cli.zona) r.a = cli.zona;
  r.dest = (txt.match(/(?:a nombre de|para)\s+((?:\p{Lu}[\p{L}]+\s?){1,3})/u) || ['', ''])[1].trim();
  return r;
}

/* ---------- Orden de reparto ---------- */
// Línea recta más un 35 % por el callejero. Sin mapa de calles real.
function km(a, b) {
  const [, la, lo] = ZONAS[a], [, lb, lp] = ZONAS[b], g = Math.PI / 180;
  const y = (lb - la) * 111.2, x = (lp - lo) * 111.32 * Math.cos((la + lb) / 2 * g);
  return a === b ? 0.4 : Math.hypot(x, y) * 1.35;
}
const minutos = h => +h.slice(0, 2) * 60 + +h.slice(3);
const reloj = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.round(m) % 60).padStart(2, '0');

function recorrer(paradas, inicio = 540, desde = EMPRESA.base) {
  let t = inicio, d = 0, tarde = 0, en = desde;
  const horas = paradas.map(p => {
    const tramo = km(en, p.zona); d += tramo; t += tramo / 25 * 60; en = p.zona;
    const llega = Math.ceil(t); t = llega + 4;
    if (p.limite) tarde += Math.max(0, llega - minutos(p.limite));
    return llega;
  });
  return { km: d + (paradas.length ? km(en, EMPRESA.base) : 0), horas, tarde };
}
function paradasDe(encargos) {
  return encargos.flatMap(e => [
    ...(e.estado === 'recogido' ? [] : [{ id: e.id, que: 'recoger', zona: e.de }]),
    { id: e.id, que: 'entregar', zona: e.a, limite: e.hora }
  ]);
}
function ordenar(paradas, inicio, desde) {
  const coste = r => { const x = recorrer(r, inicio, desde); return x.km + x.tarde * 5; };
  const vale = r => { const v = new Set(r.filter(p => p.que === 'entregar' && !paradas.some(q => q.id === p.id && q.que === 'recoger')).map(p => p.id)); return r.every(p => p.que === 'recoger' ? v.add(p.id) : v.has(p.id)); };
  // Inserta cada encargo donde menos cuesta y luego mejora moviendo e invirtiendo tramos
  let ruta = [];
  for (const id of [...new Set(paradas.map(p => p.id))]) {
    const mias = paradas.filter(p => p.id === id); let mejor = null;
    for (let i = 0; i <= ruta.length; i++) for (let j = mias.length > 1 ? i : 0; j <= (mias.length > 1 ? ruta.length : 0); j++) {
      const r = [...ruta]; r.splice(i, 0, mias[0]); if (mias[1]) r.splice(j + 1, 0, mias[1]);
      const c = coste(r); if (!mejor || c < mejor.c) mejor = { c, r };
    }
    ruta = mejor.r;
  }
  let actual = coste(ruta), sigue = true;
  while (sigue) {
    sigue = false;
    for (let i = 0; i < ruta.length; i++) for (let j = 0; j < ruta.length; j++) {
      if (i === j) continue;
      const mover = [...ruta]; mover.splice(j, 0, mover.splice(i, 1)[0]);
      const girar = i < j ? [...ruta.slice(0, i), ...ruta.slice(i, j + 1).reverse(), ...ruta.slice(j + 1)] : mover;
      for (const r of [mover, girar]) if (vale(r)) { const c = coste(r); if (c < actual - 1e-6) { ruta = r; actual = c; sigue = true; } }
    }
  }
  return ruta;
}

/* ---------- Presupuesto de mudanza ---------- */
const FICHA = Object.fromEntries(MUEBLES.flatMap(([, l]) => l.map(([n, m3, d]) => [n, { m3, d: !!d }])));
function presupuesto(q, T = TARIFA_MUDANZA) {
  let m3 = 0, desmontar = 0, objetos = 0;
  for (const [n, c] of Object.entries(q.cosas)) { m3 += FICHA[n].m3 * c; objetos += c; if (FICHA[n].d) desmontar += c; }
  const esfuerzo = (piso, ascensor) => ascensor ? 1 : 1 + 0.12 * piso;
  const equipo = m3 <= 8 ? 2 : m3 <= 24 ? 3 : 4, viajes = Math.max(1, Math.ceil(m3 / T.cubo));
  const distancia = q.km * 2 * viajes;
  const horasPersona = m3 * 0.45 * (esfuerzo(q.pisoDe, q.ascDe) + esfuerzo(q.pisoA, q.ascA)) + (q.montaje ? desmontar * 0.5 : 0) + equipo * distancia / 50;
  const duracion = Math.max(1, Math.ceil(horasPersona / equipo * 2) / 2);
  const mano = redondo(duracion * equipo * T.hora), furgon = redondo(T.furgon * Math.ceil(duracion / 9)), ruta = redondo(distancia * T.km);
  const base = redondo(mano + furgon + ruta), iva = redondo(base * T.iva / 100);
  return { m3: Math.round(m3 * 10) / 10, objetos, equipo, viajes, duracion, mano, furgon, ruta, base, iva, total: redondo(base + iva) };
}

/* ---------- Ahorro ---------- */
function ahorro(s) {
  const apuntar = s.encargos * s.dias * Math.max(0, s.minAntes - s.minDespues) / 60;
  const cierre = Math.max(0, s.cierreAntes - s.cierreDespues);
  const papeles = Math.max(0, s.papelesAntes - s.papelesDespues);
  const visitas = s.mudanzas * s.sinVisita / 100 * s.minVisita / 60;
  const kmMes = s.kmDia * s.dias * s.menosKm / 100;
  const horas = apuntar + cierre + papeles + visitas;
  return { apuntar, cierre, papeles, visitas, horas, kmMes, eurosHoras: horas * s.hora, eurosKm: kmMes * s.euroKm, total: horas * s.hora + kmMes * s.euroKm };
}

/* ---------- Archivo para la factura ---------- */
function csv(filas) {
  const c = v => typeof v === 'number' ? v.toFixed(2).replace('.', ',') : '"' + String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
  return '\ufeff' + filas.map(f => f.map(c).join(';')).join('\r\n');
}

/* ---------- Cobros ---------- */
const DIA = 86400000;
const diasEntre = (a, b) => Math.round((Date.UTC(...partes(b)) - Date.UTC(...partes(a))) / DIA);
const partes = s => { const [a, m, d] = s.split('-').map(Number); return [a, m - 1, d]; };
const masDias = (s, n) => { const [a, m, d] = partes(s); return new Date(Date.UTC(a, m, d + n)).toISOString().slice(0, 10); };
const tramo = retraso => retraso <= 0 ? 0 : retraso <= 15 ? 1 : retraso <= 40 ? 2 : 3;
// El tono sube con el retraso. Solo el tercero menciona la ley, y es para clientes de empresa.
function recordatorio(f, nombre, hoy, dinero, dia) {
  const r = diasEntre(f.vence, hoy), que = `la factura ${f.n}, de ${dinero(f.importe)}`;
  return [
    `Hola, ${nombre}. Os recordamos que ${que}, vence el ${dia(f.vence)}. Gracias.`,
    `Hola, ${nombre}. Se nos ha quedado pendiente ${que}, que venció el ${dia(f.vence)}. ¿Podéis mirarlo? Si ya está pagada, no hagáis caso de este mensaje. Gracias.`,
    `Hola, ${nombre}. Sigue pendiente ${que}, que venció hace ${r} días. ¿Nos decís qué día haréis el pago? Si hay algún problema con la factura, lo vemos.`,
    `Hola, ${nombre}. ${que[0].toUpperCase() + que.slice(1)}, venció hace ${r} días y sigue sin pagar. Os pedimos el pago esta semana. La Ley 3/2004 permite reclamar intereses de demora y 40 € por costes de cobro, y preferimos no tener que hacerlo.`
  ][tramo(r)];
}

/* ---------- Gastos ---------- */
function leerGasto(txt) {
  const t = llano(txt), g = { proveedor: '', cat: 'otros', furgon: '', total: '', nif: /factura/.test(t) && !/sin factura/.test(t) };
  const m = t.match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:[.,](\d{1,2}))?\s*(?:€|euros?)(?:\s*(?:con|y)\s*(\d{1,2})\b)?/);
  if (m) g.total = +(m[1].replace(/\./g, '') + '.' + (m[2] || (m[3] || '0').padStart(2, '0')));
  g.cat = /gasoil|gasolina|diesel|combustible|gasolinera|repostar|repsol|cepsa|galp/.test(t) ? 'combustible' : /taller|aceite|rueda|neumatico|itv|averia|freno/.test(t) ? 'taller'
    : /peaje|aparcamiento|parking|autopista/.test(t) ? 'peaje' : /ferreteria|caja|cinta|manta|embalaje|cuerda/.test(t) ? 'material' : 'otros';
  const v = t.match(/(?:furgon|furgoneta|furgo)\s*(1|uno|2|dos)\b/);
  if (v) g.furgon = /1|uno/.test(v[1]) ? 'f1' : 'f2';
  g.proveedor = (txt.match(/\ben\s+((?:\p{Lu}[\p{L}]+\s?){1,3})/u) || ['', ''])[1].trim();
  return g;
}
const sinIva = (total, tipo = 21) => redondo(total / (1 + tipo / 100));
const repetido = (g, lista) => lista.some(x => x.fecha === g.fecha && x.total === g.total && llano(x.proveedor) === llano(g.proveedor));

/* ---------- Agenda de mudanzas ---------- */
const JORNADA = [8, 20];
const cerrado = d => new Date(d + 'T12:00').getDay() === 0 || FESTIVOS.includes(d.slice(5));
const reservas = (lista, dia, menos) => lista.filter(m => m.reserva && m.q.fecha === dia && m.id !== menos)
  .map(m => { const p = presupuesto(m.q); return { m, furgon: m.reserva.furgon, de: m.reserva.inicio, a: m.reserva.inicio + p.duracion, gente: p.equipo }; });
const cruza = (x, y) => x.de < y.a && y.de < x.a;
// Gente ocupada a la vez: el máximo se da siempre al empezar alguna mudanza
const ocupados = (rs, n) => Math.max(...[n, ...rs.filter(r => cruza(r, n))].map(x => x.de).filter(h => h >= n.de && h < n.a)
  .map(h => rs.filter(r => r.de <= h && h < r.a).reduce((t, r) => t + r.gente, 0)));
function hueco(lista, m, dia) {
  if (cerrado(dia)) return null;
  const rs = reservas(lista, dia, m.id), p = presupuesto(m.q);
  // Se puede empezar a primera hora o una hora después de otra mudanza
  for (const de of [JORNADA[0], ...rs.map(r => r.a + 1)].sort((a, b) => a - b)) for (const f of FLOTA) {
    const n = { de, a: de + p.duracion, gente: p.equipo };
    if (n.a > JORNADA[1] && de > JORNADA[0]) continue;
    if (rs.some(r => r.furgon === f.id && r.de < n.a + 1 && n.de < r.a + 1)) continue;
    if (ocupados(rs, n) + p.equipo > PLANTILLA) continue;
    return { furgon: f.id, inicio: de };
  }
  return null;
}
function primerHueco(lista, m, desde) { for (let i = 0; i < 90; i++) { const d = masDias(desde, i), h = hueco(lista, m, d); if (h) return { fecha: d, ...h }; } return null; }
function choques(lista, dia) {
  const rs = reservas(lista, dia), mal = new Set();
  for (const r of rs) {
    const otros = rs.filter(x => x !== r);
    if (otros.some(x => x.furgon === r.furgon && cruza(x, r)) || ocupados(otros, r) + r.gente > PLANTILLA) mal.add(r.m.id);
  }
  return mal;
}

/* ---------- Enlaces que llevan los datos dentro ---------- */
// Van detrás de «#», así que el navegador no los envía al servidor.
const empaquetar = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function desempaquetar(t) { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch { return null; } }
// Lo que llega de fuera se limpia: solo campos conocidos, con sus límites
function limpiarSolicitud(o) {
  if (!o || typeof o !== 'object' || !o.q || typeof o.q !== 'object') return null;
  const txt = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', ent = (v, max) => Math.min(max, Math.max(0, Math.round(+v) || 0)), q = o.q, cosas = {};
  for (const n of Object.keys(FICHA)) { const c = ent(q.cosas?.[n], 200); if (c) cosas[n] = c; }
  return { id: 'c' + (txt(o.id, 20).replace(/\D/g, '') || Date.now()), nombre: txt(o.nombre, 80), q: { cosas, de: txt(q.de, 120), a: txt(q.a, 120), km: ent(q.km, 1500), pisoDe: ent(q.pisoDe, 30), pisoA: ent(q.pisoA, 30), ascDe: !!q.ascDe, ascA: !!q.ascA, montaje: !!q.montaje, fecha: /^\d{4}-\d\d-\d\d$/.test(q.fecha) ? q.fecha : '' } };
}
function limpiarSeguimiento(o) {
  if (!o || typeof o !== 'object' || !['pendiente', 'recogido', 'entregado'].includes(o.e)) return null;
  const hora = v => /^\d\d:\d\d$/.test(v) ? v : '';
  return { e: o.e, c: String(o.c || '').slice(0, 80), z: ZONAS[o.z] ? o.z : '', h: hora(o.h), t: hora(o.t), i: Object.hasOwn(INCIDENCIAS, o.i) ? o.i : '' };
}

/* ---------- Documento de transporte ---------- */
// Datos mínimos del artículo 6 de la Orden FOM/2861/2012
const DECA = [['cargador', 'Nombre del cargador'], ['nifCargador', 'NIF del cargador'], ['domicilio', 'Domicilio del cargador'], ['transportista', 'Nombre del transportista'], ['nifTransportista', 'NIF del transportista'],
  ['origen', 'Origen'], ['destino', 'Destino'], ['mercancia', 'Mercancía'], ['peso', 'Peso en kg'], ['fecha', 'Fecha', 'date'], ['matricula', 'Matrícula del vehículo']];
const faltanDeca = d => DECA.filter(([k]) => !String(d[k] ?? '').trim()).map(x => x[1]);

/* ---------- Albaranes y reclamaciones ---------- */
// En un retraso no hay daño que fotografiar: cuenta el perjuicio
const pruebasDe = r => r.tipo === 'retraso' ? { valor: 'justificante del perjuicio por el retraso' } : r.tipo === 'perdida' ? { valor: PRUEBAS.valor } : PRUEBAS;
const numAlbaran = e => `A-${e.fecha.slice(2, 4)}-${String(e.id).padStart(4, '0')}`;
// Todas las palabras buscadas tienen que aparecer, en cualquier orden
function buscarAlbaranes(lista, texto, sinFirma, ficha) {
  const p = llano(texto).split(/\s+/).filter(Boolean);
  return lista.filter(e => e.estado === 'entregado' && (!sinFirma || !e.prueba) && (() => { const t = llano(ficha(e)); return p.every(x => t.includes(x)); })());
}
function estudiar(r, e) {
  const plazo = RECLAMACIONES[r.tipo][1], limite = plazo === null ? '' : masDias(e.fecha, plazo);
  const falta = Object.entries(pruebasDe(r)).filter(([k]) => !r[k]).map(([, n]) => n);
  return { limite, enPlazo: !limite || r.fecha <= limite, falta, tope: r.tipo === 'retraso' ? e.precio : r.peso ? redondo(r.peso * IPREM_DIA / 3) : null };
}
// Primero las que están en plazo, y dentro de ellas la más antigua
const ordenarReclamaciones = (l, enc) => l.slice().sort((a, b) => !!a.cerrada - !!b.cerrada || estudiar(b, enc(b.encargo)).enPlazo - estudiar(a, enc(a.encargo)).enPlazo || (a.fecha < b.fecha ? -1 : 1));
