'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
process.env.STUDIO_JOBS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-rec-jobs-'));
const J = require('../tools/studio/job.cjs');

const mk = (slug, state, ledgers = {}) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-rec-out-'));
  for (const [f, v] of Object.entries(ledgers)) fs.writeFileSync(path.join(out, f), JSON.stringify(v));
  const job = J.create({ channel: 'el-cuerpo-en-claro', slug, outDir: out, script: 's' });
  job.state = state; J.save(job); return { job, out };
};
const YT = { id: 'yt', url: 'u', status: { privacyStatus: 'public' } }, TT = { status: { status: 'PUBLISH_COMPLETE' } };

test('reconcile: IG recuperado fuera del runner (mediaId) deja la ficha en published y cierra el intento parcial', async () => {
  const { reconcileReport } = await import('../tools/studio/run.mjs');
  const { job } = mk('rec-ig', 'scheduled', { 'youtube-publication.json': YT, 'tiktok-publication.json': TT, 'instagram-publication.json': { state: 'upload_failed', mediaId: 'm1' } });
  job.publications = { instagram: { state: 'upload_failed' } };
  J.stage(job, 'publish', { status: 'partial', pending: ['instagram'], errors: { instagram: 'x' } });
  const r = reconcileReport(job);
  assert.ok(r.changed); assert.strictEqual(r.to, 'published');
  const s = J.load(job.jobId);
  assert.strictEqual(s.state, 'published'); assert.strictEqual(s.publications.instagram.state, 'published');
  assert.strictEqual(s.stages.publish.status, 'done'); assert.deepStrictEqual(s.stages.publish.pending, []);
  assert.ok(!reconcileReport(s).changed, 'idempotente');
});

test('reconcile --dry no escribe; YouTube fallido (sin ledger) deja la ficha en scheduled', async () => {
  const { reconcileReport } = await import('../tools/studio/run.mjs');
  const a = mk('rec-dry', 'seo', { 'youtube-publication.json': YT });
  const r = reconcileReport(a.job, { dry: true });
  assert.strictEqual(r.to, 'scheduled'); assert.strictEqual(a.job.state, 'seo'); assert.strictEqual(J.load(a.job.jobId).state, 'seo');
  const b = mk('rec-parcial', 'scheduled', { 'instagram-publication.json': { state: 'published', mediaId: 'm' }, 'tiktok-publication.json': TT });
  const rb = reconcileReport(b.job);
  assert.strictEqual(rb.to, 'scheduled'); assert.strictEqual(rb.publications.youtube, undefined);
});

test('IG sin mediaId y upload_failed no se da por publicado', async () => {
  const { reconcileReport } = await import('../tools/studio/run.mjs');
  const { job } = mk('rec-igfail', 'scheduled', { 'youtube-publication.json': YT, 'tiktok-publication.json': TT, 'instagram-publication.json': { state: 'upload_failed', containerId: 'c' } });
  assert.strictEqual(reconcileReport(job).to, 'scheduled');
});

test('publish concilia primero: ledger ya publicado fuera del runner no se vuelve a lanzar', async () => {
  const { publish } = await import('../tools/studio/run.mjs');
  const { job } = mk('rec-pub', 'seo', { 'youtube-publication.json': YT, 'instagram-publication.json': { state: 'published', mediaId: 'm' }, 'tiktok-publication.json': TT });
  job.stages.seo = { status: 'done' }; const calls = [];
  assert.throws(() => publish(job, { now: true, confirm: true }, (c, a) => calls.push(a)), /Ya publicada/);
  assert.strictEqual(calls.length, 0);
  // YouTube ya hecho fuera del runner, IG y TikTok pendientes: publica sólo lo que falta
  const b = mk('rec-pub2', 'seo', { 'youtube-publication.json': YT }); b.job.stages.seo = { status: 'done' };
  publish(b.job, { now: true, confirm: true }, (c, a) => { calls.push(a.join(' ')); });
  assert.ok(calls.some(c => c.includes('instagram')) && calls.some(c => c.includes('tiktok')) && !calls.some(c => c.includes('tools/social/publish.ts')));
});
