// Runner del estudio: avanza un ContentJob por etapas reanudables e idempotentes.
// Uso:
//   node tools/studio/run.mjs new --channel el-cuerpo-en-claro --slug <slug> [--format short|long] [--origin <url>] [--why "<texto>"]
//   node tools/studio/run.mjs show <jobId>
//   node tools/studio/run.mjs advance <jobId> [--dry-run] [--by director]
//   node tools/studio/run.mjs score <jobId> script --value 88 [--evaluator claude|gemini] [--note "…"]
//   node tools/studio/run.mjs score <jobId> visual --judged '{"actionVisible":14,"organClear":14,"narrationMatch":14,"dynamismAesthetics":13}' [--evaluator …]
//   node tools/studio/run.mjs score <jobId> hook --review script|frames|motion|human --criteria '{"visualHook":90,"protagonist":85,"curiosity":85,"reveal":90,"aesthetics":80}'   (Hook V4.1; null = no evaluado)
//   node tools/studio/run.mjs publish <jobId> (--at <ISO con zona> | --now) (--dry-run | --confirm)
//   node tools/studio/run.mjs reconcile (<jobId> | --all) [--dry]   (sólo lee ledgers; no publica ni reintenta; --dry no escribe)
//   node tools/studio/run.mjs mark-published <jobId> --platform youtube|instagram|tiktok --url <https://…> [--id <id>]   (publicación hecha a mano; sólo añade a manual-publications.json)
//   node tools/studio/run.mjs status | index
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const hook = require('./hook.cjs');
const studio = require('./studio.cjs'), J = require('./job.cjs'), { objective } = require('./qa.cjs');
const { seoCheck, suggestTitle } = require('./seo.cjs'), { estimateHook, estimateDuration } = require('./hook-estimate.cjs');
const { VOICE_MATEO } = require('../../desktop/channels.cjs'), { depsFingerprint } = require('./code-deps.cjs');
const ROOT = studio.ROOT;
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const fileHash = f => fs.existsSync(f) ? sha(fs.readFileSync(f)) : null;
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));

function sh(cmd, args, { dry, env } = {}) {
  const line = [cmd, ...args].join(' ');
  if (dry) { console.log('[dry-run]', line); return { status: 0, stdout: '' }; }
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...env }, shell: process.platform === 'win32' && cmd === 'npx', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw Error(`Falló: ${line}\n${(r.stderr || r.stdout || '').slice(-1500)}`);
  return r;
}

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const k = a.slice(2), v = argv[i + 1]; if (v === undefined || v.startsWith('--')) o[k] = true; else { o[k] = v; i++; } } else o._.push(a); }
  return o;
}

const paths = job => ({ out: path.resolve(ROOT, job.outDir), script: job.script && path.join(ROOT, job.script), audio: path.join(ROOT, 'public/audio/claude-studio', job.slug) });
function narrationOf(script) { return script.beats.map(b => b.text).join(' '); }
function voiceCached(job) {   // misma huella que build.mjs → voice()
  const s = readJson(paths(job).script), meta = path.join(paths(job).audio, 'voice.json');
  const hash = sha(narrationOf(s) + studio.channel(job.channel).voice.model + VOICE_MATEO);
  return { cached: fs.existsSync(meta) && readJson(meta).hash === hash, chars: narrationOf(s).length };
}

// Caché de etapas caras por huella SHA-256 de entradas; vive en <out>/.runner-cache.json. Sólo acierta si las salidas siguen en disco.
// shortcut: el código se huella con git HEAD + diff tracked (no archivos sin seguir); suficiente mientras el motor esté versionado.
export function memo(out, name, key, valid, produce) {
  const f = path.join(out, '.runner-cache.json'); let c = {};
  try { c = readJson(f); } catch {}
  const hit = c[name];
  if (hit && hit.key === key && valid(hit.data)) return { data: hit.data, hit: true };
  const data = produce(); c[name] = { key, data };
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(f, JSON.stringify(c, null, 1));
  return { data, hit: false };
}
export const keyOf = (...parts) => sha(JSON.stringify(parts));
let CODE_FP; function codeFp() {   // una vez por proceso
  if (CODE_FP) return CODE_FP;
  const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).stdout ?? '';
  return CODE_FP = sha(git('rev-parse', 'HEAD') + git('diff', 'HEAD', '--', 'src', 'tools/ai', 'tools/claude-studio', 'tools/studio', 'remotion.config.ts', ':(exclude)tools/claude-studio/out'));
}

