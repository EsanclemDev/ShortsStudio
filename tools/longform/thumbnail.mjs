#!/usr/bin/env node
// Miniatura procedural 1280×720 sólo con FFmpeg. Uso: node tools/longform/thumbnail.mjs <spec.json> <out.png>
// spec: { bg?: png del motor, big: "LÍNEA1\nLÍNEA2", small?: string, badge?: string, accent?: "0xff8a1f" }
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
const [specArg, outArg] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(resolve(specArg), 'utf8')); const base = dirname(resolve(specArg));
const tmp = mkdtempSync(join(tmpdir(), 'thumb-')); const A = spec.accent || '0xff8a1f';
const esc = (f) => f.replace(/\\/g, '/').replace(':', '\\:');
const FONT = esc('C:/Windows/Fonts/arialbd.ttf'); let n = 0;
const tf = (s) => { const f = join(tmp, `t${n++}.txt`); writeFileSync(f, s); return esc(f); };
const lines = spec.big.split('\n');
const parts = [];
parts.push(`drawbox=x=40:y=150:w=16:h=${lines.length * 150 + 20}:color=${A}:t=fill`);
lines.forEach((l, i) => parts.push(`drawtext=fontfile='${FONT}':textfile='${tf(l)}':fontsize=140:fontcolor=${i === lines.length - 1 ? A : 'white'}:borderw=10:bordercolor=black:x=80:y=${160 + i * 150}`));
if (spec.small) parts.push(`drawtext=fontfile='${FONT}':textfile='${tf(spec.small)}':fontsize=44:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=14:x=80:y=${190 + lines.length * 150}`);
if (spec.badge) parts.push(`drawtext=fontfile='${FONT}':textfile='${tf(spec.badge)}':fontsize=54:fontcolor=black:box=1:boxcolor=${A}:boxborderw=16:x=40:y=40`);
const inputs = ['-f', 'lavfi', '-i', 'gradients=s=1280x720:c0=0x07111c:c1=0x1d3d5c:x0=0:y0=0:x1=1280:y1=720:d=1'];
let g;
if (spec.bg) { inputs.push('-i', resolve(base, spec.bg)); g = `[1:v]scale=620:-2,crop=620:720:0:(ih-720)/3,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*min(1,X/160)'[img];[0:v][img]overlay=x=660:y=0,` + parts.join(',') + '[v]'; }
else g = '[0:v]' + parts.join(',') + '[v]';
writeFileSync(join(tmp, 'f.txt'), g);
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-/filter_complex', join(tmp, 'f.txt'), '-map', '[v]', '-frames:v', '1', resolve(outArg)], { stdio: 'inherit' });
console.log('OK', resolve(outArg));
