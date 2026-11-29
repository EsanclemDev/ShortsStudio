'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const fd = require('./figure-direction.cjs');

const words = (text, step = 400) => text.split(' ').map((t, i) => ({ text: t, startMs: i * step, endMs: i * step + step - 50 }));
const video = (duration = 20) => ({ fps: 30, duration, subtitles: { src: 'c.json', position: 'top' }, scenes: [
  { id: 's1', start: 0, end: duration / 2, camera: { position: [0, 2.8, 8], lookAt: [0, 1.7, 0] }, entities: [{ id: 'a', type: 'character', props: { position: [0, 0, 0], visualStyle: 'cartoon3d' } }] },
  { id: 's2', start: duration / 2, end: duration, camera: { position: [0, 2.8, 8], lookAt: [0, 1.7, 0] }, entities: [] },
] });
const chips = (v) => v.scenes.flatMap((s) => (s.entities ?? []).filter((e) => e.type === 'figureCallout').map((e) => ({ ...e, scene: s.id })));

test('detecta cifras escritas en letra y en dígitos con su unidad', () => {
  const f = fd.detectFigures(words('Perdieron diecisiete kilos y un 30 por ciento de grasa en once semanas'));
  assert.deepEqual(f.map((x) => [x.value, x.unit]), [['17', 'kg'], ['30', '%'], ['11', 'semanas']]);
  assert.equal(f[0].tone, 'bad');
  assert.equal(f[0].delta, undefined, 'el delta sólo viene de figures estructuradas');
  assert.equal(f[2].tone, 'neutral', 'una duración no es una pérdida');
});

test('números compuestos, decimales y "una semana" no protagonista', () => {
  assert.equal(fd.parseNumber(['treinta', 'y', 'dos'], 0).value, 32);
  assert.equal(fd.parseNumber(['dos', 'mil', 'quinientos'], 0).value, 2500);
  assert.equal(fd.parseNumber(['1,5'], 0).value, 1.5);
  assert.equal(fd.detectFigures(words('en una semana ganaron 2 kg')).map((x) => x.value).join(), '2');
  assert.equal(fd.detectFigures(words('ganaron 2 kg'))[0].tone, 'good');
});

test('añade chips en el instante dicho, sin duplicar ni saturar (≥ 2 s)', () => {
  const v = video();
  const caps = words('Perdieron 11 kg 11 kg y 5 kg en tres semanas, nada más', 300);
  fd.figures({ video: v }, { captions: caps });
  const c = chips(v);
  const t = c.map((e) => v.scenes.find((s) => s.id === e.scene).start + e.start).sort((a, b) => a - b);
  for (let i = 1; i < t.length; i++) assert.ok(t[i] - t[i - 1] >= 2, 'separación mínima');
  assert.equal(new Set(c.map((e) => e.props.value + e.props.unit)).size, c.length, 'sin cifras repetidas');
  assert.equal(c[0].props.value, '11');
  assert.equal(c[0].props.tone, 'bad');
  for (const e of c) assert.ok(e.end <= 10 && e.layout.top >= 0);
  // Idempotente: repetir el pase no duplica.
  fd.figures({ video: v }, { captions: caps });
  assert.equal(chips(v).length, c.length);
});

test('las figures estructuradas tienen prioridad y respetan hookText', () => {
  const v = video();
  v.hookText = { text: 'gancho', start: 0, end: 2 };
  const caps = words('el primer dato son 4 kg y luego llegan 9 kg más', 500);
  fd.figures({ video: v }, { captions: caps, figures: [{ value: '9', unit: 'kg', label: 'de músculo', tone: 'good', delta: '+9 kg', sayAt: '9 kg' }] });
  const c = chips(v);
  assert.equal(c[0].props.label, 'de músculo');
  assert.equal(c.filter((e) => e.props.value === '9').length, 1);
  assert.ok(c.every((e) => v.scenes.find((s) => s.id === e.scene).start + e.start >= 2), 'nunca durante el hookText');
});

test('chip de estudio desde la narración y desde input.study', () => {
  const caps = words('Lo midieron en nueve culturistas durante doce semanas', 400);
  assert.equal(fd.studyText({ captions: caps }), '9 culturistas · 12 semanas');
  assert.equal(fd.studyText({ study: { participants: '26 personas', duration: '12 semanas' } }), '26 personas · 12 semanas');
  const v = video();
  fd.study({ video: v }, { captions: caps });
  assert.equal(v.scenes[0].entities.filter((e) => e.type === 'studyChip').length, 1);
  assert.equal(v.scenes[1].entities.filter((e) => e.type === 'studyChip').length, 0);
});

test('cabecera de serie con episodio autoincremental por nombre (sólo lectura) y omitida sin config', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'series-'));
  for (const [d, ep] of [['a', 3], ['b', 7]]) { fs.mkdirSync(path.join(dir, d)); fs.writeFileSync(path.join(dir, d, 'video.json'), JSON.stringify({ video: { seriesHeader: { name: 'Mi Serie', episode: ep } } })); }
  const v = video();
  fd.series({ video: v }, { series: { name: 'mi serie', topic: 'Músculo' } }, { outDir: dir });
  assert.deepEqual(v.seriesHeader, { name: 'mi serie', episode: 8, topic: 'Músculo' });
  const w = video();
  assert.deepEqual(fd.series({ video: w }, {}, { outDir: dir }), []);
  assert.equal(w.seriesHeader, undefined);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('propaga figures y study del guion (script.json) y compone study {n,population,duration}', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'script-'));
  fs.writeFileSync(path.join(dir, 'script.json'), JSON.stringify({ figures: [{ value: '11', unit: 'kg', label: 'de grasa', sayAt: 'perdieron once kilos' }], study: { n: 26, population: 'personas', duration: '12 semanas' } }));
  const v = video();
  const caps = words('al final del ensayo perdieron once kilos de grasa', 500);
  fd.direct({ video: v }, { captions: caps }, { folder: dir, evidence: { query: 'fat loss trial', sources: [{ title: 'Fat loss trial', url: 'https://europepmc.org/article/MED/9', abstract: '26 participants lost 11 kg of fat over 12 weeks.' }] } });
  const c = chips(v);
  assert.equal(c.length, 1);
  assert.equal(c[0].props.label, 'de grasa');
  assert.equal(v.scenes[0].start + c[0].start, 2, 'en el instante del fragmento sayAt');
  const s = v.scenes.flatMap((x) => x.entities).find((e) => e.type === 'studyChip');
  assert.equal(s.props.text, '26 personas · 12 semanas');
  assert.ok(s.props.text.length <= 48);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('series name falls back to editorial/channel.json next to out/', () => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chan-'));
  fs.mkdirSync(path.join(root, 'editorial')); fs.mkdirSync(path.join(root, 'out'));
  fs.writeFileSync(path.join(root, 'editorial', 'channel.json'), JSON.stringify({ series: { name: 'Serie X' } }));
  const v = { scenes: [{ id: 'a', start: 0, end: 2, entities: [] }] };
  require('./figure-direction.cjs').series(v, {}, { outDir: path.join(root, 'out') });
  require('node:assert').deepEqual(v.seriesHeader, { name: 'Serie X', episode: 1 });
  const w = { scenes: [{ id: 'a', start: 0, end: 2, entities: [] }] };
  require('./figure-direction.cjs').series(w, {}, { outDir: path.join(root, 'nope', 'out') });
  require('node:assert').equal(w.seriesHeader, undefined);
});
