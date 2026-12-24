// Todo es inventado: empresa, clientes, encargos y tarifas. Las posiciones de las zonas son aproximadas.
const EMPRESA = { nombre: 'Fardel, recados y mudanzas', nif: 'B00000000', domicilio: 'Rúa Inventada, 1, 32000 Ourense', base: 'couto' };

// zona: [nombre, latitud, longitud, calles y nombres que la identifican]
const ZONAS = {
  couto: ['O Couto', 42.3345, -7.8725, ['o couto', 'couto', 'peña trevinca']],
  casco: ['Casco vello', 42.3362, -7.8640, ['casco vello', 'casco viejo', 'praza maior', 'plaza mayor', 'catedral', 'as burgas', 'rúa da paz']],
  centro: ['Centro', 42.3400, -7.8645, ['centro', 'rúa do paseo', 'calle del paseo', 'san lázaro', 'progreso', 'juan xxiii', 'curros enríquez']],
  habana: ['Avenida da Habana', 42.3390, -7.8690, ['avenida da habana', 'avenida de la habana', 'la habana', 'buenos aires']],
  portugal: ['Avenida de Portugal', 42.3310, -7.8690, ['avenida de portugal', 'portugal']],
  hospital: ['Zona del hospital', 42.3290, -7.8560, ['hospital', 'chuo', 'ramón puga']],
  campus: ['Campus', 42.3440, -7.8535, ['campus', 'universidad', 'as lagoas', 'lagoas']],
  ponte: ['A Ponte', 42.3515, -7.8715, ['a ponte', 'estación', 'avenida de santiago', 'avenida de las caldas', 'avenida das caldas']],
  carballeira: ['A Carballeira', 42.3535, -7.8850, ['a carballeira', 'carballeira']],
  marinamansa: ['Mariñamansa', 42.3255, -7.8625, ['mariñamansa']],
  valenza: ['A Valenzá', 42.3150, -7.8850, ['a valenzá', 'valenzá', 'barbadás']],
  seixalbo: ['Seixalbo', 42.3110, -7.8500, ['seixalbo']],
  poligono: ['Polígono de San Cibrao', 42.3055, -7.8620, ['polígono', 'san cibrao']]
};
// Trazado orientativo del Miño a su paso por la ciudad
const RIO = [[42.3600, -7.8360], [42.3530, -7.8500], [42.3472, -7.8610], [42.3460, -7.8700], [42.3470, -7.8780], [42.3466, -7.8900], [42.3478, -7.9100]];

const TIPOS = { recado: 'Recado', paquete: 'Paquete', farmacia: 'Farmacia', voluminoso: 'Voluminoso' };
const TARIFA = { recado: 7, paquete: 5.5, farmacia: 4.5, voluminoso: 32 };

const CLIENTES = [
  { id: 'farmacia', nombre: 'Farmacia Rosalía', zona: 'centro', tipo: 'farmacia', claves: ['farmacia rosalía', 'rosalía', 'farmacia'] },
  { id: 'descanso', nombre: 'Colchones Morfeo', zona: 'poligono', tipo: 'voluminoso', claves: ['colchones morfeo', 'morfeo'] },
  { id: 'gestoria', nombre: 'Gestoría Outeiro', zona: 'habana', tipo: 'recado', claves: ['gestoría outeiro', 'outeiro', 'gestoría'] },
  { id: 'floristeria', nombre: 'Flores Camelia', zona: 'casco', tipo: 'paquete', claves: ['flores camelia', 'camelia', 'floristería'] },
  { id: 'recambios', nombre: 'Recambios Loureiro', zona: 'poligono', tipo: 'paquete', claves: ['recambios loureiro', 'loureiro', 'recambios'] }
];

const MENSAJES = [
  ['Farmacia', 'Hola, soy de Farmacia Rosalía. Tenemos 3 paquetes para llevar a Mariñamansa a nombre de Carmen Vila, antes de las 12. Gracias!'],
  ['Colchón', 'Buenos días, de Colchones Morfeo. Hay que entregar un colchón en A Carballeira, para Luis Prado, antes de las 5 de la tarde'],
  ['Particular', 'Hola, me llamo Marta Rey. ¿Podéis recoger un sobre en el hospital y llevarlo a la avenida de Portugal antes de la una?']
];

// cliente, tipo, zona de recogida, zona de entrega, destinatario, hora límite, bultos
const HOY = [
  ['farmacia', 'farmacia', 'centro', 'ponte', 'Elvira Campos', '', 1],
  ['recambios', 'paquete', 'poligono', 'habana', 'Taller Norte', '11:00', 2],
  ['gestoria', 'recado', 'habana', 'campus', 'Secretaría', '12:00', 1],
  ['farmacia', 'farmacia', 'centro', 'marinamansa', 'Benito Salgado', '', 2],
  ['descanso', 'voluminoso', 'poligono', 'valenza', 'Noa Feijóo', '', 1],
  ['floristeria', 'paquete', 'casco', 'hospital', 'Lucía Pazos', '13:00', 1],
  ['recambios', 'paquete', 'poligono', 'carballeira', 'Motos Pereira', '', 1]
];
const DESTINATARIOS = ['Elvira Campos', 'Taller Norte', 'Benito Salgado', 'Noa Feijóo', 'Lucía Pazos', 'Motos Pereira', 'Ramón Gil', 'Iria Sotelo', 'Pilar Novoa', 'Xoel Blanco'];

