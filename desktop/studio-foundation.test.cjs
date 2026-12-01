'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const S = require('../tools/studio/studio.cjs');
const { VOICE_MATEO } = require('./channels.cjs');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'studio-'));

test('canales: id y alias heredado resuelven al mismo perfil', () => {
  assert.equal(S.channel('elcuerpoenclaro').id, 'el-cuerpo-en-claro');
  assert.equal(S.channel('el-cuerpo-en-claro').gates.visual.min, 85);
  assert.ok(VOICE_MATEO, 'la voz referenciada existe en channels.cjs');
  for (const f of fs.readdirSync(path.join(S.STUDIO, 'channels'))) { const c = JSON.parse(fs.readFileSync(path.join(S.STUDIO, 'channels', f), 'utf8')); assert.equal(f, c.id + '.json'); }
});

test('rúbricas suman 100', () => {
  const s = S.rubric('script', 1), v = S.rubric('visual', 1);
  assert.equal(s.criteria.reduce((a, c) => a + c.points, 0), 100);
  assert.equal([...v.objective, ...v.judged].reduce((a, c) => a + c.points, 0), 100);
});

test('layout: unión de plataformas y posiciones actuales del Short', () => {
  const l = S.layout('9:16', ['youtube', 'instagram', 'tiktok']);
  assert.deepEqual(l.covered, { top: 220, bottom: 480, left: 40, right: 160 });
  assert.equal(l.subtitles.bottom, 480); assert.equal(l.hook.top, 220);
  assert.deepEqual(l.figure, { top: 260, left: 160 });
  assert.ok(l.subjectBox.top >= l.covered.top && l.subjectBox.bottom <= 1920 - l.covered.bottom);
  const y = S.layout('9:16', ['youtube']); assert.ok(y.subtitles.bottom < l.subtitles.bottom, 'sólo YouTube tapa menos');
  const h = S.layout('16:9', ['youtube']); assert.deepEqual(h.figure, { top: 302, left: 1152 });
  assert.throws(() => S.layout('1:1', ['youtube']));
});

test('lock: excluye, libera y recupera un lock vencido y huérfano', () => {
  const f = path.join(tmp(), 'job.json'), release = S.lock(f);
  assert.throws(() => S.lock(f), /Bloqueado/);
  release(); S.lock(f)();
  fs.writeFileSync(f + '.lock', JSON.stringify({ pid: 999999, host: os.hostname(), at: Date.now() - 3600_000, ttlMs: 1000 }));
  const r2 = S.lock(f); assert.equal(JSON.parse(fs.readFileSync(f + '.lock', 'utf8')).pid, process.pid); r2();
  fs.writeFileSync(f + '.lock', JSON.stringify({ pid: process.pid, host: os.hostname(), at: Date.now(), ttlMs: 60000 }));
  assert.throws(() => S.lock(f), /Bloqueado/, 'un lock vivo y vigente no se roba');
});

test('presupuesto de voz por canal y día, contando alias', () => {
  const ledger = path.join(tmp(), 'COST_LEDGER.jsonl'), now = new Date('2026-12-01T10:00:00Z');
  fs.writeFileSync(ledger, [
    { ts: '2026-12-01T08:00:00Z', canal: 'el-cuerpo-en-claro', proveedor: 'elevenlabs', caracteres: 3000 },
    { ts: '2026-12-01T09:00:00Z', canal: 'elcuerpoenclaro', proveedor: 'elevenlabs', caracteres: 500 },
    { ts: '2026-11-30T09:00:00Z', canal: 'el-cuerpo-en-claro', proveedor: 'elevenlabs', caracteres: 9000 },
    { ts: '2026-12-01T09:00:00Z', canal: 'asiescomofunciona3d', proveedor: 'elevenlabs', caracteres: 9000 },
  ].map(e => JSON.stringify(e)).join('\n') + '\nno-json\n');
  assert.equal(S.voiceCharsToday('el-cuerpo-en-claro', ledger, now), 3500);
  assert.deepEqual(S.assertVoiceBudget('el-cuerpo-en-claro', 400, { ledger, now }), { used: 3500, max: 4000 });
  assert.throws(() => S.assertVoiceBudget('el-cuerpo-en-claro', 600, { ledger, now }), /Presupuesto/);
});
