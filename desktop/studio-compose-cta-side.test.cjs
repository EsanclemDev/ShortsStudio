'use strict';
// build.mjs → compose(): en 2D vertical la caja del CTA se corre hacia la mano que señala (point, mano derecha) con el mismo ancho,
// hasta CTA_SIDE del borde derecho; en 3D sigue entre las zonas tapadas (capturas/87-cta-2d-caja).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
const wordsOf = beats => beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
const script = extra => ({ slug: 'test', title: 'Test', hook: '¿Por qué pasa?', ...extra, beats: [
  { text: '¿Por qué pasa esto?', action: 'talk' },
  { text: 'Tu corazón late más rápido cuando subes.', organ: 'heart', action: 'explain' },
  { text: 'Y al parar todo vuelve a la calma poco a poco, respira hondo y sigue.', action: 'talk' },
] });
const cta = async extra => { const { compose } = await load(), s = script(extra), v = compose(s, wordsOf(s.beats), 'audio/test'); return v.scenes.at(-1).entities.find(e => e.id === 'cta').layout; };

test('G4 2D vertical: la caja del CTA se corre a la derecha, con el mismo ancho y margen ≥ CTA_SIDE', async () => {
  const { CTA_SIDE } = await load(), flat = await cta({ estilo: '2d' }), real = await cta({});
  assert.strictEqual(flat.right, CTA_SIDE);
  assert.ok(flat.right < real.right && flat.left > real.left, `no se desplaza: ${JSON.stringify(flat)} vs ${JSON.stringify(real)}`);
  assert.strictEqual(flat.left + flat.right, real.left + real.right, 'mismo ancho (el texto no se parte distinto)');
});

test('G4 3D: el CTA sigue entre las zonas tapadas (16:9 no lleva CTA)', async () => {
  const { CTA_SIDE } = await load(), real = await cta({});
  assert.ok(real.right > CTA_SIDE && real.left < real.right, JSON.stringify(real));
});
