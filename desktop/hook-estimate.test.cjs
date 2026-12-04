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

// Recalibración 2026-12-03: 12 locuciones reales (tools/claude-studio/out/*/props.json → subtitles.words): hook = hasta el cierre de la 1.ª pregunta o 2.ª frase (como hookTiming).
const MEDIDAS = [['Dices que correr 30 minutos no sirve de mucho.', 3.2], ['¿La caminata japonesa de TikTok funciona?', 2.8], ['¿Qué le pasa a tu corazón al subir escaleras?', 2.4],
  ['Crees que beber poco no pasa nada.', 2.08], ['Medio TikTok hace el reto 25-7-2 del StairMaster, y casi todos acaban sin aire.', 6.08], ['Te da flato al correr.', 1.56],
  ['¿Te queda el pantalón suelto y la báscula no baja?', 2.76], ['¿Por qué te da hipo de repente?', 1.92], ['¿Por qué te ruge la tripa?', 1.36],
  ['¿Tres batidos al día para crecer?', 1.84], ['¿Tu brazo se ve enorme tras entrenar?', 2.32], ['Crees que la sentadilla es solo de piernas.', 2.44]];
test('12 locuciones reales: ningún hook real > 1,5 s pasa; tripa (1,36 s) deja de ser falso positivo', () => {
  for (const [text, real] of MEDIDAS) {
    const h = estimateHook(text);
    assert.strictEqual(h.ok, real <= 1.5, text);
    assert.ok(h.estimate - real <= 1 && real - h.estimate <= 0.3, `${text}: estimado ${h.estimate} vs real ${real}`);
  }
});

// Duración total (2026-12-04): calibrada con locuciones reales (último endMs de captions.json); ahogo-2d midió 23,9 s con 55 palabras y B pide ≤ 20 s.
const { estimateDuration } = require('../tools/studio/hook-estimate.cjs');
test('duración: error medio ≤ 6 % con las locuciones reales y B largo se corta con palabras sobrantes', () => {
  const audio = path.join(__dirname, '../public/audio/claude-studio'), scripts = path.join(__dirname, '../tools/claude-studio/scripts'), errs = [];
  for (const s of fs.readdirSync(audio)) {
    const c = path.join(audio, s, 'captions.json'), f = path.join(scripts, s + '.json');
    if (!fs.existsSync(c) || !fs.existsSync(f)) continue;
    const real = JSON.parse(fs.readFileSync(c, 'utf8')).at(-1).endMs / 1000, est = estimateDuration(JSON.parse(fs.readFileSync(f, 'utf8')).beats.map(b => b.text).join(' ')).estimate;
    errs.push(Math.abs(est - real) / real);
  }
  assert.ok(errs.length >= 5 && errs.reduce((a, b) => a + b) / errs.length <= 0.06);
  const b = estimateDuration(JSON.parse(fs.readFileSync(path.join(scripts, 'ahogo-al-empezar-a-correr.json'), 'utf8')).beats.map(x => x.text).join(' '), 'B');
  assert.strictEqual(b.ok, false); assert.ok(b.over >= 1 && b.over < b.words); assert.match(b.detail, /sobran ≈\d+ palabras/);
  assert.ok(estimateDuration('Hola mundo corto.', 'B').ok && estimateDuration('palabra '.repeat(300)).ok);   // sin variante no corta
});
