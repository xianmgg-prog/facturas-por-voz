// Fechas en texto AAAA-MM-DD y horas en minutos desde medianoche
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const dos = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const fecha = s => new Date(s + 'T12:00:00');
const mas = (s, n) => { const d = fecha(s); d.setDate(d.getDate() + n); return iso(d); };
const semanaDe = s => mas(s, -((fecha(s).getDay() + 6) % 7));
const rango = (a, b) => { const r = []; for (let d = a; d <= b && r.length < 400; d = mas(d, 1)) r.push(d); return r; };
const abierto = s => fecha(s).getDay() !== 0 && !FESTIVOS.includes(s.slice(5));
const hora = m => `${Math.floor(m / 60)}:${dos(m % 60)}`;
const dura = m => { const h = Math.floor(m / 60), r = m % 60; return h && r ? `${h} h ${r} min` : h ? `${h} h` : `${r} min`; };
const suma = t => t.reduce((a, [i, f]) => a + (f ?? i) - i, 0);
const enLista = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1);
const textoTurno = t => t.length ? enLista(t.map(([i, f]) => `de ${hora(i)} a ${hora(f)}`)) : 'libra';
const diaLargo = s => { const d = fecha(s); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const diaCorto = (S, s) => s === S.hoy ? 'hoy' : s === mas(S.hoy, 1) ? 'mañana' : s === mas(S.hoy, -1) ? 'ayer' : `el ${DIAS[fecha(s).getDay()]} ${fecha(s).getDate()}`;
const copia = o => JSON.parse(JSON.stringify(o));
const persona = (S, id) => S.personas.find(p => p.id === id);

function diaDemo(d = new Date()) { let s = iso(d); while (!abierto(s)) s = mas(s, -1); return s; }

function crearDemo(sector = 'tienda', hoy = diaDemo()) {
  const S = { v: 1, sector, hoy, reloj: 800, personas: copia(PERSONAS), minimos: [1, 1], turnos: {}, ausencias: [], peticiones: [], registro: {} };
  const d0 = fecha(hoy), inicio = iso(new Date(d0.getFullYear(), d0.getMonth() - 1, 1, 12));
  let n = 7; const azar = k => (n = (n * 48271) % 2147483647) % k;
  for (const d of rango(semanaDe(inicio), mas(semanaDe(hoy), 34))) {
    if (!abierto(d)) continue;
    const par = Math.round((fecha(semanaDe(d)) - fecha('2024-01-01')) / 6048e5) % 2;
    S.turnos[d] = {};
    for (const p of S.personas) {
      const c = SEMANA[par && PAREJA[p.id] || p.id][fecha(d).getDay() - 1];
      if (c !== '-') S.turnos[d][p.id] = [[...TRAMOS[c]]];
    }
    if (d < inicio || d >= hoy) continue;
    S.registro[d] = {};
    for (const [id, [[i, f]]] of Object.entries(S.turnos[d])) {
      const e = i - 4 + azar(9), s = f - 2 + azar(10), m = i + 200 + azar(50);
      S.registro[d][id] = { t: f - i > 360 ? [[e, m], [m + 15 + azar(8), s]] : [[e, s]], fin: true, corr: [] };
    }
  }
  // Ayer alguien se olvidó de fichar la salida
  const previo = Object.keys(S.registro).sort().at(-1);
  const olvido = S.personas.find(p => p.puesto === 0 && S.turnos[previo][p.id]?.[0][1] === 1260).id;
  Object.assign(S.registro[previo][olvido], { fin: false }).t.at(-1)[1] = null;
  // Hoy a las 13:20: una persona no ha llegado y otra está en pausa
  S.registro[hoy] = {}; let pausa = false;
  for (const p of S.personas) {
    const t = S.turnos[hoy][p.id]; if (!t || t[0][0] > S.reloj) continue;
    const [i, f] = t[0];
    if (p.puesto === 1 && i === 780) continue;
    const e = i - 3 + azar(6);
    if (f < S.reloj) S.registro[hoy][p.id] = { t: [[e, f + 2]], fin: true, corr: [] };
    else if (i === 540 && p.puesto === 0 && !pausa) { pausa = true; S.registro[hoy][p.id] = { t: [[e, 788]], fin: false, corr: [] }; }
    else S.registro[hoy][p.id] = { t: [[e, null]], fin: false, corr: [] };
  }
  // Una petición cuya aprobación deja un hueco
  for (let k = 3; k < 12; k++) {
    const d = mas(hoy, k), q = S.turnos[d] && S.personas.find(p => p.puesto === 1 && S.turnos[d][p.id]?.[0][0] === 780);
    if (q) { S.peticiones.push({ id: 1, pid: q.id, desde: d, hasta: d, motivo: 'Día libre' }); break; }
  }
  return S;
}

const ausencia = (S, d, pid) => S.ausencias.find(a => a.pid === pid && a.desde <= d && d <= a.hasta);
const turnosDe = (S, d, pid) => ausencia(S, d, pid) ? [] : S.turnos[d]?.[pid] || [];
const horasSemana = (S, d, pid) => rango(semanaDe(d), mas(semanaDe(d), 6)).reduce((a, x) => a + suma(turnosDe(S, x, pid)), 0);

// Ratos en los que un puesto queda por debajo del mínimo
function huecos(S, d, { sin, desde = 0 } = {}) {
  if (!abierto(d)) return [];
  const r = [], [a, b] = [Math.max(APERTURA[0], desde), APERTURA[1]];
  S.minimos.forEach((min, puesto) => {
    const seg = S.personas.filter(p => p.id !== sin).flatMap(p => turnosDe(S, d, p.id).filter(t => (t[2] ?? p.puesto) === puesto));
    const cortes = [...new Set([a, b, ...seg.flat().filter(x => x > a && x < b)])].sort((x, y) => x - y);
    for (let k = 0; k + 1 < cortes.length; k++) {
      const [i, f] = [cortes[k], cortes[k + 1]], hay = seg.filter(t => t[0] <= i && t[1] >= f).length;
      if (hay >= min) continue;
      const u = r.at(-1);
      if (u && u.puesto === puesto && u.f === i && u.hay === hay) u.f = f; else r.push({ fecha: d, puesto, i, f, hay });
    }
  });
  return r;
}

// Límites generales del artículo 34 del Estatuto y horas de contrato. El convenio puede cambiarlos.
function avisos(S, d, pid) {
  const p = persona(S, pid), t = turnosDe(S, d, pid), r = [];
  if (!t.length) return r;
  const ini = Math.min(...t.map(x => x[0])), fin = Math.max(...t.map(x => x[1])), total = suma(t);
  const antes = turnosDe(S, mas(d, -1), pid), luego = turnosDe(S, mas(d, 1), pid);
  const corto = (m, cuando) => m < 720 && r.push(`Solo descansa ${dura(m)} ${cuando}. El mínimo son 12 h.`);
  if (antes.length) corto(ini + 1440 - Math.max(...antes.map(x => x[1])), 'desde la jornada anterior');
  if (luego.length) corto(Math.min(...luego.map(x => x[0])) + 1440 - fin, 'antes de la siguiente jornada');
  if (total > 540) r.push(`Trabaja ${dura(total)} en un día. El máximo ordinario son 9 h, salvo que el convenio diga otra cosa.`);
  const sem = horasSemana(S, d, pid);
  if (sem > p.horas * 60) r.push(`Suma ${dura(sem)} esa semana y su contrato es de ${p.horas} h.`);
  if (rango(semanaDe(d), mas(semanaDe(d), 6)).every(x => turnosDe(S, x, pid).length)) r.push('Trabaja los siete días de esa semana.');
  return r;
}

function candidatos(S, h) {
  return S.personas.filter(p => (p.puesto === h.puesto || p.tambien === h.puesto) && !ausencia(S, h.fecha, p.id) && p.id !== h.sin
      && !turnosDe(S, h.fecha, p.id).some(t => t[0] < h.f && t[1] > h.i))
    .map(p => ({ p, avisos: avisos(aplicar(S, { tipo: 'cubrir', dentro: p.id, h }), h.fecha, p.id), extra: horasSemana(S, h.fecha, p.id) + h.f - h.i - p.horas * 60 }))
    .sort((a, b) => grave(a) - grave(b) || a.extra - b.extra);
}
const grave = c => c.avisos.filter(a => !a.startsWith('Suma')).length;

function aplicar(S, o) {
  const N = copia(S), pon = (d, pid, t) => { (N.turnos[d] ??= {})[pid] = t; };
  // Quien recibe un turno deja de estar ausente ese día, sin perder el resto de la ausencia
  const vuelve = (d, pid) => {
    N.ausencias = N.ausencias.flatMap(a => a.pid !== pid || d < a.desde || d > a.hasta ? [a]
      : [{ ...a, hasta: mas(d, -1) }, { ...a, desde: mas(d, 1) }].filter(x => x.desde <= x.hasta));
  };
  if (o.tipo === 'ausencia') for (const pid of o.pids) N.ausencias.push({ pid, desde: o.fechas[0], hasta: o.fechas.at(-1), motivo: o.motivo });
  if (o.tipo === 'turno') for (const d of o.fechas) for (const pid of o.pids) {
    let t = copia(o.tramos || turnosDe(S, d, pid));
    if (t.length) { if (o.entra != null) t[0][0] = o.entra; if (o.sale != null) t.at(-1)[1] = o.sale; }
    vuelve(d, pid); pon(d, pid, t);
  }
  if (o.tipo === 'cambio') for (const d of o.fechas) {
    const [a, b] = o.pids, con = (x) => turnosDe(S, d, x).map(t => [t[0], t[1], t[2] ?? persona(S, x).puesto]);
    const ta = con(a), tb = con(b);
    vuelve(d, a); vuelve(d, b); pon(d, a, tb); pon(d, b, ta);
  }
  if (o.tipo === 'cubrir') {
    if (o.fuera && !ausencia(N, o.h.fecha, o.fuera)) N.ausencias.push({ pid: o.fuera, desde: o.h.fecha, hasta: o.h.fecha, motivo: 'No ha venido' });
    pon(o.h.fecha, o.dentro, [...turnosDe(S, o.h.fecha, o.dentro), [o.h.i, o.h.f, o.h.puesto]].sort((a, b) => a[0] - b[0]));
  }
  return N;
}

// Qué cambia de verdad entre dos estados, con los avisos y huecos nuevos
function comparar(S, N, fechas) {
  const cambios = [], av = [], hu = [];
  for (const d of fechas) {
    for (const p of S.personas) {
      const a = turnosDe(S, d, p.id), b = turnosDe(N, d, p.id);
      if (JSON.stringify(a) === JSON.stringify(b)) continue;
      cambios.push({ fecha: d, p, antes: textoTurno(a), despues: textoTurno(b) });
      const previos = avisos(S, d, p.id);
      for (const x of avisos(N, d, p.id)) if (!previos.includes(x) && !av.some(y => y.p === p && y.texto === x)) av.push({ p, texto: x });
    }
    const ya = JSON.stringify(huecos(S, d));
    for (const h of huecos(N, d)) if (!ya.includes(JSON.stringify(h))) hu.push(h);
  }
  return { cambios, avisos: av, huecos: hu };
}

// ---- Órdenes escritas o dictadas, con reglas de texto ----
const llano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.,;!¡¿?]+(?=\s|$)|[¡¿]/g, ' ').replace(/\s+/g, ' ').trim();
const DL = DIAS.map(llano), RD = DL.join('|'), RM = MESES.join('|');

