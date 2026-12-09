// Recompone props mudas de un guion piloto con la voz en caché (no llama a ElevenLabs). Uso: node compose.mjs <guion.json> <outDir>
import fs from 'node:fs'; import path from 'node:path';
import { guard } from '../../../tools/studio/recompose.mjs';
const [file, out] = process.argv.slice(2), script = JSON.parse(fs.readFileSync(file, 'utf8'));
const { dir, audioBase } = guard(script.slug, out);
// guard comprueba que la voz en caché es la del texto del guion publicado; el piloto sólo cambia la dirección visual
if (JSON.stringify(script.beats.map(b => b.text)) !== JSON.stringify(JSON.parse(fs.readFileSync(path.resolve('tools/claude-studio/scripts', script.slug + '.json'), 'utf8')).beats.map(b => b.text))) throw Error('el texto difiere de la voz en caché');
const { compose } = await import('../../../tools/claude-studio/build.mjs');
const video = compose(script, JSON.parse(fs.readFileSync(path.join(dir, 'captions.json'), 'utf8')), audioBase);
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'props.json'), JSON.stringify({ video }, null, 2));
console.log('props →', out);
