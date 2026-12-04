// Recolector de métricas (sólo lectura en las APIs): una instantánea por pieza, plataforma y ventana (1h, 24h, 72h, 7d, 14d).
// Uso: node tools/studio/metrics.mjs [--dry-run]   → añade filas a <OPS>/STATS_LEDGER.jsonl y actualiza job.metrics.
// shortcut: TikTok no se mide (el scope actual sólo sube al inbox); añadirlo cuando haya video.list aprobado.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const studio = require('./studio.cjs'), J = require('./job.cjs');
const ROOT = studio.ROOT, LEDGER = path.join(studio.OPS_DIR, 'STATS_LEDGER.jsonl');
const H = 3600e3, WINDOWS = [['14d', 336 * H], ['7d', 168 * H], ['72h', 72 * H], ['24h', 24 * H], ['1h', H]];

export const windowOf = ageMs => (WINDOWS.find(([, ms]) => ageMs >= ms) ?? [null])[0];

function cli(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' && cmd === 'npx', timeout: 120e3 });
  if (r.status !== 0) throw Error((r.stderr || r.stdout || '').slice(-400));
  return JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
}
const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v); // ausente → null, nunca 0
const base = (it, now, platform, w) => ({ date: new Date(now).toISOString().slice(0, 10), at: new Date(now).toISOString(), slug: it.slug, jobId: it.jobId, platform, window: w });
// s = salida de stats.ts, a = salida de yt-analytics.ts (o null).
export const ytRow = (it, s, a, now, w) => ({ ...base(it, now, 'youtube', w), videoId: s.id ?? it.publications?.youtube?.id, views: num(s.viewCount), likes: num(s.likeCount), comments: num(s.commentCount), avgViewPct: num(a?.averageViewPercentage), avgViewSec: num(a?.averageViewDuration), shares: num(a?.shares), trafficSources: a?.trafficSources ?? null, subsGained: num(a?.subscribersGained), source: 'youtube-api' });
// s = salida de `cli.mjs stats` ({remote, insights}).
export const igRow = (it, s, now, w) => { const i = s.insights ?? {}; return { ...base(it, now, 'instagram', w), mediaId: s.remote?.id, likes: num(s.remote?.like_count), comments: num(s.remote?.comments_count), reach: num(i.reach), plays: num(i.views), views: num(i.views), shares: num(i.shares), saved: num(i.saved), avgWatchMs: num(i.ig_reels_avg_watch_time), source: 'instagram-api' }; };
const D = v => (v == null ? '—' : v);
// Campos que YouTube Analytics tarda hasta ~48-72 h en dar: null ahí es «pendiente», no un valor final.
const YT_KEY = ['avgViewPct', 'avgViewSec', 'trafficSources'], PEND = 'pendiente (la API aún no lo da)';
export const pendingOf = r => (r.platform === 'youtube' ? YT_KEY.filter(k => r[k] == null) : []);
// Un null nuevo nunca pisa un valor real anterior.
export const mergeRow = (prior, row) => { const m = { ...row }; for (const k in prior ?? {}) if (m[k] == null && prior[k] != null) m[k] = prior[k]; delete m.pending; return { ...m, pending: pendingOf(m) }; };
const C = (r, k, v) => (r.pending?.includes(k) ? PEND : D(v));
const topSource = r => { const e = Object.entries(r.trafficSources ?? {}), t = e.reduce((n, [, v]) => n + v, 0), m = e.sort((x, y) => y[1] - x[1])[0]; return m && t ? `${m[0]} ${Math.round(100 * m[1] / t)}%` : '—'; };
// Markdown de las filas de ventana 24h/72h (YouTube + Instagram).
export function report(rows, { now = Date.now() } = {}) {
  const sel = rows.filter(r => ['24h', '72h'].includes(r.window)), yt = sel.filter(r => r.platform === 'youtube'), ig = sel.filter(r => r.platform === 'instagram');
  let md = `## Métricas ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} UTC\n\n### YouTube\n\n| Short | Ventana | Vistas | % visto medio | Duración media (s) | Fuente principal | Likes | Compartidos |\n|---|---|---|---|---|---|---|---|\n`;
  md += yt.map(r => `| ${r.slug} | ${r.window} | ${D(r.views)} | ${C(r, 'avgViewPct', r.avgViewPct)} | ${C(r, 'avgViewSec', r.avgViewSec)} | ${r.pending?.includes('trafficSources') ? PEND : topSource(r)} | ${D(r.likes)} | ${D(r.shares)} |`).join('\n') + '\n';
  if (ig.length) md += `\n### Instagram\n\n| Short | Ventana | Plays | Alcance | Compartidos | Guardados | Visto medio (ms) |\n|---|---|---|---|---|---|---|\n` + ig.map(r => `| ${r.slug} | ${r.window} | ${D(r.plays)} | ${D(r.reach)} | ${D(r.shares)} | ${D(r.saved)} | ${D(r.avgWatchMs)} |`).join('\n') + '\n';
  return md;
}
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

