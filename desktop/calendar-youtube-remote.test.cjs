'use strict';
// Programación remota de YouTube (subida privada con publishAt). Todo con dobles: ninguna llamada real a APIs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const c = require('./calendar.cjs');
const channels = require('./channels.cjs');

const NOW = Date.UTC(2026, 11, 1, 9, 0);
const H = 3600e3;
const iso = (t) => new Date(t).toISOString();

function fakePublisher({ failUploads = 0 } = {}) {
  const calls = { schedule: [], reschedule: [], unschedule: [], prepare: [] };
  let fails = failUploads;
  return {
    calls,
    isBusy: () => false,
    async scheduleYoutube(video, publishAt) { calls.schedule.push([video, publishAt]); if (fails > 0) { fails--; return { ok: false, message: 'HTTP 503' }; } return { ok: true, videoId: 'yt-1', publishAt, channel: 'elcuerpoenclaro' }; },
    async rescheduleYoutube(video, publishAt) { calls.reschedule.push([video, publishAt]); return { ok: true, publishAt }; },
    async unscheduleYoutube(video) { calls.unschedule.push(video); return { ok: true, publishAt: null }; },
    async prepare(video, platforms, privacy) { calls.prepare.push([video, platforms, privacy]); return { token: 't' }; },
    async publish() { return calls.prepare.at(-1)[1].map((p) => ({ platform: p, ok: true })); },
  };
}
function setup(opts) {
  let now = NOW;
  const db = new DatabaseSync(':memory:');
  const cal = c.calendar(db, 'elcuerpoenclaro');
  const pub = fakePublisher(opts);
  const s = c.scheduler({ cal, publisher: pub, now: () => now, delayHours: 24 });
  return { cal, pub, s, advance: (ms) => { now += ms; }, now: () => now };
}

test('subida con publishAt: YouTube público se sube privado programado y queda en el calendario', async () => {
  const { cal, pub, s } = setup();
  const it = cal.create({ video: 'v-1', platforms: ['youtube'], privacy: 'public', at: iso(NOW + 2 * H), confirmed: true }, NOW);
  const r = await s.uploadYoutube(it.id);
  assert.equal(r.state, 'scheduled');
  assert.deepEqual(pub.calls.schedule, [['v-1', iso(NOW + 2 * H)]]);
  const got = cal.get(it.id);
  assert.equal(got.state, 'pending');
  assert.equal(got.remote.videoId, 'yt-1');
  assert.equal(got.remote.publishAt, iso(NOW + 2 * H));
});

test('con Instagram público, publishAt respeta el retraso de YouTube y la hora llega sin la app: sólo publica Instagram', async () => {
  const { cal, pub, s, advance } = setup();
  const it = cal.create({ video: 'v-2', platforms: ['youtube', 'instagram'], privacy: 'public', at: iso(NOW + 2 * H), confirmed: true }, NOW);
  await s.tick();
  assert.equal(pub.calls.schedule[0][1], iso(NOW + 26 * H));
  advance(2 * H + 1000);
  await s.tick();
  assert.deepEqual(pub.calls.prepare, [['v-2', ['instagram'], 'public']], 'YouTube no se vuelve a subir');
  assert.equal(cal.get(it.id).state, 'published');
});

test('menos de 15 min o visibilidad no pública: no hay subida remota (flujo actual)', async () => {
  const { cal, pub, s } = setup();
  const a = cal.create({ video: 'v-3', platforms: ['youtube'], privacy: 'public', at: iso(NOW + 10 * 60e3), confirmed: true }, NOW);
  const b = cal.create({ video: 'v-4', platforms: ['youtube'], privacy: 'unlisted', at: iso(NOW + 2 * H), confirmed: true }, NOW);
  await s.uploadYoutube(a.id); await s.uploadYoutube(b.id); await s.tick();
  assert.equal(pub.calls.schedule.length, 0);
  assert.equal(c.remoteEligible({ platforms: ['youtube'], privacy: 'public', at: iso(NOW + 15 * 60e3) }, NOW, 0), true);
});

