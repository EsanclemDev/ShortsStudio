'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-mark-'));
process.env.STUDIO_JOBS_DIR = path.join(tmp, 'jobs');
const J = require('../tools/studio/job.cjs');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

test('mark-published: añade Instagram manual sin tocar ledgers, valida URL, no sobrescribe y deja la ficha en published', async () => {
  const t0 = Date.now();
  const { markPublished, publish } = await import('../tools/studio/run.mjs');
  const out = path.join(tmp, 'out'); fs.mkdirSync(out);
  const w = (f, d) => fs.writeFileSync(path.join(out, f), JSON.stringify(d));
  w('youtube-publication.json', { id: 'yt', url: 'u', status: { privacyStatus: 'public' } });
  w('tiktok-publication.json', { status: { status: 'PUBLISH_COMPLETE' } });
  w('instagram-publication.json', { containerId: '1', state: 'upload_failed' });
  const igLedger = fs.readFileSync(path.join(out, 'instagram-publication.json'), 'utf8');
  const job = J.create({ channel: 'el-cuerpo-en-claro', slug: 'mark-a', outDir: out, script: 's' });
  job.state = 'seo'; J.stage(job, 'seo', { status: 'done' });

  assert.throws(() => markPublished(job, { platform: 'instagram', url: 'http://www.instagram.com/reel/x' }), /https/);
  assert.throws(() => markPublished(job, { platform: 'instagram', url: 'https://evil.com/reel/x' }), /https/);
  assert.throws(() => markPublished(job, { platform: 'instagram', url: 'nope' }), /URL/);
  assert.throws(() => markPublished(job, { platform: 'facebook', url: 'https://instagram.com/x' }), /Plataforma/);
  assert.throws(() => markPublished(job, { platform: 'youtube', url: 'https://youtu.be/x' }), /no se sobrescribe/);

  markPublished(job, { platform: 'instagram', url: 'https://www.instagram.com/reel/DgcaTodtc2l/', id: '18235897696330759' });
  const saved = J.load(job.jobId);
  assert.strictEqual(saved.state, 'published');
  assert.strictEqual(saved.publications.instagram.url, 'https://www.instagram.com/reel/DgcaTodtc2l/');
  assert.strictEqual(saved.publications.youtube.state, 'published');
  assert.strictEqual(fs.readFileSync(path.join(out, 'instagram-publication.json'), 'utf8'), igLedger, 'ledger intacto');
  assert.throws(() => markPublished(saved, { platform: 'instagram', url: 'https://instagram.com/reel/otro' }), /no se sobrescribe/);
  assert.throws(() => publish(saved, { now: true, confirm: true }, () => { throw Error('no debe ejecutar nada'); }), /Ya publicada/);
  assert.ok(Date.now() - t0 < 5000, 'tiempo ' + (Date.now() - t0) + ' ms');
});

test('direction: reconstruye props si la huella del guion guardada junto a ellas difiere; sin meta no rehace', async () => {
  const t0 = Date.now();
  const { advance } = await import('../tools/studio/run.mjs');
  const studio = require('../tools/studio/studio.cjs'), { VOICE_MATEO } = require('./channels.cjs');
  const slug = 'zz-dir-meta-' + process.pid, out = path.join(tmp, 'dir');
  const audio = path.join(studio.ROOT, 'public/audio/claude-studio', slug), sf = path.join(audio, 'script.json');
  fs.mkdirSync(out); fs.mkdirSync(audio, { recursive: true });
  fs.writeFileSync(path.join(out, 'props.json'), '{}'); fs.writeFileSync(path.join(audio, 'voice.mp3'), 'v');
  const body = JSON.stringify({ beats: [{ text: 'dos' }] });
  fs.writeFileSync(sf, body);
  fs.writeFileSync(path.join(audio, 'voice.json'), JSON.stringify({ hash: sha('dos' + studio.channel('el-cuerpo-en-claro').voice.model + VOICE_MATEO) }));
  let builds = 0; const run = (c, a) => { if (/build\.mjs/.test(a[0])) builds++; return { stdout: '' }; };
  let n = 0;
  const go = () => { const j = J.create({ channel: 'el-cuerpo-en-claro', slug: slug + (++n), outDir: out, script: path.relative(studio.ROOT, sf) }); j.slug = slug; j.state = 'direction'; j.stages.voice = { status: 'done' }; return j; };
  try {
    await advance(go(), { by: 't', dry: true, run }); assert.strictEqual(builds, 0, 'sin meta: no rehace');
    fs.writeFileSync(path.join(out, 'props.meta.json'), JSON.stringify({ scriptHash: sha(body) }));
    await advance(go(), { by: 't', dry: true, run }); assert.strictEqual(builds, 0, 'misma huella');
    fs.writeFileSync(path.join(out, 'props.meta.json'), JSON.stringify({ scriptHash: sha('viejo') }));
    await advance(go(), { by: 't', dry: true, run }); assert.strictEqual(builds, 1, 'huella distinta: rehace');
  } finally { fs.rmSync(audio, { recursive: true, force: true }); }
  assert.ok(Date.now() - t0 < 5000, 'tiempo ' + (Date.now() - t0) + ' ms');
});
