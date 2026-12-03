'use strict';
// build.mjs → organPush: el acercamiento a un órgano bajo (riñones, intestino) no corta la cabeza del personaje realista.
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const tan = Math.tan(20 * Math.PI / 180);
const frame = cam => { const pos = cam.tracks[0].keyframes.at(-2).value, look = cam.tracks[1].keyframes.at(-1).value, H = 2 * tan * (pos[2] - look[2]); return { top: look[1] + H / 2, H, look }; };

test('organPush deja la coronilla dentro del plano con órganos bajos y altos', async () => {
  const { organPush, HEAD_TOP } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  for (const [cy, topFrac] of [[1.4, 0.12], [1.4, 0.27], [1.6, 0.12], [2.1, 0.12]]) {
    const cam = organPush([0, 2.5, 5.4], [0, 2.2, 0], [0, cy, 0.35], 0.5, 1, 4, topFrac);
    const { top, H, look } = frame(cam);
    assert.ok(top - HEAD_TOP >= topFrac * H - 1e-9, `cabeza cortada con órgano en y=${cy}`);
    assert.ok(look[1] + H / 2 - cy <= 0.62 * H + 1e-9, `órgano bajo los subtítulos con y=${cy}`);
    assert.ok(H < 2 * tan * 5.4, 'sigue siendo un acercamiento');
  }
});

test('organPush sin franja (topFrac null) conserva el acercamiento antiguo', async () => {
  const { organPush } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const { look, H } = frame(organPush([0, 2.5, 5.4], [0, 2.2, 0], [0, 1.4, 0.35], 0.5, 1, 4, null));
  assert.strictEqual(look[1], 1.4);
  assert.ok(Math.abs(H - 2 * tan * 2.75) < 0.05);
});

test('organPush en 2D: coronilla dentro (incluida la esquina delantera de la QA y el acercamiento final), cara bajo la franja, órgano sobre subtítulos', async () => {
  const { organPush, HEAD_2D } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  for (const [cy, topFrac] of [[1.9, 0.12], [1.9, 0.27], [1.6, 0.12], [2.2, 0.27]]) {
    const cam = organPush([0, 2.5, 5.4], [0, 2.2, 0], [0, cy, 0.3], 0.3, 1, 4, topFrac, HEAD_2D);
    const end = cam.tracks[0].keyframes.at(-1).value, look = cam.tracks[1].keyframes.at(-1).value;
    const half = z => tan * (end[2] - z);   // medio alto del plano a la profundidad z
    assert.ok(look[1] + half(HEAD_2D.z) >= HEAD_2D.top - 1e-9, `coronilla cortada con órgano en y=${cy}`);
    const { top, H } = frame(cam);   // franja y órgano al llegar el acercamiento, como en el realista
    assert.ok(top - HEAD_2D.face >= topFrac * H - 1e-9, `la franja tapa la cara con y=${cy}`);
    assert.ok(top - cy <= 0.62 * H + 1e-9, `órgano bajo los subtítulos con y=${cy}`);
    assert.ok(H < 2 * tan * 5.4, 'sigue siendo un acercamiento');
  }
});

