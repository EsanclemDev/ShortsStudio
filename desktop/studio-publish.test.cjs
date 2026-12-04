'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
process.env.STUDIO_JOBS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-pub-jobs-'));
const J = require('../tools/studio/job.cjs');

const mk = slug => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-pub-out-'));
  const job = J.create({ channel: 'el-cuerpo-en-claro', slug, outDir: out, script: 's' });
  job.state = 'seo'; J.stage(job, 'seo', { status: 'done' });
  return { job, out };
};
// Doble de sh: YouTube escribe su ledger; Instagram falla mientras igFails; sin red.
const fake = (out, calls, st) => (cmd, args) => {
  const line = args.join(' '); calls.push(line);
  if (line.includes('tools/social/publish.ts')) fs.writeFileSync(path.join(out, 'youtube-publication.json'), JSON.stringify({ id: 'yt1', url: 'u', status: { privacyStatus: 'public' } }));
  if (line.includes('instagram')) { if (st.igFails) throw Error('IG 500'); fs.writeFileSync(path.join(out, 'instagram-publication.json'), JSON.stringify({ mediaId: 'ig1', state: 'published' })); }
  if (line.includes('tiktok')) fs.writeFileSync(path.join(out, 'tiktok-publication.json'), JSON.stringify({ status: { status: 'PUBLISH_COMPLETE' } }));
};

test('publicación parcial: YouTube ok + Instagram error; reintento no repite YouTube; reconcile corrige ficha atascada', async () => {
  const t0 = Date.now();
  const { publish, reconcile } = await import('../tools/studio/run.mjs');
  const { job, out } = mk('parcial-a'), calls = [], st = { igFails: true };
  assert.throws(() => publish(job, { now: true, confirm: true }, fake(out, calls, st)), /Publicación parcial.*instagram/);
  const saved = J.load(job.jobId);
  assert.strictEqual(saved.state, 'scheduled');
  assert.strictEqual(saved.stages.publish.status, 'partial');
  assert.deepStrictEqual(saved.stages.publish.pending, ['instagram']);
  assert.strictEqual(saved.publications.youtube.state, 'published');

  calls.length = 0; st.igFails = false;
  publish(saved, { now: true, confirm: true }, fake(out, calls, st));   // reintento
  assert.ok(!calls.some(c => c.includes('tools/social/publish.ts')), 'no republica en YouTube');
  const after = J.load(job.jobId);
  assert.strictEqual(after.stages.publish.status, 'done');
  assert.ok(['scheduled', 'published'].includes(after.state));

  // ficha atascada en seo con ledger de YouTube ya escrito
  const b = mk('parcial-b');
  fs.writeFileSync(path.join(b.out, 'youtube-publication.json'), JSON.stringify({ id: 'yt2', status: { privacyStatus: 'public' } }));
  reconcile(b.job);
  assert.strictEqual(b.job.state, 'scheduled');
  assert.strictEqual(b.job.publications.youtube.state, 'published');
  assert.ok(Date.now() - t0 < 5000);
});

test('reintento de Instagram con contenedor creado: resume y, si el contenedor está en ERROR, retry (no publish)', async () => {
  const { publish } = await import('../tools/studio/run.mjs');
  const { job, out } = mk('parcial-ig-resume'), calls = [];
  const led = s => fs.writeFileSync(path.join(out, 'instagram-publication.json'), JSON.stringify(s));
  let containerError = false;
  const run = (cmd, args) => {
    const line = args.join(' '); calls.push(line);
    if (line.includes('tools/social/publish.ts')) fs.writeFileSync(path.join(out, 'youtube-publication.json'), JSON.stringify({ id: 'yt3', status: { privacyStatus: 'public' } }));
    if (line.includes('instagram/cli.mjs publish')) { led({ containerId: '123', state: 'upload_failed' }); throw Error('Upload failed: HTTP 500'); }
    if (line.includes('instagram/cli.mjs resume')) { if (containerError) throw Error('Container status: ERROR; use retry if ERROR or EXPIRED'); led({ containerId: '123', mediaId: 'm', state: 'published' }); }
    if (line.includes('instagram/cli.mjs retry')) led({ containerId: '456', mediaId: 'm2', state: 'published' });
  };
  assert.throws(() => publish(job, { now: true, confirm: true }, run), /parcial/);
  calls.length = 0; containerError = true;
  publish(J.load(job.jobId), { now: true, confirm: true }, run);
  assert.ok(calls.some(c => c.includes('cli.mjs resume')) && calls.some(c => c.includes('cli.mjs retry')));
  assert.ok(!calls.some(c => c.includes('cli.mjs publish')), 'no vuelve a crear contenedor con publish');
  assert.strictEqual(J.load(job.jobId).stages.publish.status, 'done');
});

test('nextAction: plataformas pendientes y comando exacto (conserva --at); el fallo parcial lo imprime', async () => {
  const { publish, nextAction } = await import('../tools/studio/run.mjs');
  const { job, out } = mk('next-a'), calls = [], st = { igFails: true };
  assert.match(nextAction(job).command, /publish .* \(--at <ISO> \| --now\) --confirm/);
  const lines = []; const log = console.log; console.log = m => lines.push(String(m));
  try { assert.throws(() => publish(job, { at: '2026-12-05T10:00:00+01:00', confirm: true }, fake(out, calls, st)), /parcial/); } finally { console.log = log; }
  fs.writeFileSync(path.join(out, 'instagram-publication.json'), JSON.stringify({ containerId: '123', state: 'upload_failed' }));   // el fake no deja ledger
  const saved = J.load(job.jobId), na = nextAction(saved);
  assert.deepStrictEqual(na.pending, ['instagram']);
  assert.strictEqual(na.command, `node tools/studio/run.mjs publish ${job.jobId} --at 2026-12-05T10:00:00+01:00 --confirm`);
  assert.ok(lines.some(l => l.includes(na.command)), 'el mensaje de parcial incluye el comando');
  assert.match(na.warning, /contenedor 123.*mark-published .* --platform instagram/s, 'avisa de registrar la publicación manual antes de reintentar');
  // ficha sin pendientes (todo publicado) o en otro estado: sin comando
  st.igFails = false; publish(saved, { at: '2026-12-05T10:00:00+01:00', confirm: true }, fake(out, calls, st));
  assert.strictEqual(nextAction(J.load(job.jobId)).command, null);
});
