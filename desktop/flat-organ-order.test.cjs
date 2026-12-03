// build.mjs → placeFlat: orden de dibujo (profundidad) de las vísceras en el muñeco 2D. Todos apoyan atrás en el mismo plano, así que el orden lo da la cara delantera:
// cúpula del diafragma > estómago > intestinos (el estómago no tapa el borde de la cúpula; el colon queda detrás del estómago, no delante de él).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { BOUNDS } = require('./cartoon-organ-placement.cjs');
test('2D: cúpula por delante del estómago y del intestino, con margen', async () => {
  const { placeFlat } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const span = k => { const p = placeFlat(k), [mn, mx] = BOUNDS[k]; return { back: p.position[2] + mn[2] * p.scale, front: p.position[2] + mx[2] * p.scale }; };
  const d = span('diaphragm'), s = span('stomach'), i = span('intestines');
  assert.ok(d.front > s.front + 0.05, 'cúpula delante del estómago');
  assert.ok(d.front > i.front + 0.05, 'cúpula delante del intestino');
  assert.ok(s.front > i.front + 0.012, 'estómago delante del colon (protagonista legible)');
  for (const k of ['diaphragm', 'stomach', 'intestines']) assert.ok(span(k).back > 0, k + ' por delante del plano del cuerpo');
});
