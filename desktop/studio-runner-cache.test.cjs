'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const tmp = fs.mkdtempSync(path.join(process.env.RUNNER_TEST_TMP || require('node:os').tmpdir(), 'cache-'));
process.env.STUDIO_JOBS_DIR = path.join(tmp, 'jobs');
const J = require('../tools/studio/job.cjs');

test('memo: acierta con misma clave y salida válida; falla si cambia la clave o falta la salida', async () => {
  const { memo, keyOf } = await import('../tools/studio/run.mjs');
  const out = path.join(tmp, 'memo'); let n = 0;
  const go = (k, ok = () => true) => memo(out, 'x', k, ok, () => ({ n: ++n }));
  assert.strictEqual(go('a').hit, false);
  assert.strictEqual(go('a').hit, true);
  assert.strictEqual(n, 1);
  assert.strictEqual(go('b').hit, false);
  assert.strictEqual(go('b', () => false).hit, false);
  assert.notStrictEqual(keyOf('a', 1), keyOf('a', 2));
});

test('render: segunda reanudación con mismas entradas no vuelve a renderizar; auditoría fallida no se cachea', async () => {
  const { advance } = await import('../tools/studio/run.mjs');
  const slug = 'cache-render', out = path.join(tmp, 'out');
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'props.json'), '{}');
  let calls = 0, seq = 0, cur, issues = ['negro'];
  const run = () => { calls++; fs.writeFileSync(path.join(out, 'video.mp4'), 'v'); return { stdout: path.basename(out) + ' ' + JSON.stringify({ issues }) + '\n' }; };   // render.mjs imprime su carpeta
  const mk = () => { cur = slug + (++seq); const j = J.create({ channel: 'el-cuerpo-en-claro', slug: cur, outDir: out, script: 's' }); j.state = 'render'; return j; };
  await advance(mk(), { by: 't', run }); assert.strictEqual(calls, 1);
  await advance(mk(), { by: 't', run }); assert.strictEqual(calls, 2, 'con issues no se cachea');
  issues = [];
  await advance(mk(), { by: 't', run }); assert.strictEqual(calls, 3);
  const j = mk(); await advance(j, { by: 't', run }); assert.strictEqual(calls, 3, 'cache hit');
  assert.strictEqual(j.state, 'seo');
});

test('new: un guion 2D apunta la ficha a out/<slug>-2d, como build.mjs', async () => {
  const { main } = await import('../tools/studio/run.mjs');
  const slug = 'zz-runner-test-2d-' + process.pid, f = path.join(__dirname, '../tools/claude-studio/scripts', slug + '.json');
  fs.writeFileSync(f, JSON.stringify({ slug, estilo: '2d', beats: [] }));
  try { assert.strictEqual((await main(['new', '--channel', 'el-cuerpo-en-claro', '--slug', slug])).outDir, `tools/claude-studio/out/${slug}-2d`); }
  finally { fs.rmSync(f); }
});
