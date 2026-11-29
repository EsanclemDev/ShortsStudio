'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const R = require('./claude-rescue.cjs');
const policy = require('./production-policy.cjs');

const video = () => ({ id: 'v', duration: 10, fps: 30, width: 1080, height: 1920, audio: { voice: { src: 'a.mp3' } }, subtitles: { src: 'c.json' }, scenes: [{ id: 's1', start: 0, end: 5, entities: [] }, { id: 's2', start: 5, end: 10, entities: [] }] });
const review = (score) => ({ score, model: 'm', coverage: 'full', scenes: [{ id: 's1', score, issues: ['personaje estático'] }, { id: 's2', score, issues: [] }] });

function folder() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rescue-'));
  const dir = path.join(root, 'out', 'desktop-x');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'video.json'), JSON.stringify(video()));
  fs.writeFileSync(path.join(dir, 'editorial-report.json'), JSON.stringify({ score: 82 }));
  return { root, dir };
}
const ctx = (f, executor, after = { editorial: 86, visual: 88 }) => ({
  root: f.root, dir: f.dir, config: { rescue: true }, narration: 'Hola', editorial: { score: 82 }, review: review(80), issues: [],
  executor, validate: async () => true,
  evaluate: { editorial: async () => ({ score: after.editorial }), capture: async () => {}, visual: async () => review(after.visual) },
});
const editVideo = (mut) => async ({ root, prompt, logFile }) => {
  assert.match(prompt, /NO evalúes con IA/);
  const p = path.join(path.dirname(logFile), '..', 'video.json'); const v = JSON.parse(fs.readFileSync(p, 'utf8')); mut(v); fs.writeFileSync(p, JSON.stringify(v));
  fs.writeFileSync(logFile, JSON.stringify({ type: 'result', result: 'Añadido movimiento en s1' }) + '\n');
  return { ok: true };
};

test('condiciones de activación', () => {
  const base = { config: { rescue: true }, editorial: 80, visual: 78, rescued: false, infrastructure: false, budgetRemaining: 10 };
  assert.equal(R.eligible(base).ok, true);
  assert.equal(R.eligible({ ...base, config: {} }).ok, false);
  assert.equal(R.eligible({ ...base, editorial: 74 }).ok, false);
  assert.equal(R.eligible({ ...base, visual: null }).ok, false);
  assert.equal(R.eligible({ ...base, infrastructure: true }).ok, false);
  assert.equal(R.eligible({ ...base, budgetRemaining: 0 }).ok, false);
  assert.equal(R.eligible({ ...base, rescued: true }).ok, false);
});

test('máximo 1 rescate por producción y petición escrita', async () => {
  const f = folder();
  assert.equal(R.alreadyRescued(f.dir), false);
  await R.run(ctx(f, editVideo((v) => { v.scenes[0].entities.push({ id: 'e' }); })));
  assert.equal(R.alreadyRescued(f.dir), true);
  for (const n of ['request.md', 'request.json', 'state.json', 'log.jsonl']) assert.ok(fs.existsSync(path.join(f.dir, 'rescue', n)), n);
  assert.equal(R.eligible({ config: { rescue: true }, editorial: 90, visual: 90, rescued: R.alreadyRescued(f.dir) }).ok, false);
});

test('acepta un candidato que mejora con los mismos evaluadores', async () => {
  const f = folder();
  const r = await R.run(ctx(f, editVideo((v) => { v.scenes[0].entities.push({ id: 'e' }); })));
  assert.equal(r.accepted, true);
  assert.equal(r.review.score, 88);
  assert.equal(r.diagnosis.summary, 'Añadido movimiento en s1');
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.dir, 'video.json'))).scenes[0].entities.length, 1);
});

test('rechaza y restaura si se tocan campos protegidos', async () => {
  for (const mut of [(v) => { v.duration = 12; }, (v) => { v.scenes[1].start = 4; }, (v) => { v.audio.voice.src = 'x.mp3'; }]) {
    const f = folder();
    let evaluated = false;
    const c = ctx(f, editVideo(mut)); c.evaluate.editorial = async () => { evaluated = true; return { score: 99 }; };
    const r = await R.run(c);
    assert.equal(r.accepted, false); assert.match(r.reason, /Campos protegidos/); assert.equal(evaluated, false);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.dir, 'video.json'))), video());
  }
});

test('rechaza sin mejora visual, con regresión editorial o si claude falla', async () => {
  const mut = editVideo((v) => { v.scenes[0].entities.push({ id: 'e' }); });
  let f = folder(); let r = await R.run(ctx(f, mut, { editorial: 86, visual: 80 }));
  assert.equal(r.accepted, false); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.dir, 'video.json'))), video());
  f = folder(); r = await R.run(ctx(f, mut, { editorial: 70, visual: 95 }));
  assert.equal(r.accepted, false); assert.match(r.reason, /editorial/);
  assert.equal(fs.readFileSync(path.join(f.dir, 'editorial-report.json'), 'utf8'), JSON.stringify({ score: 82 }));
  f = folder(); r = await R.run(ctx(f, async () => ({ ok: false, error: 'claude no está en PATH' })));
  assert.equal(r.accepted, false); assert.match(r.reason, /PATH/);
  f = folder(); const c = ctx(f, mut); c.validate = async () => { throw Error('esquema'); }; r = await R.run(c);
  assert.equal(r.accepted, false); assert.match(r.reason, /Validación/);
});

test('ejecutor real: sin claude en PATH no lanza nada y argumentos acotados', async () => {
  let spawned = false;
  const ex = R.spawnExecutor({ find: () => null, spawn: () => { spawned = true; } });
  const r = await ex({ root: '.', prompt: 'x', logFile: path.join(os.tmpdir(), 'nolog.jsonl') });
  assert.equal(r.ok, false); assert.equal(spawned, false);
  const a = R.claudeArgs();
  assert.ok(a.includes('-p') && a.includes('dontAsk'));
  assert.ok(!a.includes('--dangerously-skip-permissions') && !a.includes('bypassPermissions'));
  assert.ok(R.ALLOWED_TOOLS.every((t) => /^(Read|Edit|Write|Bash\((npx tsx tools\/manual\/apply-patch\.ts|node tools\/ai\/visual-check\.mjs|ffmpeg):\*\))$/.test(t)));
  assert.equal(R.TIMEOUT_MS, 30 * 60 * 1000);
});

test('nunca toca umbrales ni la política', async () => {
  const snapshot = Object.fromEntries(Object.entries(policy).map(([k, fn]) => [k, String(fn)]));
  const f = folder(); await R.run(ctx(f, editVideo((v) => { v.scenes[0].entities.push({ id: 'e' }); })));
  assert.deepEqual(Object.fromEntries(Object.entries(policy).map(([k, fn]) => [k, String(fn)])), snapshot);
  assert.equal(policy.gate({ editorial: 84, visual: 90, issues: [] }).pass, false);
  assert.equal(policy.gate({ editorial: 85, visual: 85, issues: [] }).pass, true);
  const src = fs.readFileSync(path.join(__dirname, 'claude-rescue.cjs'), 'utf8');
  assert.doesNotMatch(src, /policy\.\w+\s*=[^=]/);
});
