'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const tmp = fs.mkdtempSync(path.join(process.env.RUNNER_TEST_TMP || require('node:os').tmpdir(), 'hook-'));
process.env.STUDIO_JOBS_DIR = path.join(tmp, 'jobs');
const J = require('../tools/studio/job.cjs');

// La QA objetiva corre al salir de direction (que pasa a visual_qa): el hook tardío devuelve la ficha a direction.
async function runHook(endMs, n) {
  const { advance } = await import('../tools/studio/run.mjs');
  const out = path.join(tmp, 'out' + n); fs.mkdirSync(out, { recursive: true });
  const words = [{ text: '¿Por', startMs: 0, endMs: endMs / 3 }, { text: 'qué', startMs: endMs / 3, endMs: endMs / 2 }, { text: 'bostezas?', startMs: endMs / 2, endMs }];
  const video = { width: 1080, height: 1920, scenes: [], subtitles: { words, fontSize: 78, emphasis: 'box' }, hookText: { text: 'hook' } };
  fs.writeFileSync(path.join(out, 'props.json'), JSON.stringify({ video }));
  const run = (c, a) => {   // visual-check falso: sólo crea lo que objective() lee
    assert.match(a[0], /visual-check\.mjs/);
    fs.mkdirSync(a[2], { recursive: true }); fs.writeFileSync(path.join(a[2], 'contact-sheet.png'), 'x'); fs.writeFileSync(path.join(a[2], 'visual-report.json'), '{"frames":[]}');
    return { stdout: '' };
  };
  const j = J.create({ channel: 'el-cuerpo-en-claro', slug: 'hook-' + n, outDir: out, script: 's' });
  j.state = 'direction'; j.stages.voice = { status: 'done' };
  await advance(j, { by: 't', run });
  return j;
}

test('hook tardío (3 s): visual_qa falla y la ficha vuelve a direction', async () => {
  const j = await runHook(3000, 1);
  assert.strictEqual(j.state, 'direction');
  assert.strictEqual(j.stages.visual_qa.status, 'failed');
  assert.strictEqual(j.stages.visual_qa.hookTiming.ok, false);
  assert.strictEqual(j.stages.visual_qa.hookTiming.end, 3);
});

test('hook a tiempo (1,2 s): no vuelve a direction por el hook', async () => {
  const j = await runHook(1200, 2);
  assert.strictEqual(j.state, 'visual_qa');
  assert.strictEqual(j.stages.visual_qa.status, 'pending_judgement');
});
