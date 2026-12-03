'use strict';
// build.mjs → compose(): en 3D, una escena con desplazamiento que abre en plano entero no muestra el órgano hasta llegar al plano siguiente
// (en el plano entero el órgano, por delante del pecho, flota junto al cuello por paralaje).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
const wordsOf = beats => beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
const script = { slug: 'test', title: 'Test', hook: '¿Por qué pasa?', beats: [
  { text: '¿Por qué pasa esto al subir?', action: 'talk' },
  { text: 'Al caminar deprisa tus pulmones mueven mucho más aire que en reposo, casi ocho veces más.', organ: 'lungs', action: 'walk' },
  { text: 'Y al parar todo vuelve a la calma poco a poco.', action: 'talk' },
] };

test('3D: órgano fuera del plano entero de apertura', async () => {
  const { compose, fullShotEnd } = await load(), v = compose(script, wordsOf(script.beats), 'audio/test');
  const sc = v.scenes[1], kf = sc.camera.tracks[0].keyframes, organ = sc.entities.find(e => e.type === 'anatomy');
  assert.deepStrictEqual(kf[0].value, kf[1].value, 'abre en plano entero');
  assert.ok(organ.start >= fullShotEnd(kf) && organ.start > kf[1].time, `órgano en ${organ.start}, plano entero hasta ${kf[1].time}`);
  assert.ok(organ.start < sc.end - sc.start, 'el órgano llega a verse');
});

test('3D: el órgano entra con fundido de opacidad, no de golpe', async () => {
  const { compose, ORGAN_FADE } = await load(), v = compose(script, wordsOf(script.beats), 'audio/test');
  const organ = v.scenes[1].entities.find(e => e.type === 'anatomy'), tr = (organ.tracks ?? []).find(t => t.property === 'opacity');
  assert.ok(tr, 'pista de opacidad de entrada');
  const [a, b] = tr.keyframes;
  assert.strictEqual(a.time, 0); assert.strictEqual(a.value, 0); assert.strictEqual(organ.props.opacity, 0);
  assert.ok(b.value > 0 && b.time >= 0.3 && b.time <= 0.4 && Math.abs(b.time - ORGAN_FADE) < 0.05, `fundido ${b.time}s`);
});
