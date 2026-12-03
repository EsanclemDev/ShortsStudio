'use strict';
// build.mjs → compose(): en 2D vertical (organAside), los órganos que aparecen a mitad de escena entran con fundido de opacidad (también en el wow).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
const wordsOf = beats => beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
const beats = [{ text: '¿Por qué pasa esto?', action: 'talk' },
  { text: 'Tu cerebro manda la orden cuando subes.', organ: 'brain', action: 'explain' },
  { text: 'Tu corazón late más rápido cuando subes.', organ: 'heart', action: 'explain' },
  { text: 'Tus pulmones piden más aire al subir escaleras rápido.', organ: 'lungs', action: 'point' },
  { text: 'Y al parar todo vuelve a la calma poco a poco.', action: 'talk' }];
const script = { slug: 'test', title: 'Test', hook: '¿Por qué pasa?', estilo: '2d', beats };

test('2D aside: órgano que entra a mitad de escena (incl. wow) lleva fundido de opacidad 0 → op', async () => {
  const { compose, ORGAN_FADE, wowScene } = await load(), v = compose(script, wordsOf(beats), 'audio/test');
  assert.ok(wowScene(script) > 0);
  let late = 0;
  v.scenes.forEach((sc, i) => { if (i === 0) return; for (const e of sc.entities.filter(x => x.type === 'anatomy' && x.start > 0)) {
    late++; const tr = (e.tracks ?? []).find(t => t.property === 'opacity');
    assert.ok(tr, `escena ${i + 1}: falta pista de opacidad`);
    assert.deepStrictEqual([tr.keyframes[0].time, tr.keyframes[0].value, e.props.opacity], [0, 0, 0]);
    assert.ok(Math.abs(tr.keyframes[1].time - ORGAN_FADE) < 0.05 && tr.keyframes[1].value > 0);
  } });
  assert.ok(late > 0, 'hay órganos tardíos que comprobar');
  const wow = v.scenes[wowScene(script)];
  for (const e of wow.entities.filter(x => x.type === 'anatomy' && x.start > 0)) assert.ok(e.tracks.some(t => t.property === 'scale') && e.tracks.some(t => t.property === 'opacity'), 'wow conserva escala y opacidad');
});
