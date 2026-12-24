// Todo es inventado: asesoría, clientes, NIF, facturas y mensajes.
const DOCS = { emitidas: 'Facturas emitidas', recibidas: 'Facturas de compras y gastos', banco: 'Extracto del banco', alquiler: 'Factura del alquiler', caja: 'Cierres de caja', nominas: 'Cambios de personal' };
// avisos: reclamaciones ya enviadas este trimestre. ultimo: días desde la última.
const CLIENTES = [
  { id: 'brisa', nombre: 'Cafetería Brisa SL', corto: 'Brisa', contacto: 'Nerea', nif: cif(11), pide: ['caja', 'recibidas', 'banco', 'alquiler', 'nominas'], tiene: ['caja', 'nominas'], avisos: 1, ultimo: 6 },
  { id: 'teixo', nombre: 'Carpintería Teixo SL', corto: 'Teixo', contacto: 'Anxo', nif: cif(12), pide: ['emitidas', 'recibidas', 'banco', 'nominas'], tiene: ['emitidas', 'recibidas', 'banco', 'nominas'], avisos: 0 },
  { id: 'iria', nombre: 'Iria Seoane, diseño', corto: 'Iria Seoane', contacto: 'Iria', nif: dni(99999991), pide: ['emitidas', 'recibidas', 'banco'], tiene: ['emitidas', 'recibidas'], avisos: 0 },
  { id: 'rodeira', nombre: 'Talleres Rodeira SL', corto: 'Rodeira', contacto: 'Manuel', nif: cif(13), pide: ['emitidas', 'recibidas', 'banco', 'alquiler', 'nominas'], tiene: [], avisos: 2, ultimo: 9 },
  { id: 'lua', nombre: 'Fisioterapia Lúa', corto: 'Lúa', contacto: 'Lúa', nif: dni(99999992), pide: ['emitidas', 'recibidas', 'alquiler'], tiene: ['emitidas', 'recibidas', 'alquiler'], avisos: 1, ultimo: 12 },
  { id: 'millo', nombre: 'Tenda Millo', corto: 'Millo', contacto: 'Carme', nif: dni(99999993), pide: ['caja', 'recibidas', 'banco', 'alquiler'], tiene: ['caja', 'recibidas', 'banco'], avisos: 0 },
  { id: 'castineiro', nombre: 'Reformas Castiñeiro SL', corto: 'Castiñeiro', contacto: 'Breixo', nif: cif(14), pide: ['emitidas', 'recibidas', 'banco', 'nominas'], tiene: [], avisos: 0 },
  { id: 'loira', nombre: 'Xabier Loira, fotógrafo', corto: 'Xabier Loira', contacto: 'Xabier', nif: dni(99999994), pide: ['emitidas', 'recibidas', 'banco'], tiene: ['banco'], avisos: 1, ultimo: 4 }
];
const CUENTAS = { 600: 'Compras de mercaderías', 621: 'Alquileres', 622: 'Reparaciones', 623: 'Servicios profesionales', 624: 'Transportes', 625: 'Seguros', 627: 'Publicidad', 628: 'Suministros', 629: 'Otros gastos', 700: 'Ventas', 705: 'Servicios prestados' };
// Palabras que llevan a cada cuenta, de la más concreta a la más general
const CLAVES = [
  ['621', /alquiler|arrendamiento/], ['625', /seguro|poliza|correduria/], ['628', /electricidad|energia|kwh|\bagua\b|gas natural|telefon|fibra|gasoil|gasolina/], ['622', /reparacion|mantenimiento/],
  ['623', /notari|abogad|consultor|honorarios/], ['624', /transporte|mensajeria|\bportes?\b/], ['627', /publicidad|anuncio|cartel|folleto/], ['600', /cafe en grano|mercancia|tablero|genero|bebidas|fruta|recambio/], ['629', /papeleria|limpieza|aparcamiento/]
];

