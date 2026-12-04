'use strict';
// Cierre transitivo de los archivos de código que usa un script (build.mjs): sigue imports/require relativos y
// rutas literales 'src|desktop|tools/…' (las que build.mjs compone con path.join(ROOT, …)). Regex, no parser:
// shortcut: no ve imports dinámicos construidos con variables; si build.mjs los usa, añádelos como literal.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const EXT = ['', '.ts', '.tsx', '.cjs', '.mjs', '.js', '/index.ts', '/index.tsx'];
const REL = /(?:require\(|from\s*|import\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g;
const LIT = /['"`]((?:\.\/)?(?:src|desktop|tools)\/[\w./-]+)['"`]/g;
const resolve = p => EXT.map(e => p + e).find(c => fs.existsSync(c) && fs.statSync(c).isFile());

function closure(entry, root, skip = /(^|\/)(out|node_modules)\//) {
  const seen = new Set(), todo = [path.resolve(entry)];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    const src = fs.readFileSync(f, 'utf8'), add = p => { const r = p && resolve(p); if (r && !skip.test(path.relative(root, r).replace(/\\/g, '/') + '/')) todo.push(r); };
    for (const m of src.matchAll(REL)) add(path.resolve(path.dirname(f), m[1]));
    for (const m of src.matchAll(LIT)) add(path.resolve(root, m[1]));
  }
  return [...seen].sort();
}

// Huella SHA-256 de contenido del cierre (ruta relativa + bytes).
function depsFingerprint(entry, root) {
  const h = crypto.createHash('sha256');
  for (const f of closure(entry, root)) h.update(path.relative(root, f).replace(/\\/g, '/')).update(fs.readFileSync(f));
  return h.digest('hex');
}
module.exports = { closure, depsFingerprint };
