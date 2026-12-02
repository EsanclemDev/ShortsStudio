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
const first = (cam, prop) => cam.tracks.find(t => t.property === prop).keyframes[0].value;

for (const action of ['walk', 'run']) test(`3D ${action} con órgano: el primer frame encuadra pies y cabeza; después se acerca al órgano`, async () => {
  const m = await load(), s = script(action), vid = m.compose(s, wordsOf(s.beats), 'audio/test'), sc = vid.scenes[1];
  const L = studio.layout('9:16', studio.channel('el-cuerpo-en-claro').formats.short.platforms);
  const p = first(sc.camera, 'position'), l = first(sc.camera, 'lookAt');
  assert.ok(v(p, l, [0, 0, 0]) <= m.subTop(L) + 1e-6, `pies a ${v(p, l, [0, 0, 0]).toFixed(3)} (subtítulos desde ${m.subTop(L).toFixed(3)})`);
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
