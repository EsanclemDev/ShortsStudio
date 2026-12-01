'use strict';
const test = require('node:test'), assert = require('node:assert');
const { safeZoneFailures } = require('../tools/studio/qa.cjs');
const { layout } = require('../tools/studio/studio.cjs');

const L = layout('9:16', ['youtube', 'instagram', 'tiktok']);
const base = () => ({ width: 1080, height: 1920, subtitles: { bottom: L.subtitles.bottom, fontSize: 64, emphasis: 'box' }, scenes: [{ id: 's1', entities: [{ id: 'f', type: 'figureCallout', layout: { ...L.figure } }] }] });

test('el layout del estudio no tiene fallos de zona segura', () => assert.deepStrictEqual(safeZoneFailures(base(), L), []));

test('detecta subtítulos bajos, cabecera y cifras en la franja tapada', () => {
  const v = base(); v.subtitles.bottom = 200; v.seriesHeader = { text: 'x' }; v.scenes[0].entities[0].layout = { top: 100, left: 10 };
  const f = safeZoneFailures(v, L);
  assert.strictEqual(f.length, 4, f.join(' | '));
});