test('organAside en 2D: órgano ≥ 18 % del alto junto a la cara, sin tapar cara, franja ni subtítulos, coronilla dentro', async () => {
  const { organAside, HEAD_2D, FACE_2D, ASIDE_OPEN } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const A = 9 / 16, boxes = { pulmon: [[-0.35, 1.7, 0.05], [0.35, 2.38, 0.38]], corazon: [[-0.1, 1.85, 0.05], [0.12, 2.12, 0.25]], grupoAncho: [[-0.4, 1.5, 0.05], [0.4, 2.1, 0.5]] };
  for (const [name, box] of Object.entries(boxes)) for (const side of [1, -1]) for (const topFrac of [0.12, 0.27]) {
    const { camera, move } = organAside([0.2, 2.5, 5.4], [0, 2.2, 0], box, 1, 4, topFrac, side);
    const cam = camera.tracks[0].keyframes.at(-1).value, look = camera.tracks[1].keyframes.at(-1).value;
    assert.strictEqual(cam[1], look[1], 'cámara recta: sin inclinación');
    const hz = z => tan * (cam[2] - z), u = (x, z) => 0.5 + (x - cam[0]) / (2 * A * hz(z)), v = (y, z) => 0.5 - (y - cam[1]) / (2 * hz(z));
    const [mn, mx] = [move(box[0]), move(box[1])], zc = (mn[2] + mx[2]) / 2, tag = `${name} lado ${side} franja ${topFrac}`;
    assert.ok(v(mn[1], zc) - v(mx[1], zc) >= 0.18, `${tag}: órgano pequeño (${(v(mn[1], zc) - v(mx[1], zc)).toFixed(3)})`);
    assert.ok(mn[2] >= 0.05 - 1e-9, `${tag}: el órgano atraviesa el plano del muñeco`);
    const ol = Math.min(u(mn[0], mx[2]), u(mx[0], mx[2])), or = Math.max(u(mn[0], mx[2]), u(mx[0], mx[2])), fl = u(-FACE_2D.half, 0), fr = u(FACE_2D.half, 0);   // cara delantera: contorno más grande
    assert.ok(side > 0 ? ol >= fr - 1e-9 : or <= fl + 1e-9, `${tag}: el órgano tapa la cara`);
    assert.ok(ol >= 0 && or <= 1, `${tag}: órgano fuera de cuadro`);
    assert.ok(v(mx[1], mx[2]) >= topFrac - 1e-9 && v(mn[1], mx[2]) <= 0.62 + 1e-9, `${tag}: órgano en la franja o en los subtítulos`);
    assert.ok(v(FACE_2D.top, 0) >= topFrac - 1e-9 && v(FACE_2D.chin, 0) <= 0.62 + 1e-9, `${tag}: la franja o los subtítulos tapan la cara`);
    assert.ok(v(HEAD_2D.top, HEAD_2D.z) >= -1e-9, `${tag}: coronilla cortada`);
    assert.ok(fl >= -1e-9 && fr <= 1 + 1e-9, `${tag}: cara fuera de cuadro`);
    assert.ok(cam[2] <= 5.4 * ASIDE_OPEN + 1e-9, `${tag}: plano demasiado abierto`);
  }
});

// Plano a dos columnas con brazos: la mano que gesticula no pisa el órgano y el brazo del lado de la cara no se corta.
const asideFinal = (camera, move, box) => {
  const cam = camera.tracks[0].keyframes.at(-1).value, hz = z => tan * (cam[2] - z), A = 9 / 16;
  const u = (x, z) => 0.5 + (x - cam[0]) / (2 * A * hz(z)), v = (y, z) => 0.5 - (y - cam[1]) / (2 * hz(z));
  const [mn, mx] = [move(box[0]), move(box[1])];
  return { u, v, l: Math.min(u(mn[0], mx[2]), u(mx[0], mx[2])), r: Math.max(u(mn[0], mx[2]), u(mx[0], mx[2])), t: v(mx[1], mx[2]), b: v(mn[1], mx[2]) };
};

test('asideArms: el órgano va al lado contrario de la mano que gesticula; brazos parejos, alterna', async () => {
  const { asideArms } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  for (const acts of [['wave', 'idle'], ['talk', 'idle'], ['idle', 'thumbsUp'], ['drink']]) assert.strictEqual(asideArms(acts, 1).side, -1, acts.join('+'));
  for (const acts of [['surprised', 'idle'], ['walk'], ['exhausted', 'idle'], ['celebrate']]) for (const fb of [1, -1]) assert.strictEqual(asideArms(acts, fb).side, fb, acts.join('+'));
});

