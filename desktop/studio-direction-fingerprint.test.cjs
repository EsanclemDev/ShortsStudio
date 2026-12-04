'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { closure, depsFingerprint } = require('../tools/studio/code-deps.cjs');

test('huella de dirección: cambia con el código de composición que build.mjs usa (transitivo), no con archivos ajenos', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'depfp-'));
  const w = (rel, txt) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, txt); };
  w('tools/claude-studio/build.mjs', "import { a } from '../../src/engine/a.ts';\nconst r = require(path.join(ROOT, 'desktop/b.cjs'));\nconst v = `import x from './src/engine/director/V'`;");
  w('src/engine/a.ts', "import { c } from './sub/c';");   // extensionless + transitivo
  w('src/engine/sub/c.ts', 'export const c = 1;');
  w('desktop/b.cjs', "require('./d.cjs')");
  w('desktop/d.cjs', 'module.exports = 1');
  w('src/engine/director/V.ts', 'export const v = 1;');
  w('src/engine/unrelated.ts', 'export const u = 1;');
  const entry = path.join(root, 'tools/claude-studio/build.mjs'), fp = () => depsFingerprint(entry, root);
  try {
    assert.strictEqual(closure(entry, root).length, 6);
    const base = fp();
    w('src/engine/unrelated.ts', 'export const u = 2;'); assert.strictEqual(fp(), base, 'archivo ajeno: misma huella');
    for (const f of ['src/engine/sub/c.ts', 'desktop/d.cjs', 'src/engine/director/V.ts', 'src/engine/a.ts']) {
      const prev = fp(), old = fs.readFileSync(path.join(root, f), 'utf8');
      w(f, old + '\n// cambio'); assert.notStrictEqual(fp(), prev, f + ' debe cambiar la huella');
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('huella de dirección: build.mjs real cubre src/ y tarda < 300 ms', () => {
  const root = path.resolve(__dirname, '..'), entry = path.join(root, 'tools/claude-studio/build.mjs');
  const files = closure(entry, root).map(f => path.relative(root, f).replace(/\\/g, '/'));
  assert.ok(files.some(f => f.startsWith('src/engine/director/')) && files.some(f => f === 'desktop/camera-director.cjs'));
  const t = Date.now(); depsFingerprint(entry, root); assert.ok(Date.now() - t < 300);
});
