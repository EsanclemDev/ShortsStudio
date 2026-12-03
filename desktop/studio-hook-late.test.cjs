'use strict';
// advance() de extremo a extremo con hook tardío: sin red, sin render, sin voz (visual-check falso, carpeta temporal).
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'hook-late-'));
process.env.STUDIO_JOBS_DIR = path.join(tmp, 'jobs');
const J = require('../tools/studio/job.cjs');

// La pregunta del hook termina en endMs; la QA objetiva corre al salir de direction.
async function advanceWith(endMs, n) {
  const { advance } = await import('../tools/studio/run.mjs');
  const out = path.join(tmp, 'out' + n); fs.mkdirSync(out, { recursive: true });
  const words = [{ text: '¿Por', startMs: 0, endMs: endMs / 3 }, { text: 'qué', startMs: endMs / 3, endMs: endMs / 2 }, { text: 'bostezas?', startMs: endMs / 2, endMs }, { text: 'Pasa.', startMs: endMs, endMs: endMs + 500 }];
  fs.writeFileSync(path.join(out, 'props.json'), JSON.stringify({ video: { width: 1080, height: 1920, scenes: [], subtitles: { words, fontSize: 78, emphasis: 'box' }, hookText: { text: 'hook' } } }));
  const cmds = [], run = (c, a) => {
    cmds.push(a[0]); assert.match(a[0], /visual-check\.mjs/, 'sólo se permite la captura falsa: nada de render ni build');
    fs.mkdirSync(a[2], { recursive: true }); fs.writeFileSync(path.join(a[2], 'contact-sheet.png'), 'x'); fs.writeFileSync(path.join(a[2], 'visual-report.json'), '{"frames":[]}');
    return { stdout: '' };
  };
  const j = J.create({ channel: 'el-cuerpo-en-claro', slug: 'hook-late-' + n, outDir: out, script: 's' });
  j.state = 'direction'; j.stages.voice = { status: 'done' };
  await advance(j, { by: 't', run });
  return { j, cmds, saved: J.load(j.jobId) };
}

test('hook tardío (1,6 s): visual_qa failed, vuelve a direction y no llega a render ni seo', async () => {
  const { j, cmds, saved } = await advanceWith(1600, 1);
  for (const x of [j, saved]) {   // memoria y disco
    assert.strictEqual(x.state, 'direction');
    assert.strictEqual(x.stages.visual_qa.status, 'failed');
    assert.strictEqual(x.stages.visual_qa.hookTiming.ok, false);
    assert.strictEqual(x.stages.visual_qa.hookTiming.end, 1.6);
    assert.ok(!x.stages.render && !x.stages.audit && !x.stages.seo, 'no avanza');
  }
  assert.deepStrictEqual(j.history.slice(-2).map(h => `${h.from}>${h.to}`), ['direction>visual_qa', 'visual_qa>direction']);
  assert.strictEqual(j.history.at(-1).note, 'hook tardío');
  assert.strictEqual(cmds.length, 1);
});

test('control: hook a tiempo (1,2 s) se queda en visual_qa esperando nota', async () => {
  const { j, saved } = await advanceWith(1200, 2);
  assert.strictEqual(saved.state, 'visual_qa');
  assert.strictEqual(saved.stages.visual_qa.status, 'pending_judgement');
  assert.ok(!j.stages.render);
});