// ---- etapas ----
export async function advance(job, { dry, by, run = sh }) {
  const ch = studio.channel(job.channel), fmt = ch.formats[job.format], P = paths(job);
  for (let guard = 0; guard < 20; guard++) {
    const st = job.state;
    if (st === 'idea') { J.transition(job, 'research', { by }); continue; }
    if (st === 'research') { J.stage(job, 'research', { status: 'done', origin: job.origin }); J.transition(job, 'script', { by }); continue; }
    if (st === 'script') {
      if (!fs.existsSync(P.script)) return stop(job, `Falta el guion ${job.script}`);
      J.stage(job, 'script', { status: 'done', output: job.script, fingerprint: fileHash(P.script) });
      J.transition(job, 'script_review', { by }); return stop(job, 'Puntúa el guion: run.mjs score <id> script --value N');
    }
    if (st === 'script_review') {
      if (job.stages.script_review?.fingerprint !== fileHash(P.script)) return stop(job, 'El guion cambió o no está puntuado: score <id> script');
      return stop(job, 'Esperando nota de guion');
    }
    if (st === 'voice') {
      const v = voiceCached(job);
      if (!v.cached) { const hg = hookVoiceGate(job, readJson(P.script), fileHash(P.script)); if (hg) return stop(job, hg); }
      if (!v.cached) { const h = estimateHook(narrationOf(readJson(P.script))); if (!h.ok) return stop(job, 'Hook demasiado largo, no se genera voz: ' + h.detail); const sc = readJson(P.script), du = estimateDuration(narrationOf(sc), sc.variante); if (!du.ok) return stop(job, 'Guion demasiado largo, no se genera voz: ' + du.detail); }   // antes de gastar ElevenLabs
      if (!v.cached) studio.assertVoiceBudget(job.channel, v.chars);   // la única etapa de pago: tope por canal y día
      run(process.execPath, ['tools/claude-studio/build.mjs', job.script], { dry });
      if (!v.cached && !dry) studio.recordCost({ canal: job.channel, trabajo: 'studio/' + job.jobId, proveedor: 'elevenlabs', caracteres: v.chars });
      J.stage(job, 'voice', { status: 'done', cached: v.cached, cost: { provider: 'elevenlabs', units: v.cached ? 0 : v.chars }, fingerprint: fileHash(path.join(P.audio, 'voice.mp3')) });
      J.transition(job, 'direction', { by }); continue;
    }
    if (st === 'direction') {
      // huella de entradas: si cambian guion/código de composición/voz se rehacen las props (fichas sin huella: sólo se guarda). Sin voz en caché build.mjs gastaría voz: no se relanza.
      const inputs = keyOf(fileHash(P.script), depsFingerprint(path.join(ROOT, 'tools/claude-studio/build.mjs'), ROOT), fileHash(path.join(P.audio, 'voice.mp3'))), prev = job.stages.direction?.inputs;
      // huella SHA-256 del guion usado para las props actuales, guardada junto a ellas (props.meta.json); sin meta (props heredadas) sólo se guarda.
      const metaF = path.join(P.out, 'props.meta.json'), usedScript = (() => { try { return readJson(metaF).scriptHash; } catch { return null; } })(), scriptNow = fileHash(P.script);
      const scriptChanged = !!usedScript && usedScript !== scriptNow && fs.existsSync(path.join(P.out, 'props.json'));
      const changed = (prev && prev !== inputs) || scriptChanged, stale = changed && voiceCached(job).cached;
      if (changed && !stale) return stop(job, 'La voz no corresponde al guion actual (no está en caché): regenera la voz con autorización antes de dirigir');   // no se guarda la huella nueva
      if (job.stages.voice?.status !== 'done' || !fs.existsSync(path.join(P.out, 'props.json')) || stale) run(process.execPath, ['tools/claude-studio/build.mjs', job.script], { dry });
      if (!dry && scriptNow && fs.existsSync(path.join(P.out, 'props.json'))) fs.writeFileSync(metaF, JSON.stringify({ scriptHash: scriptNow }));
      J.stage(job, 'direction', { status: 'done', inputs, output: path.join(job.outDir, 'props.json'), fingerprint: fileHash(path.join(P.out, 'props.json')) });
      J.transition(job, 'visual_qa', { by });
      const vcKey = keyOf('vc', fileHash(path.join(P.out, 'props.json')), fileHash(path.join(ROOT, 'tools/ai/visual-check.mjs')), codeFp());
      let vcName = 'vc-' + new Date().toISOString().replace(/[:.]/g, '-');   // visual-check no reutiliza carpetas; una por intento
      if (dry) { run(process.execPath, ['tools/ai/visual-check.mjs', path.join(job.outDir, 'props.json'), path.join(job.outDir, vcName)], { dry }); return stop(job, '[dry-run] Capturas y QA objetiva pendientes'); }
      const cap = memo(P.out, 'visual_check', vcKey, d => fs.existsSync(path.join(P.out, d.vcName, 'contact-sheet.png')), () => {
        run(process.execPath, ['tools/ai/visual-check.mjs', path.join(job.outDir, 'props.json'), path.join(job.outDir, vcName)], { dry }); return { vcName }; });
      vcName = cap.data.vcName; const vc = path.join(P.out, vcName); if (cap.hit) console.log('capturas en caché:', vcName);
      const obj = objective({ video: readJson(path.join(P.out, 'props.json')).video, vcDir: vc, platforms: fmt.platforms, aspect: fmt.aspect });
      fs.mkdirSync(path.join(P.out, 'qa'), { recursive: true }); fs.writeFileSync(path.join(P.out, 'qa', 'visual-objective.json'), JSON.stringify(obj, null, 1));
      if (!obj.checks.hookTiming.ok) { J.stage(job, 'visual_qa', { status: 'failed', objective: obj.score, hookTiming: obj.checks.hookTiming }); J.transition(job, 'direction', { by, note: 'hook tardío' }); return stop(job, 'Hook tardío: ' + obj.checks.hookTiming.detail + '. Acorta la primera frase del guion (pregunta antes de 1,5 s) y regenera la voz con autorización'); }
      J.stage(job, 'visual_qa', { status: 'pending_judgement', objective: obj.score, propsFingerprint: fileHash(path.join(P.out, 'props.json')), evidence: [path.join(job.outDir, vcName, 'contact-sheet.png'), path.join(job.outDir, 'qa', 'visual-objective.json')] });
      return stop(job, `QA objetiva ${obj.score}/40. Mira vc/contact-sheet.png y puntúa: score <id> visual --judged '{…}'`);
    }
    if (st === 'visual_qa' && job.stages.visual_qa?.propsFingerprint && job.stages.visual_qa.propsFingerprint !== fileHash(path.join(P.out, 'props.json'))) { J.transition(job, 'direction', { by, note: 'props cambiadas tras la QA: repetir capturas' }); continue; }
    if (st === 'visual_qa') return stop(job, 'Esperando nota visual');
    if (st === 'render') {
      if (dry) { run(process.execPath, ['tools/claude-studio/render.mjs', path.basename(job.outDir)], { dry }); return stop(job, '[dry-run] render'); }
      const mp4 = path.join(P.out, 'video.mp4'), rKey = keyOf('render', fileHash(path.join(P.out, 'props.json')), fileHash(path.join(P.audio, 'voice.mp3')), fileHash(path.join(ROOT, 'tools/claude-studio/render.mjs')), codeFp());
      // sólo se cachea un render que pasó la auditoría; el mp4 debe seguir siendo el mismo
      const rc = memo(P.out, 'render', rKey, d => d.mp4 && d.mp4 === fileHash(mp4) && !d.audit.issues?.length, () => {
        const dir = path.basename(job.outDir);   // render.mjs busca out/<dir> (en 2D, <slug>-2d)
        const r = run(process.execPath, ['tools/claude-studio/render.mjs', dir], { dry });
        const line = r.stdout.trim().split('\n').reverse().find(l => l.startsWith(dir + ' {'));
        return { audit: line ? JSON.parse(line.slice(dir.length + 1)) : { issues: ['sin auditoría'] }, mp4: fileHash(mp4) }; });
      const audit = rc.data.audit; if (rc.hit) console.log('render en caché');
      J.stage(job, 'render', { status: 'done', output: path.join(job.outDir, 'video.mp4'), fingerprint: fileHash(path.join(P.out, 'video.mp4')) });
      J.transition(job, 'audit', { by }); J.stage(job, 'audit', { status: audit.issues?.length ? 'failed' : 'done', result: audit });
      if (audit.issues?.length) { J.transition(job, 'direction', { by, note: 'auditoría: ' + JSON.stringify(audit.issues) }); return stop(job, 'La auditoría falló; vuelve a dirección'); }
      J.transition(job, 'seo', { by }); continue;
    }
    if (st === 'seo') {
      const pub = path.join(P.out, 'publication.json');
      const sugg = (() => { try { return suggestTitle(narrationOf(readJson(P.script))); } catch { return null; } })(), hint = sugg ? ` Título sugerido (del hook): «${sugg}»` : '';
      if (!fs.existsSync(pub)) return stop(job, 'Escribe publication.json (título, descripción, tags) y vuelve a avanzar.' + hint);
      const chk = seoCheck(readJson(pub)), y = chk.pub.youtube;
      if (chk.rewritten.length && !dry) { fs.copyFileSync(pub, pub + '.bak-' + Date.now()); fs.writeFileSync(pub, JSON.stringify(chk.pub, null, 1) + '\n'); }
      if (!chk.ok) return stop(job, 'SEO: ' + chk.errors.join('; ') + '. Reescribe el título en publication.json y vuelve a avanzar.' + hint);
      J.stage(job, 'seo', { status: 'done', title: y.title, rewritten: chk.rewritten, fingerprint: fileHash(pub) });
      return stop(job, 'Listo para publicar: publish <id> --at <ISO> | --now --confirm');
    }
    if (st === 'scheduled' || st === 'published') { reconcile(job); return stop(job, 'Estado: ' + job.state); }
    return stop(job, 'Nada que avanzar en ' + st);
  }
  return stop(job, 'Demasiadas transiciones seguidas');
}
let DRY = false;   // en dry-run no se persiste ninguna transición
function stop(job, msg) { if (!DRY) J.save(job); console.log(`[${job.jobId}] ${job.state}: ${msg}`); return job; }