function fechasDe(txt, hoy) {
  let t = llano(txt).replace(/\b(por|de|en) la (manana|tarde|noche)\b/g, ' ').replace(/\bdesde (el )?/g, 'del ').replace(/\bhasta (el )?/g, 'al ').replace(/\s+/g, ' ');
  const [Y, M] = [+hoy.slice(0, 4), +hoy.slice(5, 7) - 1];
  const dSem = (n, base = hoy) => { let d = base; while (fecha(d).getDay() !== n) d = mas(d, 1); return d; };
  const dMes = (n, mes, base = hoy) => {
    for (let k = 0; k < 24; k++) {
      const x = new Date(+base.slice(0, 4), +base.slice(5, 7) - 1 + k, n, 12);
      if (x.getDate() === n && (mes == null || x.getMonth() === mes) && iso(x) >= base) return iso(x);
    }
  };
  const uno = `(${RD}|hoy|manana|\\d{1,2})(?: (?:de |del )?(${RM}))?`;
  const lee = (a, mes, base) => a === 'hoy' ? hoy : a === 'manana' ? mas(hoy, 1) : /\d/.test(a) ? dMes(+a, mes ? MESES.indexOf(mes) : null, base) : dSem(DL.indexOf(a), base);
  let m = t.match(new RegExp(`\\b(?:del?|entre el) ${uno} (?:al?|y el) ${uno}`));
  if (m && !(/^\d/.test(m[1]) && !/\bdel |entre/.test(m[0]))) {
    const a = lee(m[1], m[2] || (/\d/.test(m[1]) && m[4] && +m[1] <= +m[3] ? m[4] : null), hoy), b = a && lee(m[3], m[4], a);
    return a && b ? rango(a, b) : [];
  }
  if (/\b(semana que viene|proxima semana)\b/.test(t)) { const l = mas(semanaDe(hoy), 7); return rango(l, mas(l, 5)); }
  if (/\besta semana\b/.test(t)) return rango(hoy, mas(semanaDe(hoy), 5));
  if (/\bhasta\b/.test(llano(txt)) && (m = t.match(new RegExp(`\\bal ${uno}`)))) { const b = lee(m[1], m[2], hoy); return b ? rango(hoy, b) : []; }
  const r = new Set();
  t = t.replace(/\bpasado manana\b/g, () => (r.add(mas(hoy, 2)), ' '));
  t = t.replace(/\b(\d{1,2})[/-](\d{1,2})\b/g, (_, a, b) => { const d = +b >= 1 && +b <= 12 && dMes(+a, +b - 1); if (d) r.add(d); return ' '; });
  t = t.replace(new RegExp(`\\b(\\d{1,2}) de (${RM})\\b`, 'g'), (_, a, b) => { const d = dMes(+a, MESES.indexOf(b)); if (d) r.add(d); return ' '; });
  // «viernes 26»: manda el número
  t = t.replace(new RegExp(`\\b(?:(?:${RD}) (?:dia )?|el (?:dia )?|dia )(\\d{1,2})\\b(?![:.h]\\d)`, 'g'), (_, a) => { const d = dMes(+a); if (d) r.add(d); return ' '; });
  t = t.replace(new RegExp(`\\b(proximo )?(${RD})( que viene)?\\b`, 'g'), (_, a, b, c) => { let d = dSem(DL.indexOf(b)); if ((a || c) && d === hoy) d = mas(d, 7); r.add(d); return ' '; });
  if (/\bhoy\b/.test(t)) r.add(hoy);
  if (/\bmanana\b/.test(t)) r.add(mas(hoy, 1));
  return [...r].sort();
}

