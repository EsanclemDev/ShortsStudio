// Guard: three no relee un objeto `uniforms` nuevo en un material ya compilado (render secuencial de Remotion).
// Todo <shaderMaterial uniforms={variable}> debe llevar `key` (o mutar .value); los literales inline constantes valen.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const walk = (d) => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx$/.test(e.name) ? [path.join(d, e.name)] : []);

test('<shaderMaterial uniforms={variable}> lleva key', () => {
  const bad = [];
  for (const f of walk(path.join(__dirname, '..', 'src'))) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/<shaderMaterial\b[^>]*?\/?>/gs)) {
      if (/uniforms=\{\s*[A-Za-z_]\w*\s*\}/.test(m[0]) && !/\bkey=/.test(m[0])) bad.push(path.relative(process.cwd(), f));
    }
  }
  assert.deepStrictEqual(bad, []);
});

// onBeforeCompile/customProgramCacheKey dependen de `kind`: three no recompila un material ya compilado, así que el material debe remontarse al cambiar kind.
test('<meshPhysicalMaterial> de RealisticMaterial lleva key={kind}', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src/engine/characters/RealisticMaterial.tsx'), 'utf8');
  assert.match(src.match(/<meshPhysicalMaterial\b[^>]*?>/s)[0], /key=\{kind\}/);
});
