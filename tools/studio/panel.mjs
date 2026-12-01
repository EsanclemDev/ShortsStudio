// Genera los datos del panel móvil (Artifact «Panel El Cuerpo en Claro») a partir de studio/index.json y STATS_LEDGER.
// Uso: node tools/studio/panel.mjs → studio/panel/{piezas,metricas}.json, que se suben como archivos del panel.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const studio = require('./studio.cjs');
const out = path.join(studio.STUDIO, 'panel'); fs.mkdirSync(out, { recursive: true });
const idx = JSON.parse(fs.readFileSync(path.join(studio.STUDIO, 'index.json'), 'utf8'));
const title = dir => { try { return JSON.parse(fs.readFileSync(path.join(studio.ROOT, dir, 'publication.json'), 'utf8')).youtube?.title ?? null; } catch { return null; } };
const piezas = [...idx.jobs, ...idx.legacy].map(it => ({
  pieza: it.slug, titulo: title(it.outDir), estado: it.state ?? 'heredada', formato: it.format ?? 'short',
  youtube: it.publications?.youtube?.state ?? null, instagram: it.publications?.instagram?.state ?? null, tiktok: it.publications?.tiktok?.state ?? null,
  nota_guion: it.scores?.script ?? null, nota_visual: it.scores?.visual ?? null,
}));
const ledger = path.join(studio.OPS_DIR, 'STATS_LEDGER.jsonl');
const metricas = fs.readFileSync(ledger, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(r => r.window && r.platform)
  .map(r => ({ fecha: r.at, pieza: r.slug, plataforma: r.platform, ventana: r.window, vistas: r.views ?? null, likes: r.likes ?? 0, comentarios: r.comments ?? 0 }));
fs.writeFileSync(path.join(out, 'piezas.json'), '[\n' + piezas.map(p => JSON.stringify(p)).join(',\n') + '\n]\n');
fs.writeFileSync(path.join(out, 'metricas.json'), '[\n' + metricas.map(p => JSON.stringify(p)).join(',\n') + '\n]\n');
console.log(`panel: ${piezas.length} piezas, ${metricas.length} métricas → ${out}`);
