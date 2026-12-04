'use strict';
// build.mjs → compose(): G2 (hook desde el frame 0) y G4 (cierre para compartir) con un guion sintético (sin voz).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);

// Palabras alineadas de ejemplo: 0,3 s por palabra, seguidas.
const wordsOf = beats => beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
const script = (first, extra = {}) => ({ slug: 'test', title: 'Test', hook: '¿Por qué pasa?', ...extra, beats: [
  { text: '¿Por qué pasa esto?', action: 'talk', ...first },
  { text: 'Tu corazón late más rápido cuando subes.', organ: 'heart', action: 'explain' },
  { text: 'Tus pulmones piden más aire al subir escaleras rápido.', organ: 'lungs', action: 'point' },
  { text: 'Y al parar todo vuelve a la calma poco a poco.', action: 'talk' },
] });
const run = async (s) => { const { compose } = await load(); return compose(s, wordsOf(s.beats), 'audio/test'); };
const actions = sc => sc.entities.find(e => e.id === 'presenter').tracks[0].keyframes.map(f => f.value);

for (const estilo of ['3d', '2d']) {
  test(`G2 ${estilo}: escena 1 con órgano → órgano visible desde el frame 0 y plano cerrado desde el inicio`, async () => {
    const v = await run(script({ organ: 'heart' }, { estilo }));
    const s1 = v.scenes[0], organ = s1.entities.find(e => e.type === 'anatomy');
    assert.strictEqual(organ.start, 0);
    const pos = s1.camera.tracks.find(t => t.property === 'position').keyframes;
    assert.deepStrictEqual(pos[0].value, s1.camera.position, 'arranca en el plano cerrado');
    assert.ok(pos.length >= 2 && pos.at(-1).value[2] < pos[0].value[2], 'con acercamiento lento desde el frame 0');
    if (estilo === '2d') {   // plano cerrado desde el frame 0 con el hookText en pantalla: el órgano queda bajo su banda
      const { hookBand } = await load(), { BOUNDS } = require('./cartoon-organ-placement.cjs'), tan = Math.tan(20 * Math.PI / 180);
      const cam = pos[0].value, p = organ.tracks[0].keyframes[0].value, k = organ.tracks[1].keyframes[0].value, [, mx] = BOUNDS.heart;
      const top = 0.5 - (p[1] + mx[1] * k - cam[1]) / (2 * tan * (cam[2] - (p[2] + mx[2] * k)));
      assert.ok(top >= hookBand(v.hookText.text) - 1e-9, `órgano dentro de la banda del hook (${top.toFixed(3)})`);
    }
  });

  test(`G2 ${estilo}: escena 1 sin órgano → primer gesto distinto de idle y cámara en movimiento`, async () => {
    for (const extra of [{}, { narrador: 'off' }]) {
      const v = await run(script({}, { estilo, ...extra })), s1 = v.scenes[0];
      assert.notStrictEqual(actions(s1)[0], 'idle', JSON.stringify(extra));
      const kf = s1.camera.tracks[0].keyframes;
      assert.notStrictEqual(kf[1].easing, 'easeInOut', 'la cámara no arranca parada');
      assert.notDeepStrictEqual(kf[0].value, kf[1].value);
    }
  });

  test(`G4 ${estilo}: última escena señala y muestra el texto para compartir; cta:false lo quita`, async () => {
    const v = await run(script({}, { estilo }));
    const last = v.scenes.at(-1), text = last.entities.find(e => e.type === 'text');
    assert.ok(text, 'entidad text');
    assert.strictEqual(text.props.text, 'Envíaselo a quien lo necesite');
    assert.ok(text.layout.top >= 220 && text.start >= 0);
    assert.ok(text.props.fontSize >= 80 && text.props.box, 'G4: cierre legible (tamaño cercano a la cifra y caja)');
    assert.ok(actions(last).includes('point'), 'señala al cerrar (G3 puede añadir después la acción del frame 0)');
    assert.ok(v.scenes.slice(0, -1).every(s => !s.entities.some(e => e.type === 'text')), 'sólo en la última escena');
    const custom = await run(script({}, { estilo, shareTo: 'sube escaleras cada día' }));
    assert.strictEqual(custom.scenes.at(-1).entities.find(e => e.type === 'text').props.text, 'Envíaselo a quien sube escaleras cada día');
    const off = await run(script({}, { estilo, cta: false }));
    assert.ok(!off.scenes.some(s => s.entities.some(e => e.type === 'text')), 'cta:false → sin texto');
  });
}

