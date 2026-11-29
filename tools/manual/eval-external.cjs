'use strict';
// Evaluate a video produced OUTSIDE the engine with the SAME visual evaluator (prompt, model, rubric, pixel evidence)
// as engine productions, so scores are comparable. Does not modify desktop/ code, thresholds or normalization.
// 1) prepare (plain node): node tools/manual/eval-external.cjs prepare <spec.json> <outDir>
//    spec: {video, sourceProduction, title, scenes:[{id,start,end,subjects:[{id,type,action}]}]}
//    Builds outDir with video.json/props.json/director-input.json/captions.json/visual-request.json copied or derived,
//    5 frames per scene (0/25/50/75/100 %), frame-evidence scan, contact sheet (same layout as visual-check.mjs), resource-review.json.
// 2) evaluate (electron, uses the app's AI pool without exposing keys): npx electron tools/manual/eval-external.cjs evaluate <outDir>
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const [mode, a, b] = process.argv.slice(process.argv.findIndex((x) => x === 'prepare' || x === 'evaluate'));
const digest = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

async function prepare(specFile, out) {
  const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
  const src = path.resolve(root, spec.sourceProduction);
  fs.mkdirSync(out, { recursive: true });
  for (const f of ['director-input.json', 'captions.json', 'visual-request.json']) if (fs.existsSync(path.join(src, f))) fs.copyFileSync(path.join(src, f), path.join(out, f));
  const fps = 30, duration = Math.max(...spec.scenes.map((s) => s.end));
  const video = { id: 'external-' + path.basename(out), title: spec.title, fps, width: 1080, height: 1920, duration, external: path.resolve(root, spec.video),
    scenes: spec.scenes.map((s) => ({ id: s.id, start: s.start, end: s.end, entities: (s.subjects ?? []).map((e) => ({ id: e.id, type: e.type, props: { action: e.action } })) })) };
  fs.writeFileSync(path.join(out, 'video.json'), JSON.stringify(video, null, 2));
  fs.writeFileSync(path.join(out, 'props.json'), JSON.stringify(video, null, 2));
  const folder = 'visual-quality-' + crypto.randomUUID(), dir = path.join(out, folder);
  fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });
  const frames = [];
  spec.scenes.forEach((s, i) => {
    const first = Math.round(s.start * fps), last = Math.max(first, Math.round(s.end * fps) - 1);
    [0, 0.25, 0.5, 0.75, 1].forEach((p, j) => {
      const frame = Math.round(first + (last - first) * p), file = `frames/${String(i + 1).padStart(3, '0')}-${j + 1}.png`;
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', (frame / fps).toFixed(4), '-i', video.external, '-frames:v', '1', path.join(dir, file)], { encoding: 'utf8' });
      frames.push({ scene: String(s.id), frame, time: frame / fps, file, status: r.status === 0 && fs.existsSync(path.join(dir, file)) ? 'ok' : 'error' });
    });
  });
  if (frames.some((f) => f.status !== 'ok')) throw Error('Capturas incompletas');
  const report = { frames, pixelEvidence: require(path.join(root, 'desktop/frame-evidence.cjs')).scan(dir, frames) };
  const cols = 5, list = frames.map((f, i) => `${i ? ';' : ''}[${i}:v]scale=360:640,setsar=1[v${i}]`).join('');
  const layout = frames.map((_, i) => `${(i % cols) * 360}_${Math.floor(i / cols) * 640}`).join('|');
  const r = spawnSync('ffmpeg', ['-y', ...frames.flatMap((f) => ['-i', path.join(dir, f.file)]), '-filter_complex', `${list};${frames.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${frames.length}:layout=${layout}:fill=black[out]`, '-map', '[out]', '-frames:v', '1', path.join(dir, 'contact-sheet.png')], { encoding: 'utf8' });
  if (r.status !== 0) throw Error('contact sheet: ' + r.stderr.slice(-500));
  report.contactSheet = 'contact-sheet.png';
  fs.writeFileSync(path.join(dir, 'visual-report.json'), JSON.stringify(report, null, 2));
  const vq = require(path.join(root, 'desktop/visual-quality.cjs'));
  // fingerprint() only hashes files; it does not need the AI pool.
  const fp = await vq.fingerprint(out);
  fs.writeFileSync(path.join(out, 'resource-review.json'), JSON.stringify({ fingerprint: fp, folder, imageHash: digest(fs.readFileSync(path.join(dir, 'contact-sheet.png'))) }));
  console.log(JSON.stringify({ event: 'prepared', out, frames: frames.length, pixelIssues: report.pixelEvidence?.issues?.length ?? 0 }));
}

async function evaluate(out) {
  const { app, safeStorage } = require('electron');
  await app.whenReady();
  try {
    require(path.join(root, 'desktop/ai-pool.cjs')).init({ file: path.join(root, '.secrets', 'desktop', 'ai-pool.json'), safeStorage });
    const r = await require(path.join(root, 'desktop/visual-quality.cjs')).evaluate(root, out);
    console.log(JSON.stringify({ event: 'evaluated', score: r.score, model: r.model, scenes: r.scenes?.map((s) => ({ id: s.id, score: Math.round(s.score), issues: s.issues.map((i) => `${i.severity}/${i.category}: ${String(i.problem).slice(0, 160)}`) })) }, null, 1));
  } catch (e) { console.log(JSON.stringify({ event: 'error', message: String(e.message).slice(0, 500) })); }
  finally { app.quit(); }
}

if (mode === 'prepare') prepare(a, path.resolve(b)).catch((e) => { console.error(e.message); process.exit(1); });
else if (mode === 'evaluate') evaluate(path.resolve(a));
else { console.error('Uso: prepare <spec.json> <outDir> | evaluate <outDir>'); process.exit(1); }
