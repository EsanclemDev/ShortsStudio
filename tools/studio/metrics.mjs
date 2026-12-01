// Recolector de métricas (sólo lectura en las APIs): una instantánea por pieza, plataforma y ventana (1h, 24h, 7d, 14d).
// Uso: node tools/studio/metrics.mjs [--dry-run]   → añade filas a <OPS>/STATS_LEDGER.jsonl y actualiza job.metrics.
// shortcut: TikTok no se mide (el scope actual sólo sube al inbox); añadirlo cuando haya video.list aprobado.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const studio = require('./studio.cjs'), J = require('./job.cjs');
const ROOT = studio.ROOT, LEDGER = path.join(studio.OPS_DIR, 'STATS_LEDGER.jsonl');
const H = 3600e3, WINDOWS = [['14d', 336 * H], ['7d', 168 * H], ['24h', 24 * H], ['1h', H]];

export const windowOf = ageMs => (WINDOWS.find(([, ms]) => ageMs >= ms) ?? [null])[0];

function cli(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' && cmd === 'npx', timeout: 120e3 });
  if (r.status !== 0) throw Error((r.stderr || r.stdout || '').slice(-400));
  return JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
}
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

export function collect({ dry = false, now = Date.now() } = {}) {
  const idx = readJson(path.join(studio.STUDIO, 'index.json')) ?? { jobs: [], legacy: [] };
  const seen = new Set((fs.existsSync(LEDGER) ? fs.readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []).filter(r => r.window).map(r => `${r.slug}|${r.platform}|${r.window}`));
  const rows = [];
  for (const it of [...idx.jobs, ...idx.legacy]) {
    const dir = path.join(ROOT, it.outDir ?? ''), pubs = it.publications ?? {};
    if (pubs.youtube?.state === 'published') {
      const led = readJson(path.join(dir, 'youtube-publication.json')), at = Date.parse(led?.status?.publishAt ?? led?.uploadedAt ?? '') || fs.statSync(path.join(dir, 'youtube-publication.json')).mtimeMs;
      const w = windowOf(now - at);
      if (w && !seen.has(`${it.slug}|youtube|${w}`)) {
        const s = dry ? {} : cli('npx', ['tsx', 'tools/social/stats.ts', it.outDir]);
        rows.push({ date: new Date(now).toISOString().slice(0, 10), at: new Date(now).toISOString(), slug: it.slug, jobId: it.jobId, platform: 'youtube', window: w, videoId: s.id ?? pubs.youtube.id, views: +s.viewCount || 0, likes: +s.likeCount || 0, comments: +s.commentCount || 0, source: 'youtube-api' });
      }
    }
    if (pubs.instagram?.state === 'published') {
      const s = dry ? { remote: {} } : cli('node', ['tools/social/instagram/cli.mjs', 'stats', it.outDir]), at = Date.parse(s.remote?.timestamp ?? '') || now;
      const w = windowOf(now - at);
      if (w && !seen.has(`${it.slug}|instagram|${w}`)) rows.push({ date: new Date(now).toISOString().slice(0, 10), at: new Date(now).toISOString(), slug: it.slug, jobId: it.jobId, platform: 'instagram', window: w, mediaId: s.remote?.id, likes: s.remote?.like_count ?? 0, comments: s.remote?.comments_count ?? 0, source: 'instagram-api' });
    }
  }
  if (dry) { console.log(rows); return rows; }
  if (rows.length) fs.appendFileSync(LEDGER, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  for (const r of rows) if (r.jobId) { const j = J.load(r.jobId); (j.metrics[r.platform] ??= {})[r.window] = r; if (r.window === '7d' && j.state === 'published') J.transition(j, 'measured', { by: 'metrics' }); J.save(j); }
  console.log(`métricas: ${rows.length} instantáneas nuevas`); return rows;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) try { collect({ dry: process.argv.includes('--dry-run') }); } catch (e) { console.error(e.message); process.exitCode = 1; }