function score(job, kind, o) {
  if (kind === 'hook') return scoreHook(job, o);
  const ch = studio.channel(job.channel), gate = ch.gates[kind], evaluator = o.evaluator ?? 'claude', P = paths(job);
  let value, detail;
  if (kind === 'script') {
    if (job.state !== 'script_review') throw Error('El guion se puntúa en script_review (estado: ' + job.state + ')');
    // --criteria '{"hook":22,…}' según script@1; --critical "cifra sin fuente" anula la nota. --value queda para notas globales heredadas.
    const r = studio.rubric('script', 1), critical = o.critical ? String(o.critical).split(';').map(s => s.trim()).filter(Boolean) : [];
    if (o.criteria) {
      const c = JSON.parse(o.criteria);
      for (const k of r.criteria) if (!(c[k.key] >= 0 && c[k.key] <= k.points)) throw Error(`${k.key}: 0–${k.points}`);
      value = r.criteria.reduce((a, k) => a + c[k.key], 0); detail = c;
    } else { value = Number(o.value); if (!(value >= 0 && value <= 100)) throw Error('--criteria {…} o --value 0–100'); }
    if (critical.length) value = 0;
    fs.mkdirSync(path.join(P.out, 'qa'), { recursive: true });
    fs.writeFileSync(path.join(P.out, 'qa', `script-${evaluator}.json`), JSON.stringify({ rubric: 'script@1', evaluator, value, criteria: detail ?? null, critical, note: o.note }, null, 1));
    J.stage(job, 'script_review', { status: 'done', score: { value, rubric: 'script@1', evaluator, critical, note: o.note }, fingerprint: fileHash(P.script) });
    J.transition(job, value >= gate.min ? 'voice' : 'script', { by: evaluator, note: `guion ${value}` });
  } else if (kind === 'visual') {
    if (job.state !== 'visual_qa') throw Error('Lo visual se puntúa en visual_qa (estado: ' + job.state + ')');
    const r = studio.rubric('visual', 1), judged = JSON.parse(o.judged);
    for (const c of r.judged) { const v = judged[c.key]; if (!(v >= 0 && v <= c.points)) throw Error(`${c.key}: 0–${c.points}`); }
    const obj = readJson(path.join(P.out, 'qa', 'visual-objective.json'));
    if (job.stages.visual_qa?.propsFingerprint !== fileHash(path.join(P.out, 'props.json'))) throw Error('Las props cambiaron desde la QA objetiva: vuelve a avanzar desde dirección');
    value = obj.score + r.judged.reduce((a, c) => a + judged[c.key], 0); detail = { objective: obj.criteria, judged };
    fs.writeFileSync(path.join(P.out, 'qa', `visual-${evaluator}.json`), JSON.stringify({ rubric: 'visual@1', evaluator, value, ...detail, note: o.note }, null, 1));
    J.stage(job, 'visual_qa', { status: 'done', score: { value, rubric: 'visual@1', evaluator, note: o.note } });
    J.transition(job, value >= gate.min ? 'render' : 'direction', { by: evaluator, note: `visual ${value}` });
  } else throw Error('score script|visual');
  return stop(job, `${kind} ${value}/100 (mínimo ${gate.min}, objetivo ${gate.target})`);
}