const H = '(\\d{1,2})(?:[:.h](\\d{2}))?(?: y (media|cuarto))?';
const min = (h, m, y) => +h * 60 + (m ? +m : y === 'media' ? 30 : y === 'cuarto' ? 15 : 0);
function tramosDe(txt) {
  const r = [];
  for (const m of llano(txt).matchAll(new RegExp(`\\b(?:de|desde) (?:las? )?${H} (?:a|hasta) (?:las? )?${H}(?: horas)?( de la (?:tarde|noche))?(?!\\d| de (?:${RM}))`, 'g'))) {
    let i = min(m[1], m[2], m[3]), f = min(m[4], m[5], m[6]);
    if (m[7]) { if (f < 720) f += 720; if (i + 720 < f) i += 720; }
    else if (!m[1].startsWith('0') && i < 420 && f <= 720) { i += 720; f += 720; }
    if (f <= i) f += 720;
    if (f <= i || f > 1440) return null;
    r.push([i, f]);
  }
  r.sort((a, b) => a[0] - b[0]);
  return r.some((x, k) => k && x[0] < r[k - 1][1]) ? null : r;
}
function puntoDe(txt, verbo) {
  const m = llano(txt).match(new RegExp(`\\b(?:${verbo})\\w* (?:hoy |manana )?a las? ${H}( de la (?:tarde|noche))?`));
  if (!m) return null;
  let x = min(m[1], m[2], m[3]);
  if (x < 720 && (m[4] || (!m[1].startsWith('0') && x < 420))) x += 720;
  return x < 1440 ? x : null;
}

