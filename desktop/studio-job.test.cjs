'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
process.env.STUDIO_JOBS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-jobs-'));
const J = require('../tools/studio/job.cjs');

test('transiciones: adelante de una en una, retrocesos de corrección y bloqueo', () => {
  assert.ok(J.allowed('idea', 'research'));
  assert.ok(!J.allowed('idea', 'voice'));
  assert.ok(J.allowed('visual_qa', 'direction'));
  assert.ok(!J.allowed('seo', 'script'));
  assert.ok(J.allowed('render', 'blocked'));
  assert.ok(!J.allowed('measured', 'blocked'));
});

test('create/save/transition guardan historial y rechazan duplicados', () => {
  const job = J.create({ channel: 'el-cuerpo-en-claro', slug: 'prueba-x', outDir: 'o', script: 's', date: new Date('2026-11-30T10:00:00Z') });
  assert.strictEqual(job.jobId, 'cuerpo-20261130-prueba-x');
  assert.throws(() => J.create({ channel: 'el-cuerpo-en-claro', slug: 'prueba-x', outDir: 'o', script: 's', date: new Date('2026-11-30T10:00:00Z') }));
  assert.throws(() => J.transition(job, 'render'));
  J.transition(job, 'research'); J.stage(job, 'research', { status: 'done' }); J.save(job);
  const back = J.load(job.jobId);
  assert.strictEqual(back.state, 'research');
  assert.strictEqual(back.history.length, 2);
  assert.ok(fs.readdirSync(path.join(J.JOBS, job.jobId, 'history')).length >= 1);
  assert.throws(() => J.create({ channel: 'el-cuerpo-en-claro', slug: 'Mal Slug', outDir: 'o', script: 's' }));
});

test('ventanas de métricas', async () => {
  const { windowOf } = await import('../tools/studio/metrics.mjs');
  const H = 3600e3;
  assert.strictEqual(windowOf(30 * 60e3), null);
  assert.strictEqual(windowOf(2 * H), '1h');
  assert.strictEqual(windowOf(30 * H), '24h');
  assert.strictEqual(windowOf(200 * H), '7d');
  assert.strictEqual(windowOf(400 * H), '14d');
});