test('G4: el cierre con órgano también lleva texto y point (la franja del texto entra en el plano)', async () => {
  const s = script({});
  s.beats[3] = { ...s.beats[3], organ: 'lungs' };
  const v = await run(s), last = v.scenes.at(-1);
  assert.ok(last.entities.some(e => e.type === 'text'));
  assert.ok(actions(last).includes('point'));
});

test('G2 (c): avisa si la pregunta del hook acaba después de 1,5 s', async () => {
  const warn = console.warn, seen = [];
  console.warn = m => seen.push(String(m));
  try {
    await run(script({ text: 'Esta pregunta del gancho es demasiado larga para enganchar a tiempo' }));
    assert.ok(seen.some(m => /^hook:/.test(m)));
    seen.length = 0;
    await run(script({}));
    assert.ok(!seen.some(m => /^hook:/.test(m)));
  } finally { console.warn = warn; }
});

// G3: bucle. La última escena acaba en la pose (position/lookAt) del primer keyframe de la escena 1; loop:false no lo fuerza.
const camAt = (c, p, last) => { const k = c.tracks.find(t => t.property === p)?.keyframes; return k ? (last ? k.at(-1).value : k[0].value) : c[p]; };
const near = (a, b) => a.every((v, k) => Math.abs(v - b[k]) <= 1e-3);
for (const estilo of ['3d', '2d']) for (const organ of [null, 'heart']) {
  test(`G3 ${estilo}${organ ? ' con órgano' : ''}: la cámara de la última escena vuelve a la pose inicial de la escena 1`, async () => {
    const v = await run(script(organ ? { organ } : {}, { estilo })), s1 = v.scenes[0], last = v.scenes.at(-1);
    const pos = last.camera.tracks.find(t => t.property === 'position').keyframes, d = Math.round((last.end - last.start) * 1000) / 1000;
    const end = ['position', 'lookAt'].map(p => camAt(last.camera, p, true)), start = ['position', 'lookAt'].map(p => camAt(s1.camera, p, false));
    if (!near(end[0], start[0]) || !near(end[1], start[1])) {   // la mano que señala no cabe en la pose inicial (3D, plano cerrado): pose más cercana donde cabe
      const { keepGestures } = require('./camera-director.cjs');
      assert.ok(estilo === '3d' && organ, 'sólo se cede en 3D con plano cerrado');
      assert.strictEqual(keepGestures({ ...last, camera: { ...last.camera, position: end[0], lookAt: end[1], tracks: [] } }, 9 / 16), null, 'la mano cabe');
      assert.ok(Math.hypot(...end[0].map((v, k) => v - start[0][k])) < 1.5, 'cerca de la pose inicial');
    }
    // llega 0,33 s (2σ de la inercia de cámara) antes del último frame y se queda quieta: la ventana inercial ya está en la meseta
    assert.strictEqual(pos.at(-1).time, d); assert.deepStrictEqual(pos.at(-1).value, pos.at(-2).value);
    assert.ok(Math.abs(pos.at(-2).time - (d - 1 / 30 - 0.33)) < 0.002, 'llega antes de la ventana inercial'); assert.strictEqual(pos.at(-2).easing, 'easeInOut');
    assert.ok(Math.abs(pos.at(-3).time - (pos.at(-2).time - 0.6)) < 0.002, 'la vuelta dura ~0,6 s');
    const rp = last.entities.find(e => e.id === 'presenter').tracks.find(t => t.property === 'restPhase');
    // también en 2D (Character3D: toda la pose vuelve a la de su reloj en t=0)
    assert.ok(rp && rp.keyframes.at(-1).value === 1 && Math.abs(rp.keyframes.at(-1).time - (d - 1 / 30)) < 0.002, 'el reposo vuelve a su fase de t=0 en el último frame');
    const kfa = last.entities.find(e => e.id === 'presenter').tracks[0].keyframes, pt = kfa.findLastIndex(f => f.value === 'point');
    assert.ok(pt >= 0 && (kfa[pt + 1]?.time ?? d) - kfa[pt].time >= 1, 'G4 se mantiene: señala al menos 1 s');
    // pose del bucle: el último keyframe es la acción del frame 0 de la escena 1 y su fundido (0,35 s) acaba en el último frame
    const goal = s1.entities.find(e => e.id === 'presenter').tracks[0].keyframes[0].value;
    assert.strictEqual(kfa.at(-1).value, goal, 'el último frame empalma con la acción del frame 0');
    assert.ok(Math.abs(kfa.at(-1).time - (d - 1 / 30 - 0.35)) < 0.002, 'el fundido termina en el último frame');
    const body = kfa.slice(0, -1);
    if (pt < body.length - 1) assert.ok(body.length === pt + 2 && body[pt + 1].value === 'idle' && Math.abs(body[pt + 1].time - (pos.at(-3).time - 0.35)) < 0.003, 'sólo recoge el brazo antes de la vuelta (en reposo justo cuando empieza)');
    assert.ok(last.entities.some(e => e.type === 'text'));
    const off = await run(script(organ ? { organ } : {}, { estilo, loop: false })), lo = off.scenes.at(-1).camera;
    assert.ok(!near(camAt(lo, 'position', true), camAt(off.scenes[0].camera, 'position', false)), 'loop:false → sin vuelta');
  });
}

