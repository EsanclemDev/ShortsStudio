'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const channels = require('./channels.cjs');

const NEW = 'asiescomofunciona3d';
function tmpRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'channels-'));
  fs.mkdirSync(path.join(root, 'editorial'), { recursive: true });
  fs.mkdirSync(path.join(root, 'out'), { recursive: true });
  fs.writeFileSync(path.join(root, 'editorial', 'channel.json'), JSON.stringify({ series: { name: 'El cuerpo en claro' }, other: 1 }));
  return root;
}

test('migración: siembra el canal por defecto desde editorial/channel.json y el canal nuevo sin tocar datos', () => {
  const root = tmpRoot();
  const before = fs.readFileSync(path.join(root, 'editorial', 'channel.json'), 'utf8');
  const list = channels.list(root);
  assert.deepEqual(list.map((c) => c.id), [channels.DEFAULT_ID, NEW]);
  const def = channels.get(root, channels.DEFAULT_ID);
  assert.equal(def.name, 'El cuerpo en claro');
  assert.deepEqual(def.series, { name: 'El cuerpo en claro' });
  assert.equal(def.voice.id, 'gpMzl7dbkfC9dIxAqQZT');
  assert.equal(def.style, 'cartoon3d');
  const n = channels.get(root, NEW);
  assert.equal(n.voice.id, def.voice.id, 'misma voz de Mateo');
  assert.equal(n.style, 'mechanism3d');
  assert.deepEqual(n.formats, ['short', 'long']);
  assert.equal(n.series, null);
  assert.equal(channels.active(root), channels.DEFAULT_ID);
  assert.ok(fs.existsSync(channels.file(root)));
  assert.equal(fs.readFileSync(path.join(root, 'editorial', 'channel.json'), 'utf8'), before, 'editorial/channel.json intacto');
});

test('compatibilidad: dato sin channelId = canal por defecto; editorial/channel.json sigue mandando en la serie', () => {
  const root = tmpRoot();
  assert.equal(channels.resolve(root, undefined).id, channels.DEFAULT_ID);
  assert.equal(channels.resolve(root, 'desconocido').id, channels.DEFAULT_ID);
  assert.ok(channels.belongs(undefined, channels.DEFAULT_ID));
  assert.ok(!channels.belongs(undefined, NEW));
  assert.equal(channels.videoChannel(root, 'gym-squat-demo'), channels.DEFAULT_ID, 'producciones históricas a mano');
  fs.writeFileSync(path.join(root, 'editorial', 'channel.json'), JSON.stringify({ series: { name: 'Otra serie' } }));
  assert.equal(channels.get(root, channels.DEFAULT_ID).series.name, 'Otra serie');
  const saved = channels.save(root, { ...channels.get(root, channels.DEFAULT_ID), series: { name: 'Serie nueva' } });
  assert.equal(saved.series.name, 'Serie nueva');
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'editorial', 'channel.json'), 'utf8')).series.name, 'Serie nueva');
});

test('perfiles: validación, creación y canal activo', () => {
  const root = tmpRoot();
  assert.throws(() => channels.save(root, { id: 'X Y', name: 'a' }), /Id de canal/);
  assert.throws(() => channels.save(root, { ...channels.get(root, NEW), formats: ['vertical'] }), /Formatos/);
  assert.throws(() => channels.save(root, { ...channels.get(root, NEW), colors: { primary: 'red' } }), /Color/);
  const p = channels.save(root, { id: 'tercero', name: 'Tercero', niche: 'Cocina', voice: { id: 'v1', model: 'm1' }, style: 'auto', formats: ['short'], language: 'es', researchProviders: ['europepmc', ''] });
  assert.deepEqual(p.researchProviders, ['europepmc']);
  assert.equal(channels.list(root).length, 3);
  channels.setActive(root, 'tercero');
  assert.equal(channels.active(root), 'tercero');
  assert.throws(() => channels.setActive(root, 'nope'), /inexistente/);
});