// d(n): n días antes de hoy, siempre dentro del trimestre salvo si n es grande
const facturasDe = d => [
`Enerxía Norteña SL
NIF ${cif(21)}
Factura nº EN-20417   Fecha: ${corta(d(9))}
Cliente: Cafetería Brisa SL, NIF ${cif(11)}
Consumo de electricidad, 812 kWh
Base imponible 243,60 €
IVA 21 % 51,16 €
Total 294,76 €`,
`Inmobles Pombal SL
NIF ${cif(22)}
Factura 118   Fecha: ${corta(d(14))}
Cliente: Cafetería Brisa SL, NIF ${cif(11)}
Alquiler del local
Base imponible 900,00 €
IVA 21 % 189,00 €
Total 1.089,00 €`,
`Tostadero Ribadavia
Tique 00871
${corta(d(5))}
Café en grano, 6 kg. Para Cafetería Brisa
Base 98,18 €
IVA 10 % 9,82 €
Total 108,00 €`,
`Iria Seoane, diseño
NIF ${dni(99999991)}
Factura número 2-031
Fecha: ${corta(d(11))}
Cliente: Bodegas Fonte Fría SL, NIF ${cif(23)}
Diseño de etiqueta
Base imponible: 850,00 €
IVA (21 %): 178,50 €
Retención IRPF 15 %: -127,50 €
Total a cobrar: 901,00 €`,
`Madeiras do Avia SL
NIF ${cif(24)}
Factura nº 4402   Fecha: ${corta(d(16))}
Cliente: Carpintería Teixo SL, NIF ${cif(12)}
Tablero de castaño, 14 unidades
Base imponible 1.260,00 €
IVA 21 % 264,60 €
Total 1.542,60 €`,
`Correduría Atalaia SL
NIF ${cif(25)}
Factura nº P-77120   Fecha: ${corta(d(130))}
Cliente: Talleres Rodeira SL, NIF ${cif(13)}
Póliza de responsabilidad civil
Base imponible 412,00 €, operación exenta de IVA
Total 412,00 €`,
`Recambios Outeiral SL
NIF ${cif(26)}
Fecha: ${corta(d(7))}
Cliente: Talleres Rodeira SL, NIF ${cif(13)}
Recambios de freno
Base imponible 318,40 €
IVA 21 % 66,86 €
Total 385,26 €`,
`Rede Fibra SL
NIF ${cif(27)}
Factura nº RF/9921   Fecha: ${corta(d(3))}
Cliente: Tenda Millo, NIF ${dni(99999993)}
Fibra y teléfono
Base imponible 38,00 €
IVA 21 % 7,98 €
Total 45,98 €`,
`Enerxía Norteña SL
NIF ${cif(21)}
Factura nº EN-20417   Fecha: ${corta(d(9))}
Cliente: Cafetería Brisa SL, NIF ${cif(11)}
Consumo de electricidad, 812 kWh
Base imponible 243,60 €
IVA 21 % 51,16 €
Total 294,76 €`
];

const MENSAJES = [
  ['brisa', '¡Buenas! ¿Qué me falta por mandaros? Que ya no sé lo que os pasé'],
  ['iria', 'Hola, ¿hasta cuándo hay para pagar el IVA de este trimestre?'],
  ['rodeira', 'Me llegó una carta de Hacienda con un requerimiento, ¿qué hago?'],
  ['loira', 'Hola! La gasolina del coche la puedo deducir? Lo uso para ir a las bodas'],
  ['castineiro', 'Quiero contratar a un chico a partir del lunes, ¿qué necesitáis?'],
  ['millo', 'Oye, lo de Verifactu ¿desde cuándo es obligatorio? Me tienen loca con los correos'],
  ['teixo', '¿Podéis pasarme el modelo que hay que firmar para dar de baja un vehículo de la empresa?']
];

