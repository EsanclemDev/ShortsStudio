'use strict';
// build.mjs → compose(): en 2D cada personaje lleva la distancia mínima de cámara de su escena (Character3D elige con ella la textura clean).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
const wordsOf = beats => beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
const script = estilo => ({ slug: 'test', title: 'Test', hook: '¿Por qué pasa?', estilo, beats: [
  { text: '¿Por qué pasa esto?', action: 'walk' },
  { text: 'Tu corazón late más rápido cuando subes.', organ: 'heart', action: 'explain' },
  { text: 'Y al parar todo vuelve a la calma poco a poco.', action: 'talk' },
] });

test('2D: minCameraDistance por escena = mínimo sobre los keyframes de cámara', async () => {
  const s = script('2d'), { compose } = await load(), v = compose(s, wordsOf(s.beats), 'audio/test');
  for (const sc of v.scenes) for (const e of sc.entities.filter(e => e.type === 'character')) {
    const d = e.props.minCameraDistance, c = e.props.position.map((x, k) => k === 1 ? x + e.props.size / 2 : x);
    const keys = sc.camera.tracks?.find(t => t.property === 'position')?.keyframes.map(f => f.value) ?? [sc.camera.position];
    assert.ok(d > 0, `${sc.id}: distancia ${d}`);
    for (const p of keys) assert.ok(Math.hypot(...p.map((x, k) => x - c[k])) >= d - 0.01, `${sc.id}: ningún keyframe más cerca que ${d}`);
  }
});

test('3D: no se añade minCameraDistance', async () => {
  const s = script('3d'), { compose } = await load(), v = compose(s, wordsOf(s.beats), 'audio/test');
  for (const sc of v.scenes) for (const e of sc.entities.filter(e => e.type === 'character')) assert.strictEqual(e.props.minCameraDistance, undefined);
});
