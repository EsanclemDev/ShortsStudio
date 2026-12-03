'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const { estimateHook } = require('../tools/studio/hook-estimate.cjs');

test('hooks cortos pasan', () => {
  assert.ok(estimateHook('¿Por qué te da sed? Porque el cuerpo pide agua.').ok);
  assert.ok(estimateHook('¿Tu brazo? Crece.').ok);
});

test('hook largo falla y dice cuántas palabras sobran', () => {
  const h = estimateHook('¿Qué le pasa a tu corazón al subir escaleras? Se acelera.');
  assert.strictEqual(h.ok, false);
  assert.ok(h.over >= 3 && h.over < h.words);
  assert.match(h.detail, /sobran \d+ palabras?/);
});

test('elige la pregunta entre las dos primeras frases y cuenta dígitos hablados', () => {
  assert.strictEqual(estimateHook('Mira esto. ¿Por qué ocurre? Sí.').sentence, 'Mira esto. ¿Por qué ocurre?');   // como hookTiming: hasta el cierre de la pregunta
  assert.ok(estimateHook('Medio TikTok hace el reto 25-7-2 del StairMaster, y casi todos acaban sin aire.').estimate > 4);
});

// Calibración: los 4 guiones con hook tardío medidos en G8a deben fallar y la estimación quedar cerca de la medida real.
test('guiones publicados: coinciden con la medida real de G8a', () => {
  const dir = path.join(__dirname, '../tools/claude-studio/scripts'), real = { 'escaleras-reto-25-7-2': 6.08, 'corazon-al-subir-escaleras': 2.4, 'flato-al-correr': 1.56, 'por-que-nos-da-hipo': 1.92 };
  for (const [slug, end] of Object.entries(real)) {
    const h = estimateHook(JSON.parse(fs.readFileSync(path.join(dir, slug + '.json'), 'utf8')).beats.map(b => b.text).join(' '));
    assert.strictEqual(h.ok, false, slug);
    assert.ok(Math.abs(h.estimate - end) <= 1.0, `${slug}: estimado ${h.estimate} vs real ${end}`);
  }
});