function interpretar(S, txt) {
  const t = llano(txt);
  const pids = S.personas.map(p => ({ id: p.id, k: t.search(new RegExp(`\\b${llano(p.nombre)}\\b`)) })).filter(x => x.k >= 0).sort((a, b) => a.k - b.k).map(x => x.id);
  if (!pids.length) return { error: `No veo a quién te refieres. Escribe el nombre: ${enLista(S.personas.map(p => p.nombre))}.` };
  const fechas = fechasDe(txt, S.hoy);
  const baja = /\b(mal[oa]|enferm[oa]|baja|medico)\b/.test(t), vac = /\bvacaciones\b/.test(t);
  const falta = baja || vac || /\b(libra|libran|libre|descansa|falta|permiso|no (viene|vendra|puede|trabaja|esta))\b/.test(t);
  if (!fechas.length && baja) fechas.push(S.hoy);
  if (!fechas.length) return { error: 'No veo qué día. Añade, por ejemplo, «el sábado», «mañana» o «del 28 al 30».' };
  if (pids.length === 2 && /\b(cubre|cubra|cambia\w*|sustituye|sustituya|por|en lugar)\b/.test(t)) return { tipo: 'cambio', pids, fechas };
  const tramos = tramosDe(txt);
  if (tramos === null) return { error: 'Las horas no encajan. Escríbelas como «de 10 a 18» o «de 10 a 14 y de 17 a 20».' };
  if (falta && !tramos.length) {
    const seguidas = fechas.every((d, k) => !k || d === mas(fechas[k - 1], 1));
    if (!seguidas) return { error: 'Apunta por separado los días que no van seguidos.' };
    return { tipo: 'ausencia', pids, fechas, motivo: vac ? 'Vacaciones' : baja ? 'Baja' : 'Día libre' };
  }
  if (tramos.length) return { tipo: 'turno', pids, fechas, tramos };
  const entra = puntoDe(txt, 'entra|empieza|llega|viene'), sale = puntoDe(txt, 'sale|termina|acaba');
  if (entra == null && sale == null) return { error: 'Entiendo quién y cuándo, pero no el cambio. Prueba con «libra», «de 10 a 18», «entra a las 10» o «cambia a Luis por Noa».' };
  const o = { tipo: 'turno', pids, fechas, entra, sale }, N = aplicar(S, o);
  for (const d of fechas) for (const pid of pids) {
    const x = turnosDe(N, d, pid);
    if (!x.length) return { error: `${persona(S, pid).nombre} no tiene turno ${diaCorto(S, d)}. Di las dos horas, por ejemplo «de 10 a 18».` };
    if (x.some(([i, f]) => f <= i)) return { error: `Con esa hora, el turno de ${persona(S, pid).nombre} acabaría antes de empezar.` };
  }
  return o;
}

