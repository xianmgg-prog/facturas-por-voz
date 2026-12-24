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
  const visitas = s.mudanzas * s.sinVisita / 100 * s.minVisita / 60;
  const kmMes = s.kmDia * s.dias * s.menosKm / 100;
  const horas = apuntar + cierre + visitas;
  return { apuntar, cierre, visitas, horas, kmMes, eurosHoras: horas * s.hora, eurosKm: kmMes * s.euroKm, total: horas * s.hora + kmMes * s.euroKm };
}

/* ---------- Archivo para la factura ---------- */
function csv(filas) {
  const c = v => typeof v === 'number' ? v.toFixed(2).replace('.', ',') : '"' + String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
  return '\ufeff' + filas.map(f => f.map(c).join(';')).join('\r\n');
}
