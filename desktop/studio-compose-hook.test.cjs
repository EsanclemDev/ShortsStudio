'use strict';
// build.mjs → compose(): G2 (hook desde el frame 0) y G4 (cierre para compartir) con un guion sintético (sin voz).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);

// Palabras alineadas de ejemplo: 0,3 s por palabra, seguidas.
const wordsOf = beats => beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
const script = (first, extra = {}) => ({ slug: 'test', title: 'Test', hook: '¿Por qué pasa?', ...extra, beats: [
  { text: '¿Por qué pasa esto?', action: 'talk', ...first },
  { text: 'Tu corazón late más rápido cuando subes.', organ: 'heart', action: 'explain' },
  { text: 'Tus pulmones piden más aire al subir escaleras rápido.', organ: 'lungs', action: 'point' },
  { text: 'Y al parar todo vuelve a la calma poco a poco.', action: 'talk' },
] });
const run = async (s) => { const { compose } = await load(); return compose(s, wordsOf(s.beats), 'audio/test'); };
const actions = sc => sc.entities.find(e => e.id === 'presenter').tracks[0].keyframes.map(f => f.value);

for (const estilo of ['3d', '2d']) {
  test(`G2 ${estilo}: escena 1 con órgano → órgano visible desde el frame 0 y plano cerrado desde el inicio`, async () => {
    const v = await run(script({ organ: 'heart' }, { estilo }));
    const s1 = v.scenes[0], organ = s1.entities.find(e => e.type === 'anatomy');
    assert.strictEqual(organ.start, 0);
    const pos = s1.camera.tracks.find(t => t.property === 'position').keyframes;
    assert.deepStrictEqual(pos[0].value, s1.camera.position, 'arranca en el plano cerrado');
    assert.ok(pos.length >= 2 && pos.at(-1).value[2] < pos[0].value[2], 'con acercamiento lento desde el frame 0');
    if (estilo === '2d') {   // plano cerrado desde el frame 0 con el hookText en pantalla: el órgano queda bajo su banda
      const { hookBand } = await load(), { BOUNDS } = require('./cartoon-organ-placement.cjs'), tan = Math.tan(20 * Math.PI / 180);
      const cam = pos[0].value, p = organ.tracks[0].keyframes[0].value, k = organ.tracks[1].keyframes[0].value, [, mx] = BOUNDS.heart;
      const top = 0.5 - (p[1] + mx[1] * k - cam[1]) / (2 * tan * (cam[2] - (p[2] + mx[2] * k)));
      assert.ok(top >= hookBand(v.hookText.text) - 1e-9, `órgano dentro de la banda del hook (${top.toFixed(3)})`);
    }
  });

  test(`G2 ${estilo}: escena 1 sin órgano → primer gesto distinto de idle y cámara en movimiento`, async () => {
    for (const extra of [{}, { narrador: 'off' }]) {
      const v = await run(script({}, { estilo, ...extra })), s1 = v.scenes[0];
      assert.notStrictEqual(actions(s1)[0], 'idle', JSON.stringify(extra));
      const kf = s1.camera.tracks[0].keyframes;
      assert.notStrictEqual(kf[1].easing, 'easeInOut', 'la cámara no arranca parada');
      assert.notDeepStrictEqual(kf[0].value, kf[1].value);
    }
  });

  test(`G4 ${estilo}: última escena señala y muestra el texto para compartir; cta:false lo quita`, async () => {
    const v = await run(script({}, { estilo }));
    const last = v.scenes.at(-1), text = last.entities.find(e => e.type === 'text');
    assert.ok(text, 'entidad text');
    assert.strictEqual(text.props.text, 'Envíaselo a quien lo necesite');
    assert.ok(text.layout.top >= 220 && text.start >= 0);
    assert.strictEqual(actions(last).at(-1), 'point');
    assert.ok(v.scenes.slice(0, -1).every(s => !s.entities.some(e => e.type === 'text')), 'sólo en la última escena');
    const custom = await run(script({}, { estilo, shareTo: 'sube escaleras cada día' }));
    assert.strictEqual(custom.scenes.at(-1).entities.find(e => e.type === 'text').props.text, 'Envíaselo a quien sube escaleras cada día');
    const off = await run(script({}, { estilo, cta: false }));
    assert.ok(!off.scenes.some(s => s.entities.some(e => e.type === 'text')), 'cta:false → sin texto');
  });
}

test('G4: el cierre con órgano también lleva texto y point (la franja del texto entra en el plano)', async () => {
  const s = script({});
  s.beats[3] = { ...s.beats[3], organ: 'lungs' };
  const v = await run(s), last = v.scenes.at(-1);
  assert.ok(last.entities.some(e => e.type === 'text'));
  assert.strictEqual(actions(last).at(-1), 'point');
});

test('G2 (c): avisa si la pregunta del hook acaba después de 1,5 s', async () => {
  const warn = console.warn, seen = [];
  console.warn = m => seen.push(String(m));
  try {
    await run(script({ text: 'Esta pregunta del gancho es demasiado larga para enganchar a tiempo' }));
    assert.ok(seen.some(m => /^hook:/.test(m)));
    seen.length = 0;
    await run(script({}));
    assert.ok(!seen.some(m => /^hook:/.test(m)));
  } finally { console.warn = warn; }
});