test('organAside con brazos: contorno del lado de la cara (pelo o brazo) dentro de cuadro y el órgano no pisa el brazo de su lado', async () => {
  const { organAside, asideArms, FACE_2D, HEAD_2D } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const boxes = { estomago: [[0.05, 1.55, 0.05], [0.45, 1.95, 0.3]], corazon: [[-0.1, 1.85, 0.05], [0.12, 2.12, 0.25]], pulmon: [[-0.35, 1.7, 0.05], [0.35, 2.38, 0.38]] };
  for (const acts of [['talk', 'idle'], ['wave', 'idle'], ['surprised', 'idle'], ['walk'], ['exhausted', 'idle'], ['idle', 'thumbsUp']]) for (const fb of [1, -1])
    for (const [name, box] of Object.entries(boxes)) for (const topFrac of [0.12, 0.27]) {
      const arms = asideArms(acts, fb), { camera, move } = organAside([0.2, 2.5, 5.4], [0, 2.2, 0], box, 1, 4, topFrac, arms.side, 0.2, arms);
      const o = asideFinal(camera, move, box), s = arms.side, tag = `${acts.join('+')} ${name} lado ${s} franja ${topFrac}`;
      const edge = o.u(-s * arms.reach, 0);   // contorno del muñeco del lado de la cara
      assert.ok(s > 0 ? edge >= 0.04 - 1e-9 : edge <= 0.96 + 1e-9, `${tag}: brazo o pelo cortado (${edge.toFixed(3)})`);
      assert.ok(arms.reach >= FACE_2D.hair, `${tag}: el contorno no incluye el pelo`);
      const armIn = s > 0 ? o.l < o.u(arms.arm.reach, 0) : o.r > o.u(-arms.arm.reach, 0);   // el órgano entra en la columna del brazo
      assert.ok(!armIn || o.b <= o.v(arms.arm.top, 0) + 1e-9, `${tag}: el órgano pisa el brazo de su lado`);
      const fl = o.u(-FACE_2D.half, 0), fr = o.u(FACE_2D.half, 0);
      assert.ok(s > 0 ? o.l >= fr - 1e-9 : o.r <= fl + 1e-9, `${tag}: el órgano tapa la cara`);
      assert.ok(o.l >= 0 && o.r <= 1 && o.t >= topFrac - 1e-9 && o.b <= 0.62 + 1e-9, `${tag}: órgano fuera de su banda`);
      assert.ok(o.v(HEAD_2D.top, HEAD_2D.z) >= -1e-9, `${tag}: coronilla cortada`);
    }
});

test('compose 2D aside: saludo con la mano derecha → el órgano sale a la izquierda en la primera escena', async () => {
  const { compose } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const beats = [{ text: 'hola mira tu estomago ahora', action: 'wave', organ: 'stomach' }, { text: 'y ahora el corazon late', action: 'talk', organ: 'heart' }];
  const words = beats.flatMap(b => b.text.split(' ')).map((text, n) => ({ text, startMs: n * 600, endMs: n * 600 + 500 }));
  const video = compose({ slug: 't', title: 't', hook: 'h', estilo: '2d', organLayout: 'aside', beats }, words, 'audio/t');
  for (const s of video.scenes) {
    const org = s.entities.find(e => e.type === 'anatomy'), end = org.tracks.find(t => t.property === 'position').keyframes.at(-1).value;
    assert.ok(end[0] < 0, `${s.id}: órgano en el lado de la mano que gesticula (x=${end[0].toFixed(2)})`);
  }
});

test('organAside con los brazos en reposo en el plano cerrado (gesto adelantado): órgano ≥ 18 % sin pisar brazo ni cara', async () => {
  const { organAside, asideArms, FACE_2D } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const boxes = { estomago: [[0.05, 1.55, 0.05], [0.45, 1.95, 0.3]], corazon: [[-0.1, 1.85, 0.05], [0.12, 2.12, 0.25]], pulmon: [[-0.35, 1.7, 0.05], [0.35, 2.38, 0.38]] };
  for (const acts of [['idle'], ['exhausted', 'idle']]) for (const fb of [1, -1]) for (const [name, box] of Object.entries(boxes)) for (const topFrac of [0.12, 0.27, 0.34]) {
    const arms = asideArms(acts, fb), { camera, move, frac } = organAside([0.2, 2.5, 5.4], [0, 2.2, 0], box, 1, 4, topFrac, arms.side, 0.2, arms);
    const o = asideFinal(camera, move, box), s = arms.side, tag = `${acts.join('+')} ${name} lado ${s} franja ${topFrac}`;
    assert.ok(frac >= 0.18, `${tag}: órgano pequeño (${frac.toFixed(3)})`);
    assert.ok(s > 0 ? o.l >= o.u(FACE_2D.half, 0) - 1e-9 : o.r <= o.u(-FACE_2D.half, 0) + 1e-9, `${tag}: el órgano tapa la cara`);
    assert.ok(o.t >= topFrac - 1e-9 && o.b <= 0.62 + 1e-9 && o.l >= 0 && o.r <= 1, `${tag}: órgano fuera de su banda`);
  }
});