// Las respuestas son orientativas y las tiene que revisar la asesoría. Revisadas el 24 de diciembre de 2026.
const RESPUESTAS = [
  { id: 'notificacion', persona: true, re: /carta de hacienda|requerimiento|notificacion|sancion|embargo|inspeccion/, titulo: 'Notificación de Hacienda', fuente: 'La tiene que leer un asesor antes de contestar',
    texto: c => `Hola, ${c.contacto}. No contestes ni pagues nada todavía. Mándanos una foto de todas las hojas y dinos qué día la recibiste, porque el plazo cuenta desde entonces. La miramos y te llamamos.` },
  { id: 'faltan', re: /que (me |os )?falta|que papeles|que os mando|que teneis/, titulo: 'Qué papeles faltan', fuente: 'Lista de papeles del trimestre',
    texto: (c, t, l) => { const f = faltanDe(c); return f.length ? `Hola, ${c.contacto}. Del ${t.n}.º trimestre nos falta: ${enLista(f.map(d => llanoInicial(DOCS[d])))}. ${c.tiene.length ? `Ya tenemos ${enLista(c.tiene.map(d => llanoInicial(DOCS[d])))}. ` : ''}Si nos lo mandas antes del ${fecha(l)}, vamos bien de tiempo.` : `Hola, ${c.contacto}. Del ${t.n}.º trimestre lo tenemos todo. Gracias.`; } },
  { id: 'verifactu', re: /verifactu|veri factu/, titulo: 'Desde cuándo obliga Verifactu', fuente: 'Real Decreto-ley 43/2026, revisado el 24 de diciembre de 2026',
    texto: c => `Hola, ${c.contacto}. Tranquilidad: el plazo se ha aplazado. Los programas de facturación tienen que estar adaptados antes del 6 de octubre de 2028, tanto en empresas como en autónomos. No hace falta que contrates nada con prisas. Cuando toque cambiar de programa, lo vemos juntos.` },
  { id: 'iva', re: /(cuando|hasta|plazo|dia|fecha|cobran|cargan).*\biva\b|\biva\b.*(cuando|hasta|plazo|fecha|cobran|cargan)/, titulo: 'Plazo del IVA', fuente: 'Calendario del trimestre',
    texto: (c, t) => `Hola, ${c.contacto}. El IVA del ${t.n}.º trimestre se puede presentar hasta el ${fecha(t.iva)}. Si lo tienes domiciliado, el cargo llega ese día. Te diremos el importe en cuanto cerremos tus facturas.` },
  { id: 'coche', re: /gasolina|gasoil|coche|combustible|vehiculo.*deduc|deduc.*vehiculo/, titulo: 'Deducir el coche y la gasolina', fuente: 'Regla general para un turismo de uso mixto',
    texto: c => `Hola, ${c.contacto}. Depende de para qué uses el coche. En el IVA, un turismo que usas también para la actividad suele permitir deducir el 50 %. En el IRPF de un autónomo solo se admite si el coche se usa únicamente para trabajar, con algunas excepciones como taxis o comerciales. En los dos casos hacen falta facturas con tu NIF, no tiques. ¿Lo usas también en tu vida privada?` },
  { id: 'contratar', re: /contratar|contrato nuevo|nuev[oa] (empleado|trabajador)|alta.*(trabajador|empleado)/, titulo: 'Contratar a una persona', fuente: 'Lista de la asesoría para altas',
    texto: c => `Hola, ${c.contacto}. Para el alta necesitamos: foto del DNI o NIE, número de la Seguridad Social, puesto, jornada y horario, sueldo, fecha de inicio y tipo de contrato que tenías pensado. Tiene que estar de alta antes de empezar a trabajar, así que mándanoslo con unos días de margen.` },
  { id: 'tique', re: /tique|ticket|sin factura/, titulo: 'Tique o factura', fuente: 'Regla general del IVA',
    texto: c => `Hola, ${c.contacto}. Con un tique normal no se puede deducir el IVA. Pide que te hagan la factura con tu nombre y tu NIF, y con el IVA aparte. Muchos sitios la hacen en el momento o por su web con el número del tique.` },
  { id: 'retencion', re: /retencion|irpf.*factura/, titulo: 'Retención en tus facturas', fuente: 'Regla general para profesionales',
    texto: c => `Hola, ${c.contacto}. Si eres profesional y facturas a una empresa o a otro autónomo, la retención general es del 15 %. El año en que empiezas y los dos siguientes puedes aplicar el 7 % si lo comunicas al cliente. A particulares no se les pone retención.` }
];
const llanoInicial = s => s[0].toLowerCase() + s.slice(1);