// Los parámetros por defecto son los reales; el test inyecta ledger/opsDir/idx/run/jobs sin red.
export function collect({ dry = false, now = Date.now(), ledger = LEDGER, opsDir = studio.OPS_DIR, idx = readJson(path.join(studio.STUDIO, 'index.json')) ?? { jobs: [], legacy: [] }, run = cli, jobs = J } = {}) {
  // Última fila fusionada por pieza/plataforma/ventana. La ventana sólo se cierra si no le faltan campos clave: mientras la API dé null se reintenta.
  const last = new Map(), K = r => `${r.slug}|${r.platform}|${r.window}`;
  for (const r of fs.existsSync(ledger) ? fs.readFileSync(ledger, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []) if (r.window) last.set(K(r), mergeRow(last.get(K(r)), r));
  const done = k => last.has(k) && !last.get(k).pending.length;
  const rows = [];
  // Añade la fila sólo si es nueva o completa algún campo pendiente (no duplica filas).
  const keep = row => { const prior = last.get(K(row)), m = mergeRow(prior, row); if (prior && m.pending.length >= prior.pending.length) return; last.set(K(m), m); rows.push(m); };
  for (const it of [...idx.jobs, ...idx.legacy]) {
    const dir = path.resolve(ROOT, it.outDir ?? ''), pubs = it.publications ?? {};
    if (pubs.youtube?.state === 'published') {
      const led = readJson(path.join(dir, 'youtube-publication.json')), at = Date.parse(led?.status?.publishAt ?? led?.uploadedAt ?? '') || fs.statSync(path.join(dir, 'youtube-publication.json')).mtimeMs;
      const w = windowOf(now - at);
      if (w && !done(`${it.slug}|youtube|${w}`)) {
        const s = dry ? {} : run('npx', ['tsx', 'tools/social/stats.ts', it.outDir]);
        let a = null; if (!dry) try { a = run('npx', ['tsx', 'tools/social/yt-analytics.ts', it.outDir]); } catch { /* Analytics aún sin datos o sin permiso: campos null */ }
        keep(ytRow(it, s, a, now, w));
      }
    }
    if (pubs.instagram?.state === 'published') {
      const s = dry ? { remote: {} } : run('node', ['tools/social/instagram/cli.mjs', 'stats', it.outDir]), at = Date.parse(s.remote?.timestamp ?? '') || now;
      const w = windowOf(now - at);
      if (w && !done(`${it.slug}|instagram|${w}`)) keep(igRow(it, s, now, w));
    }
  }
  if (dry) { console.log(rows); if (rows.some(r => r.platform === 'youtube' && ['24h', '72h'].includes(r.window))) console.log(report(rows, { now })); return rows; }
  if (rows.length) fs.appendFileSync(ledger, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  if (rows.some(r => r.platform === 'youtube' && ['24h', '72h'].includes(r.window))) {
    const f = path.join(opsDir, 'informes', `${new Date(now).toISOString().slice(0, 10)}-metricas-shorts.md`), md = report(rows, { now });
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, fs.existsSync(f) ? fs.readFileSync(f, 'utf8') + '\n' + md : `# Métricas de Shorts\n\n${md}`);
  }
  for (const r of rows) if (r.jobId) { const j = jobs.load(r.jobId); (j.metrics[r.platform] ??= {})[r.window] = r; if (r.window === '7d' && j.state === 'published') jobs.transition(j, 'measured', { by: 'metrics' }); jobs.save(j); }
  console.log(`métricas: ${rows.length} instantáneas nuevas`); return rows;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) try { collect({ dry: process.argv.includes('--dry-run') }); } catch (e) { console.error(e.message); process.exitCode = 1; }