test('organAside: con brazos altos elige el plano que más amplía el órgano (no el último de la búsqueda)', async () => {
  const { organAside, asideArms } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const box = [[-0.4, 1.5, 0.05], [0.4, 2.1, 0.5]], arms = asideArms(['surprised'], 1);
  const best = organAside([0.2, 2.5, 5.4], [0, 2.2, 0], box, 1, 4, 0.12, arms.side, 0.2, arms).frac;
  for (const H of [2.6, 3, 3.5, 3.9]) {   // con un plano de partida más cerrado la búsqueda abarca menos: nunca sale mejor
    const at = organAside([0.2, 2.5, H / (2 * tan)], [0, 2.2, 0], box, 1, 4, 0.12, arms.side, 0.2, arms).frac;
    assert.ok(best >= at - 1e-9 || best >= 0.2, `plano H=${H} amplía más (${at.toFixed(3)} > ${best.toFixed(3)})`);
  }
});

test('compose 2D aside: el gesto va antes del acercamiento, el órgano respeta la banda del hookText y el cerebro no tapa la cara antes de nombrarse', async () => {
  const { compose, HOOK_BAND } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const { BOUNDS } = require('./cartoon-organ-placement.cjs');
  const beats = [{ text: 'mira', action: 'talk' }, { text: 'hola mira tu estomago ahora ruge muy fuerte hoy', action: 'talk', organ: 'stomach' }, { text: 'y ahora tu cerebro piensa mucho rato sin parar', action: 'talk', organ: 'brain' }];   // escena 1 (G2) con reglas propias
  const words = beats.flatMap(b => b.text.split(' ')).map((text, n) => ({ text, startMs: n * 600, endMs: n * 600 + 500 }));
  const video = compose({ slug: 't', title: 't', hook: 'h', estilo: '2d', organLayout: 'aside', cta: false, loop: false, beats }, words, 'audio/t');   // sin cierre G4 ni pose de bucle G3 (se prueba en studio-compose-hook)
  for (const s of video.scenes.slice(1)) {
    const t0 = s.camera.tracks[0].keyframes[1].time, act = s.entities[0].tracks[0].keyframes;
    assert.deepStrictEqual(act.map(k => k.value), ['talk', 'idle'], `${s.id}: gesto y reposo`);
    assert.ok(act[1].time === t0 && t0 >= 0.9, `${s.id}: el reposo empieza con el acercamiento (${act[1].time} vs ${t0})`);
    const cam = s.camera.tracks[0].keyframes.at(-1).value, org = s.entities.find(e => e.type === 'anatomy'), [mn, mx] = BOUNDS[org.props.type];
    const p = org.tracks[0].keyframes.at(-1).value, k = org.tracks[1].keyframes.at(-1).value, top = p[1] + mx[1] * k, z = p[2] + mx[2] * k;
    const v = 0.5 - (top - cam[1]) / (2 * tan * (cam[2] - z));
    if (video.hookText.end - s.start > t0) assert.ok(v >= HOOK_BAND - 1e-9, `${s.id}: el órgano entra en la banda del hookText (${v.toFixed(3)})`);
  }
  const brain = video.scenes[2].entities.find(e => e.props.type === 'brain'), t0 = video.scenes[2].camera.tracks[0].keyframes[1].time;
  assert.strictEqual(brain.start, t0, 'el cerebro aparece al nombrarse');
  assert.ok(brain.tracks[1].keyframes[0].value <= brain.props.scale * 0.1 + 1e-9, 'el cerebro brota pequeño');
  const stomach = video.scenes[1].entities.find(e => e.props.type === 'stomach');
  assert.ok(stomach.start < t0 && stomach.tracks[1].keyframes[0].value === stomach.props.scale, 'los órganos del pecho siguen saliendo de él');
});