// Hook V4.1: puerta editorial independiente de la de guion/visual. --criteria '{"visualHook":90,…}' (0–100 o null = no evaluado), --review script|frames|motion|human.
function scoreHook(job, o) {
  const P = paths(job), evaluator = o.evaluator ?? 'claude', r = studio.rubric('hook', 1);
  const res = hook.evaluate(r, JSON.parse(o.criteria ?? '{}'), o.review ?? 'script');
  const issues = res.review === 'script' && P.script && fs.existsSync(P.script) ? hook.checkScript(readJson(P.script)) : [];
  const rec = { rubric: 'hook@1', evaluator, ...res, structure: issues, ok: res.ok && !issues.length, note: o.note, at: new Date().toISOString(), scriptFingerprint: fileHash(P.script) };
  fs.mkdirSync(path.join(P.out, 'qa'), { recursive: true });
  fs.writeFileSync(path.join(P.out, 'qa', `hook-${res.review}-${evaluator}.json`), JSON.stringify(rec, null, 1));
  // sin evaluar ≠ suspenso: una revisión de guion no puede juzgar la estética; sólo los mínimos y la estructura suspenden
  const failed = res.failures.length || issues.length;
  J.stage(job, 'hook_' + res.review, { status: failed ? 'failed' : res.notEvaluated.length ? 'incomplete' : res.pass ? 'done' : 'provisional', score: { value: res.value, rubric: 'hook@1', evaluator }, failures: [...res.failures, ...issues.map(i => i.code + ': ' + i.detail)], notEvaluated: res.notEvaluated, fingerprint: rec.scriptFingerprint });
  return stop(job, `hook (${res.review}) ${res.value ?? 'sin nota'}/100 · ${!failed && res.notEvaluated.length ? 'incompleto, sin evaluar: ' + res.notEvaluated.join(', ') : rec.ok ? (res.pass ? 'aprobado' : 'provisional: falta revisión en movimiento') : 'NO pasa: ' + [...res.failures, ...issues.map(i => i.code), ...res.notEvaluated.map(k => k + ' sin evaluar')].join('; ')}`);
}
// Guiones con campos Hook V4.1: sin revisión de guion aprobada (al menos provisional) y vigente no se paga voz (QA_PENDING).
export function hookVoiceGate(job, script, fp) {
  if (!hook.hasHookFields(script)) return null;   // guiones anteriores: sin cambios
  const st = job.stages.hook_script;
  if (!st || st.fingerprint !== fp) return 'QA_PENDING: puntúa el gancho antes de la voz: score <id> hook --review script --criteria \'{…}\'';
  if (st.status === 'failed') return 'QA_PENDING: el gancho no pasa (' + st.failures.join('; ') + ')';
  return null;
}

