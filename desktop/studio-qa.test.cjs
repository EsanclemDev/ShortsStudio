'use strict';
const test = require('node:test'), assert = require('node:assert');
const { safeZoneFailures, hookTiming } = require('../tools/studio/qa.cjs');
const { layout } = require('../tools/studio/studio.cjs');

const L = layout('9:16', ['youtube', 'instagram', 'tiktok']);
const base = () => ({ width: 1080, height: 1920, subtitles: { bottom: L.subtitles.bottom, fontSize: 64, emphasis: 'box' }, scenes: [{ id: 's1', entities: [{ id: 'f', type: 'figureCallout', layout: { ...L.figure } }] }] });

test('el layout del estudio no tiene fallos de zona segura', () => assert.deepStrictEqual(safeZoneFailures(base(), L), []));

test('detecta subtítulos bajos, cabecera y cifras en la franja tapada', () => {
  const v = base(); v.subtitles.bottom = 200; v.seriesHeader = { text: 'x' }; v.scenes[0].entities[0].layout = { top: 100, left: 10 };
  const f = safeZoneFailures(v, L);
  assert.strictEqual(f.length, 4, f.join(' | '));
});

const hook = (ends, text = 'x') => ({ hookText: { text }, subtitles: { words: [{ text: 'Hola', startMs: 0, endMs: 400 }, { text: 'tú?', startMs: 500, endMs: ends }, { text: 'Sigue.', startMs: ends + 100, endMs: ends + 900 }] } });
test('hookTiming: pregunta que acaba a 1,2 s es ok', () => assert.strictEqual(hookTiming(hook(1200)).ok, true));
test('hookTiming: pregunta que acaba a 2,76 s falla', () => { const r = hookTiming(hook(2760)); assert.strictEqual(r.ok, false); assert.strictEqual(r.end, 2.76); });
test('hookTiming: sin tiempos con hook falla; sin hook ni palabras es ok', () => {
  assert.deepStrictEqual(hookTiming({ hookText: { text: 'x' }, subtitles: {} }), { ok: false, end: null, detail: 'sin tiempos de palabras' });
  assert.strictEqual(hookTiming({}).ok, true);
});
