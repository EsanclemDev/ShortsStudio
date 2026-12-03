'use strict';
// build.mjs es Node puro y no puede importar el TS del motor: duplica algunas constantes. Este test las lee del TS como texto y exige que coincidan.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const src = f => fs.readFileSync(path.join(__dirname, '../src/engine/characters', f), 'utf8');
const num = (text, re) => { const m = text.match(re); assert.ok(m, `no encontrado: ${re}`); return Number(m[1]); };

test('build.mjs: REALISTIC_LEG_SCALE, LIFT y CLIMB_RISE coinciden con Appearance.ts, RealisticShoe.ts y BodyPosture.ts', async () => {
  const b = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const leg = num(src('Appearance.ts'), /export const REALISTIC_LEG_SCALE\s*=\s*([\d.]+)/);
  const sole = num(src('RealisticShoe.ts'), /export const SOLE_DROP\s*=\s*([\d.]+)/);
  const stair = src('BodyPosture.ts').match(/export const STAIR\s*=\s*\{([^}]*)\}/)[1];
  const rise = num(stair, /rise:\s*([\d.]+)/), base = num(stair, /base:\s*([\d.]+)/);
  assert.strictEqual(b.REALISTIC_LEG_SCALE, leg);
  assert.ok(Math.abs(b.LIFT - ((leg - 1) * (1.08 - 0.33) - sole)) < 1e-12, 'LIFT usa SOLE_DROP de RealisticShoe.ts');
  assert.ok(Math.abs(b.CLIMB_RISE - leg * rise * base) < 1e-12, 'CLIMB_RISE = REALISTIC_LEG_SCALE·STAIR.rise·STAIR.base');
});
