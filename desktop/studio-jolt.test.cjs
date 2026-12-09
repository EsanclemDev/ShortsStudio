const test = require('node:test'), assert = require('node:assert');
test('joltKeys: salto desde el fotograma 0, vuelve al reposo y se repite con el periodo (acotado a 0,6–3 s)', async () => {
  const { joltKeys } = await import('../tools/claude-studio/build.mjs');
  const k = joltKeys([0, 0, 0], 1, 2.2), y = k.map(f => f.value[1]);
  assert.deepEqual(k.map(f => f.time), [0, 0.07, 0.24, 1, 1.07, 1.24]);
  assert.deepEqual(y, [0, 0.08, 0, 0, 0.08, 0]);
  assert.equal(joltKeys([0, 0, 0], 0.1, 1.3).filter(f => f.value[1] > 0).length, 2);   // periodo mínimo 0,6 s
});
test('joltText y joltSfx: una onomatopeya y un sonido por respingo, sólo con jolt', async (t) => {
  const { compose, sfxPath } = await import('../tools/claude-studio/build.mjs');
  const fs = require('node:fs'), cap = 'public/audio/claude-studio/hipo-eructo-de-mamifero/captions.json';
  if (!fs.existsSync(cap)) return t.skip('sin subtítulos en caché del hipo');
  const s = JSON.parse(fs.readFileSync('docs/hook-v41/piloto-palitos/palitos.json', 'utf8')), words = JSON.parse(fs.readFileSync(cap, 'utf8'));
  const v = compose(s, words, 'x'), d = v.scenes[0].end - v.scenes[0].start, n = Math.floor((d - 0.25) / s.beats[0].jolt) + 1;
  assert.ok(n >= 1);
  assert.equal(v.scenes[0].entities.filter(e => e.type === 'sfxText').length, n);
  assert.equal(v.audio.effects.filter(e => e.src === 'audio/sfx/' + s.beats[0].joltSfx).length, n);
  const off = compose({ ...s, beats: s.beats.map((b, i) => i ? b : { ...b, jolt: undefined }) }, words, 'x');
  assert.equal(off.scenes[0].entities.filter(e => e.type === 'sfxText').length, 0);
  assert.equal(off.audio.effects.filter(e => e.src === 'audio/sfx/' + s.beats[0].joltSfx).length, 0);   // el whoosh cc0 de autoSfx sí puede estar
  assert.throws(() => sfxPath('../secreto.wav'));
});

test('autoSfx: whoosh en cada cambio de beat, pop al salir el emote, tic con la cifra', async () => {
  const { autoSfx } = await import('../tools/claude-studio/build.mjs');
  const fx = autoSfx([
    { start: 0, entities: [{ type: 'character', props: { emote: 'spark' } }] },
    { start: 2, entities: [{ type: 'character', props: { emote: 'sweat', emoteAt: 0.35 } }, { type: 'figureCallout', start: 0.5, props: {} }] },
  ], 30);
  assert.deepEqual(fx.map(e => [e.src.split('/').pop(), e.startFrame]), [['pop.wav', 0], ['whoosh.wav', 58], ['pop.wav', 71], ['click.wav', 75]]);
});
