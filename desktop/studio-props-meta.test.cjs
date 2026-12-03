'use strict';
// props.meta.json en la fase direction: sin red, sin voz, sin render (build y visual-check falsos).
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const studio = require('../tools/studio/studio.cjs'), { VOICE_MATEO } = require('./channels.cjs');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
// job.script es relativo a ROOT: el guion temporal debe estar en la misma unidad que el repo.
const base = path.relative(studio.ROOT, os.tmpdir()).match(/^[A-Za-z]:|^\\/) ? path.dirname(studio.ROOT) : os.tmpdir();
const tmp = fs.mkdtempSync(path.join(base, 'props-meta-'));
process.env.STUDIO_JOBS_DIR = path.join(tmp, 'jobs');
const J = require('../tools/studio/job.cjs');
const slug = 'props-meta-' + path.basename(tmp).slice(-6).toLowerCase(), audioDir = path.join(studio.ROOT, 'public/audio/claude-studio', slug);
test.after(() => { fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(audioDir, { recursive: true, force: true }); });

const CH = 'el-cuerpo-en-claro', scriptF = path.join(tmp, 'guion.json'), out = path.join(tmp, 'out'), metaF = path.join(out, 'props.meta.json');
const words = [{ text: '¿Por', startMs: 0, endMs: 300 }, { text: 'qué?', startMs: 300, endMs: 800 }];
const props = JSON.stringify({ video: { width: 1080, height: 1920, scenes: [], subtitles: { words, fontSize: 78, emphasis: 'box' }, hookText: { text: 'hook' } } });
const writeScript = extra => fs.writeFileSync(scriptF, JSON.stringify({ beats: [{ text: '¿Por qué?' }], ...extra }));
const metaOf = () => JSON.parse(fs.readFileSync(metaF, 'utf8'));
let builds = 0;
const run = (c, a) => {
  if (/build\.mjs/.test(a[0])) { builds++; fs.writeFileSync(path.join(out, 'props.json'), props + ' '.repeat(builds)); return { stdout: '' }; }   // props distintas en cada build
  assert.match(a[0], /visual-check\.mjs/, 'sólo build y captura falsos');
  fs.mkdirSync(a[2], { recursive: true }); fs.writeFileSync(path.join(a[2], 'contact-sheet.png'), 'x'); fs.writeFileSync(path.join(a[2], 'visual-report.json'), '{"frames":[]}');
  return { stdout: '' };
};
const fresh = () => { const j = J.create({ channel: CH, slug, outDir: out, script: path.relative(studio.ROOT, scriptF) }); j.state = 'direction'; j.stages.voice = { status: 'done' }; return j; };
async function dir(j) { const { advance } = await import('../tools/studio/run.mjs'); j.state = 'direction'; await advance(j, { by: 't', run }); }

test('meta de props: guardar, reutilizar, rehacer al cambiar el guion y heredadas sin meta', async () => {
  fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(audioDir, { recursive: true });
  writeScript({});
  const narr = '¿Por qué?';   // misma huella que voiceCached
  fs.writeFileSync(path.join(audioDir, 'voice.json'), JSON.stringify({ hash: sha(narr + studio.channel(CH).voice.model + VOICE_MATEO) }));

  // (4) props heredadas sin meta: sólo se guarda la meta, no se rehace
  fs.writeFileSync(path.join(out, 'props.json'), props);
  const j = fresh(); await dir(j);
  assert.strictEqual(builds, 0, 'heredadas: no hay build');
  assert.strictEqual(fs.readFileSync(path.join(out, 'props.json'), 'utf8'), props);
  assert.strictEqual(metaOf().scriptHash, sha(fs.readFileSync(scriptF)));

  // (1) tras direction existe la meta con sha256 del guion (props nuevas: build real de la fase)
  fs.rmSync(metaF); fs.rmSync(path.join(out, 'props.json')); builds = 0;
  const j1 = j; await dir(j1);
  assert.strictEqual(builds, 1);
  assert.strictEqual(metaOf().scriptHash, sha(fs.readFileSync(scriptF)));

  // (2) mismo guion: no se rehace
  const before = fs.readFileSync(path.join(out, 'props.json'), 'utf8');
  await dir(j1);
  assert.strictEqual(builds, 1, 'mismo guion: sin build nuevo');
  assert.strictEqual(fs.readFileSync(path.join(out, 'props.json'), 'utf8'), before);

  // (3) guion cambiado (narración igual, voz en caché): se rehace y la huella se actualiza
  const old = metaOf().scriptHash; writeScript({ title: 'otro' });
  await dir(j1);
  assert.strictEqual(builds, 2, 'guion nuevo: build');
  assert.notStrictEqual(metaOf().scriptHash, old);
  assert.strictEqual(metaOf().scriptHash, sha(fs.readFileSync(scriptF)));

  // (3b) narración cambiada sin voz en caché: bloquea, no rehace ni toca la meta
  const kept = metaOf().scriptHash; writeScript({ beats: [{ text: 'Otra frase distinta.' }] });
  await dir(j1);
  assert.strictEqual(builds, 2, 'sin voz en caché no se construye (no gasta voz)');
  assert.strictEqual(metaOf().scriptHash, kept);
});

test('--dry no escribe ni modifica props.meta.json y la ejecución real posterior sí reconstruye', async () => {
  const { advance } = await import('../tools/studio/run.mjs');
  // run como sh(): con dry no ejecuta nada
  const dryRun = (c, a, o = {}) => o.dry ? { status: 0, stdout: '' } : run(c, a);
  const go = (j, dry) => { j.state = 'direction'; return advance(j, { by: 't', dry, run: dryRun }); };
  // (a) sin props ni meta: dry no crea ninguna
  fs.rmSync(metaF, { force: true }); fs.rmSync(path.join(out, 'props.json'), { force: true });
  fs.rmSync(process.env.STUDIO_JOBS_DIR, { recursive: true, force: true }); const j = fresh(); builds = 0;
  await go(j, true);
  assert.strictEqual(builds, 0); assert.ok(!fs.existsSync(metaF), 'dry no crea meta');
  await go(j, false);
  assert.strictEqual(builds, 1, 'real tras dry construye'); assert.strictEqual(metaOf().scriptHash, sha(fs.readFileSync(scriptF)));
  // (b) guion cambiado: dry no toca la meta y la real posterior (mismo job en memoria) rehace
  const old = fs.readFileSync(metaF, 'utf8'); writeScript({ title: 'dry-cambio' });
  await go(j, true);
  assert.strictEqual(fs.readFileSync(metaF, 'utf8'), old, 'dry no modifica la meta'); assert.strictEqual(builds, 1);
  await go(j, false);
  assert.strictEqual(builds, 2, 'real tras dry rehace'); assert.strictEqual(metaOf().scriptHash, sha(fs.readFileSync(scriptF)));
});