// G3 + G4 en 3D con plano cerrado en la escena 1: la mano que señala no cabe en la pose del frame 0, así que el brazo vuelve a reposo justo antes
// de la vuelta. Bucle exacto y, mientras señala, la mano siempre dentro del encuadre (modelo espacial de la QA, fotograma a fotograma).
test('G3 3d con plano cerrado y point: pose final == frame 0 exacta y la mano dentro mientras señala', async () => {
  const spatial = require('./spatial.cjs'), sampleTrack = (k, t) => { let i = k.findIndex(f => f.time > t); if (i < 0) return k.at(-1).value; if (i === 0) return k[0].value; const a = k[i - 1], b = k[i], u = (t - a.time) / (b.time - a.time), e = b.easing === 'easeInOut' ? u * u * (3 - 2 * u) : u; return a.value.map((v, j) => v + (b.value[j] - v) * e); };
  const v = await run(script({ organ: 'heart' }, { estilo: '3d' })), s1 = v.scenes[0], last = v.scenes.at(-1), d = Math.round((last.end - last.start) * 1000) / 1000;
  for (const p of ['position', 'lookAt']) assert.deepStrictEqual(camAt(last.camera, p, true), camAt(s1.camera, p, false), p + ' exacta');
  const who = last.entities.find(e => e.id === 'presenter'), kfa = who.tracks[0].keyframes;
  assert.deepStrictEqual(kfa.slice(-3).map(f => f.value), ['point', 'idle', s1.entities.find(e => e.id === 'presenter').tracks[0].keyframes[0].value], 'recoge el brazo tras señalar y vuelve a la acción del frame 0');
  const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => a.map(x => x / Math.hypot(...a));
  const tan = Math.tan(Math.PI / 9), proj = (P, L, q) => { const back = unit(sub(P, L)), right = unit(cross([0, 1, 0], back)), up = cross(back, right), w = sub(q, P), z = -dot(w, back); return [dot(w, right) / (tan * 9 / 16 * z), dot(w, up) / (tan * z)]; };
  const cam = (p, t) => sampleTrack(last.camera.tracks.find(x => x.property === p).keyframes, t);
  let pointing = 0;
  for (let t = 0; t < d; t += 1 / 30) {
    const n = kfa.findLastIndex(f => f.time <= t), a = kfa[n].value, from = n > 0 && t < kfa[n].time + 0.35 ? kfa[n - 1].value : null;   // durante la mezcla de 0,35 s cuentan las dos
    if (a !== 'point' && from !== 'point') continue;   // en reposo la mano baja no es un gesto (puede salir por abajo)
    for (const act of new Set([a, from].filter(Boolean))) {
      for (const q of spatial.actorAt({ ...who, props: { ...who.props, action: act }, tracks: [] }, 0).upper) { const [x, y] = proj(cam('position', t), cam('lookAt', t), q); assert.ok(Math.abs(x) <= 1 && y <= 1, `mano fuera en ${t.toFixed(2)} s (${act}): ${x.toFixed(2)}, ${y.toFixed(2)}`); }
    }
    if (a === 'point') pointing++;
  }
  assert.ok(pointing >= 30, 'señala al menos 1 s');
});

