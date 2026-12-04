const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '..', 'tools', 'studio', 'metrics.mjs')).href);
const H = 3600e3, it = { slug: 's', jobId: 'j', publications: { youtube: { id: 'v1' } } };
test('windowOf incluye 72h', async () => {
  const { windowOf } = await load();
  assert.equal(windowOf(80 * H), '72h'); assert.equal(windowOf(30 * H), '24h'); assert.equal(windowOf(200 * H), '7d'); assert.equal(windowOf(0.5 * H), null);
});
test('ytRow con analytics ausente deja null, no 0', async () => {
  const { ytRow } = await load(), r = ytRow(it, {}, null, Date.now(), '24h');
  for (const k of ['views', 'likes', 'avgViewPct', 'avgViewSec', 'shares', 'subsGained']) assert.equal(r[k], null, k);
  assert.equal(r.videoId, 'v1');
  assert.equal(ytRow(it, { viewCount: '5' }, { averageViewPercentage: 0, shares: 2 }, Date.now(), '24h').avgViewPct, 0);
});
test('igRow sin insights deja null; con insights los mapea', async () => {
  const { igRow } = await load(), r = igRow(it, { remote: { id: 'm' } }, Date.now(), '24h');
  for (const k of ['likes', 'reach', 'plays', 'shares', 'saved', 'avgWatchMs']) assert.equal(r[k], null, k);
  const f = igRow(it, { remote: { id: 'm', like_count: 3 }, insights: { reach: 10, views: 20, ig_reels_avg_watch_time: 1500 } }, Date.now(), '24h');
  assert.deepEqual([f.likes, f.reach, f.plays, f.avgWatchMs], [3, 10, 20, 1500]);
});
test('ytRow guarda trafficSources (null si falta)', async () => {
  const { ytRow } = await load();
  assert.deepEqual(ytRow(it, {}, { trafficSources: { SHORTS: 8, YT_SEARCH: 2 } }, Date.now(), '24h').trafficSources, { SHORTS: 8, YT_SEARCH: 2 });
  assert.equal(ytRow(it, {}, null, Date.now(), '24h').trafficSources, null);
});
test('report: fuente principal con %, null como —, ignora otras ventanas', async () => {
  const { report, ytRow, igRow, mergeRow } = await load(), now = Date.parse('2026-12-03T10:05:00Z');
  const rows = [mergeRow(null, ytRow({ ...it, slug: 'a' }, { viewCount: '10' }, { trafficSources: { SHORTS: 8, YT_SEARCH: 2 }, averageViewPercentage: 90, averageViewDuration: 20 }, now, '24h')), mergeRow(null, ytRow({ ...it, slug: 'b' }, {}, null, now, '72h')), ytRow({ ...it, slug: 'c' }, {}, null, now, '7d'), igRow({ ...it, slug: 'a' }, { remote: { id: 'm' }, insights: { views: 5 } }, now, '24h')];
  const md = report(rows, { now }), l = md.split('\n');
  assert.match(md, /2026-12-03 10:05/);
  assert.match(l.find(x => x.startsWith('| a | 24h')), /\| 10 \| 90 \| 20 \| SHORTS 80% \|/);
  assert.match(l.find(x => x.startsWith('| b | 72h')), /\| — \| pendiente \(la API aún no lo da\) \| pendiente \(la API aún no lo da\) \| pendiente \(la API aún no lo da\) \| — \| — \|/);
  assert.ok(!md.includes('| c |'));
  assert.match(md, /### Instagram[\s\S]*\| a \| 24h \| 5 \| — \|/);
});

test('collect: null pendiente se reintenta, no pisa valores reales ni duplica filas', async () => {
  const fs = require('node:fs'), os = require('node:os');
  const { collect } = await load(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'metrics-')), out = path.join(tmp, 'out');
  fs.mkdirSync(out); fs.writeFileSync(path.join(out, 'youtube-publication.json'), JSON.stringify({ uploadedAt: '2026-12-01T00:00:00Z' }));
  const ledger = path.join(tmp, 'L.jsonl'), idx = { jobs: [{ slug: 's', jobId: null, outDir: out, publications: { youtube: { state: 'published', id: 'v1' } } }], legacy: [] };
  const now = Date.parse('2026-12-02T12:00:00Z'); // 36 h → 24h
  let analytics = null, calls = 0;
  const run = (c, a) => { calls++; if (a[1].endsWith('stats.ts')) return { id: 'v1', viewCount: '7' }; if (analytics) return analytics; throw Error('sin datos'); };
  const go = (n = now) => collect({ now: n, ledger, opsDir: tmp, idx, run, jobs: {} });
  const rowsOf = () => fs.readFileSync(ledger, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  // 1) API null: fila pendiente + informe «pendiente»
  assert.equal(go().length, 1);
  assert.deepEqual(rowsOf()[0].pending, ['avgViewPct', 'avgViewSec', 'trafficSources']);
  assert.match(fs.readFileSync(path.join(tmp, 'informes', '2026-12-02-metricas-shorts.md'), 'utf8'), /pendiente \(la API aún no lo da\)/);
  // 2) mismo estado: se reintenta (llama a la API) pero no añade fila
  calls = 0; assert.equal(go().length, 0); assert.ok(calls > 0); assert.equal(rowsOf().length, 1);
  // 3) llegan datos parciales: nueva fila con los campos recibidos
  analytics = { averageViewPercentage: 55, averageViewDuration: 12 };
  assert.equal(go().length, 1); let l = rowsOf(); assert.equal(l.length, 2); assert.deepEqual(l[1].pending, ['trafficSources']); assert.equal(l[1].avgViewPct, 55);
  // 4) la API vuelve a dar null: no pisa el valor real ni añade fila
  analytics = { averageViewPercentage: null };
  assert.equal(go().length, 0); assert.equal(rowsOf().length, 2);
  // 5) completo: se añade y la ventana se cierra (ya no llama a la API)
  analytics = { averageViewPercentage: 55, averageViewDuration: 12, trafficSources: { SHORTS: 7 } };
  assert.equal(go().length, 1); l = rowsOf(); assert.deepEqual(l[2].pending, []); assert.equal(l[2].views, 7);
  calls = 0; assert.equal(go().length, 0); assert.equal(calls, 0);
  fs.rmSync(tmp, { recursive: true, force: true });
});
