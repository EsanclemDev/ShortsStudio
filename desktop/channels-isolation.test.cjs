'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const channels = require('./channels.cjs');

const NEW = 'asiescomofunciona3d', DEF = channels.DEFAULT_ID;
function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'channels-iso-'));
  fs.mkdirSync(path.join(root, 'editorial'), { recursive: true });
  fs.writeFileSync(path.join(root, 'editorial', 'channel.json'), JSON.stringify({ series: { name: 'El cuerpo en claro' } }));
  let active = DEF;
  const { store } = require('./store.cjs');
  const db = store(path.join(root, '.secrets', 'desktop', 'studio.sqlite'), { channel: () => active });
  for (const c of channels.list(root)) db.ensureBrand(c.id, c.name, c.language, c.niche);
  const video = (project) => { const id = 'desktop-' + project + '-' + '9'.repeat(8) + '-9999-4999-8999-999999999999'; fs.mkdirSync(path.join(root, 'out', id), { recursive: true }); fs.writeFileSync(path.join(root, 'out', id, 'video.mp4'), 'x'); return id; };
  return { root, db, video, setActive: (c) => { active = c; } };
}

test('proyectos e ideas: cada proyecto guarda su canal y las listas se filtran por canal activo', () => {
  const { root, db, setActive } = setup();
  const pa = db.ideas.convert(db.ideas.save({ title: 'Por qué te dan agujetas', category: 'Salud y cuerpo', notes: '', priority: 3 }));
  setActive(NEW);
  const pb = db.ideas.convert(db.ideas.save({ title: 'Cómo calienta un microondas', category: 'Cómo funciona', notes: '', priority: 3 }));
  assert.deepEqual(db.ideas.list().projects.map((p) => p.id), [pb]);
  assert.equal(db.brand().id, NEW);
  setActive(DEF);
  assert.deepEqual(db.ideas.list().projects.map((p) => p.id), [pa]);
  assert.deepEqual(db.ideas.list(NEW).projects.map((p) => p.id), [pb], 'list(canal) explícito para jobs headless');
  // un proyecto creado con brand explícito pertenece a ese canal aunque el activo sea otro
  const pc = db.ideas.convert(db.ideas.save({ title: 'Cómo funciona una tostadora', category: 'Cómo funciona', notes: '', priority: 3, brand: NEW }));
  assert.equal(channels.projectChannel(root, pa), DEF);
  assert.equal(channels.projectChannel(root, pb), NEW);
  assert.equal(channels.projectChannel(root, pc), NEW);
  assert.equal(channels.projectChannel(root, '0'.repeat(8) + '-0000-4000-8000-000000000000'), DEF, 'desconocido = por defecto');
  db.close();
});

test('publicación: un vídeo nunca usa las credenciales de otro canal', async () => {
  const { root, db, video, setActive } = setup();
  const pa = db.ideas.convert(db.ideas.save({ title: 'Respirar mejor', category: 'Salud', notes: '', priority: 3 }));
  setActive(NEW);
  const pb = db.ideas.convert(db.ideas.save({ title: 'Cómo funciona la nevera', category: 'Cómo funciona', notes: '', priority: 3 }));
  db.close();
  const va = video(pa), vb = video(pb);
  const asked = [];
  // Sólo el canal por defecto tiene cuenta de TikTok conectada.
  const identity = async (p, ch) => { asked.push([p, ch]); return ch === DEF ? { id: 'acct-def', name: 'Cuerpo' } : null; };
  const calls = [];
  const execute = async (_bin, args, opts) => { calls.push(opts.env); };
  const pub = require('./publisher.cjs').publisher(root, identity, execute);
  await assert.rejects(pub.prepare(vb, ['tiktok'], 'private'), /Cuenta no conectada en el canal asiescomofunciona3d: tiktok/);
  assert.deepEqual(asked.at(-1), ['tiktok', NEW], 'consulta la cuenta del canal del vídeo, no la del canal activo');
  const plan = await pub.prepare(va, ['tiktok'], 'private');
  assert.equal(plan.channel, DEF);
  const results = await pub.publish(plan.token);
  assert.equal(results[0].ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].SHORTS_CHANNEL, DEF);
  assert.equal(calls[0].SHORTS_SOCIAL_DIR, path.join(root, '.secrets', 'social', 'tiktok'), 'ruta histórica del canal por defecto');
});

test('publicación del canal nuevo: usa su carpeta propia', async () => {
  const { root, db, video, setActive } = setup();
  setActive(NEW);
  const pb = db.ideas.convert(db.ideas.save({ title: 'Cómo funciona un lavavajillas', category: 'Cómo funciona', notes: '', priority: 3 }));
  db.close();
  const vb = video(pb);
  const calls = [];
  const pub = require('./publisher.cjs').publisher(root, async (p, ch) => (ch === NEW ? { id: 'acct-new', name: 'Así es' } : { id: 'acct-def', name: 'Cuerpo' }), async (_b, _a, o) => { calls.push(o.env); });
  const plan = await pub.prepare(vb, ['tiktok'], 'private');
  assert.deepEqual(plan.accounts.map((a) => a.id), ['acct-new']);
  await pub.publish(plan.token);
  assert.equal(calls[0].SHORTS_SOCIAL_DIR, path.join(root, '.secrets', 'social', NEW, 'tiktok'));
});

