'use strict';
// «Rescate Claude»: último intento (máx. 1 por producción) cuando el ciclo de optimización termina sin pasar la puerta.
// No toca umbrales, gate(), visualCandidate() ni rúbricas: sólo prepara una petición, ejecuta Claude Code con
// herramientas acotadas y somete el resultado a los MISMOS evaluadores y a la misma aceptación comparable.
const fs = require('node:fs/promises');
const fss = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const policy = require('./production-policy.cjs');

const MIN_SCORE = 75; // umbral de elegibilidad del rescate (no es la puerta de calidad, que sigue en production-policy)
const TIMEOUT_MS = 30 * 60 * 1000;
const ALLOWED_TOOLS = ['Read', 'Edit', 'Write', 'Bash(npx tsx tools/manual/apply-patch.ts:*)', 'Bash(node tools/ai/visual-check.mjs:*)', 'Bash(ffmpeg:*)'];
const DISALLOWED_TOOLS = ['WebFetch', 'WebSearch', 'Agent', 'NotebookEdit'];
const STATE_FILES = ['video.json', 'props.json', 'editorial-report.json', 'visual-quality.json', 'quality-report.json', 'quality-comparison.json'];

const rescueDir = (dir) => path.join(dir, 'rescue');
const alreadyRescued = (dir) => fss.existsSync(path.join(rescueDir(dir), 'state.json'));

function eligible({ config, editorial, visual, rescued, infrastructure, budgetRemaining }) {
  if (config?.rescue !== true) return { ok: false, reason: 'Rescate Claude desactivado' };
  if (rescued) return { ok: false, reason: 'Ya se hizo un rescate en esta producción' };
  if (infrastructure) return { ok: false, reason: 'Fallo de infraestructura: no se rescata' };
  if (budgetRemaining !== undefined && !(budgetRemaining > 0)) return { ok: false, reason: 'Sin presupuesto IA para reevaluar' };
  if (!Number.isFinite(editorial) || editorial < MIN_SCORE) return { ok: false, reason: 'Editorial inferior a ' + MIN_SCORE };
  if (!Number.isFinite(visual) || visual < MIN_SCORE) return { ok: false, reason: 'Visual inferior a ' + MIN_SCORE };
  return { ok: true };
}

// Campos que el rescate no puede cambiar: identidad, duración y formato, audio/subtítulos/lipsync y tiempos de escena.
function protectedSnapshot(v) {
  return {
    id: v?.id, duration: v?.duration, fps: v?.fps, width: v?.width, height: v?.height,
    audio: v?.audio ?? null, subtitles: v?.subtitles ?? null, lipsync: v?.lipsync ?? null,
    scenes: (v?.scenes ?? []).map((s) => ({ id: s.id, start: s.start, end: s.end })),
  };
}
function protectedChanges(a, b) {
  const x = protectedSnapshot(a), y = protectedSnapshot(b), { isDeepStrictEqual } = require('node:util');
  return Object.keys(x).filter((k) => !isDeepStrictEqual(x[k], y[k]));
}

function sceneDefects(review) {
  return (review?.scenes ?? []).map((s) => ({ id: s.id, score: s.score ?? null, issues: (s.issues ?? []).map((i) => (typeof i === 'string' ? i : i.message ?? i.code ?? JSON.stringify(i))) }));
}

async function latestContactSheet(dir) {
  const names = await fs.readdir(dir).catch(() => []);
  let best = null;
  for (const n of names.filter((n) => n.startsWith('visual-quality-'))) {
    const p = path.join(dir, n, 'contact-sheet.png');
    const st = await fs.stat(p).catch(() => null);
    if (st && (!best || st.mtimeMs > best.t)) best = { p, t: st.mtimeMs };
  }
  return best?.p ?? null;
}

const readJson = (p) => fs.readFile(p, 'utf8').then(JSON.parse).catch(() => null);