export function publish(job, o, run = sh) {
  const was = job.state; reconcile(job);   // concilia antes de actuar: un ledger publicado fuera del runner no se vuelve a publicar
  if (job.state === 'published') throw Error('Ya publicada en todas las plataformas del formato (ledgers): nada que publicar');
  const retry = job.state === 'scheduled' && (job.stages.publish?.status === 'partial' || was === 'seo');   // reintento: sólo lo que falta
  if (!retry && (job.state !== 'seo' || job.stages.seo?.status !== 'done')) throw Error('Publicar requiere SEO hecho (estado: ' + job.state + ')');
  if (!o.confirm && !o['dry-run']) throw Error('Indica --dry-run o --confirm');
  if (!!o.at === !!o.now) throw Error('Indica --at <ISO> o --now');
  const dry = !!o['dry-run'], out = job.outDir, P = paths(job), plats = studio.channel(job.channel).formats[job.format].platforms;
  const has = f => fs.existsSync(path.join(P.out, f));
  const steps = {   // idempotente: el ledger de la plataforma manda
    youtube: () => { if (has('youtube-publication.json')) return;
      run('npx', ['tsx', 'tools/social/publish.ts', out, '--confirm'], { dry });
      if (o.at) run('npx', ['tsx', 'tools/social/schedule.ts', out, '--at=' + o.at, '--confirm'], { dry });
      else run('npx', ['tsx', 'tools/social/visibility.ts', out, 'public', '--confirm'], { dry }); },
    instagram: () => { if (has('instagram-schedule.json')) return;
      const ig = 'tools/social/instagram/cli.mjs', led = has('instagram-publication.json') ? readJson(path.join(P.out, 'instagram-publication.json')) : null;
      if (led?.state === 'published') return;
      // Fallo previo con contenedor creado (p. ej. ProcessingFailedError): reanudar si quedó FINISHED/IN_PROGRESS, reintentar si ERROR/EXPIRED.
      if (led?.containerId) { try { run('node', [ig, 'resume', out, '--confirm'], { dry }); } catch (e) { if (!/use retry/.test(e.message)) throw e; run('node', [ig, 'retry', out, '--confirm'], { dry }); } return; }
      if (led) throw Error('Ledger de Instagram en estado ' + led.state + ' sin contenedor: revisar a mano');
      run('node', [ig, o.at ? 'schedule' : 'publish', out, ...(o.at ? ['--at=' + o.at] : []), '--confirm'], { dry }); },
    tiktok: () => { if (!has('tiktok-publication.json')) run('npx', ['tsx', 'tools/social/tiktok/cli.ts', 'publish', out, '--confirm'], { dry }); },
  };
  const errors = {};
  for (const p of plats) { if (job.publications?.[p]?.manual) continue; try { steps[p]?.(); } catch (e) { errors[p] = String(e.message).slice(0, 500); } }
  if (dry) return stop(job, '[dry-run] publicación');
  const failed = Object.keys(errors);
  J.stage(job, 'publish', { status: failed.length ? 'partial' : 'done', errors, pending: failed, when: o.at ? { at: o.at } : { now: true } });
  if (job.state === 'seo') J.transition(job, 'scheduled', { by: o.by ?? 'claude', note: (o.at ? 'programado ' + o.at : 'publicado ya') + (failed.length ? ' (parcial, fallan: ' + failed.join(',') + ')' : '') });
  reconcile(job); const na = nextAction(job);
  stop(job, failed.length ? 'Publicación parcial; reintenta: ' + failed.join(', ') + '\n  → ' + na.command + (na.warning ? '\n  ⚠ ' + na.warning : '') : 'Publicación lanzada');
  if (failed.length) throw Error('Publicación parcial, fallan: ' + failed.map(p => `${p} (${errors[p].slice(0, 120)})`).join('; '));
  return job;
}

