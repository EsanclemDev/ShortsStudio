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
