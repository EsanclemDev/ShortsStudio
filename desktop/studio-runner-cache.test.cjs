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

test('direction: rehace props sólo si cambia la huella de entradas (guion) y la voz está en caché; ficha sin huella no rehace', async () => {
  const { advance } = await import('../tools/studio/run.mjs');
  const studio = require('../tools/studio/studio.cjs'), { VOICE_MATEO } = require('./channels.cjs');
  const slug = 'zz-direction-fp-' + process.pid, out = path.join(tmp, 'dir-out'); let sf;
  const audio = path.join(studio.ROOT, 'public/audio/claude-studio', slug); sf = path.join(audio, 'script.json');
  fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(audio, { recursive: true }); fs.writeFileSync(path.join(out, 'props.json'), '{}'); fs.writeFileSync(path.join(audio, 'voice.mp3'), 'v');
  const write = text => { fs.writeFileSync(sf, JSON.stringify({ beats: [{ text }] })); fs.writeFileSync(path.join(audio, 'voice.json'), JSON.stringify({ hash: require('node:crypto').createHash('sha256').update(text + studio.channel('el-cuerpo-en-claro').voice.model + VOICE_MATEO).digest('hex') })); };
  let builds = 0; const run = (c, a) => { if (/build\.mjs/.test(a[0])) builds++; return { stdout: '' }; };
  const go = prev => { const j = J.create({ channel: 'el-cuerpo-en-claro', slug: slug + (++n), outDir: out, script: path.relative(studio.ROOT, sf) }); j.slug = slug; j.state = 'direction'; j.stages.voice = { status: 'done' }; if (prev) j.stages.direction = prev; return j; };
  let n = 0;
  try {
    write('uno');
    const j1 = go(); await advance(j1, { by: 't', dry: true, run }); assert.strictEqual(builds, 0, 'sin huella previa y props existentes: no rehace');
    const inputs = j1.stages.direction.inputs; assert.ok(inputs, 'guarda la huella');
    await advance(go({ inputs }), { by: 't', dry: true, run }); assert.strictEqual(builds, 0, 'misma huella');
    write('dos');   // cambia el guion y la voz sigue en caché (hash coherente)
    await advance(go({ inputs }), { by: 't', dry: true, run }); assert.strictEqual(builds, 1, 'huella distinta: rehace');
    fs.writeFileSync(path.join(audio, 'voice.json'), '{"hash":"x"}');   // voz no en caché: no se relanza (gastaría voz)
    const j2 = go({ inputs }); await advance(j2, { by: 't', dry: true, run }); assert.strictEqual(builds, 1);
    assert.strictEqual(j2.state, 'direction', 'se detiene en direction');
    assert.strictEqual(j2.stages.direction.inputs, inputs, 'no guarda la huella nueva');
  } finally { fs.rmSync(audio, { recursive: true, force: true }); }
});