// Lee los ledgers de cada plataforma (fuente de verdad) y actualiza la ficha.
export function reconcile(job) {
  const P = paths(job), rd = f => { try { return readJson(path.join(P.out, f)); } catch { return null; } };
  const yt = rd('youtube-publication.json'), ig = rd('instagram-publication.json'), igq = rd('instagram-schedule.json'), tt = rd('tiktok-publication.json');
  const pubs = {};
  if (yt) { const s = yt.status ?? {}; pubs.youtube = { id: yt.id, url: yt.url, state: s.privacyStatus === 'public' || Date.parse(s.publishAt) <= Date.now() ? 'published' : s.publishAt ? 'scheduled' : 'private', publishAt: s.publishAt }; }
  if (ig) pubs.instagram = { id: ig.mediaId, state: ig.state === 'published' || ig.mediaId ? 'published' : ig.state };   // como cli.mjs: mediaId = publicado
  else if (igq) pubs.instagram = { state: 'queued', at: igq.at };
  if (tt) pubs.tiktok = { state: tt.status?.status === 'PUBLISH_COMPLETE' ? 'published' : 'inbox' };
  const man = rd('manual-publications.json') ?? {};   // publicaciones hechas a mano: sólo cubren plataformas que el ledger no da por publicadas
  for (const [p, m] of Object.entries(man)) if (pubs[p]?.state !== 'published') pubs[p] = { id: m.id, url: m.url, state: 'published', manual: true };
  job.publications = pubs;
  const plats = studio.channel(job.channel).formats[job.format].platforms;
  const done = plats.every(p => ['published', 'inbox'].includes(pubs[p]?.state));
  if (job.state === 'seo' && Object.keys(pubs).length) J.transition(job, 'scheduled', { by: 'reconcile', note: 'ledgers de publicación presentes' });   // ficha atascada tras publicación parcial
  if (job.state === 'scheduled' && done) J.transition(job, 'published', { by: 'reconcile' });
  const pend = job.stages.publish?.pending;   // intento parcial ya resuelto fuera del runner
  if (job.stages.publish?.status === 'partial' && pend?.length && pend.every(p => ['published', 'inbox'].includes(pubs[p]?.state))) J.stage(job, 'publish', { status: 'done', errors: {}, pending: [], reconciled: true });
  return job;
}