async function buildRequest({ root, dir, narration, editorial, review, issues }) {
  const rel = (p) => (p ? path.relative(root, p).split(path.sep).join('/') : null);
  const out = rel(dir);
  const sheet = await latestContactSheet(dir);
  const request = {
    at: new Date().toISOString(), folder: out,
    narration: narration ?? null,
    directorInput: await readJson(path.join(dir, 'director-input.json')),
    video: await readJson(path.join(dir, 'video.json')),
    editorial: { score: editorial?.score ?? null, categories: editorial?.categories ?? editorial?.scores ?? null, issues: editorial?.spatial?.issues ?? editorial?.issues ?? [] },
    visual: { score: review?.score ?? null, model: review?.model ?? null, coverage: review?.coverage ?? null, scenes: sceneDefects(review) },
    criticalDefects: issues ?? [],
    contactSheet: rel(sheet),
    rules: [
      'No cambies id, duration, fps, width, height, audio, subtitles, lipsync ni los tiempos start/end de las escenas (están sincronizados con la narración).',
      'Usa sólo capacidades del catálogo del motor (tipos de entidad y props existentes; nada de assets externos).',
      'Aplica cambios mediante parches: npx tsx tools/manual/apply-patch.ts <patch.json> ' + out,
      'Verifica visualmente con: node tools/ai/visual-check.mjs ' + out + '/props.json ' + out + '/rescue/check',
      'NO evalúes con IA, NO publiques, NO lances render final.',
      'No modifiques desktop/ ni src/ ni nada fuera de ' + out + '/.',
      'Si falta una capacidad general del motor, anótala en ' + out + '/rescue/missing-capabilities.md (qué, por qué, en qué escena).',
    ],
  };
  const md = [
    '# Rescate Claude · ' + out, '',
    'La producción no ha superado la puerta de calidad (≥ 85 editorial, ≥ 85 visual, 0 críticos) tras el ciclo autónomo.',
    'Corrige los defectos visuales por escena respetando las reglas. Después el pipeline reevaluará con los mismos evaluadores.', '',
    '## Reglas', ...request.rules.map((r) => '- ' + r), '',
    '## Notas actuales', '- Editorial: ' + request.editorial.score, '- Visual: ' + request.visual.score, '',
    '## Defectos críticos', ...(request.criticalDefects.length ? request.criticalDefects.map((d) => '- ' + (d.code ?? '') + ' ' + (d.message ?? d.scene ?? '')) : ['- (ninguno)']), '',
    '## Defectos por escena', ...request.visual.scenes.map((s) => '- ' + s.id + ' (' + s.score + '): ' + (s.issues.join(' | ') || 'sin incidencias')), '',
    '## Incidencias editoriales', ...(request.editorial.issues.length ? request.editorial.issues.map((i) => '- ' + (typeof i === 'string' ? i : JSON.stringify(i))) : ['- (ninguna)']), '',
    '## Archivos', '- Composición: ' + out + '/video.json', '- Entrada del director: ' + out + '/director-input.json', '- Última contact sheet: ' + (request.contactSheet ?? '(no disponible)'), '- Petición completa (JSON): ' + out + '/rescue/request.json', '',
    '## Narración', request.narration ?? '(no disponible)', '',
    'Al terminar, resume en una línea qué cambiaste y qué no pudiste resolver.',
  ].join('\n');
  await fs.mkdir(rescueDir(dir), { recursive: true });
  await fs.writeFile(path.join(rescueDir(dir), 'request.json'), JSON.stringify(request, null, 2));
  await fs.writeFile(path.join(rescueDir(dir), 'request.md'), md);
  return { request, prompt: md };
}

// Busca el ejecutable `claude` en PATH sin lanzarlo.
function findClaude(env = process.env, exists = fss.existsSync) {
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const d of String(env.PATH ?? env.Path ?? '').split(path.delimiter).filter(Boolean)) for (const e of exts) { const p = path.join(d, 'claude' + e); if (exists(p)) return p; }
  return null;
}

function claudeArgs() {
  return ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'dontAsk', '--allowedTools', ...ALLOWED_TOOLS, '--disallowedTools', ...DISALLOWED_TOOLS];
}

// Ejecutor real: `claude -p` sin ventana, prompt por stdin, salida stream-json a log.jsonl.
function spawnExecutor({ spawn = require('node:child_process').spawn, find = findClaude, timeoutMs = TIMEOUT_MS } = {}) {
  return ({ root, prompt, logFile }) => new Promise((resolve) => {
    const bin = find();
    if (!bin) return resolve({ ok: false, error: 'claude no está en PATH' });
    const args = claudeArgs(), shell = /\.(cmd|bat)$/i.test(bin);
    const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
    let child;
    try { child = shell ? spawn(q(bin) + ' ' + args.map(q).join(' '), { cwd: root, shell: true, windowsHide: true }) : spawn(bin, args, { cwd: root, windowsHide: true }); } catch (e) { return resolve({ ok: false, error: String(e.message) }); }
    const log = fss.createWriteStream(logFile, { flags: 'a' });
    let timedOut = false, done = false;
    const finish = (r) => { if (done) return; done = true; clearTimeout(timer); log.end(() => resolve(r)); };
    const timer = setTimeout(() => { timedOut = true; try { if (process.platform === 'win32') require('node:child_process').spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }); else child.kill('SIGKILL'); } catch {} }, timeoutMs);
    child.stdout?.on('data', (d) => log.write(d));
    child.stderr?.on('data', (d) => log.write(JSON.stringify({ type: 'stderr', text: String(d) }) + '\n'));
    child.on('error', (e) => finish({ ok: false, error: String(e.message) }));
    child.on('close', (code) => finish(timedOut ? { ok: false, error: 'Tiempo agotado (30 min)', code } : { ok: code === 0, code, error: code === 0 ? null : 'claude terminó con código ' + code }));
    child.stdin?.end(prompt);
  });
}

