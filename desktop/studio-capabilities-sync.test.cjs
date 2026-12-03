'use strict';
// Las acciones que usa la línea propia deben existir en el esquema y estar documentadas para la IA y para los guionistas.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('acciones de build.mjs ⊂ EntitySchema, y documentadas en engine-capabilities y GUIONES', () => {
  const map = R('tools/claude-studio/build.mjs').match(/const ACTION = \{([^}]*)\}/)[1];
  const used = [...map.matchAll(/(\w+):\s*'(\w+)'/g)];
  const schema = new Set(R('src/engine/director/schemas/EntitySchema.ts').match(/action:z\.enum\(\[([^\]]*)\]\)/)[1].match(/'(\w+)'/g).map(s => s.slice(1, -1)));
  const caps = R('desktop/engine-capabilities.cjs'), guiones = R('tools/claude-studio/GUIONES.md');
  for (const [, word, action] of used) {
    assert.ok(schema.has(action), `${action} no existe en EntitySchema`);
    assert.ok(caps.includes(action), `${action} no aparece en engine-capabilities.cjs`);
    assert.ok(guiones.includes(word), `${word} no aparece en GUIONES.md`);
  }
});

test('breathDrop de anatomy está en el esquema, el tipo y el catálogo de la IA', () => {
  assert.match(R('src/engine/director/schemas/EntitySchema.ts'), /breathDrop/);
  assert.match(R('desktop/engine-capabilities.cjs'), /breathDrop/);
});
