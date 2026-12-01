'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { generar, formatoKg, pascua } = require('../motor/generar');
const CONTEXTO = require('../contexto/contexto.json');

const ctx = cambios => Object.assign(JSON.parse(JSON.stringify(CONTEXTO)), cambios);
const entrada = (plan, sesion, item, fase) => plan.sesiones[sesion].items.find(i => i.id === item).fases[fase];
const item = (plan, sesion, id) => plan.sesiones[sesion].items.find(i => i.id === id);

test('fases según el documento de progresión para nivel sedentario', () => {
  const p = generar(CONTEXTO);
  assert.deepEqual(p.fases.map(f => [f.id, f.desdeSemana, f.hastaSemana]),
    [['F1', 1, 2], ['F2', 3, 5], ['F3', 6, 8], ['F4', 9, null]]);
  assert.equal(p.fases[3].rir, '1-2');
});

test('nivel activo acorta las primeras fases', () => {
  const p = generar(ctx({ perfil: { nivel: 'activo' } }));
  assert.deepEqual(p.fases.map(f => [f.desdeSemana, f.hastaSemana]), [[1, 1], [2, 3], [4, 6], [7, null]]);
});

test('franja libre: turno de tarde => entrenar por la mañana y viceversa', () => {
  const p = generar(CONTEXTO);
  assert.equal(p.horario.A[1], 'mañana');
  assert.equal(p.horario.A[3], 'tarde');
  assert.equal(p.horario.B[1], 'tarde');
  assert.equal(p.horario.B[4], 'mañana');
  assert.equal(p.horario.A[6], 'todo el día');
  assert.equal(p.turnos.A[1], '15-22 h');
  assert.equal(p.turnos.B[1], '8-15 h');
  assert.equal(p.turnos.A[0], undefined);
});

test('cargas con el material actual (kettlebell 12 kg, mancuernas hasta 10 kg)', () => {
  const p = generar(CONTEXTO);
  assert.equal(entrada(p, 'fuerzaA', 'goblet', 'F1').c, 'mancuerna 2-4 kg');
  assert.equal(entrada(p, 'fuerzaA', 'goblet', 'F3').c, 'kettlebell 12 kg o mancuerna 8-10 kg');
  assert.equal(entrada(p, 'fuerzaA', 'pmr', 'F1').c, '2-4 kg por mano');
  assert.equal(entrada(p, 'fuerzaB', 'farmer', 'F2').c, 'kettlebell 12 kg');
  assert.equal(entrada(p, 'fuerzaB', 'core', 'F4').nombre, 'Pallof press con goma');
  assert.equal(entrada(p, 'fuerzaB', 'farmer', 'F1'), undefined, 'farmer carry empieza en F2');
});

test('sin kettlebell se usan mancuernas', () => {
  const p = generar(ctx({ material: { mancuernasMinKg: 2, mancuernasMaxKg: 10, kettlebellKg: 0, gomas: true } }));
  assert.equal(entrada(p, 'fuerzaA', 'goblet', 'F2').c, 'mancuerna 4-6 kg');
  assert.equal(entrada(p, 'fuerzaA', 'goblet', 'F3').c, 'mancuerna 8-10 kg');
  assert.equal(entrada(p, 'fuerzaB', 'farmer', 'F4').c, 'mancuernas 8-10 kg en cada mano');
  assert.ok(!JSON.stringify(p.sesiones).includes('kettlebell'));
});

test('sin gomas se sustituyen los ejercicios con goma', () => {
  const p = generar(ctx({ material: { mancuernasMinKg: 2, mancuernasMaxKg: 10, kettlebellKg: 12, gomas: false } }));
  assert.equal(item(p, 'fuerzaA', 'remogoma').nombre, 'Remo inclinado con mancuernas');
  assert.equal(item(p, 'fuerzaB', 'facepull').nombre, 'Pájaro con mancuernas');
  assert.equal(entrada(p, 'fuerzaB', 'core', 'F3').nombre, 'Dead bug');
  assert.equal(entrada(p, 'fuerzaB', 'core', 'F4').nombre, 'Plancha lateral');
  assert.ok(!/goma/i.test(JSON.stringify(p.sesiones.fuerzaB.items.map(i => [i.nombre, Object.values(i.fases).map(f => f.nombre)]))));
});