// Registra una publicación hecha fuera del runner. Nunca borra ni modifica ledgers: sólo añade a manual-publications.json (que reconcile lee).
const HOSTS = { youtube: /(^|\.)(youtube\.com|youtu\.be)$/, instagram: /(^|\.)instagram\.com$/, tiktok: /(^|\.)tiktok\.com$/ };
export function markPublished(job, { platform, url, id }) {
  const plats = studio.channel(job.channel).formats[job.format].platforms;
  if (!plats.includes(platform)) throw Error(`Plataforma inválida: ${platform} (válidas: ${plats.join(', ')})`);
  let u; try { u = new URL(url); } catch { throw Error('URL inválida'); }
  if (u.protocol !== 'https:' || !HOSTS[platform].test(u.hostname)) throw Error(`La URL no es https de ${platform}`);
  reconcile(job);
  if (job.publications[platform]?.state === 'published') throw Error(`${platform} ya figura publicada (${job.publications[platform].manual ? 'manual' : 'ledger'}): no se sobrescribe`);
  const f = path.join(paths(job).out, 'manual-publications.json');
  let man = {}; try { man = readJson(f); } catch {}
  fs.writeFileSync(f, JSON.stringify({ ...man, [platform]: { url: u.href, id: id ?? null, at: new Date().toISOString() } }, null, 1));
  reconcile(job); J.save(job);
  console.log(`[${job.jobId}] ${job.state} | ${fmtPubs(job.publications)}`); return job;
}

// Siguiente paso exacto de una ficha (sin ejecutar nada): plataformas pendientes y comando de reintento (sólo reintenta lo que falta; el ledger manda).
const DONE = ['published', 'inbox', 'scheduled', 'queued', 'private'];
export function nextAction(job) {
  if (job.state === 'seo' && job.stages.seo?.status === 'done') return { pending: [], command: `node tools/studio/run.mjs publish ${job.jobId} (--at <ISO> | --now) --confirm` };
  if (job.state !== 'scheduled') return { pending: [], command: null };
  const pending = studio.channel(job.channel).formats[job.format].platforms.filter(p => !DONE.includes(job.publications?.[p]?.state)), w = job.stages.publish?.when;
  // Instagram con contenedor atascado (ProcessingFailedError): el reintento hace resume/retry; si el usuario ya lo publicó a mano, hay que registrarlo antes o se duplicaría.
  let ig = null; if (pending.includes('instagram')) { try { ig = readJson(path.join(paths(job).out, 'instagram-publication.json')); } catch {} }
  const warning = ig?.containerId ? `Instagram falló con el contenedor ${ig.containerId} (estado ${ig.state}). Si ya está publicado a mano NO reintentes: node tools/studio/run.mjs mark-published ${job.jobId} --platform instagram --url <https://www.instagram.com/reel/…>` : null;
  return { pending, command: pending.length ? `node tools/studio/run.mjs publish ${job.jobId} ${w?.at ? '--at ' + w.at : '--now'} --confirm` : null, warning };
}

// Resumen de lo que reconcile cambia (o cambiaría con dry: trabaja sobre una copia y no escribe nada).
const snap = j => JSON.stringify([j.state, j.publications, j.stages.publish?.status]);
export function reconcileReport(job, { dry } = {}) {
  const from = job.state, before = snap(job), target = dry ? structuredClone(job) : job;
  reconcile(target);
  const changed = snap(target) !== before;
  if (changed && !dry) J.save(target);
  return { jobId: job.jobId, from, to: target.state, changed, publications: target.publications };
}
const fmtPubs = p => Object.entries(p ?? {}).map(([k, v]) => `${k}=${v.state}`).join(' ') || '-';

