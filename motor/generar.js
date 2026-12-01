#!/usr/bin/env node
// Motor de plan: combina el contexto (perfil, horario, material, fechas) con la
// biblioteca de fases y ejercicios y produce data/plan.json, que lee la app.
//
// Uso: node motor/generar.js [--contexto contexto/contexto.json] [--salida data/plan.json]
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const BIBLIOTECA = require('./biblioteca.json');
const MATERIALES = ['kettlebell', 'gomas'];

// ---------- fechas ----------
const pad = n => String(n).padStart(2, '0');
const clave = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
function fecha(k, campo) {
  if (typeof k !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(k)) throw new Error(`${campo}: "${k}" no es una fecha AAAA-MM-DD`);
  const d = new Date(k + 'T00:00:00Z');
  if (isNaN(d) || clave(d) !== k) throw new Error(`${campo}: "${k}" no es una fecha válida`);
  return d;
}
const sumarDias = (d, n) => new Date(d.getTime() + n * 864e5);

// Domingo de Pascua (algoritmo anónimo gregoriano).
function pascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(y, mes - 1, dia));
}

// Festivos nacionales de España (comunes a todas las comunidades).
function festivosNacionales(y) {
  const f = {
    [`${y}-01-01`]: 'Año Nuevo',
    [`${y}-01-06`]: 'Reyes',
    [clave(sumarDias(pascua(y), -2))]: 'Viernes Santo',
    [`${y}-05-01`]: 'Fiesta del Trabajo',
    [`${y}-08-15`]: 'Asunción de la Virgen',
    [`${y}-10-12`]: 'Fiesta Nacional',
    [`${y}-11-01`]: 'Todos los Santos',
    [`${y}-12-06`]: 'Día de la Constitución',
    [`${y}-12-08`]: 'Inmaculada Concepción',
    [`${y}-12-25`]: 'Navidad'
  };
  return f;
}

// ---------- cargas ----------
// Recorta un rango [a, b] de kg al material disponible y lo formatea.
function formatoKg(rango, material) {
  const [a, b] = rango;
  const hi = Math.min(b, material.mancuernasMaxKg);
  const lo = Math.min(Math.max(a, material.mancuernasMinKg), hi);
  return lo === hi ? `${hi} kg` : `${lo}-${hi} kg`;
}

function tiene(material, req) {
  return (req || []).every(r => {
    if (r === 'kettlebell') return Number(material.kettlebellKg) > 0;
    if (r === 'gomas') return material.gomas === true;
    throw new Error(`Material desconocido en la biblioteca: "${r}" (válidos: ${MATERIALES.join(', ')})`);
  });
}

function mezclar(base, cambios) {
  const r = Object.assign({}, base);
  for (const [k, v] of Object.entries(cambios || {})) {
    if (v === null) delete r[k]; else r[k] = v;
  }
  return r;
}

// Resuelve una entrada de fase de un ejercicio: material, plantillas {kg}/{kb}.
function resolverEntrada(entrada, material) {
  let e = Object.assign({}, entrada);
  if (e.requiere && !tiene(material, e.requiere)) e = mezclar(e, e.siNo);
  delete e.requiere; delete e.siNo;
  if (e.par) e.par = resolverEntrada(e.par, material);
  if (typeof e.c === 'string') {
    if (e.c.includes('{kg}')) {
      if (!e.kg) throw new Error(`Falta "kg" para la carga "${e.c}"`);
      e.c = e.c.replace('{kg}', formatoKg(e.kg, material));
    }
    if (e.c.includes('{kb}')) e.c = e.c.replace('{kb}', `${material.kettlebellKg} kg`);
  }
  delete e.kg;
  return e;
}

function resolverItem(item, material) {
  let it = item;
  if (it.requiere && !tiene(material, it.requiere)) {
    if (!it.siNo) return null;
    it = Object.assign({ id: item.id }, it.siNo);
  }
  const fases = {};
  for (const [f, entrada] of Object.entries(it.fases)) fases[f] = resolverEntrada(entrada, material);
  const r = { id: it.id };
  if (it.nombre) r.nombre = it.nombre;
  if (it.como) r.como = it.como;
  r.fases = fases;
  return r;
}