test('G3: si la acción del frame 0 es locomoción, la última escena no la copia (comportamiento anterior)', async () => {
  for (const estilo of ['3d', '2d']) {
    const v = await run(script({ action: 'climb' }, { estilo })), kfa = actions(v.scenes.at(-1));
    assert.strictEqual(v.scenes[0].entities.find(e => e.id === 'presenter').tracks[0].keyframes[0].value, 'climb');
    assert.ok(!kfa.includes('climb') && ['point', 'idle'].includes(kfa.at(-1)), estilo + ': ' + kfa.join(','));
  }
});

test('G3: la cara del último frame es la expresión del frame 0 (fundido que termina en el último frame), también en 2D; sin expresión en el guion, el 2D no la emite (la deriva la acción)', async () => {
  const exprAt = (e, t) => e.tracks.find(x => x.property === 'expression')?.keyframes.findLast(f => f.time <= t)?.value ?? e.props.expression;
  const plain = await run(script({}, { estilo: '2d' }));
  assert.ok(plain.scenes.every(sc => sc.entities.every(e => e.props?.expression === undefined && !e.tracks?.some(t => t.property === 'expression'))), '2D sin expresión pedida: cara derivada de la acción');
  for (const estilo of ['3d', '2d']) {
    const s = script({ expression: 'surprised' }, { estilo }); s.beats[3].expression = 'thinking';
    const v = await run(s), p0 = v.scenes[0].entities.find(e => e.id === 'presenter'), last = v.scenes.at(-1), who = last.entities.find(e => e.id === 'presenter'), d = Math.round((last.end - last.start) * 1000) / 1000;
    assert.strictEqual(exprAt(p0, 0), 'surprised'); assert.strictEqual(who.props.expression, 'focused', 'la escena final arranca con su propia cara');
    const k = who.tracks.find(t => t.property === 'expression').keyframes;
    assert.strictEqual(exprAt(who, d), exprAt(p0, 0), 'último frame == frame 0');
    assert.ok(Math.abs(k.at(-1).time - (d - 1 / 30 - 0.35)) < 0.002 && k.at(-1).easing === 'step', 'el fundido de 0,35 s termina en el último frame');
  }
});

test('G3: en 16:9 no hay bucle', async () => {
  const v = await run(script({}, { format: 'long' }));
  assert.ok(!near(camAt(v.scenes.at(-1).camera, 'position', true), camAt(v.scenes[0].camera, 'position', false)));
});

// G7: momento wow a mitad. La escena central (round(n/2), nunca la 1 ni la última) con órgano crece ×1,3 con el acercamiento y vuelve.
const scaleKeys = sc => sc.entities.filter(e => e.type === 'anatomy').map(e => e.tracks?.find(t => t.property === 'scale')?.keyframes);
const pulsed = sc => { const k = scaleKeys(sc); return k.length > 0 && k.every(kf => kf && Math.max(...kf.map(f => f.value)) > kf.at(-1).value * 1.25); };
const wowScript = (beats, extra = {}) => ({ slug: 'test', title: 'Test', hook: '¿Por qué pasa?', ...extra, beats: [
  { text: '¿Por qué pasa esto?', action: 'talk' }, ...beats, { text: 'Y al parar todo vuelve a la calma poco a poco.', action: 'talk' }] });
const B = {
  heart: { text: 'Tu corazón late más rápido cuando subes.', organ: 'heart', action: 'explain' },
  lungs: { text: 'Tus pulmones piden más aire al subir escaleras rápido.', organ: 'lungs', action: 'point' },
  none: { text: 'Y eso se nota enseguida en las piernas.', action: 'talk' },
};
for (const estilo of ['3d', '2d']) {
  test(`G7 ${estilo}: la escena central con órgano recibe el pulso ×1,3 y un plano no más abierto en 3D; el resto, no`, async () => {
    const { wowScene, WOW } = await load(), s = wowScript([B.heart, B.lungs, B.heart], { estilo });   // 5 escenas → central = 3
    assert.strictEqual(wowScene(s), 2);
    const v = await run(s), off = await run({ ...s, wow: false });
    assert.ok(pulsed(v.scenes[2]), 'pulso en la escena central');
    for (const kf of scaleKeys(v.scenes[2])) assert.ok(Math.abs(Math.max(...kf.map(f => f.value)) / kf.at(-1).value - WOW) < 1e-9);
    const dur = scaleKeys(v.scenes[2])[0], up = dur.findIndex(f => f.value === Math.max(...dur.map(g => g.value)));
    assert.ok(dur.at(-1).time - dur[up - 1].time >= 1.5 - 1e-9 && dur.at(-1).time - dur[up - 1].time <= 2.5, 'tramo de 1,5–2,5 s');
    assert.ok([1, 3].every(i => !pulsed(v.scenes[i])), 'sólo la escena central');
    if (estilo === '3d') {
      const z = sc => sc.camera.tracks[0].keyframes.at(-1).value[2];
      assert.ok(z(v.scenes[2]) <= z(off.scenes[2]) + 1e-9, 'plano igual o más cerrado');
    }
    assert.ok(!off.scenes.some(pulsed), 'wow:false → nada');
  });
}

