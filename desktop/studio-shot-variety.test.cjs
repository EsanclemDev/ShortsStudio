'use strict';
// build.mjs → compose(): dos beats seguidos no repiten plano casi idéntico (|Δd| < 15 %, |Δaz| < 20°, |Δel| < 8°, en el corte ni al inicio)
// y en un beat de caminar los pies se ven: entero en todo el beat sin órgano, y al menos FULL_HOLD s antes del acercamiento al órgano (sin voz).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);

const wordsOf = beats => beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
const script = { slug: 'test', title: 'Test', hook: '¿Por qué?', beats: [
  { text: '¿Por qué te pasa esto?', action: 'talk' },
  { text: 'Tu cuerpo responde rápido a cualquier esfuerzo.', action: 'explain' },
  { text: 'Lo notas al moverte un poco cada día.', action: 'point' },
  { text: 'Y también al sentarte sin hacer nada.', action: 'talk' },
  { text: 'Sales a caminar diez minutos seguidos por la calle.', action: 'walk' },
  { text: 'Y al caminar a buen paso durante un buen rato tu estómago vacía antes la comida que has tomado hoy.', organ: 'stomach', action: 'walk' },
  { text: 'Muévete un poco cada día sin excusas.', action: 'flex' },
  { text: 'Y al parar todo vuelve a la calma.', action: 'talk' },
] };
const keyAt = (keys, t) => {   // lineal: basta para saber si los pies salen del cuadro
  if (t <= keys[0].time) return keys[0].value;
  for (let n = 1; n < keys.length; n++) if (t <= keys[n].time) { const a = keys[n - 1], b = keys[n], s = b.easing === 'step' ? 0 : (t - a.time) / (b.time - a.time); return a.value.map((v, k) => v + (b.value[k] - v) * s); }
  return keys.at(-1).value;
};
const pose = (sc, t) => ['position', 'lookAt'].map(p => { const k = sc.camera.tracks.find(x => x.property === p)?.keyframes; return k ? keyAt(k, t) : sc.camera[p]; });
const facing = sc => sc.entities.find(e => e.id === 'presenter').props.facing ?? 0;
const v = (p, l, q) => {   // fracción desde arriba del punto q (FOV vertical 40°)
  const tan = Math.tan(20 * Math.PI / 180), f = l.map((n, k) => n - p[k]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2]));
  const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, k) => n - p[k]);
  return 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]) / tan / 2;
};

test('3D: ningún par de beats consecutivos repite plano (corte ni inicio)', async () => {
  const m = await load(), vid = m.compose(script, wordsOf(script.beats), 'audio/test'), S = vid.scenes;
  const sig = (sc, t) => m.shotSig(...pose(sc, t), facing(sc));
  const same = S.slice(1).flatMap((sc, n) => [[S[n], S[n].end - S[n].start, 'corte'], [S[n], 0, 'inicio']].filter(([p, t]) => m.sameShot(sig(p, t), sig(sc, 0))).map(([, , w]) => `${n + 1}→${n + 2} (${w})`));
  assert.deepStrictEqual(same, []);
});

test('3D: el beat que sigue a un hook con órgano se compara con el plano de esa escena sin hook (y no varía según el hook)', async () => {
  const m = await load(), beats = [
    { text: '¿Por qué te da hipo de repente?', action: 'surprised', organ: 'lungs' },
    { text: 'Bajo tus pulmones hay un músculo, el diafragma, que te ayuda a respirar.', action: 'explain', organ: ['lungs', 'diaphragm'] },
    { text: 'Si se contrae de golpe, cierras la garganta y suena.', action: 'point' },
  ], run = hook => m.compose({ slug: 't', title: 't', hook, beats, loop: false }, wordsOf(beats), 'audio/t').scenes;
  const S = run('¿Por qué te da hipo?'), sig = (sc, t) => m.shotSig(...pose(sc, t), facing(sc));
  assert.ok([S[0].end - S[0].start, 0].every(t => !m.sameShot(sig(S[0], t), sig(S[1], 0))), '1→2 repite plano');
  assert.deepStrictEqual(run('¿Tres batidos al día para crecer? Tu músculo tiene un tope')[1], S[1], 'la escena 2 cambia con el hook');
});

test('2D: tampoco se repite (sólo cambia el tamaño: sin giro)', async () => {
  const m = await load(), s = { ...script, estilo: '2d', beats: script.beats.filter(b => !b.organ) }, S = m.compose(s, wordsOf(s.beats), 'audio/test').scenes;
  const sig = (sc, t) => m.shotSig(...pose(sc, t));
  const same = S.slice(1).filter((sc, n) => !s.beats[n + 1].action.match(/walk/) && [S[n].end - S[n].start, 0].some(t => m.sameShot(sig(S[n], t), sig(sc, 0))));
  assert.strictEqual(same.length, 0);
});

