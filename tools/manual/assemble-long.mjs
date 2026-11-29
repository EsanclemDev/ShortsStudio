#!/usr/bin/env node
// Assemble a long-form video from several rendered productions (out/<id>/video.mp4), in order.
// Usage: node tools/manual/assemble-long.mjs --out out/long-<name> [--titles "Intro|Nariz|…"] [--allow-unapproved] <id1> <id2> …
// Writes <out>/video.mp4 (1080x1920 kept as-is, re-encoded H.264/AAC, 30 fps) and <out>/chapters.txt for the YouTube description.
// Read-only on the source productions; refuses productions that did not pass the quality gate unless --allow-unapproved.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '../..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
const outDir = opt('--out');
const titles = (opt('--titles') ?? '').split('|').map((s) => s.trim()).filter(Boolean);
const allowUnapproved = flag('--allow-unapproved');
const ids = args;
if (!outDir || ids.length < 2) { console.error('Uso: assemble-long.mjs --out out/long-<nombre> [--titles "A|B|…"] <id1> <id2> …'); process.exit(1); }

const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const approved = (id, dir) => {
  const gate = read(path.join(dir, 'quality-gate.json'));
  if (gate?.pass === true || gate?.qualityPassed === true) return true;
  const m = /^desktop-([a-f0-9-]{36})-[a-f0-9-]{36}$/.exec(id);
  const job = m ? read(path.join(root, '.secrets', 'desktop', 'production-jobs', m[1] + '.json')) : null;
  return job?.videoKey === id && job.result === 'review_required' && job.qualityGate?.pass === true;
};
const duration = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]).toString().trim());

const parts = ids.map((id, i) => {
  if (!/^[\w-]+$/.test(id)) throw Error('ID inválido: ' + id);
  const dir = path.join(root, 'out', id), file = path.join(dir, 'video.mp4');
  if (!fs.existsSync(file)) throw Error('Sin video.mp4 (renderiza primero): ' + id);
  if (!allowUnapproved && !approved(id, dir)) throw Error('No ha pasado la puerta de calidad: ' + id + ' (usa --allow-unapproved sólo para borradores)');
  const title = titles[i] ?? read(path.join(dir, 'video.json'))?.title ?? id;
  return { id, file, title, seconds: duration(file) };
});

const out = path.resolve(root, outDir);
if (fs.existsSync(path.join(out, 'video.mp4'))) throw Error('Ya existe ' + path.join(out, 'video.mp4') + ': elige otro --out (no se sobrescribe)');
fs.mkdirSync(out, { recursive: true });

// Normalize every part (fps, pixel format, audio rate/channels) and concatenate in one ffmpeg pass.
const inputs = parts.flatMap((p) => ['-i', p.file]);
const chains = parts.map((_, i) => `[${i}:v]fps=30,format=yuv420p,setsar=1[v${i}];[${i}:a]aresample=48000,aformat=channel_layouts=stereo[a${i}]`).join(';');
const concat = parts.map((_, i) => `[v${i}][a${i}]`).join('') + `concat=n=${parts.length}:v=1:a=1[v][a]`;
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...inputs, '-filter_complex', chains + ';' + concat, '-map', '[v]', '-map', '[a]',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', path.join(out, 'video.mp4')], { stdio: 'inherit' });

// YouTube chapters: first must be 0:00, each ≥10 s.
let t = 0;
const stamp = (s) => { const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${String(r).padStart(2, '0')}`; };
const chapters = parts.map((p) => { const line = `${stamp(t)} ${p.title}`; t += p.seconds; return line; });
fs.writeFileSync(path.join(out, 'chapters.txt'), chapters.join('\n') + '\n');
fs.writeFileSync(path.join(out, 'assembly.json'), JSON.stringify({ at: new Date().toISOString(), parts: parts.map(({ id, title, seconds }) => ({ id, title, seconds })), total: t }, null, 2));
console.log(`OK · ${parts.length} partes · ${stamp(t)} · ${path.join(out, 'video.mp4')}\n${chapters.join('\n')}`);
