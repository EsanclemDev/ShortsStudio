'use strict';
// beat.muscles (claude-studio) → props.muscles del personaje 3D, válidos para MuscleRig, y documentado en GUIONES.md.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const root = path.join(__dirname, '..');

test('beatMuscles: grupos de MuscleRig durante todo el beat', async () => {
  const { beatMuscles } = await import(pathToFileURL(path.join(root, 'tools/claude-studio/build.mjs')));
  assert.deepStrictEqual(beatMuscles({}, 4), {});
  const { muscles } = beatMuscles({ muscles: ['biceps', 'abdominals'] }, 4);
  assert.deepStrictEqual(muscles.map(m => [m.group, m.start, m.end]), [['biceps', 0, 4], ['abdominals', 0, 4]]);
  const groups = fs.readFileSync(path.join(root, 'src/engine/anatomy/MuscleRig.ts'), 'utf8').match(/MUSCLE_GROUPS=\[([^\]]*)\]/)[1];
  for (const m of muscles) assert.ok(groups.includes(`'${m.group}'`));
  assert.ok(fs.readFileSync(path.join(root, 'tools/claude-studio/GUIONES.md'), 'utf8').includes('`muscles?`'));
});

test('las repeticiones (bicepsCurl) no alternan con reposo a mitad de beat', () => {
  const s = fs.readFileSync(path.join(root, 'tools/claude-studio/build.mjs'), 'utf8');
  assert.match(s, /const sustained = moving \|\| \['bicepsCurl', 'bicepsCurlFatigue'\]/);
  assert.match(s, /d > 3 && !sustained \?/);
});

test('beat.swell hincha los músculos del beat (pump), acotado a 0,6, y está documentado', async () => {
  const { beatMuscles } = await import(pathToFileURL(path.join(root, 'tools/claude-studio/build.mjs')));
  assert.deepStrictEqual(beatMuscles({ muscles: ['biceps'], swell: 0.9 }, 3).muscles[0].swell, 0.6);
  assert.strictEqual(beatMuscles({ muscles: ['biceps'] }, 3).muscles[0].swell, undefined);
  assert.ok(fs.readFileSync(path.join(root, 'tools/claude-studio/GUIONES.md'), 'utf8').includes('`swell?`'));
  assert.match(fs.readFileSync(path.join(root, 'src/engine/director/schemas/EntitySchema.ts'), 'utf8'), /swell:z\.number\(\)\.min\(0\)\.max\(\.6\)/);
});
