#!/usr/bin/env node
// Monta un vídeo largo 16:9 (1920×1080) sólo con FFmpeg y gráficos procedurales.
// Uso: node tools/longform/build-longform.mjs <guion.json> <outDir>
// Sin IA ni créditos. Voz existente (audio.voice) o silencio como placeholder.
// Tipos de plano por capítulo (shot.type): title | diagram | engine | statement
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join, relative } from 'node:path';

const [, , scriptArg, outArg] = process.argv;
if (!scriptArg || !outArg) { console.error('Uso: build-longform.mjs <guion.json> <outDir>'); process.exit(2); }
const scriptPath = resolve(scriptArg);
const base = dirname(scriptPath);
const outDir = resolve(outArg);
const work = join(outDir, 'work');
mkdirSync(work, { recursive: true });
const S = JSON.parse(readFileSync(scriptPath, 'utf8'));
const W = S.width || 1920, H = S.height || 1080, FPS = S.fps || 30;
const TD = S.transition?.duration ?? 0.5;
const TT = S.transition?.type || 'fade';
const pal = { bg0: '0x0b1622', bg1: '0x16324a', accent: '0xff8a1f', text: 'white', soft: '0x9fb6c8', ...(S.palette || {}) };
const FONT = (S.font || 'C:/Windows/Fonts/arialbd.ttf').replace(/\\/g, '/').replace(':', '\\:');
const p = (f) => resolve(base, f);

const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'], cwd: work });
let txtN = 0;
const txt = (s) => { const f = `t${txtN++}.txt`; writeFileSync(join(work, f), String(s)); return f; };
const fadeIn = (t0, d = 0.4) => `alpha='if(lt(t,${t0}),0,min(1,(t-${t0})/${d}))'`;
const dt = (s, o) => `drawtext=fontfile='${FONT}':textfile='${txt(s)}':fontcolor=${o.color || pal.text}:fontsize=${o.size}:x=${o.x}:y=${o.y}:${fadeIn(o.t0 ?? 0)}${o.box ? `:box=1:boxcolor=${o.box}:boxborderw=${o.bw || 18}` : ''}`;

// Fondo animado común: degradado lento + rejilla técnica tenue + viñeta.
const background = (d) => `gradients=s=${W}x${H}:c0=${pal.bg0}:c1=${pal.bg1}:x0=0:y0=0:x1=${W}:y1=${H}:speed=0.004:d=${d}:r=${FPS},format=yuv420p,drawgrid=w=80:h=80:t=1:c=white@0.04,vignette=PI/5`;
const chapterTag = (ch, i) => dt(`${String(i + 1).padStart(2, '0')}  ${ch.title.toUpperCase()}`, { size: 30, x: 80, y: 60, color: pal.soft, t0: 0.1 });