test('calendario y monetización se separan por canal', () => {
  const { db, setActive } = setup();
  db.close();
  const { DatabaseSync } = require('node:sqlite');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'channels-cal-'));
  const raw = new DatabaseSync(path.join(root, 's.sqlite'));
  let active = DEF;
  const money = require('./monetization.cjs').monetization(raw, () => active);
  money.add({ platform: 'youtube', month: '2026-10', amount: 3, concept: Object.keys(require('./monetization.cjs').CONCEPT_LABELS ?? { adsense: 1 })[0] ?? 'adsense', note: '' });
  assert.equal(money.list().length, 1);
  active = NEW;
  assert.equal(money.list().length, 0);
  const cal = require('./calendar.cjs').calendar(raw, () => active);
  assert.equal(cal.list().length, 0);
  raw.close();
  void setActive;
});

test('aprendizaje segmentado: eventos sin channelId cuentan para el canal por defecto', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'channels-learn-'));
  const al = require('./autonomy-learning.cjs');
  const dir = path.join(root, '.secrets', 'desktop', 'autonomy-learning');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, '1000-' + 'a'.repeat(8) + '-aaaa-4aaa-8aaa-aaaaaaaaaaaa.json'), JSON.stringify({ type: 'visual', strategy: 'targeted', accepted: true, reason: 'ok' }));
  await al.record(root, { type: 'visual', strategy: 'targeted', accepted: false, reason: 'x', channelId: NEW });
  assert.equal((await al.profile(root)).count, 2, 'sin filtro: todo (compatibilidad)');
  assert.equal((await al.profile(root, { channel: DEF })).count, 1);
  assert.equal((await al.profile(root, { channel: NEW })).count, 1);
  const tl = require('./technical-learning.cjs');
  const rec = await tl.record(root, 'gym-demo', { status: 'checked', issues: [{ code: 'BLACK_INTERVAL' }] });
  assert.equal(rec.channelId, DEF);
  assert.equal((await tl.profile(root, { channel: NEW })).checked, 0);
  assert.equal((await tl.profile(root, { channel: DEF })).incidents.BLACK_INTERVAL, 1);
  const dl = require('./director-learning.cjs');
  await dl.record(root, { kind: 'parsing', error: 'e1' });
  await dl.record(root, { kind: 'parsing', error: 'e2', channelId: NEW });
  assert.equal((await dl.profile(root, { channel: NEW })).events.length, 1);
  assert.equal((await dl.profile(root)).events.length, 2);
  const live = require('./live-analytics.cjs');
  const rows = [{ id: '1', local: 'desktop-x' }, { id: '2' }];
  assert.deepEqual(live.byChannel(rows, NEW, () => NEW, DEF).map((r) => r.id), ['1']);
  assert.deepEqual(live.byChannel(rows, DEF, () => NEW, DEF).map((r) => r.id), ['2']);
  const tp = require('./topic-potential.cjs');
  assert.deepEqual(tp.rank([{ title: 'a', brand: DEF }, { title: 'b', brand: NEW }, { title: 'c' }], { channel: DEF }).map((x) => x.title).sort(), ['a', 'c']);
});

test('channels-ipc: conectar abre sólo la URL OAuth esperada y desconectar renombra sin borrar', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'channels-ipc-'));
  const ipc = require('./channels-ipc.cjs');
  assert.equal(ipc.authUrl('Open this URL in your browser:\nhttps://accounts.google.com/o/oauth2/v2/auth?x=1', 'youtube'), 'https://accounts.google.com/o/oauth2/v2/auth?x=1');
  assert.equal(ipc.authUrl('https://evil.example.com/a', 'youtube'), null);
  const { EventEmitter } = require('node:events');
  const opened = [], envs = [];
  const spawn = (_bin, _args, opts) => { envs.push(opts.env); const c = new EventEmitter(); c.stdout = new EventEmitter(); c.stderr = new EventEmitter(); c.kill = () => {}; setImmediate(() => { c.stdout.emit('data', 'Open in browser:\nhttps://www.tiktok.com/v2/auth/authorize/?a=1\n'); c.emit('exit', 0); }); return c; };
  const db = { ensureBrand() {}, saveBrand() {} };
  const api = ipc.create({ root, channels, db, identity: async (p, ch) => ({ id: ch + '-' + p, name: ch }), accounts: async () => [], spawn, openExternal: (u) => opened.push(u) });
  const r = await api.connect(NEW, 'tiktok');
  assert.equal(r.account.id, NEW + '-tiktok');
  assert.deepEqual(opened, ['https://www.tiktok.com/v2/auth/authorize/?a=1']);
  assert.equal(envs[0].SHORTS_SOCIAL_DIR, path.join(root, '.secrets', 'social', NEW, 'tiktok'));
  await assert.rejects(api.connect(NEW, 'instagram'), /token de Meta/);
  const dir = channels.socialDir(root, NEW, 'tiktok');
  fs.writeFileSync(path.join(dir, 'marker'), '1');
  assert.throws(() => api.disconnect(NEW, 'tiktok'), /confirmación/);
  const d = api.disconnect(NEW, 'tiktok', true);
  assert.ok(!fs.existsSync(dir));
  assert.ok(fs.existsSync(path.join(root, d.moved, 'marker')), 'credenciales conservadas en la carpeta renombrada');
  // el canal por defecto no se ve afectado
  assert.ok(!fs.existsSync(path.join(root, '.secrets', 'social', 'tiktok.disconnected')));
});
