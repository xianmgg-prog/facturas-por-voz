// De una frase a los datos del tratamiento, y las comprobaciones. No usa internet ni toca la página.
const llano = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const masDias = (f, n) => { const d = new Date(f + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
const num = (n, d = 2) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: d });
const redondo = n => Math.round(n * 1000) / 1000;
const PLAZO_PAPEL = 30;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
// Palabras gallegas que cambian la lectura
const GALLEGO = { dous: 'dos', duas: 'dos', catro: 'cuatro', seis: 'seis', sete: 'siete', oito: 'ocho', nove: 'nueve', dez: 'diez', vinte: 'veinte', trinta: 'treinta', corenta: 'cuarenta', cincuenta: 'cincuenta', cen: 'cien', douscentos: 'doscientos', trescentos: 'trescientos', catrocentos: 'cuatrocientos', cincocentos: 'quinientos', seiscentos: 'seiscientos', oitocentos: 'ochocentos', unha: 'una', medio: 'medio', hoxe: 'hoy', onte: 'ayer', antonte: 'anteayer', quilo: 'kilo', quilos: 'kilos', luns: 'lunes', mercores: 'miercoles', xoves: 'jueves', venres: 'viernes', xaneiro: 'enero', febreiro: 'febrero', maio: 'mayo', xuno: 'junio', xullo: 'julio', setembro: 'septiembre', outubro: 'octubre', novembro: 'noviembre', decembro: 'diciembre', ata: 'hasta', metade: 'mitad', toda: 'toda', todas: 'todas' };

