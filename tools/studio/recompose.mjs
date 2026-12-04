// Recompone el props.json de un guion con el build.mjs ACTUAL, reutilizando la voz en caché (nunca llama a ElevenLabs) y sin tocar la carpeta publicada.
// Uso: node tools/studio/recompose.mjs <slug> <outDir> [--capture]   (--capture: visual-check → <outDir>/qa)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PROD = path.join(ROOT, 'tools/claude-studio/out');
const inside = (p, dir) => { const r = path.relative(dir, p); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
const hasPublication = d => fs.existsSync(d) && fs.readdirSync(d, { recursive: true }).some(f => /(^|[\/])([^\/]*-)?publication\.json$/.test(f));

// Lanza Error si no se puede recomponer sin riesgo. Devuelve { script, audioBase, dir }.
export function guard(slug, outDirArg, root = ROOT) {
  if (!/^[\w.-]+$/.test(slug ?? '')) throw Error('Uso: recompose.mjs <slug> <outDir> [--capture]');
  if (!outDirArg) throw Error('Falta <outDir>');
  const outDir = path.resolve(outDirArg), prod = path.join(root, 'tools/claude-studio/out');
  if (inside(outDir, prod)) throw Error('<outDir> no puede estar dentro de tools/claude-studio/out');
  if (hasPublication(outDir)) throw Error('<outDir> contiene un *-publication.json');
  const file = path.join(root, 'tools/claude-studio/scripts', slug + '.json');
  if (!fs.existsSync(file)) throw Error('No existe el guion ' + file);
  const script = JSON.parse(fs.readFileSync(file, 'utf8'));
  const audioBase = 'audio/claude-studio/' + script.slug, dir = path.join(root, 'public', audioBase);
  if (inside(outDir, dir)) throw Error('<outDir> no puede estar dentro de la carpeta de audio');
  for (const f of ['voice.mp3', 'captions.json', 'voice.json', ...(script.narrador === 'off' ? [] : ['lipsync.json'])])
    if (!fs.existsSync(path.join(dir, f))) throw Error(`Voz no está en caché (${path.join(dir, f)}): no se llama a ElevenLabs`);
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'voice.json'), 'utf8'));
  const hash = crypto.createHash('sha256').update(script.beats.map(b => b.text).join(' ') + meta.model + meta.voice).digest('hex');
  if (hash !== meta.hash) throw Error('La voz en caché no corresponde al texto actual del guion: no se llama a ElevenLabs');
  return { script, audioBase, dir, outDir };
}

if (process.argv[1] === import.meta.filename) {
  const [slug, outArg] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  try {
    const { script, audioBase, dir, outDir } = guard(slug, outArg);
    if (path.resolve(PROD, script.slug) === outDir || path.resolve(PROD, script.slug + '-2d') === outDir) throw Error('<outDir> es el de la producción');
    if (process.argv.includes('--2d')) script.estilo = '2d';
    const t0 = Date.now();
    const { compose } = await import('../claude-studio/build.mjs');
    const video = compose(script, JSON.parse(fs.readFileSync(path.join(dir, 'captions.json'), 'utf8')), audioBase);
    fs.mkdirSync(outDir, { recursive: true });
    const props = path.join(outDir, 'props.json');
    fs.writeFileSync(props, JSON.stringify({ video }, null, 2));
    console.log(`props → ${props} (${video.duration}s, ${video.scenes.length} escenas) build ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    if (process.argv.includes('--capture')) {
      const t1 = Date.now();
      execFileSync(process.execPath, [path.join(ROOT, 'tools/ai/visual-check.mjs'), props, path.join(outDir, 'qa')], { cwd: ROOT, stdio: 'inherit' });
      console.log(`captura → ${path.join(outDir, 'qa')} ${((Date.now() - t1) / 1000).toFixed(1)} s`);
    }
  } catch (e) { console.error('recompose: ' + e.message); process.exit(1); }
}
