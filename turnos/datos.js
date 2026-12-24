// Datos inventados. Las personas y los negocios no existen.
const SECTORES = {
  tienda: { nombre: 'Tienda', empresa: 'Ultramarinos Lareira', puestos: ['Mostrador', 'Almacén'] },
  bar: { nombre: 'Bar o restaurante', empresa: 'Casa Lareira', puestos: ['Sala', 'Cocina'] },
  taller: { nombre: 'Taller', empresa: 'Talleres Lareira', puestos: ['Mecánica', 'Recepción'] },
  peluqueria: { nombre: 'Peluquería', empresa: 'Peluquería Lareira', puestos: ['Corte', 'Recepción'] },
  clinica: { nombre: 'Clínica', empresa: 'Clínica Lareira', puestos: ['Consulta', 'Recepción'] },
};
const APERTURA = [540, 1260]; // de 9:00 a 21:00, de lunes a sábado
const FESTIVOS = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
const PIN_DEMO = '1234';
const PERSONAS = [
  { id: 'marta', nombre: 'Marta', puesto: 0, horas: 40 },
  { id: 'luis', nombre: 'Luis', puesto: 0, horas: 40 },
  { id: 'noa', nombre: 'Noa', puesto: 0, horas: 40, tambien: 1 },
  { id: 'iria', nombre: 'Iria', puesto: 0, horas: 20 },
  { id: 'bruno', nombre: 'Bruno', puesto: 1, horas: 40 },
  { id: 'sabela', nombre: 'Sabela', puesto: 1, horas: 40 },
  { id: 'anton', nombre: 'Antón', puesto: 1, horas: 20 },
];
// Semana tipo, de lunes a sábado. M mañana, T tarde, C cierre, A apertura corta
const TRAMOS = { M: [540, 1020], T: [780, 1260], C: [1020, 1260], A: [540, 780] };
const SEMANA = {
  marta: 'MMMMM-', luis: 'TTT-TT', noa: '-TTTMM', iria: 'C-CCCC',
  bruno: 'MMMM-M', sabela: 'TT-TTT', anton: '-AT-M-',
};
// En semanas alternas se cambian mañana y tarde
const PAREJA = { marta: 'luis', luis: 'marta', bruno: 'sabela', sabela: 'bruno' };