test('compose 2D aside con narrador en off: el reposo pedido queda en el plano cerrado y el gesto alterno va antes', async () => {
  const { compose } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const beats = [{ text: 'mira', action: 'talk' }, { text: 'hola mira tu estomago ahora ruge muy fuerte hoy', action: 'talk', organ: 'stomach' }, { text: 'y luego tu corazon late mucho rato sin parar', action: 'talk', organ: 'heart' }];
  const words = beats.flatMap(b => b.text.split(' ')).map((text, n) => ({ text, startMs: n * 600, endMs: n * 600 + 500 }));
  const video = compose({ slug: 't', title: 't', hook: 'h', estilo: '2d', organLayout: 'aside', narrador: 'off', cta: false, loop: false, beats }, words, 'audio/t');
  for (const s of video.scenes.slice(1)) {
    const act = s.entities[0].tracks[0].keyframes, t0 = s.camera.tracks[0].keyframes[1].time;
    assert.deepStrictEqual(act.map(k => [k.value, k.time]), [['thumbsUp', 0], ['idle', t0]], s.id);
  }
});

test('compose 2D vertical: organAside por defecto; organLayout center lo desactiva; 3D y 16:9 sin cambios', async () => {
  const { compose } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const beats = [{ text: 'hola mira tu estomago ahora', action: 'talk', organ: 'stomach' }];
  const words = beats.flatMap(b => b.text.split(' ')).map((text, n) => ({ text, startMs: n * 600, endMs: n * 600 + 500 }));
  const moved = s => !!compose({ slug: 't', title: 't', hook: 'h', beats, ...s }, words, 'audio/t').scenes[0].entities.find(e => e.type === 'anatomy').tracks?.some(t => t.property === 'position');
  assert.strictEqual(moved({ estilo: '2d' }), true, '2D vertical sin organLayout → aside');
  assert.strictEqual(moved({ estilo: '2d', organLayout: 'center' }), false, "organLayout 'center' → órgano en el pecho");
  assert.strictEqual(moved({ estilo: '2d', format: 'long' }), false, '16:9 → sin aside');
  assert.strictEqual(moved({}), false, '3D → sin aside');
});

