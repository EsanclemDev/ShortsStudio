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
  const { report, ytRow, igRow } = await load(), now = Date.parse('2026-12-03T10:05:00Z');
  const rows = [ytRow({ ...it, slug: 'a' }, { viewCount: '10' }, { trafficSources: { SHORTS: 8, YT_SEARCH: 2 }, averageViewPercentage: 90 }, now, '24h'), ytRow({ ...it, slug: 'b' }, {}, null, now, '72h'), ytRow({ ...it, slug: 'c' }, {}, null, now, '7d'), igRow({ ...it, slug: 'a' }, { remote: { id: 'm' }, insights: { views: 5 } }, now, '24h')];
  const md = report(rows, { now }), l = md.split('\n');
  assert.match(md, /2026-12-03 10:05/);
  assert.match(l.find(x => x.startsWith('| a | 24h')), /\| 10 \| 90 \| — \| SHORTS 80% \|/);
  assert.match(l.find(x => x.startsWith('| b | 72h')), /\| — \| — \| — \| — \| — \| — \|/);
  assert.ok(!md.includes('| c |'));
  assert.match(md, /### Instagram[\s\S]*\| a \| 24h \| 5 \| — \|/);
});