// Inventario de mudanza: nombre, m³ por unidad, si suele haber que desmontarlo
const MUEBLES = [
  ['Salón', [['Sofá de 3 plazas', 1.8], ['Sillón', 0.7], ['Mesa de comedor', 0.9, 1], ['Silla', 0.2], ['Mueble de salón', 1.6, 1], ['Televisor', 0.2]]],
  ['Dormitorios', [['Cama de matrimonio', 1.4, 1], ['Cama individual', 0.8, 1], ['Armario de 2 puertas', 1.3, 1], ['Cómoda', 0.6], ['Mesilla', 0.15]]],
  ['Cocina', [['Nevera', 0.9], ['Lavadora', 0.5], ['Lavavajillas', 0.5], ['Horno o microondas', 0.15]]],
  ['Otros', [['Caja mediana', 0.1], ['Escritorio', 0.7, 1], ['Estantería', 0.6, 1], ['Bicicleta', 0.4], ['Lámpara', 0.15]]]
];
const PISO_TIPO = { 'Sofá de 3 plazas': 1, 'Mesa de comedor': 1, 'Silla': 6, 'Mueble de salón': 1, 'Televisor': 1, 'Cama de matrimonio': 1, 'Cama individual': 2, 'Armario de 2 puertas': 3, 'Mesilla': 3, 'Nevera': 1, 'Lavadora': 1, 'Caja mediana': 35, 'Escritorio': 1, 'Estantería': 1 };
const TARIFA_MUDANZA = { hora: 30, furgon: 120, km: 0.6, cubo: 20, iva: 21 };

/* ---------- Cobros, gastos, agenda y documento de transporte ---------- */
// cliente, días desde que venció (negativo: aún no vence), importe con IVA, días desde el último aviso
const FACTURAS = [
  ['descanso', 48, 742.94, 20], ['recambios', 19, 186.34, null], ['gestoria', 6, 118.58, null], ['farmacia', -4, 163.35, null], ['floristeria', -12, 93.17, null]
];
const FLOTA = [{ id: 'f1', nombre: 'Furgón 1', matricula: '0000 BBB' }, { id: 'f2', nombre: 'Furgón 2', matricula: '0000 CCC' }];
const PLANTILLA = 5;
// Festivos nacionales de fecha fija. Faltan los autonómicos y locales.
const FESTIVOS = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
const GASTOS = { combustible: 'Combustible', taller: 'Taller', peaje: 'Peajes y aparcamiento', material: 'Material', otros: 'Otros' };
// días atrás, proveedor, categoría, vehículo, total con IVA, ¿lleva el NIF de la empresa?
const TIQUES = [
  [1, 'Gasolinera Ponte', 'combustible', 'f1', 71.2, true], [3, 'Talleres Norte', 'taller', 'f2', 248.05, true], [4, 'Aparcamiento Centro', 'peaje', 'f1', 6.4, false],
  [6, 'Gasolinera Ponte', 'combustible', 'f2', 68.9, true], [8, 'Ferretería Lola', 'material', '', 34.75, false], [11, 'Gasolinera Ponte', 'combustible', 'f1', 74.1, true]
];
const FRASES_GASTO = ['Gasoil en Gasolinera Ponte, 62,40 euros, furgón 1', 'Cambio de aceite en Talleres Norte 118,50 € furgón 2 con factura', 'Aparcamiento 4,20 euros'];

/* ---------- Incidencias y reclamaciones ---------- */
// nombre, mensaje para quien recibe, título en el seguimiento, si la parada sale de la ruta
const INCIDENCIAS = {
  ausente: ['No había nadie', 'Hemos pasado con tu entrega de {c} y no había nadie. ¿Cuándo te viene bien que volvamos?', 'Hemos pasado y no había nadie', true],
  direccion: ['No se encuentra la dirección', 'Traemos tu entrega de {c} y no encontramos la dirección. ¿Nos mandas la ubicación o un teléfono?', 'Falta aclarar la dirección', true],
  retraso: ['Vamos con retraso', 'Vamos con retraso con tu entrega de {c}. {h}Perdona las molestias.', 'La entrega va con retraso', false],
  golpe: ['El bulto tiene un golpe', 'Tu entrega de {c} ha sufrido un golpe. Le hemos hecho fotos y está anotado. ¿Prefieres recibirla y revisarla o que la devolvamos?', 'El bulto ha sufrido un golpe', false]
};
// nombre, días para reclamar desde la entrega (artículo 60 de la Ley 15/2009). null: no llegó, no hay entrega desde la que contar.
const RECLAMACIONES = { visible: ['Golpe a la vista', 0], oculto: ['Daño que no se veía', 7], retraso: ['Llegó tarde', 21], perdida: ['No llegó', null] };
const PRUEBAS = { fotos: 'fotos del daño y del embalaje', valor: 'factura con el valor de la mercancía' };
// Límite legal por daño o pérdida: un tercio del IPREM diario por kilo (artículo 57). IPREM de 2026; revisar cada año.
const IPREM_DIA = 20;
// tipo, días entre la entrega y el aviso, kilos, fotos, valor, nota
const QUEJAS = [['oculto', 3, 12, true, false, 'La caja venía bien, la pieza de dentro está rota'], ['oculto', 11, 4, true, true, 'Falta un tornillo y hay un roce'], ['retraso', 2, 6, false, false, 'Llegó por la tarde y el taller estaba parado']];