// 2D vertical con caja de cifra: las puntas del pelo quedan bajo el borde inferior real de la caja (rótulo incluido), sin cortar la cabeza
// ni llevar la barbilla o el órgano a los subtítulos, tanto con el órgano a un lado (organAside) como en el pecho (organPush).
test('2D con cifra: el pelo no asoma sobre la caja de cifra (aside y center)', async () => {
  const { organAside, organPush, figureBand, HEAD_2D, FACE_2D } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const studio = require('../tools/studio/studio.cjs'), L = studio.layout('9:16', ['youtube', 'instagram', 'tiktok']);
  const band = figureBand(L, 'MORTALIDAD CARDIOVASCULAR');
  assert.ok(band * 1920 >= L.figure.top + 230 + 58, 'la franja no llega al rótulo de la caja');
  const boxes = { pulmon: [[-0.35, 1.7, 0.05], [0.35, 2.38, 0.38]], corazon: [[-0.1, 1.85, 0.05], [0.12, 2.12, 0.25]] };
  for (const topFrac of [band, Math.max(band, 640 / 1920)]) {
    for (const [name, box] of Object.entries(boxes)) for (const side of [1, -1]) {
      const { camera, move } = organAside([0.2, 2.5, 5.4], [0, 2.2, 0], box, 1, 4, topFrac, side, 0.2, { top: FACE_2D.hairTop });
      const { v, t, b } = asideFinal(camera, move, box), tag = `${name} lado ${side} franja ${topFrac.toFixed(3)}`;
      assert.ok(v(FACE_2D.hairTop, 0) >= topFrac - 1e-9, `${tag}: el pelo asoma sobre la caja`);
      assert.ok(v(FACE_2D.chin, 0) <= 0.62 + 1e-9, `${tag}: barbilla en los subtítulos`);
      assert.ok(t >= topFrac - 1e-9 && b <= 0.62 + 1e-9, `${tag}: órgano en la caja o en los subtítulos`);
      assert.ok(v(HEAD_2D.top, HEAD_2D.z) >= -1e-9, `${tag}: coronilla cortada`);
    }
    for (const cy of [1.6, 1.9, 2.2]) {
      const cam = organPush([0, 2.5, 5.4], [0, 2.2, 0], [0, cy, 0.3], 0.3, 1, 4, topFrac, { ...HEAD_2D, face: FACE_2D.hairTop });
      const look = cam.tracks[1].keyframes.at(-1).value, at = k => { const pos = cam.tracks[0].keyframes.at(k).value, hz = z => tan * (pos[2] - z); return (y, z) => 0.5 - (y - look[1]) / (2 * hz(z)); };
      const [v, vEnd] = [at(-2), at(-1)];   // como el test 2D de arriba: franja y subtítulos al llegar el acercamiento; pelo y coronilla también al final
      assert.ok(v(FACE_2D.hairTop, 0) >= topFrac - 1e-9 && vEnd(FACE_2D.hairTop, 0) >= topFrac - 0.01, `center y=${cy}: el pelo asoma sobre la caja`);
      assert.ok(v(cy, 0.3) <= 0.62 + 1e-9, `center y=${cy}: órgano en los subtítulos`);
      assert.ok(vEnd(HEAD_2D.top, HEAD_2D.z) >= -1e-9, `center y=${cy}: coronilla cortada`);
    }
  }
});

test('bandLift: sube cámara y mirada lo justo para que el pelo quede bajo la caja; si ya cabe, no mueve nada', async () => {
  const { bandLift, FACE_2D } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const vOf = (p, l, y) => { const f = l.map((n, k) => n - p[k]), z = Math.hypot(...f), a = Math.atan2(y - p[1], Math.hypot(p[0], p[2])) - Math.atan2(f[1], Math.hypot(f[0], f[2])); return 0.5 - Math.tan(a) / tan / 2; };
  for (const [p, l] of [[[0.27, 2.05, 5.3], [0, 2.2, 0]], [[-0.3, 2.1, 6.3], [0, 2.25, 0]], [[0, 2.5, 6.3], [0, 2.65, 0]]]) for (const band of [0.29, 0.33]) {
    const k = bandLift([[p, l]], FACE_2D.hairTop, band), v = vOf(p.map((n, i) => i === 1 ? n + k : n), l.map((n, i) => i === 1 ? n + k : n), FACE_2D.hairTop);
    if (k > 0) assert.ok(Math.abs(v - band) < 0.003, `pelo en ${v.toFixed(3)} y no en la franja ${band}`);
    else assert.ok(vOf(p, l, FACE_2D.hairTop) >= band - 1e-9, 'sin subida y el pelo asoma');
  }
});

test('figureBand: la franja crece con el rótulo en dos líneas y sin rótulo se queda en la caja del número', async () => {
  const { figureBand } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const L = require('../tools/studio/studio.cjs').layout('9:16', ['youtube']);
  const [none, one, two] = ['', 'MORTALIDAD POR CUALQUIER CAUSA', 'PULSO VIGOROSO: 70–85 % DEL MÁXIMO'].map(t => figureBand(L, t) * 1920);
  assert.ok(none >= L.figure.top + 230 && one >= none + 58 && two >= one + 46, `${none} ${one} ${two}`);
});