// Índice derivado: fichas + producciones heredadas (sólo lectura) → studio/index.json y vista para E:\Operaciones.
function index() {
  const jobs = J.list().map(j => (reconcile(j), J.save(j), j));
  const covered = new Set(jobs.map(j => path.resolve(ROOT, j.outDir)));
  const legacy = [];
  for (const root of ['tools/claude-studio/out', 'out']) {
    const abs = path.join(ROOT, root); if (!fs.existsSync(abs)) continue;
    for (const d of fs.readdirSync(abs)) {
      const dir = path.join(abs, d); if (covered.has(dir) || !fs.existsSync(path.join(dir, 'youtube-publication.json'))) continue;
      const fake = { channel: 'el-cuerpo-en-claro', format: 'short', outDir: path.relative(ROOT, dir), slug: d, state: 'legacy' };
      try { reconcile(fake); } catch {}
      legacy.push({ slug: d, outDir: fake.outDir, publications: fake.publications, legacy: true });
    }
  }
  const idx = { generatedAt: new Date().toISOString(), jobs: jobs.map(j => ({ jobId: j.jobId, channel: j.channel, format: j.format, slug: j.slug, outDir: j.outDir, state: j.state, origin: j.origin, scores: { script: j.stages.script_review?.score?.value ?? null, visual: j.stages.visual_qa?.score?.value ?? null, objective: j.stages.visual_qa?.objective ?? null }, publications: j.publications, metrics: j.metrics, cost: Object.values(j.stages).reduce((a, s) => a + (s.cost?.units ?? 0), 0) })), legacy };
  fs.writeFileSync(path.join(studio.STUDIO, 'index.json'), JSON.stringify(idx, null, 1));
  try { const v = path.join(studio.OPS_DIR, 'vistas'); fs.mkdirSync(v, { recursive: true }); fs.writeFileSync(path.join(v, 'contenido.json'), JSON.stringify(idx, null, 1)); } catch (e) { console.warn('Sin vista en OPS:', e.message); }
  console.log(`índice: ${idx.jobs.length} fichas, ${legacy.length} heredadas`); return idx;
}

export async function main(argv = process.argv.slice(2)) {
  const o = args(argv), [cmd, id, kind] = o._, by = o.by ?? 'claude';
  if (cmd === 'new') {
    const format = o.format ?? 'short', scriptFile = path.join(ROOT, `tools/claude-studio/scripts/${o.slug}.json`);
    const flat = fs.existsSync(scriptFile) && JSON.parse(fs.readFileSync(scriptFile, 'utf8')).estilo === '2d';   // build.mjs escribe los 2D en out/<slug>-2d
    const job = J.create({ channel: o.channel, slug: o.slug, format, origin: o.origin ? { ref: o.origin, why: o.why ?? null } : null, outDir: `tools/claude-studio/out/${o.slug}${flat ? '-2d' : ''}`, script: `tools/claude-studio/scripts/${o.slug}.json`, by });
    console.log(job.jobId); return job;
  }
  if (cmd === 'index') return index();
  if (cmd === 'status') {   // fichas y aviso si el ledger y la ficha no coinciden
    for (const j of J.list()) { const r = reconcileReport(j, { dry: true }); const na = nextAction({ ...j, state: r.to, publications: r.publications }); console.log(`${j.jobId}  ${j.state}  ${fmtPubs(j.publications)}${na.pending.length ? `  ⏳ pendiente: ${na.pending.join(',')} → ${na.command}${na.warning ? '\n    ⚠ ' + na.warning : ''}` : ''}${r.changed ? `  ⚠ desalineada: reconcile → ${r.to} (${fmtPubs(r.publications)})` : ''}`); }
    return;
  }
  if (cmd === 'reconcile' && o.all) {
    const dry = !!(o.dry || o['dry-run']), out = J.list().map(j => reconcileReport(j, { dry }));
    for (const r of out) console.log(`[${r.jobId}] ${dry ? '(dry) ' : ''}${r.changed ? `${r.from} → ${r.to}` : 'sin cambios (' + r.from + ')'} | ${fmtPubs(r.publications)}`);
    return out;
  }
  if (!id) throw Error('Falta jobId');
  const job = J.load(id);
  if (cmd === 'show') { console.log(JSON.stringify(job, null, 1)); return job; }
  DRY = !!o['dry-run'];
  if (cmd === 'advance') return advance(job, { dry: DRY, by });
  if (cmd === 'score') return score(job, kind, o);
  if (cmd === 'publish') return publish(job, { ...o, by });
  if (cmd === 'mark-published') return markPublished(job, { platform: o.platform, url: o.url, id: o.id });
  if (cmd === 'reconcile') { const dry = !!(o.dry || o['dry-run']), r = reconcileReport(job, { dry }); console.log(`[${r.jobId}] ${dry ? '(dry) ' : ''}${r.changed ? `${r.from} → ${r.to}` : 'sin cambios (' + r.from + ')'} | ${fmtPubs(r.publications)}`); return r; }
  throw Error('Comando desconocido: ' + cmd);
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main().catch(e => { console.error(e.message); process.exitCode = 1; });