// G7 2D (organAside): el plano del wow no es más abierto que el de la misma escena sin wow, y el órgano en su pico (×WOW) no pisa la cara.
test('G7 2d: plano wow igual o más cerrado que sin wow y el pico del órgano fuera de la caja de la cara', async () => {
  const { FACE_2D, HEAD_2D } = await load(), { BOUNDS } = require('./cartoon-organ-placement.cjs'), FLAT_DY = 0.94 * 3.4 - 0.45 - HEAD_2D.top, tan = Math.tan(20 * Math.PI / 180);
  const uv = (p, l, q) => { const f = l.map((n, k) => n - p[k]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2]));
    const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, k) => n - p[k]), z = d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2];
    return [0.5 + (d[0] * r[0] + d[2] * r[2]) / z / tan / 2 / (9 / 16), 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z / tan / 2]; };
  const rect = pts => [0, 1].map(j => [Math.min(...pts.map(p => p[j])), Math.max(...pts.map(p => p[j]))]);
  const fig = { value: '8,6', unit: 'METs', at: 'aire' };
  for (const mid of [B.heart, B.lungs, { ...B.lungs, figure: fig }, { ...B.heart, action: 'talk', figure: fig }]) {
    const s = wowScript([B.heart, mid, B.heart], { estilo: '2d' }), v = await run(s), off = await run({ ...s, wow: false }), sc = v.scenes[2], tag = `${mid.organ}${mid.figure ? ' con cifra' : ''}`;
    const pos = c => c.tracks.find(t => t.property === 'position').keyframes, look = c => c.tracks.find(t => t.property === 'lookAt').keyframes;
    assert.ok(Math.max(...pos(sc.camera).slice(2).map(f => f.value[2])) <= Math.max(...pos(off.scenes[2].camera).slice(2).map(f => f.value[2])) + 1e-9, `${tag}: el wow abre el plano`);
    const face = [[-1, 1], [1, 1], [-1, 0], [1, 0]].map(([sx, top]) => [sx * FACE_2D.half, (top ? FACE_2D.top : FACE_2D.chin) + FLAT_DY, 0]);
    for (const cam of [pos(sc.camera).at(-2), pos(sc.camera).at(-1)].map(f => [f.value, look(sc.camera).at(-1).value])) {
      const F = rect(face.map(q => uv(...cam, q)));
      for (const e of sc.entities.filter(x => x.type === 'anatomy')) {
        const sk = e.tracks.find(t => t.property === 'scale').keyframes, n = sk.findIndex(f => f.value === Math.max(...sk.map(g => g.value)));
        const p = e.tracks.find(t => t.property === 'position').keyframes[n].value, k = sk[n].value, [mn, mx] = BOUNDS[e.props.type];
        const O = rect([0, 1, 2, 3, 4, 5, 6, 7].map(c => [0, 1, 2].map(j => p[j] + ((c >> j) & 1 ? mx : mn)[j] * k)).map(q => uv(...cam, q)));
        assert.ok(O[0][1] <= F[0][0] || O[0][0] >= F[0][1] || O[1][1] <= F[1][0] || O[1][0] >= F[1][1], `${tag}: ${e.props.type} en su pico pisa la cara`);
        assert.ok(O[0][0] >= 0 && O[0][1] <= 1 && O[1][1] <= 0.62 + 1e-6, `${tag}: ${e.props.type} en su pico sale del plano o entra en los subtítulos`);
      }
    }
  }
});

