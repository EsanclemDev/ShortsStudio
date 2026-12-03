// genera variantes de props-<tag>.json: solo intestinos, solo estómago, ninguno (escena 3 con estómago + intestinos)
import fs from 'node:fs';
const [src, tag] = process.argv.slice(2);
const p = JSON.parse(fs.readFileSync(src, 'utf8'));
const mk = (name, drop) => { const q = structuredClone(p); q.video.scenes[2].entities = q.video.scenes[2].entities.filter(e => !drop.includes(e.id)); fs.writeFileSync(`props-${tag}-${name}.json`, JSON.stringify(q)); };
mk('int', ['organ-stomach']); mk('est', ['organ-intestines']); mk('nada', ['organ-stomach', 'organ-intestines']);