// ---------- validación del contexto ----------
function validar(ctx) {
  const err = m => { throw new Error('contexto: ' + m); };
  if (!ctx || typeof ctx !== 'object') err('debe ser un objeto JSON');
  const inicio = fecha(ctx.inicio, 'inicio');
  if (inicio.getUTCDay() !== 1) err(`inicio (${ctx.inicio}) debe ser lunes`);
  if (!['A', 'B'].includes(ctx.tipoSemanaInicio)) err('tipoSemanaInicio debe ser "A" o "B"');
  const nivel = ctx.perfil && ctx.perfil.nivel;
  if (!BIBLIOTECA.fases[0].semanas[nivel]) err(`perfil.nivel "${nivel}" no existe (válidos: ${Object.keys(BIBLIOTECA.fases[0].semanas).join(', ')})`);
  for (const t of ['A', 'B']) {
    const s = ctx.turnos && ctx.turnos[t];
    if (!s) err(`faltan los turnos de la semana ${t}`);
    for (const [dia, turno] of Object.entries(s)) {
      if (!/^[0-6]$/.test(dia)) err(`turnos.${t}: "${dia}" no es un día (0 = domingo ... 6 = sábado)`);
      if (!['mañana', 'tarde', 'libre'].includes(turno)) err(`turnos.${t}.${dia}: "${turno}" debe ser mañana, tarde o libre`);
      if (turno !== 'libre' && !(ctx.horasTurno && ctx.horasTurno[turno])) err(`falta horasTurno.${turno}`);
    }
  }
  const m = ctx.material;
  if (!m) err('falta material');
  if (!(m.mancuernasMaxKg > 0)) err('material.mancuernasMaxKg debe ser mayor que 0');
  if (!(m.mancuernasMinKg > 0 && m.mancuernasMinKg <= m.mancuernasMaxKg)) err('material.mancuernasMinKg debe estar entre 0 y mancuernasMaxKg');
  (ctx.descargas || []).forEach(k => { if (fecha(k, 'descargas').getUTCDay() !== 1) err(`descarga ${k} debe ser lunes`); });
  ((ctx.viernesTarde && ctx.viernesTarde.fechas) || []).forEach(k => { if (fecha(k, 'viernesTarde').getUTCDay() !== 5) err(`viernesTarde ${k} debe ser viernes`); });
  Object.keys(ctx.festivosExtra || {}).forEach(k => fecha(k, 'festivosExtra'));
  const semanas = ctx.semanas == null ? 52 : ctx.semanas;
  if (!(Number.isInteger(semanas) && semanas >= 1 && semanas <= 104)) err('semanas debe ser un número entero entre 1 y 104');
  return { inicio, nivel, semanas };
}

