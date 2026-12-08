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

test('muscleFit: el plano medio deja los músculos del tronco sobre los subtítulos y la coronilla bajo la franja', async () => {
  const { muscleFit, bandLift, TORSO_MUSCLE_LOW, HEAD_TOP } = await import(pathToFileURL(path.join(root, 'tools/claude-studio/build.mjs')));
  const cam = { mode: 'static', position: [0, 2.55, 6.3], lookAt: [0, 2.3, 0], tracks: [{ property: 'position', keyframes: [{ time: 0, value: [0, 2.55, 6.3] }, { time: 3, value: [0, 2.5, 5.3], easing: 'easeInOut' }] }] };
  const lows = [[0, TORSO_MUSCLE_LOW.abdominals, 0]], tops = [[0, HEAD_TOP, 0]], band = 0.12, low = 0.62;
  const poses = c => c.tracks[0].keyframes.map(f => [f.value, c.lookAt]);
  assert.ok(poses(cam).some(q => bandLift([q], lows, low, -Infinity) < 0), 'el caso de partida tapa el abdomen');
  const fit = muscleFit(cam, lows, tops, band, low);
  for (const q of poses(fit)) assert.ok(bandLift([q], lows, low, -Infinity) >= -1e-6, 'abdomen sobre los subtítulos');
  assert.ok(bandLift(poses(fit), tops, band) <= 1e-9, 'coronilla bajo la franja');
  assert.strictEqual(muscleFit(fit, lows, tops, band, low), fit, 'si ya cabe no cambia');
  assert.strictEqual(muscleFit(cam, lows, tops, 0.6, low), cam, 'si no cabe ni alejándose, no cambia');
});

test('legsLit: los músculos de pierna llevan el beat a plano entero (el plano medio los corta)', async () => {
  const { legsLit, LEG_MUSCLES, TORSO_MUSCLE_LOW } = await import(pathToFileURL(path.join(root, 'tools/claude-studio/build.mjs')));
  assert.ok(legsLit({ muscles: ['quadriceps'] }) && legsLit({ muscles: ['abdominals', 'calves'] }));
  assert.ok(!legsLit({ muscles: ['abdominals', 'pectorals'] }) && !legsLit({}));
  for (const m of LEG_MUSCLES) assert.ok(!(m in TORSO_MUSCLE_LOW), `${m} no es del tronco`);
  const src = require('node:fs').readFileSync(path.join(root, 'tools/claude-studio/build.mjs'), 'utf8');
  assert.match(src, /} else if \(wide\) \{/, 'el plano entero se elige con wide');
  assert.ok(src.includes("legwear: script.beats.some(legsLit) ? 'shorts' : 'pants'"), 'con músculos de pierna, pantalón corto para que se vean');
});

test('beat.touch → bodyTouch del personaje 3D, documentado y con zona válida', () => {
  const src = fs.readFileSync(path.join(root, 'tools/claude-studio/build.mjs'), 'utf8');
  assert.ok(src.includes('...(b.touch ? { bodyTouch: b.touch } : {})'));
  assert.ok(fs.readFileSync(path.join(root, 'tools/claude-studio/GUIONES.md'), 'utf8').includes('`touch?`'));
  assert.match(fs.readFileSync(path.join(root, 'src/engine/characters/BodyPosture.ts'), 'utf8'), /BODY_LANDMARKS=\[[^\]]*'shin'/);
});
