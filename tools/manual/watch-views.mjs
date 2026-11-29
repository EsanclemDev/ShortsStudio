#!/usr/bin/env node
// Read-only views watcher for one published production (no AI, no network).
// Checks the local metrics the desktop app syncs (live mode) on the schedule: every 5 min in the 1st hour,
// every 15 min until hour 6, every 30 min until hour 24. Prints a line only on milestones (1h, 6h, 24h), alerts, or stale data.
// Usage: node tools/manual/watch-views.mjs <title-substring> [publishedISO]
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
// --sync: before each check, run the app's own metrics sync headless (SHORTS_HEADLESS_SYNC=1); credentials stay inside the app.
const doSync = process.argv.includes('--sync');
const sync = () => { if (!doSync) return; const r = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['electron', 'desktop/main.cjs'], { env: { ...process.env, SHORTS_HEADLESS_SYNC: '1' }, encoding: 'utf8', timeout: 240000, shell: process.platform === 'win32' }); const line = (r.stdout || '').split(/\r?\n/).find((l) => l.includes('"event"')); if (!line || !line.includes('"synced"')) console.log('SYNC fallo: ' + (line || 'sin respuesta').slice(0, 200)); };

const [needle, publishedArg] = process.argv.slice(2).filter((a) => a !== '--sync');
if (!needle) { console.error('Uso: watch-views.mjs <parte-del-título> [publicadoISO]'); process.exit(1); }
const db = new DatabaseSync('.secrets/desktop/studio.sqlite', { readOnly: true });
const log = 'out/watch-views-' + needle.replace(/[^\w]+/g, '-').slice(0, 40) + '.jsonl';
const snapshot = () => {
  const parts = needle.split('|');
  const rows = db.prepare('SELECT platform,id,at,data FROM video_metrics WHERE ' + parts.map(() => 'data LIKE ?').join(' OR ') + ' ORDER BY at').all(...parts.map((p) => '%' + p + '%'));
  const latest = new Map();
  for (const r of rows) { const d = JSON.parse(r.data); latest.set(r.platform + ':' + r.id, { platform: r.platform, id: r.id, at: r.at, published: d.published, views: d.views ?? null, likes: d.likes ?? null, comments: d.comments ?? null, shares: d.shares ?? null, averageSeconds: d.averageSeconds ?? null }); }
  return [...latest.values()];
};
const first = snapshot();
const published = Date.parse(publishedArg ?? first.map((x) => x.published).filter(Boolean).sort()[0] ?? new Date().toISOString());
const step = (ageH) => (ageH < 1 ? 5 : ageH < 6 ? 15 : 30) * 60000;
const milestones = new Set([1, 6, 24]);
let prev = new Map(first.map((x) => [x.platform, x]));
console.log(`WATCH start · ${needle} · publicado ${new Date(published).toISOString()} · plataformas: ${first.map((x) => x.platform).join(', ') || 'ninguna aún'}`);

const tick = () => {
  sync();
  const now = Date.now(), ageH = (now - published) / 3600000;
  const cur = snapshot();
  fs.appendFileSync(log, JSON.stringify({ at: new Date(now).toISOString(), ageH: +ageH.toFixed(2), metrics: cur }) + '\n');
  for (const m of cur) {
    const p = prev.get(m.platform);
    const staleMin = (now - Date.parse(m.at)) / 60000;
    if (staleMin > 3 * step(ageH) / 60000) console.log(`STALE ${m.platform}: última sincronización hace ${Math.round(staleMin)} min (¿app abierta con métricas en vivo?)`);
    if (p && p.views != null && m.views != null && Date.parse(m.at) > Date.parse(p.at)) {
      const rate = (m.views - p.views) / ((Date.parse(m.at) - Date.parse(p.at)) / 3600000);
      if (p.rate != null && rate > 3 * Math.max(1, p.rate)) console.log(`ALERT despegando ${m.platform}: ${m.views} vistas, ${Math.round(rate)}/h`);
      m.rate = rate;
    } else if (p) m.rate = p.rate;
  }
  prev = new Map(cur.map((x) => [x.platform, x]));
  for (const h of milestones) if (ageH >= h) { milestones.delete(h); console.log(`MILESTONE ${h}h · ` + cur.map((x) => `${x.platform}: ${x.views ?? 'n/d'} vistas, ${x.likes ?? 'n/d'} likes, ${x.comments ?? 'n/d'} coment.`).join(' · ')); }
  if (ageH >= 24) { console.log('WATCH end'); process.exit(0); }
  setTimeout(tick, step(ageH));
};
tick();