test('16:9: las escenas seguidas con órgano no empiezan en el mismo plano (3D y 2D)', async () => {
  const m = await load(), beats = [
    { text: 'Caminar rápido cambia tu cuerpo entero.', action: 'point' },
    { text: 'Tu corazón late más fuerte con cada paso.', action: 'explain', organ: 'heart' },
    { text: 'Tus pulmones toman más aire al subir el ritmo.', action: 'point', organ: 'lungs' },
    { text: 'Y tu estómago trabaja mejor después de comer.', action: 'flex', organ: 'stomach' },
    { text: 'Tu corazón descansa luego más tranquilo.', action: 'surprised', organ: 'heart' },
    { text: 'Pruébalo mañana mismo.', action: 'point' },
  ];
  for (const estilo of ['3d', '2d']) {
    const s = { slug: 't', title: 't', format: 'long', estilo, beats }, S = m.compose(s, wordsOf(beats), 'audio/t').scenes, sig = (sc, t) => m.shotSig(...pose(sc, t), facing(sc));
    const same = S.slice(1).flatMap((sc, n) => [S[n].end - S[n].start, 0].filter(t => m.sameShot(sig(S[n], t), sig(sc, 0))).map(t => `${n + 1}→${n + 2} (${t ? 'corte' : 'inicio'})`));
    assert.deepStrictEqual(same, [], estilo);
  }
});

test('2D vertical: tras hookFit, el plano de partida que repetiría el anterior cambia de elevación, no de tamaño (correr con órgano y cifra)', async () => {
  const m = await load(), beats = [
    { text: '¿Te falta el aire al empezar? Tus piernas ya van; el aire, no.', organ: 'lungs', action: 'exhausted' },
    { text: 'El aire tarda 24 segundos en llegar del todo.', organ: 'lungs', action: 'run', figure: { value: '24', unit: 'segundos', label: 'El aire llega tarde', at: '24' } },
    { text: 'Tu corazón, aún más lento: 56 segundos.', organ: 'heart', action: 'run', figure: { value: '56', unit: 'segundos', label: 'El pulso tarda más', at: '56' } },
    { text: 'Calienta unos minutos antes de correr.', action: 'point' },
  ], s = { slug: 't', title: 't', hook: '¿Te falta el aire?', estilo: '2d', beats }, S = m.compose(s, wordsOf(beats), 'audio/t').scenes, sig = (sc, t) => m.shotSig(...pose(sc, t));
  assert.ok([S[1].end - S[1].start, 0].every(t => !m.sameShot(sig(S[1], t), sig(S[2], 0))), '2→3 repite plano');
  const [a, b] = [sig(S[1], 0), sig(S[2], 0)];
  assert.ok(b.dist <= a.dist * 1.02, `el personaje empequeñece: distancia ${a.dist.toFixed(2)} → ${b.dist.toFixed(2)}`);
  assert.ok(Math.abs(b.el - a.el) >= 8 * Math.PI / 180, 'varía la elevación');
  assert.ok(pose(S[2], 0)[0][1] >= 0.1, 'la cámara no baja del suelo');
});

test('3D walk sin órgano: los pies (y la coronilla) quedan dentro del encuadre con margen durante todo el beat', async () => {
  const m = await load(), sc = m.compose(script, wordsOf(script.beats), 'audio/test').scenes[4], d = sc.end - sc.start;
  for (let k = 0; k <= 20; k++) {
    const [p, l] = pose(sc, d * k / 20), feet = v(p, l, [0, 0, 0]), crown = v(p, l, [0, m.HEAD_TOP + m.LIFT, 0]);
    assert.ok(feet <= 0.95 && crown >= 0, `t=${(d * k / 20).toFixed(2)}: pies ${feet.toFixed(3)}, coronilla ${crown.toFixed(3)}`);
  }
});

test('3D walk con órgano: plano entero (pies dentro) durante al menos FULL_HOLD s antes del acercamiento', async () => {
  const m = await load(), sc = m.compose(script, wordsOf(script.beats), 'audio/test').scenes[5], d = sc.end - sc.start;
  assert.ok(d > m.FULL_HOLD + 1.2 + 0.9, `beat de ${d.toFixed(2)} s`);   // hay sitio para plano entero + acercamiento + 1,2 s cerrado
  for (let t = 0; t <= m.FULL_HOLD; t += 0.1) { const [p, l] = pose(sc, t); assert.ok(v(p, l, [0, 0, 0]) <= 0.95, `t=${t.toFixed(1)}: pies ${v(p, l, [0, 0, 0]).toFixed(3)}`); }
  const [p, l] = pose(sc, d);
  assert.ok(v(p, l, [0, 0, 0]) > 1, 'acaba en el plano del órgano');
});

test('3D walk con órgano y cifra (momento wow): el pulso del órgano que entra tras el acercamiento no repite instantes de clave', async () => {
  const m = await load(), s = { ...script, beats: script.beats.map((b, n) => n === 5 ? { ...b, figure: { value: '1.421', unit: 'personas', at: 'caminar' } } : b) };
  const sc = m.compose(s, wordsOf(s.beats), 'audio/test').scenes[5];
  for (const e of sc.entities) for (const t of e.tracks ?? []) t.keyframes.forEach((k, n) => assert.ok(!n || k.time > t.keyframes[n - 1].time, `${e.id}.${t.property}: clave ${n} en ${k.time}`));
});