test('credenciales: el canal por defecto usa la ruta histórica; el nuevo nunca cae en ella', () => {
  const root = tmpRoot();
  const legacy = path.join(root, '.secrets', 'social', 'youtube');
  assert.equal(channels.socialDir(root, channels.DEFAULT_ID, 'youtube'), legacy);
  assert.equal(channels.socialDir(root, undefined, 'tiktok'), path.join(root, '.secrets', 'social', 'tiktok'));
  assert.equal(channels.socialDir(root, NEW, 'youtube'), path.join(root, '.secrets', 'social', NEW, 'youtube'));
  const own = path.join(root, '.secrets', 'social', channels.DEFAULT_ID, 'youtube');
  fs.mkdirSync(own, { recursive: true });
  assert.equal(channels.socialDir(root, channels.DEFAULT_ID, 'youtube'), own, 'carpeta por canal si existe');
  assert.throws(() => channels.socialDir(root, NEW, 'facebook'), /Plataforma/);
  assert.throws(() => channels.socialDir(root, '../x', 'youtube'), /Canal inválido/);
  // client.json (app OAuth) se reutiliza del canal por defecto si el canal no tiene uno propio
  const exists = (p) => p === path.join(legacy, 'client.json') || p === legacy;
  assert.equal(channels.clientDir(root, NEW, 'youtube', exists), legacy);
  const env = channels.socialEnv(root, NEW, 'youtube', exists);
  assert.equal(env.SHORTS_SOCIAL_DIR, path.join(root, '.secrets', 'social', NEW, 'youtube'));
  assert.equal(env.SHORTS_CHANNEL, NEW);
});

test('defaults del pipeline: voz, modelo y estilo salen del perfil; lo explícito gana; no se mezcla canal y proyecto', () => {
  const root = tmpRoot();
  const a = channels.withDefaults(root, { seconds: 30, topic: 'Cómo funciona un microondas', channel: NEW }).config;
  assert.equal(a.channel, NEW);
  assert.equal(a.voice, 'gpMzl7dbkfC9dIxAqQZT');
  assert.equal(a.model, 'eleven_v4');
  assert.equal(a.style, 'mechanism3d');
  const b = channels.withDefaults(root, { seconds: 30, voice: 'otra', style: 'auto' }).config;
  assert.equal(b.channel, channels.DEFAULT_ID, 'sin channel = canal activo (por defecto)');
  assert.equal(b.voice, 'otra');
  assert.equal(b.style, 'auto');
  assert.equal(channels.withDefaults(root, { seconds: 30 }, NEW).config.channel, NEW, 'el proyecto fija el canal');
  assert.throws(() => channels.withDefaults(root, { channel: NEW }, channels.DEFAULT_ID), /otro canal/);
  assert.throws(() => channels.withDefaults(root, { channel: 'nope' }), /inexistente/);
  const d = channels.pipelineDefaults(channels.get(root, channels.DEFAULT_ID));
  assert.deepEqual([d.voice, d.style, d.series.name], ['gpMzl7dbkfC9dIxAqQZT', 'cartoon3d', 'El cuerpo en claro']);
});

test('serie por canal: el canal nuevo no hereda la serie del canal por defecto', () => {
  const root = tmpRoot();
  const fd = require('./figure-direction.cjs');
  const { store } = require('./store.cjs');
  const db = store(path.join(root, '.secrets', 'desktop', 'studio.sqlite'), { channel: () => NEW });
  for (const c of channels.list(root)) db.ensureBrand(c.id, c.name, c.language, c.niche);
  const proj = db.ideas.convert(db.ideas.save({ title: 'Cómo funciona una air fryer', category: 'Cómo funciona', notes: '', priority: 3 }));
  db.close();
  const folder = path.join(root, 'out', 'desktop-' + proj + '-00000000-0000-4000-8000-000000000000');
  const v = { scenes: [{ id: 'a', start: 0, end: 2, entities: [] }] };
  fd.series(v, {}, { outDir: path.join(root, 'out'), folder });
  assert.equal(v.seriesHeader, undefined);
  const w = { scenes: [{ id: 'a', start: 0, end: 2, entities: [] }] };
  fd.series(w, {}, { outDir: path.join(root, 'out'), folder: path.join(root, 'out', 'desktop-' + '1'.repeat(8) + '-1111-4111-8111-111111111111-' + '2'.repeat(8) + '-2222-4222-8222-222222222222') });
  assert.equal(w.seriesHeader?.name, 'El cuerpo en claro');
});
