'use strict';
// appearance.realism='realistic': cabeza más pequeña sobre cuello y extremidades más finas; el modo por defecto no cambia.
const test = require('node:test'), assert = require('node:assert'), { execFileSync } = require('node:child_process'), path = require('node:path');
test('bodyLook realistic vs cartoon', () => {
  const out = execFileSync(process.execPath, ['--import', 'tsx', '-e', "import('./src/engine/characters/Appearance.ts').then(m=>console.log(JSON.stringify([m.bodyLook({age:'adult'}),m.bodyLook({age:'adult',realism:'realistic'})])))"], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
  const [c, r] = JSON.parse(out.trim().split('\n').pop());
  assert.strictEqual(c.realistic, false); assert.strictEqual(c.neck, 0); assert.strictEqual(c.head, 0.68);
  assert.ok(r.realistic && r.neck > 0 && r.head < c.head && r.limb < c.limb);
});

test('build.mjs usa el mismo factor de piernas que el motor', () => {
  const R = p => require('node:fs').readFileSync(path.join(__dirname, '..', p), 'utf8');
  const engine = R('src/engine/characters/Appearance.ts').match(/REALISTIC_LEG_SCALE=([\d.]+)/)[1];
  const build = R('tools/claude-studio/build.mjs').match(/REALISTIC_LEG_SCALE = ([\d.]+)/)[1];
  assert.strictEqual(build, engine);
});