// ---------- motor ----------
function generar(ctx) {
  const { inicio, nivel, semanas: totalSemanas } = validar(ctx);

  let semana = 1;
  const fases = BIBLIOTECA.fases.map(f => {
    const n = f.semanas == null ? null : f.semanas[nivel];
    const fase = {
      id: f.id, nombre: f.nombre, desdeSemana: semana, hastaSemana: n == null ? null : semana + n - 1,
      series: f.series, reps: f.reps, rir: f.rir, carga: formatoKg(f.kg, ctx.material), foco: f.foco, habito: f.habito
    };
    if (n != null) semana += n;
    return fase;
  });

  const horario = {}, turnos = {};
  for (const t of ['A', 'B']) {
    horario[t] = {}; turnos[t] = {};
    for (let d = 0; d <= 6; d++) {
      const turno = ctx.turnos[t][String(d)] || 'libre';
      horario[t][d] = turno === 'mañana' ? 'tarde' : turno === 'tarde' ? 'mañana' : 'todo el día';
      if (turno !== 'libre') turnos[t][d] = ctx.horasTurno[turno];
    }
  }

  const sesiones = {};
  for (const [id, s] of Object.entries(BIBLIOTECA.sesiones)) {
    sesiones[id] = Object.assign({}, s, {
      items: s.items.map(it => resolverItem(it, ctx.material)).filter(Boolean)
    });
  }

  const y = inicio.getUTCFullYear();
  const festivos = Object.assign({}, festivosNacionales(y), festivosNacionales(y + 1), ctx.festivosExtra || {});
  const festivosOrdenados = Object.fromEntries(Object.keys(festivos).sort().map(k => [k, festivos[k]]));

  // Calendario precalculado: un registro por día con todo lo que la app necesita.
  const plantilla = Object.assign({}, BIBLIOTECA.plantilla, ctx.plantilla || {});
  const descargas = new Set(ctx.descargas || []);
  const viernesTarde = new Set((ctx.viernesTarde && ctx.viernesTarde.fechas) || []);
  const horasVT = (ctx.viernesTarde && ctx.viernesTarde.horas) || '15-20 h';
  const otroTipo = ctx.tipoSemanaInicio === 'A' ? 'B' : 'A';
  const dias = {};
  for (let n = 0; n < totalSemanas * 7; n++) {
    const d = sumarDias(inicio, n), k = clave(d), dow = d.getUTCDay();
    const sem = Math.floor(n / 7) + 1;
    const tipo = sem % 2 === 1 ? ctx.tipoSemanaInicio : otroTipo;
    const fase = fases.find(f => sem >= f.desdeSemana && (f.hastaSemana == null || sem <= f.hastaSemana));
    const lunes = clave(sumarDias(d, -((dow + 6) % 7)));
    const sesion = plantilla[dow];
    const vt = dow === 5 && viernesTarde.has(k);
    const dia = { sem, tipo, fase: fase.id, sesion, franja: vt ? 'mañana' : horario[tipo][dow] };
    const turno = vt ? horasVT : turnos[tipo][dow];
    if (turno) dia.turno = turno;
    if (descargas.has(lunes)) dia.descarga = true;
    if (vt) dia.viernesTarde = true;
    if (festivosOrdenados[k]) dia.festivo = festivosOrdenados[k];
    if (sem % 2 === 0 && sesiones[sesion].items.some(it => it.fases[fase.id] && it.fases[fase.id].par)) dia.par = true;
    dias[k] = dia;
  }

  return {
    version: 4,
    generadoPor: 'motor/generar.js',
    fuente: 'Progresión 8-12 semanas',
    inicio: ctx.inicio,
    fin: clave(sumarDias(inicio, totalSemanas * 7 - 1)),
    tipoSemanaInicio: ctx.tipoSemanaInicio,
    fases,
    descarga: Object.assign({ lunes: ctx.descargas || [] }, BIBLIOTECA.descarga),
    horario,
    turnos,
    viernesTardeHoras: horasVT,
    viernesTarde: (ctx.viernesTarde && ctx.viernesTarde.fechas) || [],
    plantilla,
    sesiones,
    festivos: festivosOrdenados,
    dias
  };
}

module.exports = { generar, formatoKg, festivosNacionales, pascua };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (n, def) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : def; };
  const entrada = path.resolve(opt('--contexto', path.join(RAIZ, 'contexto', 'contexto.json')));
  const salida = path.resolve(opt('--salida', path.join(RAIZ, 'data', 'plan.json')));
  try {
    const plan = generar(JSON.parse(fs.readFileSync(entrada, 'utf8')));
    fs.writeFileSync(salida, JSON.stringify(plan, null, 2) + '\n');
    console.log(`Plan generado en ${path.relative(process.cwd(), salida)}: ${plan.fases.length} fases, inicio ${plan.inicio}.`);
  } catch (e) {
    console.error('No se ha podido generar el plan: ' + e.message);
    process.exit(1);
  }
}
