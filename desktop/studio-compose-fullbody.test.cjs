'use strict';
// build.mjs → compose(): en 3D, una escena de caminar/correr con órgano (no la 1) abre con un plano entero (pies sobre los subtítulos, cabeza dentro)
// y luego hace el acercamiento al órgano de siempre (sin voz).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
const studio = require('../tools/studio/studio.cjs');

const wordsOf = beats => beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
const script = action => ({ slug: 'test', title: 'Test', hook: '¿Por qué?', beats: [
  { text: 'Tu corazón late fuerte hoy.', organ: 'heart', action: 'explain' },
  { text: 'Sales a caminar rápido tres minutos y tus pulmones se abren del todo.', organ: 'lungs', action },
  { text: 'Y al parar todo vuelve a la calma.', action: 'talk' },
] });
// fracción desde arriba del punto q visto desde p mirando a l (FOV vertical 40°)
const v = (p, l, q) => {
  const tan = Math.tan(20 * Math.PI / 180), f = l.map((n, k) => n - p[k]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2]));
  const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, k) => n - p[k]);
  return 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]) / tan / 2;
};
const L0 = studio.layout('9:16', studio.channel('el-cuerpo-en-claro').formats.short.platforms);
const first = (cam, prop) => cam.tracks.find(t => t.property === prop).keyframes[0].value;

for (const action of ['walk', 'run']) test(`3D ${action} con órgano: el primer frame encuadra pies y cabeza; después se acerca al órgano`, async () => {
  const m = await load(), s = script(action), vid = m.compose(s, wordsOf(s.beats), 'audio/test'), sc = vid.scenes[1];
  const low = m.subTop(L0, m.captionLines(wordsOf(s.beats), sc.start, sc.end));   // pies sobre las líneas de subtítulos que se ven
  const L = studio.layout('9:16', studio.channel('el-cuerpo-en-claro').formats.short.platforms);
  const p = first(sc.camera, 'position'), l = first(sc.camera, 'lookAt');
  assert.ok(v(p, l, [0, 0, 0]) <= low + 1e-6, `pies a ${v(p, l, [0, 0, 0]).toFixed(3)} (subtítulos desde ${low.toFixed(3)})`);
  assert.ok(v(p, l, [0, m.HEAD_TOP + m.LIFT, 0]) >= 0, 'la coronilla queda dentro');
  const end = sc.camera.tracks.find(t => t.property === 'position').keyframes.at(-1).value;
  assert.ok(end[2] < p[2] - 1, `acaba acercándose al órgano (z ${p[2].toFixed(2)} → ${end[2].toFixed(2)})`);
});

test('3D: la escena 1 con caminar y órgano sigue arrancando en el plano cerrado (G2)', async () => {
  const m = await load(), s = script('walk');
  s.beats[0] = { ...s.beats[1] };
  const vid = m.compose(s, wordsOf(s.beats), 'audio/test'), p = first(vid.scenes[0].camera, 'position'), l = first(vid.scenes[0].camera, 'lookAt');
  const L = studio.layout('9:16', studio.channel('el-cuerpo-en-claro').formats.short.platforms);
  assert.ok(v(p, l, [0, 0, 0]) > m.subTop(L), 'escena 1: plano de órgano, sin abrir a cuerpo entero');
});

// la franja de la cifra sólo reserva arriba si la cifra ya está en pantalla durante el plano entero; si llega después, el personaje ocupa más alto
for (const [at, early] of [['abren', false], ['Sales', true]]) test(`3D walk con cifra ${early ? 'temprana' : 'tardía'}: el plano entero ${early ? 'deja la cabeza bajo la cifra' : 'encuadra contra la franja mínima'}`, async () => {
  const m = await load(), s = script('walk');
  s.beats[1].figure = { value: '70', unit: '%', label: 'Intensidad', at };
  const vid = m.compose(s, wordsOf(s.beats), 'audio/test'), sc = vid.scenes[1], L = studio.layout('9:16', studio.channel('el-cuerpo-en-claro').formats.short.platforms);
  const p = first(sc.camera, 'position'), l = first(sc.camera, 'lookAt'), crown = v(p, l, [0, m.HEAD_TOP + m.LIFT, 0]), feet = v(p, l, [0, 0, 0]);
  assert.ok(feet <= m.subTop(L, m.captionLines(wordsOf(s.beats), sc.start, sc.end)) + 1e-6, `pies a ${feet.toFixed(3)}`);
  if (early) assert.ok(crown >= 0.27 - 1e-6, `coronilla a ${crown.toFixed(3)}: la cifra ya está en pantalla y no la pisa`);
  else assert.ok(crown >= 0.12 - 1e-6 && feet - crown >= 0.54, `alto ${(feet - crown).toFixed(3)} (coronilla ${crown.toFixed(3)})`);
});

test('captionLines: dos líneas si un grupo de 3 palabras no cabe en 880 px; sólo cuentan los grupos en pantalla en el tramo', async () => {
  const m = await load(), w = ['Hola', 'buenos', 'días.', 'Capacidad', 'aeróbica', 'estimada'].map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
  assert.strictEqual(m.captionLines(w, 0, 0.8), 1);
  assert.strictEqual(m.captionLines(w, 0, 1.0), 2);
  assert.ok(m.subTop(L0, 1) > m.subTop(L0), 'una línea deja más alto');
});