test('idempotencia: varios ticks y llamadas no suben dos veces; al llegar la hora se marca publicada sin publicar', async () => {
  const { cal, pub, s, advance } = setup();
  const it = cal.create({ video: 'v-5', platforms: ['youtube'], privacy: 'public', at: iso(NOW + 2 * H), confirmed: true }, NOW);
  await Promise.all([s.uploadYoutube(it.id), s.uploadYoutube(it.id)]);
  await s.tick(); await s.tick(); await s.uploadYoutube(it.id);
  assert.equal(pub.calls.schedule.length, 1);
  advance(3 * H);
  await s.tick();
  assert.equal(cal.get(it.id).state, 'published');
  assert.equal(pub.calls.prepare.length, 0);
});

test('fallo y reintento: queda pendiente con el error y se reintenta pasados 5 min', async () => {
  const { cal, pub, s, advance } = setup({ failUploads: 1 });
  const it = cal.create({ video: 'v-6', platforms: ['youtube'], privacy: 'public', at: iso(NOW + 2 * H), confirmed: true }, NOW);
  await s.tick();
  let got = cal.get(it.id);
  assert.equal(got.state, 'pending');
  assert.equal(got.remote.state, 'failed');
  assert.match(got.remote.error, /503/);
  await s.tick();
  assert.equal(pub.calls.schedule.length, 1, 'no reintenta antes de 5 min');
  advance(5 * 60e3);
  await s.tick();
  got = cal.get(it.id);
  assert.equal(got.remote.state, 'scheduled');
  assert.equal(got.remote.attempts, 2);
});

test('reprogramación: cambia publishAt en YouTube sin volver a subir; exige ≥ 15 min', async () => {
  const { cal, pub, s } = setup();
  const it = cal.create({ video: 'v-7', platforms: ['youtube'], privacy: 'public', at: iso(NOW + 2 * H), confirmed: true }, NOW);
  await s.uploadYoutube(it.id);
  await s.update(it.id, { at: iso(NOW + 5 * H), confirmed: true });
  assert.deepEqual(pub.calls.reschedule, [['v-7', iso(NOW + 5 * H)]]);
  assert.equal(cal.get(it.id).remote.publishAt, iso(NOW + 5 * H));
  assert.equal(cal.get(it.id).at, iso(NOW + 5 * H));
  await assert.rejects(s.update(it.id, { at: iso(NOW + 5 * 60e3), confirmed: true }), /15 min/);
  assert.equal(pub.calls.schedule.length, 1);
});

test('cancelación: el vídeo pasa a privado sin fecha (nunca se borra) y la programación queda cancelada', async () => {
  const { cal, pub, s } = setup();
  const it = cal.create({ video: 'v-8', platforms: ['youtube'], privacy: 'public', at: iso(NOW + 2 * H), confirmed: true }, NOW);
  await s.uploadYoutube(it.id);
  await s.cancel(it.id);
  assert.deepEqual(pub.calls.unschedule, ['v-8']);
  const got = cal.get(it.id);
  assert.equal(got.state, 'cancelled');
  assert.equal(got.remote.state, 'unscheduled');
  assert.equal(got.remote.videoId, 'yt-1');
  // Si YouTube no confirma, no se cancela localmente.
  const b = cal.create({ video: 'v-9', platforms: ['youtube'], privacy: 'public', at: iso(NOW + 2 * H), confirmed: true }, NOW);
  await s.uploadYoutube(b.id);
  pub.unscheduleYoutube = async () => ({ ok: false, message: 'HTTP 500' });
  await assert.rejects(s.cancel(b.id), /no se cancela/);
  assert.equal(cal.get(b.id).state, 'pending');
});