test('las cargas nunca pasan del peso máximo de las mancuernas', () => {
  const p = generar(ctx({ material: { mancuernasMinKg: 1, mancuernasMaxKg: 6, kettlebellKg: 12, gomas: true } }));
  assert.equal(entrada(p, 'fuerzaA', 'pmr', 'F4').c, '6 kg');
  assert.equal(entrada(p, 'fuerzaB', 'pressh', 'F4').c, '6 kg');
  const kgs = JSON.stringify(p.sesiones).match(/\d+(?=(-\d+)? kg)|\d+(?= kg)/g).map(Number);
  assert.ok(Math.max(...kgs.filter(k => k !== 12)) <= 6);
});

test('formatoKg recorta y une rangos', () => {
  const m = { mancuernasMinKg: 2, mancuernasMaxKg: 10 };
  assert.equal(formatoKg([4, 6], m), '4-6 kg');
  assert.equal(formatoKg([8, 12], m), '8-10 kg');
  assert.equal(formatoKg([12, 14], m), '10 kg');
  assert.equal(formatoKg([1, 4], m), '2-4 kg');
});

test('festivos nacionales con Viernes Santo calculado', () => {
  assert.equal(pascua(2027).toISOString().slice(0, 10), '2027-03-28');
  const p = generar(CONTEXTO);
  assert.equal(p.festivos['2027-03-26'], 'Viernes Santo');
  assert.equal(p.festivos['2026-12-08'], 'Inmaculada Concepción');
  assert.equal(p.festivos['2026-10-12'], 'Fiesta Nacional');
});

test('semana de descarga y viernes de tarde pasan al plan', () => {
  const p = generar(CONTEXTO);
  assert.deepEqual(p.descarga.lunes, ['2026-12-21']);
  assert.equal(p.descarga.series, '2');
  assert.deepEqual(p.viernesTarde, ['2026-09-04']);
});

test('errores claros en un contexto incorrecto', () => {
  assert.throws(() => generar(ctx({ inicio: '2026-09-08' })), /debe ser lunes/);
  assert.throws(() => generar(ctx({ perfil: { nivel: 'experto' } })), /perfil.nivel/);
  assert.throws(() => generar(ctx({ descargas: ['2026-12-22'] })), /descarga/);
  assert.throws(() => generar(ctx({ turnos: { A: { 1: 'noche' }, B: {} } })), /mañana, tarde o libre/);
});

test('calendario precalculado: un registro por día con lo que toca', () => {
  const p = generar(CONTEXTO);
  assert.equal(Object.keys(p.dias).length, 52 * 7);
  assert.equal(p.fin, '2027-09-05');
  assert.deepEqual(p.dias['2026-09-07'], { sem: 1, tipo: 'A', fase: 'F1', sesion: 'fuerzaA', franja: 'mañana', turno: '15-22 h' });
  assert.equal(p.dias['2026-10-13'].par, true, 'F3, semana par: martes de intervalos');
  assert.equal(p.dias['2026-10-20'].par, undefined, 'F3, semana impar: sin intervalos');
  assert.equal(p.dias['2026-10-12'].festivo, 'Fiesta Nacional');
  assert.equal(p.dias['2026-12-24'].descarga, true);
  assert.equal(p.dias['2026-12-24'].sesion, 'fuerzaB');
  assert.equal(p.dias['2026-12-24'].franja, 'mañana');
  assert.equal(p.dias['2026-12-28'].descarga, undefined);
  assert.equal(p.dias['2026-11-02'].fase, 'F4');
  assert.equal(p.dias['2026-09-06'], undefined, 'antes del inicio no hay plan');
});

test('viernes de tarde: entrena por la mañana y cambia el turno', () => {
  const p = generar(ctx({ viernesTarde: { horas: '15-20 h', fechas: ['2026-12-04'] } }));
  assert.equal(p.dias['2026-12-04'].franja, 'mañana');
  assert.equal(p.dias['2026-12-04'].turno, '15-20 h');
  assert.equal(p.dias['2026-12-04'].viernesTarde, true);
  assert.equal(p.dias['2026-12-11'].franja, 'tarde');
});

test('semanas configurable', () => {
  assert.equal(Object.keys(generar(ctx({ semanas: 12 })).dias).length, 84);
  assert.throws(() => generar(ctx({ semanas: 0 })), /semanas/);
});
