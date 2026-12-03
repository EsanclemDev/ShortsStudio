'use strict';
// Agrupación de subtítulos compartida (SubtitleParser ↔ build.mjs): idéntica a la implementación previa en los captions reales (sólo lectura).
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const ROOT = path.join(__dirname, '..'), AUDIO = path.join(ROOT, 'public/audio/claude-studio');

// Copias literales de las implementaciones anteriores a la unificación.
const legacyGroups = (words) => {
  const gs = []; let g = [];
  for (const w of words) { const text = w.text.replace(/\[[^\]]*\]/g, '').trim(); if (!text) continue; g.push({ ...w, text }); if (g.length >= 3 || /[.!?]$/.test(text)) { gs.push(g); g = []; } }
  if (g.length) gs.push(g);
  return gs;
};
const legacyLines = (words, a, b) => legacyGroups(words).some(g => g[0].startMs / 1000 < b && g.at(-1).endMs / 1000 > a && g.reduce((n, w) => n + w.text.length * 0.72 * 64, 18 * (g.length - 1) + 36) > 880) ? 2 : 1;

const sets = fs.existsSync(AUDIO) ? fs.readdirSync(AUDIO).map(d => path.join(AUDIO, d, 'captions.json')).filter(f => fs.existsSync(f)) : [];

test('hay captions reales para comparar', () => assert.ok(sets.length > 0));

test('groupSubtitleWords y captionLines/subTop de build.mjs coinciden con la versión previa', async () => {
  const { groupSubtitleWords } = await import(pathToFileURL(path.join(ROOT, 'src/engine/subtitles/subtitleGroups.ts')).href);
  const { captionLines } = await import(pathToFileURL(path.join(ROOT, 'tools/claude-studio/build.mjs')).href);
  for (const f of sets) {
    const words = JSON.parse(fs.readFileSync(f, 'utf8')), end = words.at(-1).endMs / 1000;
    assert.deepStrictEqual(groupSubtitleWords(words), legacyGroups(words), f);
    for (let a = 0; a < end; a += 1.5) assert.strictEqual(captionLines(words, a, a + 1.5), legacyLines(words, a, a + 1.5), `${f} @${a}`);
  }
  assert.deepStrictEqual(groupSubtitleWords([{ text: '[calm]', startMs: 0, endMs: 1 }, { text: 'Hola.', startMs: 1, endMs: 2 }, { text: 'a', startMs: 2, endMs: 3 }], 1).map(g => g.map(w => w.text)), [['Hola.'], ['a']]);
});

test('SubtitleParser delega en groupSubtitleWords', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'src/engine/subtitles/SubtitleParser.ts'), 'utf8'), /groupSubtitleWords\(words, wordsPerGroup\)/);
});