// Publisher real con ejecución simulada: canal correcto, args de tools/social y respeto del ledger.
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-remote-'));
  fs.mkdirSync(path.join(root, 'editorial'), { recursive: true });
  fs.writeFileSync(path.join(root, 'editorial', 'channel.json'), JSON.stringify({ series: { name: 'Serie' } }));
  const id = 'video-remote-1';
  const dir = path.join(root, 'out', id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'video.mp4'), 'x');
  fs.writeFileSync(path.join(dir, 'publication.json'), JSON.stringify({ schemaVersion: 1, youtube: { title: 'T', description: 'D', tags: [], privacy: 'public', madeForKids: false } }));
  return { root, id, dir };
}

test('publisher.scheduleYoutube usa el canal del vídeo, escribe publishAt privado y no sube si ya hay ledger', async () => {
  const { root, id, dir } = fixture();
  const calls = [];
  const execute = async (_bin, args, opts) => {
    calls.push({ args, env: opts.env });
    const ledger = path.join(dir, 'youtube-publication.json');
    if (args.some((a) => a.endsWith('publish.ts'))) {
      const y = JSON.parse(fs.readFileSync(path.join(dir, 'publication.json'), 'utf8')).youtube;
      fs.writeFileSync(ledger, JSON.stringify({ state: 'uploaded', id: 'yt-9', channelId: 'ch', status: { privacyStatus: y.privacy, publishAt: y.publishAt } }));
    } else if (args.some((a) => a.endsWith('schedule.ts'))) {
      const at = args.find((a) => a.startsWith('--at=')).slice(5);
      const e = JSON.parse(fs.readFileSync(ledger, 'utf8')); e.status.publishAt = at; fs.writeFileSync(ledger, JSON.stringify(e));
    } else if (args.some((a) => a.endsWith('visibility.ts'))) {
      const e = JSON.parse(fs.readFileSync(ledger, 'utf8')); e.status = { privacyStatus: 'private' }; fs.writeFileSync(ledger, JSON.stringify(e));
    }
  };
  const identity = async (p, ch) => ({ id: 'acct-' + ch, name: ch });
  const pub = require('./publisher.cjs').publisher(root, identity, execute, () => 'asiescomofunciona3d');
  const at = new Date(Date.now() + 2 * H).toISOString();
  const r = await pub.scheduleYoutube(id, at);
  assert.equal(r.ok, true);
  assert.equal(r.videoId, 'yt-9');
  assert.equal(r.publishAt, at);
  assert.equal(r.channel, 'asiescomofunciona3d');
  const y = JSON.parse(fs.readFileSync(path.join(dir, 'publication.json'), 'utf8')).youtube;
  assert.equal(y.privacy, 'private');
  assert.equal(y.publishAt, at);
  assert.equal(calls[0].env.SHORTS_CHANNEL, 'asiescomofunciona3d');
  assert.deepEqual(calls[0].env, { ...calls[0].env, ...channels.socialEnv(root, 'asiescomofunciona3d', 'youtube') });
  assert.ok(calls[0].args.includes('--confirm'));
  // Idempotente: con ledger existente adopta el vídeo y no vuelve a ejecutar publish.ts.
  const again = await pub.scheduleYoutube(id, at);
  assert.equal(again.adopted, true);
  assert.equal(calls.filter((x) => x.args.some((a) => a.endsWith('publish.ts'))).length, 1);
  // Reprogramar y cancelar usan schedule.ts / visibility.ts private (nunca borrado).
  const at2 = new Date(Date.now() + 4 * H).toISOString();
  const m = await pub.rescheduleYoutube(id, at2);
  assert.equal(m.publishAt, at2);
  assert.ok(calls.at(-1).args.includes('--at=' + at2));
  const u = await pub.unscheduleYoutube(id);
  assert.equal(u.ok, true);
  assert.equal(u.publishAt, null);
  assert.deepEqual(calls.at(-1).args.slice(-2), ['private', '--confirm']);
  assert.throws(() => require('./publisher.cjs').args(root, 'instagram', 'schedule', dir), /inválida/);
  fs.rmSync(root, { recursive: true, force: true });
});