function shotFilter(ch, i) {
  const d = ch.duration, s = ch.shot || { type: 'title' };
  const inputs = [];
  let g = `[0:v]${chapterTag(ch, i)}`;
  if (s.type === 'title') {
    g = `[0:v]` + [
      dt(`CAPÍTULO ${i + 1}`, { size: 40, x: '(w-text_w)/2', y: 'h/2-170', color: pal.accent, t0: 0.15 }),
      dt(ch.title, { size: 110, x: '(w-text_w)/2', y: 'h/2-90', t0: 0.35 }),
      s.subtitle ? dt(s.subtitle, { size: 44, x: '(w-text_w)/2', y: 'h/2+70', color: pal.soft, t0: 0.7 }) : null,
    ].filter(Boolean).join(',') + `[base];color=c=${pal.accent}:s=${W}x8:d=${d}:r=${FPS}[bar];[base][bar]overlay=x='-W+min(1,t/0.9)*W*0.5+W*0.25':y=H/2+150[v]`;
    return { inputs, graph: g };
  }
  if (s.type === 'statement') {
    g += ',' + [
      dt(s.big, { size: s.size || 96, x: '(w-text_w)/2', y: 'h/2-80', t0: 0.2 }),
      s.small ? dt(s.small, { size: 46, x: '(w-text_w)/2', y: 'h/2+60', color: pal.accent, t0: 0.8 }) : null,
    ].filter(Boolean).join(',') + '[v]';
    return { inputs, graph: g };
  }
  if (s.type === 'diagram') {
    // Nodos en fila conectados por flechas; aparecen en secuencia; partículas recorren el flujo.
    const n = s.nodes.length, bw = Math.min(380, Math.floor((W - 200 - (n - 1) * 90) / n)), bh = 170;
    const total = n * bw + (n - 1) * 90, x0 = Math.floor((W - total) / 2), y0 = Math.floor(H / 2 - bh / 2);
    const step = Math.max(0.5, (d - 1.5) / n);
    const parts = [];
    s.nodes.forEach((node, k) => {
      const x = x0 + k * (bw + 90), t0 = (0.3 + k * step).toFixed(2);
      parts.push(`drawbox=x=${x}:y=${y0}:w=${bw}:h=${bh}:color=${k === s.highlight ? pal.accent : 'white'}@0.9:t=4:enable='gte(t,${t0})'`);
      parts.push(`drawbox=x=${x + 4}:y=${y0 + 4}:w=${bw - 8}:h=${bh - 8}:color=black@0.35:t=fill:enable='gte(t,${t0})'`);
      parts.push(dt(node.label, { size: 40, x: `${x}+(${bw}-text_w)/2`, y: `${y0 + 45}`, t0 }));
      if (node.sub) parts.push(dt(node.sub, { size: 28, x: `${x}+(${bw}-text_w)/2`, y: `${y0 + 105}`, color: pal.soft, t0 }));
      if (k < n - 1) parts.push(`drawbox=x=${x + bw + 10}:y=${y0 + bh / 2 - 3}:w=70:h=6:color=${pal.accent}:t=fill:enable='gte(t,${t0})'`);
    });
    if (s.caption) parts.push(dt(s.caption, { size: 50, x: '(w-text_w)/2', y: y0 - 150, t0: 0.2 }));
    g += ',' + parts.join(',') + '[base]';
    // partícula de flujo: un punto que recorre todo el diagrama en bucle
    g += `;color=c=${pal.accent}:s=22x22:d=${d}:r=${FPS},format=rgba,geq=r=255:g=138:b=31:a='if(lt(hypot(X-11,Y-11),11),255,0)'[dot];[base][dot]overlay=x='${x0}+mod(t*${Math.round(total / 2.5)},${total})':y=${y0 + bh + 40}[v]`;
    return { inputs, graph: g };
  }
  if (s.type === 'engine') {
    // Plano del motor (PNG/MP4 vertical u horizontal) con Ken Burns, fondo desenfocado y rótulo lateral.
    const src = p(s.src), isImg = /\.(png|jpe?g)$/i.test(src);
    inputs.push(...(isImg ? ['-loop', '1', '-framerate', String(FPS), '-t', String(d), '-i', src] : ['-stream_loop', '-1', '-t', String(d), '-i', src]));
    const z = s.zoom ?? 0.08, ph = H - 120;
    g = `[1:v]split[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=30:2,eq=brightness=-0.18[bl];` +
      `[b]scale=-2:${ph * 2},zoompan=z='1+${z}*on/${Math.round(d * FPS)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${s.portrait === false ? `${Math.round(ph * 16 / 9)}x${ph}` : `${Math.round(ph * 9 / 16)}x${ph}`}:fps=${FPS}[fg];` +
      `[bl][fg]overlay=x=${s.portrait === false ? '(W-w)/2' : 160}:y=(H-h)/2,format=yuv420p,${chapterTag(ch, i)}`;
    if (s.label && s.portrait !== false) g += ',' + [
      dt(s.label, { size: 72, x: 900, y: 'h/2-120', t0: 0.4 }),
      s.detail ? dt(s.detail, { size: 40, x: 900, y: 'h/2', color: pal.soft, t0: 0.9 }) : null,
    ].filter(Boolean).join(',') + `,drawbox=x=900:y=ih/2-160:w=120:h=8:color=${pal.accent}:t=fill`;
    g += '[v]';
    return { inputs, graph: g };
  }
  throw new Error(`Tipo de plano desconocido: ${s.type}`);
}