function normal(frase) {
  let t = llano(frase).replace(/\b(\d{1,2}):(\d{2})\b/g, '$1h$2').replace(/[a-z]+/g, p => Object.hasOwn(GALLEGO, p) ? GALLEGO[p] : p).replace(/\be medi([oa])\b/g, 'y medi$1').replace(/\bpor ha\b|\/\s*ha\b/g, ' por hectarea').replace(/(\d)(kg|gr?|l|ml|cc|ha)\b/g, '$1 $2')
    .replace(/\b(kilo|litro)s? y medio\b/g, (m, u, i, s) => /(?:\d|\b(?:un|dos|tres|cuatro|cinco|seis))\s+$/.test(s.slice(0, i)) ? m : '1 ' + m)
    .replace(/\bmedi[oa] (?=kilo|litro|hectarea)/g, '0,5 ');
  return ' ' + llano(Voz.cifras(t)) + ' ';
}
const contiene = (t, palabra) => new RegExp(`(^|[^a-z0-9])${palabra.replace(/ /g, '\\s+')}(?![a-z0-9])`).test(t);
const busca = (t, lista) => lista.find(x => x.alias.some(a => contiene(t, a)));
const sinArticulo = s => llano(s).replace(/^(?:a|o|as|os) /, '');
function distancia(a, b) {
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
  return p[b.length];
}
// El dictado a veces junta el artículo o cambia una letra: «Acosta», «Pedrina»
function buscaParcelas(t, parcelas) {
  if (/\b(?:todas las (?:vinas|parcelas|fincas)|todas as (?:vinas|parcelas|leiras)|toda la (?:vina|finca)|toda a (?:vina|finca)|en todas|en todo)\b/.test(t)) return parcelas.map(p => p.id);
  const exactas = parcelas.filter(p => contiene(t, sinArticulo(p.nombre)) || contiene(t, llano(p.nombre).replace(/ /g, '')));
  const palabras = t.split(/[^a-z0-9]+/).filter(w => w.length > 4);
  const casi = parcelas.filter(p => !exactas.includes(p) && sinArticulo(p.nombre).length > 5 && palabras.some(w => distancia(w, sinArticulo(p.nombre)) === 1));
  return [...exactas, ...casi].map(p => p.id);
}
function leerFecha(t, hoy) {
  if (/\b(?:anteayer|antes de ayer)\b/.test(t)) return masDias(hoy, -2);
  if (/\bayer\b/.test(t)) return masDias(hoy, -1);
  let m = t.match(/\bhace (\d+) (dias?|semanas?)\b/) || t.match(/\bhai (\d+) (dias?|semanas?)\b/);
  if (m) return masDias(hoy, -m[1] * (m[2][0] === 's' ? 7 : 1));
  m = t.match(new RegExp(`\\b(\\d{1,2}) de (${MESES.join('|')})(?: de[l]? (\\d{4}))?`)) || t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/);
  if (m) {
    const mes = isNaN(m[2]) ? MESES.indexOf(m[2]) + 1 : +m[2], hecha = a => `${a}-${String(mes).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    let f = hecha(m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : hoy.slice(0, 4));
    if (!m[3] && f > hoy) f = hecha(hoy.slice(0, 4) - 1);
    return fechaValida(f) ? f : undefined;
  }
  m = t.match(new RegExp(`\\b(${DIAS.join('|')})\\b`));
  if (m) return masDias(hoy, -((new Date(hoy + 'T12:00').getDay() - DIAS.indexOf(m[1]) + 7) % 7 || 7));
  if (/\b(?:hoy|esta manana|esta tarde|esta ma|acabo de|ahora mismo)\b/.test(t)) return hoy;
}
const fechaValida = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && !isNaN(new Date(f + 'T12:00')) && iso(new Date(f + 'T12:00')) === f;
function leerHora(t) {
  const m = t.match(/\ba (?:las|la|as) (\d{1,2})(?:h(\d{2})| y (media|cuarto|\d{1,2}))?(?:\s+(?:de|por|da|pola)(?: la)? (manana|tarde|noche|noite))?/);
  if (!m) return;
  let h = +m[1]; const min = m[2] ?? (m[3] === 'media' ? '30' : m[3] === 'cuarto' ? '15' : m[3] ?? '00');
  if (/tarde|no/.test(m[4] || '') && h < 12) h += 12;
  if (h < 24 && min < 60) return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

// Devuelve solo lo que se ha dicho. Lo que falta no se rellena.
function leerFrase(frase, vit, hoy) {
  let t = normal(frase); const d = { avisos: [] };
  // El agua del caldo no es la dosis del producto
  t = t.replace(/\b\d+(?:\.\d+)? (?:litros?|l) (?:por hectarea )?de (?:agua|auga|caldo)(?! bordeles)(?: por hectarea)?/g, ' ');
  d.fecha = leerFecha(t, hoy); d.hora = leerHora(t);
  d.producto = busca(t, PRODUCTOS)?.id;
  d.motivo = busca(t.replace(/\banti ?botritis\b/g, ' '), MOTIVOS)?.id;
  d.equipo = busca(t, EQUIPOS)?.id;
  const ps = buscaParcelas(t, vit.parcelas); if (ps.length) d.parcelas = ps;
  d.aplicador = vit.personas.find(p => contiene(t, llano(p.split(' ')[0])));
  const q = t.match(/\b(\d+(?:\.\d+)?) (kilos?|kg|gramos?|gr|g|litros?|l|mililitros?|ml|cc)\b(?:\s+(?:de (?:\S+)\s+)?(por hectarea|la hectarea|cada hectarea|a hectarea|en total|para todo|para toda))?/);
  if (q) {
    const u = q[2], peso = /^(k|g)/.test(u), chico = /^(g|m|cc)/.test(u);
    d.dosis = { n: redondo(q[1] / (chico ? 1000 : 1)), unidad: peso ? 'kg' : 'l', base: /hectarea/.test(q[3] || '') ? 'ha' : q[3] ? 'total' : '' };
  }
  const s = t.match(/(?<!por |la |cada |a )\b(\d+(?:\.\d+)?) (hectareas?|ha|metros?|m2)\b/);
  if (s) d.ha = redondo(s[1] / (/^m/.test(s[2]) ? 10000 : 1)); else if (/\bla mitad\b|\ba mitad\b/.test(t)) d.mitad = true;
  if (/\bferrados?\b/.test(t)) d.avisos.push('El ferrado mide distinto en cada concello. Di la superficie en hectáreas o en metros.');
  return d;
}

const borradorVacio = vit => ({ vit: vit.id, fecha: '', hora: '', parcelas: [], producto: '', motivo: '', dosis: null, total: null, unidad: '', duda: null, aplicador: vit.personas[0], equipo: vit.equipo, resultado: '' });
// Une lo dicho con el borrador. Una segunda frase completa la primera.
function aplicar(b, d, vit) {
  b = structuredClone(b); const cambios = [], pon = (k, v) => { if (v !== undefined && v !== '' && v !== null) { b[k] = v; cambios.push(k); } };
  pon('fecha', d.fecha); pon('hora', d.hora); pon('producto', d.producto); pon('motivo', d.motivo); pon('equipo', d.equipo); pon('aplicador', d.aplicador);
  if (d.parcelas?.length) { b.parcelas = d.parcelas.map(id => ({ id, ha: vit.parcelas.find(p => p.id === id).ha })); cambios.push('parcelas'); }
  if (b.parcelas.length === 1 && (d.ha || d.mitad)) { b.parcelas[0].ha = d.ha || redondo(vit.parcelas.find(p => p.id === b.parcelas[0].id).ha / 2); cambios.push('parcelas'); }
  if (d.dosis) { b.dosis = null; b.total = null; b.duda = d.dosis; cambios.push('dosis'); if (d.dosis.base) resolverDosis(b, d.dosis.base); }
  else if (cambios.includes('parcelas')) repartir(b);
  return { b, cambios };
}
const superficie = b => redondo(b.parcelas.reduce((t, p) => t + (+p.ha || 0), 0));
// Una cantidad total se reparte entre la superficie, y se vuelve a repartir si esta cambia
function repartir(b) { const ha = superficie(b); if (b.total && ha) b.dosis = redondo(b.total / ha); }
function resolverDosis(b, base) {
  if (!b.duda) return;
  b.unidad = b.duda.unidad;
  if (base === 'ha') { b.dosis = b.duda.n; b.total = null; } else { b.total = b.duda.n; repartir(b); }
  b.duda = null;
}

// Lo que impide guardar (falta) y lo que conviene mirar (ojo)
function revisar(b, vit, hoy) {
  const falta = [], ojo = [], p = PRODUCTOS.find(x => x.id === b.producto);
  if (!b.parcelas.length) falta.push(['parcelas', '¿En qué parcela?']);
  if (!p) falta.push(['producto', '¿Qué producto echaste?']);
  if (b.duda) falta.push(['dosis', `¿${num(b.duda.n, 3)} ${b.duda.unidad} por hectárea o en total?`]);
  else if (!(b.dosis > 0) && !b.total) falta.push(['dosis', '¿Cuánto producto por hectárea?']);
  if (!b.fecha) falta.push(['fecha', '¿Qué día fue?']); else if (b.fecha > hoy) falta.push(['fecha', 'Esa fecha todavía no ha llegado.']);
  if (!b.motivo) falta.push(['motivo', '¿Contra qué fue?']);
  if (!b.aplicador.trim()) falta.push(['aplicador', '¿Quién lo aplicó?']);
  if (!b.equipo) falta.push(['equipo', '¿Con qué equipo?']);
  for (const x of b.parcelas) { const o = vit.parcelas.find(q => q.id === x.id); if (!(x.ha > 0)) falta.push(['parcelas', `Falta la superficie tratada en ${o.nombre}.`]); else if (x.ha > o.ha) falta.push(['parcelas', `${o.nombre} mide ${num(o.ha)} ha. Has puesto ${num(x.ha)}.`]); }
  if (p && b.dosis > 0) {
    if (b.unidad !== p.unidad) falta.push(['dosis', `${p.nombre} se mide en ${p.unidad === 'kg' ? 'kilos' : 'litros'}.`]);
    else if (b.dosis > p.max) ojo.push(`La dosis pasa del máximo de la etiqueta de ejemplo: ${num(p.max)} ${p.unidad}/ha.`);
  }
  if (p && b.motivo && !p.para.includes(b.motivo)) ojo.push(`En la etiqueta de ejemplo, ${p.nombre} no figura contra ${MOTIVOS.find(m => m.id === b.motivo).nombre.toLowerCase()}.`);
  if (b.fecha && b.fecha <= hoy && diasEntre(b.fecha, hoy) > PLAZO_PAPEL) ojo.push(`Han pasado ${diasEntre(b.fecha, hoy)} días. El plazo para pasarlo del papel es de ${PLAZO_PAPEL}.`);
  return { falta, ojo };
}
// Un registro por parcela
function registros(b, vit, sig, hoy) {
  const p = PRODUCTOS.find(x => x.id === b.producto);
  return b.parcelas.map((x, i) => ({ id: sig + i, vit: vit.id, parcela: x.id, ha: x.ha, fecha: b.fecha, hora: b.hora, producto: b.producto, motivo: b.motivo, dosis: b.dosis, unidad: p.unidad, aplicador: b.aplicador.trim(), equipo: b.equipo, resultado: b.resultado, anotado: hoy }));
}
const COLUMNAS = [['fecha', r => r.fecha], ['hora_inicio', r => r.hora], ['viticultor', (r, v) => v.nombre], ['parcela', (r, v, x) => x.nombre], ['referencia_parcela', (r, v, x) => x.ref], ['superficie_tratada_ha', r => r.ha], ['cultivo', () => 'Vid'], ['codigo_eppo_cultivo', () => 'VITVI'],
  ['producto', (r, v, x, p) => p.nombre], ['numero_registro', (r, v, x, p) => p.numero], ['dosis_por_ha', r => r.dosis], ['unidad_dosis', r => r.unidad + '/ha'], ['motivo', r => MOTIVOS.find(m => m.id === r.motivo).nombre], ['aplicador', r => r.aplicador], ['equipo', r => EQUIPOS.find(e => e.id === r.equipo).nombre], ['resultado', r => r.resultado], ['anotado_el', r => r.anotado]];
const aFilas = rs => rs.map(r => { const v = VITICULTORES.find(x => x.id === r.vit), x = v.parcelas.find(q => q.id === r.parcela), p = PRODUCTOS.find(q => q.id === r.producto); return Object.fromEntries(COLUMNAS.map(([k, f]) => [k, f(r, v, x, p)])); });
// Punto y coma y coma decimal, para que Excel en español lo abra bien
function aCSV(rs) {
  const celda = v => { v = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return /[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  return '\ufeff' + [COLUMNAS.map(c => c[0]), ...aFilas(rs).map(f => Object.values(f))].map(l => l.map(celda).join(';')).join('\r\n') + '\r\n';
}