test('compose 3D: con el hookText en pantalla, la coronilla y las manos alzadas quedan bajo su borde real; sin hook, el mismo plano', async () => {
  const { compose, hookBand, HEAD_TOP, LIFT } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const spatial = require('./spatial.cjs');
  assert.ok(Math.abs(hookBand('Tu corazón al subir escaleras') - 640 / 1920) < 1e-9, 'hook corto: la caja mínima (220 + 400)');
  assert.ok(hookBand('¿Tres batidos al día para crecer? Tu músculo tiene un tope') > 700 / 1920, 'hook de 5 líneas: la caja crece hacia abajo');
  for (const action of ['surprised', 'celebrate']) {
    const beats = [{ text: 'que le pasa a tu corazon al subir escaleras', action, organ: 'heart' }, { text: 'tus musculos piden mas oxigeno de repente', action, organ: 'heart' }];
    const words = beats.flatMap(b => b.text.split(' ')).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 250 }));
    const video = compose({ slug: 't', title: 't', hook: 'Tu corazón al subir escaleras', beats, loop: false }, words, 'audio/t'), band = hookBand(video.hookText.text);
    const [s1, s2] = video.scenes, look = s1.camera.tracks[1].keyframes.at(-1).value, t1 = s1.camera.tracks[1].keyframes.at(-1).time;
    assert.ok(t1 < video.hookText.end, 'el plano cerrado llega con el hook aún visible');
    const close = s1.camera.tracks[0].keyframes.find(k => k.time >= t1).value, v = p => 0.5 - (p[1] - look[1]) / (2 * tan * (close[2] - p[2]));
    const a = spatial.actorAt(s1.entities[0], 0), head = new Set(a.head.map(String));
    assert.ok(v([0, HEAD_TOP + LIFT, look[2]]) >= band - 1e-6, `${action}: la coronilla pisa el hook`);
    assert.ok(Math.min(...a.upper.filter(p => !head.has(String(p))).map(v)) >= band - 1e-6, `${action}: las manos pisan el hook`);
    // la escena sin hook en pantalla no depende de él: con un hook de 5 líneas (banda mayor) sólo cambia la primera (loop:false: el bucle G3 ata a propósito el final de la última a la escena 1)
    const tall = compose({ slug: 't', title: 't', hook: '¿Tres batidos al día para crecer? Tu músculo tiene un tope', beats, loop: false }, words, 'audio/t');
    assert.ok(video.hookText.end <= s2.start, 'la segunda escena empieza sin hook');
    assert.deepStrictEqual(tall.scenes[1], s2);
    assert.notDeepStrictEqual(tall.scenes[0].camera, s1.camera);
  }
});

// Plano de partida de la escena 1 y escenas sin órgano (shot): mientras se ve el hookText, la coronilla (en 2D, la frente) y las manos alzadas
// quedan bajo su borde real en todas las poses de cámara visibles con el hook; la escena sin hook no depende de él.
const sample = (keys, t) => { if (t <= keys[0].time) return keys[0].value; for (let i = 1; i < keys.length; i++) { const a = keys[i - 1], b = keys[i]; if (t > b.time) continue;
  let p = (t - a.time) / (b.time - a.time); if (b.easing === 'step') return a.value; if (b.easing === 'easeInOut') p = p * p * (3 - 2 * p); else if (b.easing === 'easeIn') p *= p; else if (b.easing === 'easeOut') p = 1 - (1 - p) ** 2;
  return a.value.map((v, k) => v + (b.value[k] - v) * p); } return keys.at(-1).value; };   // como KeyframeEngine
