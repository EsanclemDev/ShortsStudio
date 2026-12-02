// Uso: node tools/claude-studio/render.mjs <slug>
// Renderiza props.json → video.master.mp4, lo normaliza para Meta/TikTok → video.mp4 y lo audita.
// La normalización (yuv420p rango tv, BT.709, AAC 128k, faststart) evita el ProcessingFailedError
// de Instagram: Remotion con frames JPEG sale en yuvj420p (rango completo).
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const slug = process.argv[2];
if (!slug) throw Error('Uso: render.mjs <slug>');
const out = path.join(ROOT, 'tools/claude-studio/out', slug);
const master = path.join(out, 'video.master.mp4'), video = path.join(out, 'video.mp4');
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' && cmd === 'npx' });

run('npx', ['remotion', 'render', 'src/index.ts', 'ConfigurableVideo', master, '--props', path.join(out, 'props.json'), '--concurrency=4']);
run('ffmpeg', ['-v', 'error', '-y', '-i', master, '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-color_range', 'tv',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-crf', '18', '-preset', 'medium',
  // GOP cerrado de 2 s a 30 fps fijos: Meta recomienda keyframes cada 2–5 s (x264 por defecto llegaba a 8 s).
  '-r', '30', '-g', '60', '-keyint_min', '60', '-sc_threshold', '0',
  '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', video]);
const pix = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=pix_fmt', '-of', 'csv=p=0', video]).toString().trim();
if (pix !== 'yuv420p') throw Error('pix_fmt inesperado: ' + pix);
const { audit } = createRequire(import.meta.url)(path.join(ROOT, 'desktop/render-audit.cjs'));
const r = await audit(video);
console.log(slug, JSON.stringify(r));
if (r.issues?.length) process.exitCode = 1;
