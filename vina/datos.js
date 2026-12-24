// Personas, parcelas y productos inventados. Los productos no existen y sus límites son de ejemplo.
const PRODUCTOS = [
  { id: 'cobre', nombre: 'Cobre Ejemplo 50', numero: 'DEMO-001', unidad: 'kg', max: 2, plazo: 21, para: ['mildiu', 'madera'], alias: ['cobre', 'sulfato', 'caldo bordeles', 'cobre ejemplo'] },
  { id: 'azufre', nombre: 'Azufre Ejemplo 80', numero: 'DEMO-002', unidad: 'kg', max: 6, plazo: 5, para: ['oidio'], alias: ['azufre', 'xofre', 'azufre ejemplo'] },
  { id: 'botritis', nombre: 'Antibotritis Ejemplo', numero: 'DEMO-003', unidad: 'l', max: 1.5, plazo: 14, para: ['botritis'], alias: ['antibotritis', 'anti botritis'] },
  { id: 'herbicida', nombre: 'Herbicida Ejemplo', numero: 'DEMO-004', unidad: 'l', max: 3, plazo: 30, para: ['hierba'], alias: ['herbicida'] }
];
const MOTIVOS = [
  { id: 'mildiu', nombre: 'Mildiu', alias: ['mildiu', 'mildio', 'mildeu', 'mildew'] },
  { id: 'oidio', nombre: 'Oídio', alias: ['oidio', 'ceniza', 'cinza', 'polvillo'] },
  { id: 'botritis', nombre: 'Botritis', alias: ['botritis', 'botrytis', 'podredumbre', 'podremia'] },
  { id: 'madera', nombre: 'Enfermedades de la madera', alias: ['madera', 'madeira', 'yesca', 'heridas de poda', 'feridas de poda'] },
  { id: 'hierba', nombre: 'Malas hierbas', alias: ['hierba', 'hierbas', 'herba', 'herbas', 'malas hierbas'] }
];
const EQUIPOS = [
  { id: 'mochila', nombre: 'Mochila', alias: ['mochila', 'sulfatadora'] },
  { id: 'atomizador', nombre: 'Atomizador', alias: ['atomizador', 'turbo'] },
  { id: 'cuba', nombre: 'Cuba con tractor', alias: ['cuba', 'tractor', 'barra'] }
];
const VITICULTORES = [
  { id: 'carme', nombre: 'Carme Outeiral', equipo: 'mochila', personas: ['Carme Outeiral', 'Brais Outeiral'], parcelas: [
    { id: 'c1', nombre: 'A Costa', ref: 'EJ-101', ha: 0.42 }, { id: 'c2', nombre: 'Carballal', ref: 'EJ-102', ha: 0.65 }, { id: 'c3', nombre: 'As Lamas', ref: 'EJ-103', ha: 0.3 }] },
  { id: 'manolo', nombre: 'Manolo Bieites', equipo: 'cuba', personas: ['Manolo Bieites'], parcelas: [
    { id: 'm1', nombre: 'Pedriña', ref: 'EJ-201', ha: 1.2 }, { id: 'm2', nombre: 'O Souto', ref: 'EJ-202', ha: 0.8 }] },
  { id: 'sabela', nombre: 'Sabela Quintás', equipo: 'atomizador', personas: ['Sabela Quintás', 'Antía Quintás'], parcelas: [
    { id: 's1', nombre: 'Ribeiriña', ref: 'EJ-301', ha: 0.55 }, { id: 's2', nombre: 'Outeiro', ref: 'EJ-302', ha: 0.38 }, { id: 's3', nombre: 'Fontela', ref: 'EJ-303', ha: 0.9 }] },
  { id: 'ramon', nombre: 'Ramón Lameiro', equipo: 'mochila', personas: ['Ramón Lameiro'], parcelas: [
    { id: 'r1', nombre: 'Cruceiro', ref: 'EJ-401', ha: 0.25 }, { id: 'r2', nombre: 'Pousada', ref: 'EJ-402', ha: 0.47 }] }
];
const HABITUALES = { carme: ['Ayer eché cobre en A Costa y Carballal, dos kilos por hectárea, contra el mildiu', 'Esta mañana di azufre en As Lamas por el oídio', 'Onte Brais botou cobre na Costa, quilo e medio por hectárea, polo mildio'],
  manolo: ['Ayer eché cobre en Pedriña, dos kilos por hectárea, contra el mildiu', 'Hoy di herbicida en O Souto para la hierba, con la cuba'],
  sabela: ['Ayer Antía echó azufre en todas las viñas, cuatro kilos por hectárea, por el oídio', 'Hoy di antibotritis en Fontela, un litro por hectárea, contra la botritis'],
  ramon: ['Anteayer eché cobre en Cruceiro, 400 gramos en total, contra el mildiu', 'Hoy di azufre en Pousada por el oídio'] };
// Notas en papel: [viticultor, días que han pasado, lo que pone el papel]
const NOTAS = [
  ['ramon', 33, 'Cobre en Pousada, dos kilos por hectárea, por la madera'],
  ['manolo', 27, 'Cobre en O Souto, 1,5 kg por hectárea, heridas de poda'],
  ['sabela', 19, 'Herbicida en Outeiro para la hierba'],
  ['carme', 8, 'Cobre en As Lamas, 600 gramos en total, madera']
];
// Ya apuntados: [viticultor, parcela, días, producto, motivo, dosis]
const APUNTADOS = [['carme', 'c1', 44, 'cobre', 'madera', 1.8], ['carme', 'c2', 44, 'cobre', 'madera', 1.8], ['sabela', 's1', 38, 'cobre', 'madera', 1.5], ['sabela', 's3', 21, 'herbicida', 'hierba', 2], ['manolo', 'm1', 12, 'cobre', 'madera', 1.5]];
