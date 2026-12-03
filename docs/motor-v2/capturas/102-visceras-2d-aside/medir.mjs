// % de píxeles de cada órgano (solo) que cambian al añadir el otro. Umbral 60 (suma |dRGB|). Frames 003-3..5 de la escena 3.
import { execFileSync } from 'node:child_process';
const tag = process.argv[2], TH = 60;
const raw = f => execFileSync('ffmpeg', ['-loglevel', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
const d = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
const out = [];
for (const k of [3, 4, 5]) {
  const f = n => raw(`${tag}-${n}/frames/003-${k}.png`);
  const A = f('ambos'), I = f('int'), E = f('est'), N = f('nada');
  let ni = 0, ne = 0, intTapados = 0, estTapado = 0, bordeI = 0;
  for (let i = 0; i < A.length; i += 3) {
    const mi = d(I, N, i) > TH, me = d(E, N, i) > TH;
    if (mi) { ni++; if (me) intTapados++; }
    if (me) { ne++; if (mi) estTapado++; }
  }
  out.push(`${tag} frame 003-${k}: intestinos ${ni}px, estómago ${ne}px, intestinos tapados por estómago ${(100 * intTapados / ni).toFixed(1)} %, solape/estómago ${(100 * estTapado / ne).toFixed(1)} %`);
}
console.log(out.join('\n'));