async function diagnosis(dir) {
  const missing = await fs.readFile(path.join(rescueDir(dir), 'missing-capabilities.md'), 'utf8').catch(() => null);
  let summary = null;
  const log = await fs.readFile(path.join(rescueDir(dir), 'log.jsonl'), 'utf8').catch(() => '');
  for (const line of log.split('\n')) { try { const m = JSON.parse(line); if (m.type === 'result' && typeof m.result === 'string') summary = m.result; } catch {} }
  return { summary: summary?.slice(0, 2000) ?? null, missingCapabilities: missing?.slice(0, 4000) ?? null };
}

async function backup(dir) {
  const b = path.join(dir, 'backups', 'rescue-' + crypto.randomUUID());
  await fs.mkdir(b, { recursive: true });
  const saved = [];
  for (const f of STATE_FILES) if (await fs.copyFile(path.join(dir, f), path.join(b, f)).then(() => true, () => false)) saved.push(f);
  return { folder: b, saved };
}
async function restore(dir, b) { for (const f of b.saved) await fs.copyFile(path.join(b.folder, f), path.join(dir, f)); }

// Aceptación editorial: sin regresión y sin perder la puerta editorial si ya se superaba (misma regla que la optimización visual dirigida).
const editorialAccepts = (before, after) => !Number.isFinite(before?.score) || (Number.isFinite(after?.score) && after.score >= before.score && !(before.score >= 85 && after.score < 85));

/**
 * ctx: {root, dir, config, narration, editorial, review, issues, executor, validate(dir), evaluate:{editorial,capture,visual}, onStage}
 * Devuelve {attempted, accepted, reason, review?, editorial?, issues?, diagnosis}
 */
async function run(ctx) {
  const { root, dir, config } = ctx;
  const stateFile = path.join(rescueDir(dir), 'state.json');
  await fs.mkdir(rescueDir(dir), { recursive: true });
  const saveState = (s) => fs.writeFile(stateFile, JSON.stringify({ at: new Date().toISOString(), ...s }, null, 2));
  await saveState({ status: 'running' });
  const before = await readJson(path.join(dir, 'video.json'));
  const { prompt } = await buildRequest({ root, dir, narration: ctx.narration, editorial: ctx.editorial, review: ctx.review, issues: ctx.issues });
  const snap = await backup(dir);
  const end = async (r) => { const d = await diagnosis(dir); const out = { attempted: true, ...r, backup: path.basename(snap.folder), diagnosis: d }; await saveState({ status: r.accepted ? 'accepted' : 'rejected', reason: r.reason, backup: out.backup, diagnosis: d }); return out; };
  const reject = async (reason) => { await restore(dir, snap); return end({ accepted: false, reason }); };
  let exec;
  try { exec = await ctx.executor({ root, prompt, logFile: path.join(rescueDir(dir), 'log.jsonl') }); } catch (e) { exec = { ok: false, error: String(e.message) }; }
  if (!exec?.ok) return reject('Claude no disponible o falló: ' + (exec?.error ?? 'error desconocido'));
  const after = await readJson(path.join(dir, 'video.json'));
  if (!after || !Array.isArray(after.scenes)) return reject('video.json inválido tras el rescate');
  const changed = protectedChanges(before, after);
  if (changed.length) return reject('Campos protegidos modificados: ' + changed.join(', '));
  if (require('node:util').isDeepStrictEqual(before, after)) return reject('Rescate sin cambios efectivos');
  try { await ctx.validate(dir); } catch (e) { return reject('Validación de la composición: ' + String(e.message).slice(0, 300)); }
  let editorial, review;
  try {
    ctx.onStage?.('Rescate Claude · evaluación editorial');
    editorial = await ctx.evaluate.editorial();
    ctx.onStage?.('Rescate Claude · captura visual');
    await ctx.evaluate.capture();
    ctx.onStage?.('Rescate Claude · revisión visual');
    review = await ctx.evaluate.visual();
  } catch (e) { if (e.code === 'CANCELLED') { await restore(dir, snap); throw e; } return reject('Reevaluación fallida: ' + String(e.message).slice(0, 300)); }
  const oldDefects = ctx.issues ?? policy.defects(before, ctx.review, config);
  const newDefects = policy.defects(after, review, config);
  const visualOk = policy.visualCandidate(ctx.review, review, oldDefects, newDefects);
  const edOk = editorialAccepts(ctx.editorial, editorial);
  if (!visualOk || !edOk) return reject(!visualOk ? 'Candidato visual no comparable o sin mejora' : 'Regresión editorial');
  return end({ accepted: true, reason: 'Rescate aceptado', review, editorial, issues: newDefects });
}

module.exports = { MIN_SCORE, TIMEOUT_MS, ALLOWED_TOOLS, eligible, alreadyRescued, protectedSnapshot, protectedChanges, buildRequest, findClaude, claudeArgs, spawnExecutor, editorialAccepts, run };