// ---- Fichajes ----
function estado(S, pid) {
  const r = S.registro[S.hoy]?.[pid];
  if (r) return r.fin ? 'fin' : r.t.at(-1)[1] == null ? 'dentro' : 'pausa';
  const t = turnosDe(S, S.hoy, pid);
  if (!t.length) return ausencia(S, S.hoy, pid) ? 'ausente' : 'libra';
  return S.reloj > t[0][0] + 5 ? 'falta' : 'luego';
}
function fichar(S, pid, accion) {
  const N = copia(S), d = (N.registro[N.hoy] ??= {}), r = d[pid] ??= { t: [], fin: true, corr: [] }, u = r.t.at(-1);
  if (accion === 'entrar' && (!u || u[1] != null)) { r.t.push([N.reloj, null]); r.fin = false; }
  if (accion === 'pausa' && u?.[1] === null) u[1] = N.reloj;
  if (accion === 'salir' && u) { u[1] ??= N.reloj; r.fin = true; }
  return N;
}
const incompleta = (S, d, r) => d < S.hoy && (!r.fin || r.t.some(t => t[1] == null));
const incompletas = S => Object.keys(S.registro).sort().flatMap(d => Object.entries(S.registro[d]).filter(([, r]) => incompleta(S, d, r)).map(([pid, r]) => ({ fecha: d, pid, r })));
// Corregir nunca borra: guarda lo que había, el motivo y si la persona está de acuerdo
function corregir(S, d, pid, t, motivo) {
  const N = copia(S), r = (N.registro[d] ??= {})[pid] ??= { t: [], fin: true, corr: [] };
  r.corr.push({ antes: r.t, motivo, cuando: `${N.hoy} ${hora(N.reloj)}`, ok: null });
  r.t = t; r.fin = true;
  return N;
}
const textoMarcas = t => t.length ? enLista(t.map(([i, f]) => `${hora(i)} a ${f == null ? 'sin salida' : hora(f)}`)) : 'sin fichajes';

function csv(S, mes) {
  const c = v => { v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  const f = [['Fecha', 'Persona', 'Entrada', 'Salida', 'Descansos (min)', 'Trabajado (min)', 'Corregido', 'Motivo', 'Marcas originales', 'Conformidad']];
  for (const d of Object.keys(S.registro).filter(x => x.startsWith(mes)).sort()) for (const p of S.personas) {
    const r = S.registro[d][p.id]; if (!r?.t.length) continue;
    const fin = r.fin ? r.t.at(-1)[1] : null, k = r.corr.at(-1);
    f.push([d, p.nombre, hora(r.t[0][0]), fin == null ? '' : hora(fin), r.t.slice(1).reduce((a, x, n) => a + x[0] - r.t[n][1], 0), suma(r.t), k ? 'Sí' : 'No', k?.motivo || '', k ? textoMarcas(r.corr[0].antes) : '', k ? k.ok === true ? 'Conforme' : k.ok === false ? 'En desacuerdo' : 'Pendiente' : '']);
  }
  return '\ufeff' + f.map(x => x.map(c).join(';')).join('\r\n');
}