test('G7: sin órgano en la central se elige la intermedia con órgano más cercana; sin ninguna, nada', async () => {
  const { wowScene } = await load();
  assert.strictEqual(wowScene(wowScript([B.heart, B.none, B.none])), 1);
  assert.strictEqual(wowScene(wowScript([B.none, B.none, B.lungs])), 3);
  assert.strictEqual(wowScene(wowScript([B.none, B.none, B.none])), -1);
  assert.strictEqual(wowScene({ beats: [{ ...B.heart }, B.none, { ...B.lungs }] }), -1, 'nunca la primera ni la última');
  const v = await run(wowScript([B.heart, B.none, B.none]));
  assert.ok(pulsed(v.scenes[1]) && !v.scenes.some((sc, i) => i !== 1 && pulsed(sc)));
});

test('G7: la cifra de la escena wow coincide con el acercamiento', async () => {
  const s = wowScript([B.heart, { ...B.lungs, figure: { value: '8,6', unit: 'METs', at: 'aire' } }, B.heart]);
  const v = await run(s), sc = v.scenes[2], fig = sc.entities.find(e => e.type === 'figureCallout');
  const kf = sc.camera.tracks.find(t => t.property === 'position').keyframes, push = kf.find((f, n) => n > 0 && f.easing === 'easeInOut');
  assert.ok(fig && Math.abs(kf[kf.indexOf(push) - 1].time - fig.start) < 0.002, `acercamiento desde la cifra (${fig?.start})`);
});

test('G7: en 16:9 no hay momento wow', async () => {
  const { wowScene } = await load(), s = wowScript([B.heart, B.lungs, B.heart], { format: 'long' });
  assert.strictEqual(wowScene(s), -1);
  assert.ok(!(await run(s)).scenes.some(pulsed));
});

test('G3: con bucle, el último plano usa el acento (entorno y luz) de la escena 1; con loop:false no', async () => {
  const s = script({ organ: 'heart' }, { estilo: '3d' });
  const v = await run(s);
  assert.strictEqual(v.scenes.at(-1).accent, v.scenes[0].accent);
  assert.notStrictEqual(v.scenes[1].accent, v.scenes[0].accent, 'las escenas intermedias siguen alternando');
  const nl = await run({ ...s, loop: false });
  assert.notStrictEqual(nl.scenes.at(-1).accent, nl.scenes[0].accent);
});

for (const estilo of ['3d', '2d']) test(`G3 ${estilo}: el órgano del frame 0 vuelve con fundido al final del último plano`, async () => {
  const v = await run(script({ organ: 'heart' }, { estilo })), s1 = v.scenes[0], last = v.scenes.at(-1), d = last.end - last.start;
  const o = s1.entities.find(e => e.type === 'anatomy'), back = last.entities.find(e => e.id === o.id + '-loop');
  assert.ok(back, 'órgano de vuelta');
  assert.strictEqual(back.props.type, o.props.type);
  const op = back.tracks.find(t => t.property === 'opacity').keyframes;
  assert.ok(back.start >= d - 0.61 && back.start < d && op[0].value === 0 && op.at(-1).value === (o.props.opacity ?? 1));
  assert.ok(Math.abs(back.start + op.at(-1).time - d) < 1e-6, 'opaco en el último frame');
  const nl = await run({ ...script({ organ: 'heart' }, { estilo }), loop: false });
  assert.ok(!nl.scenes.at(-1).entities.some(e => e.id.endsWith('-loop')));
});

// Plano de partida 2D con órgano (antes del acercamiento): antes arrancaba en pecho-cabeza aunque el personaje corriera, con el órgano en reposo bajo los
// subtítulos y las piernas fuera; además se abría al acercarse. Ahora retrocede lo justo: órgano sobre los subtítulos, pies dentro al desplazarse y pelo dentro.
test('2D: el plano de partida con órgano encuadra el órgano en reposo y, con locomoción, el cuerpo entero', async () => {
  const { subTop } = await load(), { BOUNDS } = require('./cartoon-organ-placement.cjs'), studio = require('../tools/studio/studio.cjs');
  const fmt = studio.channel('el-cuerpo-en-claro').formats.short, L = studio.layout(fmt.aspect, fmt.platforms), tan = Math.tan(Math.PI / 9), SIZE = 3.4;
  const v01 = (p, l, q) => { const f = l.map((n, k) => n - p[k]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2]));
    const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, k) => n - p[k]);
    return 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]) / tan / 2; };
  const yOf = y => SIZE * 0.5 - 0.45 + (500 - y) * SIZE / 1100;   // y del SVG del muñeco → mundo (Character3D)
  for (const action of ['run', 'walk', 'talk']) {
    const s = script({}, { estilo: '2d', narrador: 'off' });
    s.beats[2] = { ...s.beats[2], action, figure: { value: '70', unit: '%', label: 'Intensidad', at: 'escaleras' } };   // la cifra llega después del plano de partida
    const sc = (await run(s)).scenes[2], cam = sc.camera, P = cam.tracks.find(t => t.property === 'position').keyframes[0].value, Lk = cam.tracks.find(t => t.property === 'lookAt').keyframes[0].value;
    const o = sc.entities.find(e => e.type === 'anatomy'), [mn, mx] = BOUNDS[o.props.type], p = o.props.position, k = o.props.scale;
    const organLow = v01(P, Lk, [p[0], p[1] + mn[1] * k, p[2] + mx[2] * k]);
    assert.ok(organLow <= 0.62 + 1e-6, `${action}: órgano en reposo sobre los subtítulos (${organLow.toFixed(3)})`);
    assert.ok(v01(P, Lk, [0, yOf(28), 0]) >= 0, `${action}: pelo dentro`);
    if (action !== 'talk') {
      const feet = v01(P, Lk, [0, yOf(1050), 0]);
      assert.ok(feet <= subTop(L) + 1e-6, `${action}: pies sobre los subtítulos (${feet.toFixed(3)})`);
    }
  }
});

