'use strict';
// build.mjs → compose(): caminar/correr en 3D se ven en 3/4 hacia el lado libre del encuadre, con los órganos girando con el cuerpo (sin voz).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);

const wordsOf = beats => beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
const script = (first, extra = {}) => ({ slug: 'test', title: 'Test', hook: '¿Por qué?', ...extra, beats: [
  { text: 'Camina rápido tres minutos.', ...first },
  { text: 'Y luego corre sin parar un rato.', action: 'run' },
  { text: 'Tu corazón lo nota mucho.', organ: 'heart', action: 'explain' },
  { text: 'Y al parar todo vuelve a la calma.', action: 'talk' },
] });
const run = async s => (await load()).compose(s, wordsOf(s.beats), 'audio/test');
const who = sc => sc.entities.find(e => e.id === 'presenter');
const unturn = (p, f) => [p[0] * Math.cos(f) - p[2] * Math.sin(f), p[1], p[0] * Math.sin(f) + p[2] * Math.cos(f)];   // inversa de spatial.actorAt

for (const organ of [null, 'heart']) test(`3D: caminar/correr ${organ ? 'con' : 'sin'} órgano → 3/4 (0,4–0,6 rad) hacia la izquierda libre (la derecha la tapan los botones)`, async () => {
  const v = await run(script({ action: 'walk', organ }));
  for (const sc of v.scenes.slice(0, 2)) {
    const f = who(sc).props.facing;
    assert.ok(f <= -0.4 && f >= -0.6, `${sc.id}: facing ${f}`);
  }
  assert.strictEqual(who(v.scenes[2]).props.facing, 0, 'sin desplazamiento sigue de frente');
});

test('3D: el órgano gira con el cuerpo y queda sobre el torso; la vuelta del bucle lo devuelve al frente con el cuerpo', async () => {
  const walk = await run(script({ action: 'walk', organ: 'heart' })), talk = await run(script({ action: 'talk', organ: 'heart' }));
  const f = who(walk.scenes[0]).props.facing, o = walk.scenes[0].entities.find(e => e.type === 'anatomy'), ref = talk.scenes[0].entities.find(e => e.type === 'anatomy');
  assert.deepStrictEqual(o.props.rotation, [0, f, 0]);
  unturn(o.props.position, f).forEach((n, k) => assert.ok(Math.abs(n - ref.props.position[k]) < 0.025, `eje ${k}: ${n} vs ${ref.props.position[k]}`));
  const loop = walk.scenes.at(-1).entities.find(e => e.id.endsWith('-loop'));   // G3: el último plano está de frente
  assert.ok(loop, 'G3: el órgano del frame 0 vuelve en el cierre');
  assert.strictEqual(who(walk.scenes.at(-1)).props.facing ?? 0, 0);
  assert.strictEqual(loop.props.rotation[1], 0);
  loop.props.position.forEach((n, k) => assert.ok(Math.abs(n - ref.props.position[k]) < 0.025, `bucle eje ${k}`));
});

test('2D: caminar no cambia (cartoon2d no lleva facing ni gira órganos)', async () => {
  const v = await run(script({ action: 'walk', organ: 'heart' }, { estilo: '2d' }));
  assert.ok(v.scenes.every(sc => who(sc).props.facing === undefined && sc.entities.every(e => !e.props.rotation)));
});
