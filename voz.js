// Convierte una frase dictada en cambios sobre la factura. No usa internet.
(function (g) {
  const U = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9 };
  const D = { diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
    veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
  const T = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
  const C = { cien: 100, ciento: 100 };
  for (const [k, v] of Object.entries({ dosc: 200, tresc: 300, cuatroc: 400, quin: 500, seisc: 600, setec: 700, ochoc: 800, novec: 900 }))
    for (const f of ['ientos', 'ientas']) C[k === 'quin' ? 'quin' + f : k + f] = v;
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const N = '\\d+(?:\\.\\d+)?';

  // «treinta y cinco» → 35, «1.200,50» → 1200.50, «12 con 50» → 12.50
  function cifras(txt) {
    txt = txt.replace(/\b\d{1,3}(?:\.\d{3})+(?!\d)/g, m => m.replace(/\./g, '')).replace(/(\d),(\d)/g, '$1.$2').replace(/€/g, ' euros ').replace(/%/g, ' por ciento ');
    const w = txt.replace(/([,;:])/g, ' $1 ').replace(/\.(?!\d)/g, ' , ').replace(/[¿?¡!]/g, ' ').split(/\s+/).filter(Boolean);
    const out = [], es = i => w[i] === undefined ? '' : llano(w[i]);
    for (let i = 0; i < w.length;) {
      if (i && (es(i) === 'ciento' && es(i - 1) === 'por' || /^un[oa]$/.test(es(i)) && es(i - 1) === 'cada')) { out.push(w[i++]); continue; }
      let j = i, total = 0, parte = 0, usado = false, nivel = 4;
      for (; j < w.length;) {
        const t = es(j);
        if (t in C && nivel > 3) { parte += C[t]; nivel = 3; }
        else if (t in T && nivel > 2) {
          parte += T[t]; nivel = 0;
          if (es(j + 1) === 'y' && es(j + 2) in U) { parte += U[es(j + 2)]; j += 2; }
        }
        else if (t in D && nivel > 2) { parte += D[t]; nivel = 0; }
        else if (t in U && nivel > 0) { parte += U[t]; nivel = 0; }
        else if (t === 'mil' && total === 0) { total = (parte || 1) * 1000; parte = 0; nivel = 4; }
        else if (/^\d+$/.test(t) && !usado && es(j + 1) === 'mil') { total = +t * 1000; j++; nivel = 4; }
        else break;
        usado = true; j++;
      }
      if (usado) { out.push(String(total + parte)); i = j; } else { out.push(w[i]); i++; }
    }
    return out.join(' ')
      .replace(new RegExp(`\\b(\\d+) (?:con|coma) (\\d{1,2})(?= (?:euros|cada|la unidad|y|en total|,)|$)`, 'gi'), (_, a, b) => a + '.' + b.padEnd(2, '0'))
      .replace(/\b(\d+) euros (?:con|y) (\d{1,2})(?: c[eé]ntimos)?(?= (?:cada|la|y|en total|,)|$)/gi, (_, a, b) => `${a}.${b.padStart(2, '0')} euros`)
      .replace(/\b(\d+) c[eé]ntimos\b/gi, (_, a) => (a / 100).toFixed(2) + ' euros')
      .replace(/\b(\d+) (\S+) y medi[ao]\b/gi, '$1.5 $2').replace(/\bmedia hora\b/gi, '0.5 horas').replace(/\s+/g, ' ').trim();
  }

  const clave = s => llano(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\b(sl|slu|sa|restaurante|bar|el|la|los|las|de|del)\b/g, ' ').replace(/\s+/g, ' ').trim();
  function dist(a, b) {
    let p = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const q = [i];
      for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      p = q;
    }
    return p[b.length];
  }
  const parecido = (a, b) => { a = a.replace(/ /g, ''); b = b.replace(/ /g, ''); return a && b ? 1 - dist(a, b) / Math.max(a.length, b.length) : 0; };

  // Busca el cliente al principio del texto y dice cuántas palabras ocupa.
  function buscarCliente(txt, clientes) {
    const w = txt.split(' ');
    let mejor = null, segundo = 0;
    for (const c of clientes) {
      let m = null;
      for (const n of [c.nombre, ...(c.alias || '').split(',')]) {
        const k = clave(n) || llano(n.trim());
        if (!k) continue;
        for (let i = 1; i <= Math.min(7, w.length); i++) {
          const t = w.slice(0, i).join(' '), p = parecido(clave(t) || llano(t), k);
          if (!m || p > m.p || (p === m.p && p === 1 && i > m.n && clave(w[i - 1]) === '')) m = { c, n: i, p };
        }
      }
      if (m && (!mejor || m.p > mejor.p)) { segundo = mejor ? mejor.p : 0; mejor = m; } else if (m) segundo = Math.max(segundo, m.p);
    }
    return mejor && mejor.p >= 0.72 && mejor.p > segundo ? mejor : null;
  }

  const raiz = s => llano(s).split(/[^a-z0-9]+/).filter(x => x && !/^(de|del|la|el|los|las|en|para|por)$/.test(x)).map(x => x.replace(/(?:es|s)$/, '')).join(' ');
  function buscarConcepto(d, conceptos) {
    let m = null;
    for (const c of conceptos) { const p = parecido(raiz(d), raiz(c.nombre)); if (p >= 0.82 && (!m || p > m.p)) m = { c, p }; }
    return m && m.c;
  }

  function interpretar(frase, ctx) {
    const f = structuredClone(ctx.factura), avisos = [], hechos = [];
    let accion = null, clienteNuevo = null, resto = ' ' + cifras(frase) + ' ';
    const quita = (re, fn) => { resto = resto.replace(re, (...a) => { const r = fn(...a); return r === false ? a[0] : r || ' '; }); };
    const TIPOS = [0, 4, 5, 10, 21];

    quita(/\s(?:nota|notas|observaciones|observación)(?: de la factura)?\s*[:,]?\s(.+)$/i, (_, t) => {
      f.notas = t.trim().replace(/ ,/g, ',').replace(/^./, c => c.toUpperCase()); hechos.push('Notas'); });
    quita(/\s(?:y )?(?:emite|emitir|emítela|envía|enviar|envíala|manda|mándala|guarda|guárdala|termina|terminar)(?: y (?:envía|envíala|manda|mándala))?(?: la)?(?: factura)?(?: por correo)?(?=\s*(?:,\s*)?$)/i, () => { accion = 'emitir'; });

    // Cliente
    const disp = /\s(?:(?:hazme|haz|crea|créame|prepara|prepárame|quiero|ponme)\s)?(?:una |1 )?(?:(nueva) )?factura(?: nueva)?(?: (?:para|a nombre de|a|de|al))?\s|\scliente\s*:?\s|^ (?:para|a nombre de)\s/i;
    const m = resto.match(disp);
    if (m) {
      const antes = resto.slice(0, m.index), cola = resto.slice(m.index + m[0].length).replace(/^\s+/, '');
      if (m[1] && (f.lineas.length || f.clienteID)) { Object.assign(f, structuredClone(ctx.vacia)); hechos.push('Factura nueva'); }
      const h = buscarCliente(cola, ctx.clientes);
      if (h) {
        f.clienteID = h.c.id; f.irpf = h.c.irpf || 0; f.dias = h.c.dias; f.ivaDefecto = h.c.iva;
        f.lineas.forEach(l => { if (!l.ivaDicho) l.iva = h.c.iva; });
        hechos.push('Cliente: ' + h.c.nombre);
        resto = antes + ' ' + cola.split(' ').slice(h.n).join(' ') + ' ';
      } else {
        const x = cola.match(/^(.*?)(?=\s*(?:,|\d|\s(?:por|con|a \d|iva|añade|pon|vence)\s)|\s*$)/i)[1].trim();
        if (x) { clienteNuevo = x.replace(/(^|\s)\p{L}/gu, c => c.toUpperCase()); resto = antes + ' ' + cola.slice(x.length) + ' '; }
        else resto = antes + ' ' + cola + ' ';
      }
    }

    quita(new RegExp(`\\s(?:con |y )?(?:una? |1 )?(?:retención|irpf)(?: de| del| al)*(?: irpf)?(?: de| del| al)* (${N})(?: por ciento)?(?: de irpf)?(?=\\s)`, 'i'), (_, n) => { f.irpf = +n; hechos.push(`IRPF ${n} %`); });
    quita(/\ssin (?:retención|irpf)(?=\s)/i, () => { f.irpf = 0; hechos.push('Sin retención'); });
    quita(/\s(?:que )?(?:con )?(?:vence|vencimiento|a pagar|pago)(?: en| a| de)* (\d+) días(?=\s)/i, (_, n) => { f.dias = +n; hechos.push(`Vence a ${n} días`); });
    quita(/\s(?:pago )?al contado(?=\s)/i, () => { f.dias = 0; hechos.push('Al contado'); });
    quita(new RegExp(`\\s(?:con )?fecha(?: de| del)? (\\d{1,2}) de (${MESES.join('|')})(?: (?:de|del) (\\d{4}))?(?=\\s)`, 'i'), (_, d, me, a) => {
      const y = a || ctx.hoy.slice(0, 4), s = `${y}-${String(MESES.indexOf(llano(me)) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`, t = new Date(s + 'T12:00');
      if (isNaN(t) || t.getDate() !== +d) avisos.push('Esa fecha no existe.'); else { f.fecha = s; hechos.push('Fecha'); }
    });
    quita(/\s(?:quita|borra|elimina)(?:r)?(?: la| el)?(?: (última|último))?(?: (?:línea|concepto))?(?: (\d+))?(?=\s)/i, (_, u, n) => {
      const i = n ? n - 1 : f.lineas.length - 1;
      if (f.lineas[i]) hechos.push('Quitada: ' + f.lineas.splice(i, 1)[0].concepto); else avisos.push('No hay ninguna línea que quitar.');
    });

    let incluido = false;
    quita(/\s(?:con )?(?:el )?iva incluido(?=\s)/i, () => { incluido = true; });
    quita(/\s(?:más|mas|y) iva(?=\s*(?:,|$))/gi, () => ' ');
    // Los tipos de IVA se quedan como marcas para saber a qué líneas se refieren.
    quita(new RegExp(`\\s(?:con |más |y )?(?:el |un )?iva(?: al| del| de| es)*(?: el)? (${N})(?: por ciento)?(?=\\s)`, 'gi'), (_, n) => ` ⟦${n}⟧ `);
    quita(new RegExp(`\\s(?:con |al )?(${N}) por ciento de iva(?=\\s)`, 'gi'), (_, n) => ` ⟦${n}⟧ `);
    quita(/\s(?:sin iva|exent[oa] de iva|iva exento)(?=\s)/gi, () => ' ⟦0⟧ ');

    let nuevas = [];
    const crea = (cant, desc, precio, total) => {
      desc = desc.replace(/^(?:[\s,]|(?:y|e|también|además|luego|añade|añádele|añádeme|añadir|agrega|pon|ponme|ponle|mete|apunta|por|de|con|concepto)(?=\s|$))+/i, '')
        .replace(/(?:[\s,]|(?:^|\s)(?:a|por|de|son|cuesta|cuestan|a razón de|x|y|con|precio))+$/i, '').trim();
      let q = cant;
      const a = desc.match(new RegExp(`^(${N})\\s+(.+)`));
      if (a) { q = +a[1]; desc = a[2]; }
      desc = desc.replace(/^(?:unidades|unidad) de /i, '').replace(/^horas? de (?=\S)/i, m => m);
      if (!desc) return null;
      const c = buscarConcepto(desc, ctx.conceptos);
      const l = { concepto: c ? c.nombre : desc[0].toUpperCase() + desc.slice(1), cantidad: q || 1, precio: 0, iva: c && precio == null ? c.iva : f.ivaDefecto };
      if (precio != null) l.precio = total ? precio / l.cantidad : precio; else if (c) l.precio = c.precio / 10000;
      else avisos.push(`Falta el precio de «${l.concepto}».`);
      f.lineas.push(l); nuevas.push(l); hechos.push('Línea: ' + l.concepto);
      return l;
    };
    const sueltas = t => {
      const verbo = /^\s*(?:,|y|también|además)?\s*(?:añade|añádele|añádeme|añadir|agrega|pon|ponme|ponle|mete|apunta)\s/i;
      for (const p of t.split(new RegExp(`\\s*,\\s*|\\s+y\\s+(?=${N}\\s)`))) {
        const s = p.trim();
        if (!s || /^(?:y|a|de|por|con|euros|vale|gracias|eh|pues)$/i.test(s)) continue;
        if (new RegExp(`^(?:(?:añade|pon|ponme|agrega|mete|apunta|por|y|también) )*${N}\\s+\\S`, 'i').test(s) || verbo.test(s + ' ') || (buscarConcepto(s.replace(/^por /i, ''), ctx.conceptos))) crea(1, s);
        else avisos.push(`No he entendido «${s}».`);
      }
    };
    const ancla = new RegExp(`(?:^|\\s)(${N})\\s+euros?(?=\\s|$)|\\s(?:a|por)\\s+(${N})(?=\\s*(?:$|,|\\sy\\s|\\s(?:cada|la unidad|la hora|en total)))`, 'i');
    for (const trozo of resto.split(/(⟦[\d.]+⟧)/)) {
      const iva = trozo.match(/^⟦([\d.]+)⟧$/);
      if (iva) {
        const v = +iva[1];
        if (!TIPOS.includes(v)) { avisos.push(`El IVA del ${iva[1]} % no existe.`); continue; }
        const a = nuevas.length ? nuevas : f.lineas;
        a.forEach(l => { l.iva = v; l.ivaDicho = true; });
        if (!nuevas.length) f.ivaDefecto = v;
        nuevas = []; hechos.push(`IVA ${v} %`);
        continue;
      }
      let t = trozo;
      for (let k; (k = t.match(ancla));) {
        const precio = +(k[1] ?? k[2]);
        let antes = t.slice(0, k.index), cola = t.slice(k.index + k[0].length);
        const u = cola.match(/^\s+(cada un[oa]|cada|la unidad|la hora|por persona|por unidad|en total)(?=\s|,|$)/i);
        if (u) cola = cola.slice(u[0].length);
        const total = !!u && /total/i.test(u[1]);
        const ps = antes.split(new RegExp(`\\s*,\\s*(?=\\S)|\\s+y\\s+(?=${N}\\s)`));
        const ult = ps.pop();
        if (ps.length) sueltas(ps.join(' , '));
        if (!crea(1, ult, precio, total)) {
          const l = f.lineas.at(-1);
          if (l) { l.precio = total ? precio / l.cantidad : precio; hechos.push('Precio de ' + l.concepto); if (!nuevas.includes(l)) nuevas.push(l); }
          else avisos.push('Has dicho un precio, pero falta el concepto.');
        }
        t = cola;
      }
      sueltas(t);
    }
    if (incluido) f.lineas.forEach(l => { if (!l.sinIva) { l.precio = l.precio / (1 + l.iva / 100); l.sinIva = true; } }), hechos.push('Precios con IVA incluido');
    f.lineas.forEach(l => { l.precio = Math.round(l.precio * 1e4) / 1e4; l.cantidad = Math.round(l.cantidad * 1e3) / 1e3; });
    // Un precio que llega en la frase siguiente resuelve el aviso de que faltaba.
    return { factura: f, avisos, hechos, accion, clienteNuevo };
  }
  g.Voz = { interpretar, cifras, buscarCliente };
  if (typeof module !== 'undefined') module.exports = g.Voz;
})(typeof window === 'undefined' ? globalThis : window);