test('3D climb con hook: la elevación del peldaño sube el encuadre en vez de abrirlo (pies justo sobre los subtítulos, coronilla bajo el hook)', async () => {
  const { subTop, hookBand, HEAD_TOP, LIFT, CLIMB_RISE } = await load(), studio = require('../tools/studio/studio.cjs');
  const fmt = studio.channel('el-cuerpo-en-claro').formats.short, L = studio.layout(fmt.aspect, fmt.platforms), tan = Math.tan(Math.PI / 9);
  const v01 = (p, l, q) => { const f = l.map((n, k) => n - p[k]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2]));
    const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, k) => n - p[k]);
    return 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]) / tan / 2; };
  const v = await run(script({ action: 'climb' })), cam = v.scenes[0].camera;
  const P = cam.tracks.find(t => t.property === 'position').keyframes[0].value, Lk = cam.tracks.find(t => t.property === 'lookAt')?.keyframes[0].value ?? cam.lookAt;
  const head = v01(P, Lk, [0, HEAD_TOP + LIFT + CLIMB_RISE, 0]), feet = v01(P, Lk, [0, CLIMB_RISE, 0]), low = subTop(L);   // mundo: el cuerpo entero sube CLIMB_RISE (pies sobre el primer peldaño)
  assert.ok(head >= hookBand(v.hookText.text) - 1e-6, `coronilla bajo el hook (${head.toFixed(3)})`);
  assert.ok(feet <= low + 1e-6, `pies sobre los subtítulos (${feet.toFixed(3)} ≤ ${low.toFixed(3)})`);
  assert.ok(feet >= low - 0.02, `plano sin abrir de más: pies a ${(low - feet).toFixed(4)} de los subtítulos (z ${P[2].toFixed(2)})`);   // sin compensar la elevación, la cámara se alejaba y los pies quedaban 0,038 más arriba (con ella, 0,010)
});

// G4: el rótulo final nunca roza la cabeza (pelo incluido): en todo frame con el CTA visible, lo alto de la cabeza proyectado queda ≥ CTA_GAP px bajo
// el borde inferior de su caja, con la cámara final (vuelta del bucle G3 incluida). 2D y 3D, con y sin órgano en el cierre (defecto real: 2D, el pelo bajo la caja).
const ease = (k, t) => { if (t <= k[0].time) return k[0].value; for (let i = 1; i < k.length; i++) { const a = k[i - 1], b = k[i]; if (t > b.time) continue; let p = (t - a.time) / (b.time - a.time);
  if (b.easing === 'step') return a.value; if (b.easing === 'easeIn') p *= p; else if (b.easing === 'easeOut') p = 1 - (1 - p) ** 2; else if (b.easing === 'easeInOut') p = p * p * (3 - 2 * p);
  return Array.isArray(a.value) ? a.value.map((v, j) => v + (b.value[j] - v) * p) : a.value + (b.value - a.value) * p; } return k.at(-1).value; };
const projPx = (P, l, q) => { const tan = Math.tan(20 * Math.PI / 180), f = l.map((n, j) => n - P[j]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2]));
  const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, j) => n - P[j]);
  return (0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]) / tan / 2) * 1920; };