test('compose: plano de partida y escenas sin órgano respetan la banda del hookText; sin hook, el mismo plano', async () => {
  const { compose, hookBand, HEAD_TOP, LIFT, CLIMB_RISE, FACE_2D, HEAD_2D } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const spatial = require('./spatial.cjs'), FLAT_DY = 0.94 * 3.4 - 0.45 - HEAD_2D.top;
  const vOf = (p, l, q) => { const f = l.map((n, k) => n - p[k]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2]));
    const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, k) => n - p[k]);
    return 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]) / Math.tan(20 * Math.PI / 180) / 2; };
  const short = 'Tu corazón al subir escaleras', tall = '¿Tres batidos al día para crecer? Tu músculo tiene un tope';
  let checked = 0;
  const huge = 'Lo que tu corazón hace al subir escaleras deprisa te sorprenderá';   // 6 líneas: la caja baja hasta el 43 %
  for (const first of ['que le pasa a tu corazon al subir escaleras', 'que le pasa a tu corazon al subir escaleras cada dia sin parar ni descansar'])   // 2,6 s y 4,4 s
  for (const hook of [tall, huge]) for (const estilo of [undefined, '2d']) for (const [action, organ] of [['celebrate', 'heart'], ['talk', 'lungs'], ['surprised', null], ['talk', null], ['walk', null], ['climb', null]]) {
    const beats = [{ text: first, action, organ }, { text: 'tus musculos piden mas oxigeno de repente', action, organ }];
    const words = beats.flatMap(b => b.text.split(' ')).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 250 }));
    const run = hook => compose({ slug: 't', title: 't', hook, estilo, organLayout: 'center', beats, loop: false }, words, 'audio/t');
    const video = run(hook), band = hookBand(hook), [s1, s2] = video.scenes, tag = `${estilo ?? '3d'} ${action} ${organ ?? 'sin órgano'} banda ${band.toFixed(3)}`;
    const kf = s1.camera.tracks[0].keyframes, looks = s1.camera.tracks[1]?.keyframes, lookAt = t => looks ? [...looks].reverse().find(k => k.time <= t).value : s1.camera.lookAt;
    const n = kf.findIndex(f => f.time >= video.hookText.end), poses = (organ ? kf.slice(0, 1) : kf.slice(0, n < 0 ? kf.length : n + 1)).map(f => [f.value, lookAt(f.time)]);
    const a = spatial.actorAt(s1.entities[0], 0), head = new Set(a.head.map(String));
    const rise = !estilo && action === 'climb' ? CLIMB_RISE : 0;   // climb realista: el cuerpo entero, suelas incluidas, va sobre el primer peldaño
    const pts = estilo ? [[0, FACE_2D.top + FLAT_DY, 0]] : [[0, HEAD_TOP + LIFT + rise, 0], ...a.upper.filter(p => !head.has(String(p)))];
    const feet = estilo ? [0, 3.4 * 0.5 - 0.45 - 550 * 3.4 / 1100, 0] : [0, rise, 0];   // pies del muñeco 2D (borde del viewBox) o suela del realista
    if (['walk', 'climb'].includes(action)) for (const [p, l] of poses) assert.ok(vOf(p, l, feet) <= (1920 - video.subtitles.bottom - 2.5 * video.subtitles.fontSize) / 1920 + 1e-4, `${tag}: pies en los subtítulos (${vOf(p, l, feet).toFixed(4)})`);
    for (const [p, l] of poses) for (const q of pts) assert.ok(vOf(p, l, q) >= band - 1e-4,   // bandLift es de primer orden con la cámara inclinada: 0,2 px
      `${tag}: pisa el hook (${vOf(p, l, q).toFixed(6)} < ${band.toFixed(6)})`);
    assert.ok(video.hookText.end <= s2.start, 'la segunda escena empieza sin hook');
    assert.deepStrictEqual(run(short).scenes[1], s2, `${tag}: la escena sin hook cambia con el hook`);
    if (!organ) {   // pasado el hook (+0,6 s de empuje) la cámara es la del plano sin hook
      const plain = run('').scenes[0].camera, tb = video.hookText.end + 0.6, d = s1.end - s1.start, kf = c => c.tracks.find(t => t.property === 'position').keyframes;
      const lk = c => c.tracks.find(t => t.property === 'lookAt')?.keyframes ?? [{ time: 0, value: c.lookAt }];
      if (d > tb + 1) checked++;
      for (let t = tb; t <= d; t += 0.1) for (const [x, y] of [[kf(s1.camera), kf(plain)], [lk(s1.camera), lk(plain)]])
        assert.ok(sample(x, t).every((v, k) => Math.abs(v - sample(y, t)[k]) < 1e-3), `${tag}: a t=${t.toFixed(2)} la cámara no vuelve al plano sin hook`);
    }
  }
  assert.ok(checked >= 16, `pocas escenas comprueban la vuelta tras el hook (${checked})`);
});