// 1) Segmentos
const segs = S.chapters.map((ch, i) => {
  const { inputs, graph } = shotFilter(ch, i);
  const f = `seg-${String(i).padStart(2, '0')}.mp4`;
  writeFileSync(join(work, `seg-${i}.filter`), graph);
  ff(['-f', 'lavfi', '-i', background(ch.duration), ...inputs, '-/filter_complex', `seg-${i}.filter`, '-map', '[v]', '-t', String(ch.duration), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', f]);
  console.log(`segmento ${i + 1}/${S.chapters.length}: ${ch.title} (${ch.shot?.type}, ${ch.duration}s)`);
  return f;
});

// 2) Línea de tiempo con xfade
const starts = []; let acc = 0;
S.chapters.forEach((ch, i) => { starts.push(acc); acc += ch.duration - (i < S.chapters.length - 1 ? TD : 0); });
const total = +acc.toFixed(3);
let xf = '', last = '[0:v]';
for (let i = 1; i < segs.length; i++) { const o = `[x${i}]`; xf += `${last}[${i}:v]xfade=transition=${TT}:duration=${TD}:offset=${(starts[i]).toFixed(3)}${o};`; last = o; }

// 3) Subtítulos ASS desde captions (palabras con startMs/endMs) o desde el texto de cada capítulo
const assT = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${sec}`; };
const events = [];
const capPath = S.audio?.captions && p(S.audio.captions);
if (capPath && existsSync(capPath)) {
  const words = JSON.parse(readFileSync(capPath, 'utf8')); const off = S.audio.offset || 0; let grp = [];
  const flush = () => { if (grp.length) events.push([grp[0].startMs / 1000 + off, grp.at(-1).endMs / 1000 + off + 0.15, grp.map(w => w.text).join(' ')]); grp = []; };
  for (const w of words) { grp.push(w); if (grp.length >= 7 || /[.?!,]$/.test(w.text)) flush(); }
  flush();
} else {
  S.chapters.forEach((ch, i) => { if (ch.text) events.push([starts[i] + 0.3, starts[i] + ch.duration - TD, ch.text]); });
}
const ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Sub,Arial,52,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,4,1,2,160,160,70,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n` +
  events.map(([a, b, t]) => `Dialogue: 0,${assT(a)},${assT(Math.min(b, total))},Sub,,0,0,0,,${t.replace(/\n/g, ' ')}`).join('\n') + '\n';
writeFileSync(join(work, 'subs.ass'), ass);

// 4) Audio: voz con offset + relleno de silencio hasta el total, o silencio puro
const voice = S.audio?.voice && p(S.audio.voice);
const hasVoice = voice && existsSync(voice);
const audioIn = hasVoice ? ['-i', voice] : ['-f', 'lavfi', '-t', String(total), '-i', 'anullsrc=r=48000:cl=stereo'];
const ai = segs.length;
const aGraph = hasVoice ? `[${ai}:a]adelay=${Math.round((S.audio.offset || 0) * 1000)}:all=1,apad,atrim=0:${total},aresample=48000[a]` : `[${ai}:a]atrim=0:${total}[a]`;
const vLast = segs.length > 1 ? last : '[0:v]';
writeFileSync(join(work, 'final.filter'), `${xf}${vLast}subtitles=subs.ass,format=yuv420p[v];${aGraph}`);
const outFile = join(outDir, S.output || 'longform.mp4');
ff([...segs.flatMap(f => ['-i', f]), ...audioIn, '-/filter_complex', 'final.filter', '-map', '[v]', '-map', '[a]', '-t', String(total), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', outFile]);

// 5) Capítulos para la descripción de YouTube
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const chapters = S.chapters.map((ch, i) => `${mmss(i === 0 ? 0 : starts[i])} ${ch.title}`).join('\n');
writeFileSync(join(outDir, 'chapters.txt'), chapters + '\n');
console.log(`OK ${relative(process.cwd(), outFile)} (${total}s, voz: ${hasVoice ? 'sí' : 'placeholder silencio'})`);