for (const estilo of ['2d', '3d']) for (const organ of [null, 'lungs']) {
  test(`G4 ${estilo}${organ ? ' con órgano' : ''}: el CTA (4 líneas) queda con margen sobre la cabeza en todos los frames en que se ve`, async () => {
    const { HEAD_TOP, LIFT, CTA_GAP, CTA_READ, ctaBottom } = await load(), s = script({}, { estilo, shareTo: 'sale a tope desde el primer metro sin calentar' });
    if (organ) s.beats[3] = { text: 'Y al parar tus pulmones vuelven a la calma poco a poco mientras el corazón baja el ritmo sin prisa.', action: 'talk', organ };   // cierre de ~6 s, como en producción
    const v = await run(s), last = v.scenes.at(-1), cta = last.entities.find(e => e.id === 'cta'), d = last.end - last.start;
    const head = estilo === '2d' ? 3.4 * 0.5 - 0.45 + (500 - 28) * 3.4 / 1100 : HEAD_TOP + LIFT;   // puntas del pelo del muñeco 2D / coronilla realista, en mundo
    const bottom = ctaBottom(cta.props.text, cta.layout.top, 1080 - cta.layout.left - cta.layout.right), op = cta.tracks.find(t => t.property === 'opacity').keyframes;
    const pos = last.camera.tracks.find(t => t.property === 'position').keyframes, look = last.camera.tracks.find(t => t.property === 'lookAt')?.keyframes ?? [{ time: 0, value: last.camera.lookAt }];
    let shown = 0;
    for (let t = cta.start; t < d; t += 1 / 30) {
      if (ease(op, t - cta.start) <= 0.01) continue;
      shown++;
      const px = projPx(ease(pos, t), ease(look, t), [0, head, 0]);
      assert.ok(px >= bottom + CTA_GAP - 1, `t=${t.toFixed(2)}: cabeza a ${px.toFixed(0)} px, caja hasta ${bottom.toFixed(0)} px`);
    }
    assert.ok(shown / 30 >= 1.5, `CTA visible ${(shown / 30).toFixed(2)} s`);
    assert.ok(CTA_READ >= 1.5);
  });
}

test('G4 ctaClear: si la cámara sube la cabeza a la franja, el CTA se funde antes (±2σ de la inercia) y entra antes para seguir legible', async () => {
  const { ctaClear, CTA_READ } = await load();
  // cámara quieta 0–4 s con la cabeza (y=2) bajo la franja y que en 4–4,6 s baja: la cabeza sube en el cuadro
  const cam = { mode: 'static', position: [0, 1, 8], lookAt: [0, 1, 0], tracks: [{ property: 'position', keyframes: [{ time: 0, value: [0, 1, 8] }, { time: 4, value: [0, 1, 8], easing: 'linear' }, { time: 4.6, value: [0, -2, 8], easing: 'easeInOut' }] },
    { property: 'lookAt', keyframes: [{ time: 0, value: [0, 1, 0] }, { time: 4, value: [0, 1, 0], easing: 'linear' }, { time: 4.6, value: [0, -2, 0], easing: 'easeInOut' }] }] };
  const cta = { id: 'cta', type: 'text', start: 3, props: { text: 'x', opacity: 1 }, tracks: [] }, scene = { start: 10, end: 15, camera: cam, entities: [cta] };
  const end = ctaClear(scene, 0.3, [[0, 2, 0]]);
  assert.ok(end > 3.5 && end <= 4.2, `corte ${end}: la cabeza llega ~0,2 s después de que la cámara empiece a moverse, menos 2σ de inercia`);
  const k = cta.tracks[0].keyframes;
  assert.ok(Math.abs(cta.start + k.at(-1).time - end) < 0.04 && k.at(-1).value === 0, 'fundido acabado en el corte');
  assert.ok(cta.start < 3 && cta.start + k[0].time - cta.start >= CTA_READ - 0.04, `entra antes (${cta.start}) para ${CTA_READ} s legibles`);
  // sin conflicto no toca nada
  const ok = { id: 'cta', type: 'text', start: 3, props: { text: 'x' }, tracks: [] };
  assert.strictEqual(ctaClear({ ...scene, camera: { mode: 'static', position: [0, 1, 8], lookAt: [0, 1, 0] }, entities: [ok] }, 0.3, [[0, 2, 0]]), null);
  assert.strictEqual(ok.start, 3);
});
