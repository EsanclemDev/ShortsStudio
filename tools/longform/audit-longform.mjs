#!/usr/bin/env node
// Auditoría FFmpeg de un vídeo largo: resolución, audio presente, negro y silencios.
// Uso: node tools/longform/audit-longform.mjs <video.mp4> [--allow-silence]
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
const file = resolve(process.argv[2] || ''); const allowSilence = process.argv.includes('--allow-silence');
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' }));
const v = probe.streams.find(s => s.codec_type === 'video'), hasAudio = probe.streams.some(s => s.codec_type === 'audio');
const log = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-vf', 'blackdetect=d=0.1:pix_th=0.10', ...(hasAudio ? ['-af', 'silencedetect=noise=-50dB:d=2'] : []), '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const black = [...log.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map(m => ({ start: +m[1], end: +m[2] }));
const silence = []; let s0 = null;
for (const m of log.matchAll(/silence_(start|end): ([\d.]+)/g)) { if (m[1] === 'start') s0 = +m[2]; else { silence.push({ start: s0, end: +m[2] }); s0 = null; } }
const duration = +probe.format.duration; if (s0 !== null) silence.push({ start: s0, end: duration });
const issues = [];
if (!hasAudio) issues.push('AUDIO_MISSING');
if (black.some(b => b.start < 0.1)) issues.push('BLACK_INITIAL_FRAMES');
if (black.some(b => b.start >= 0.1)) issues.push('BLACK_INTERVAL');
if (silence.length && !allowSilence) issues.push('SILENCE');
const report = { ok: issues.length === 0, file, width: v.width, height: v.height, duration, hasAudio, black, silence, issues };
writeFileSync(join(dirname(file), 'audit.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2)); process.exit(report.ok ? 0 : 1);
