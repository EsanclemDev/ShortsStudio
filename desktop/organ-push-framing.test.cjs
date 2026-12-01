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

test('organAside en 2D: órgano ≥ 15 % del alto junto a la cara, sin tapar cara, franja ni subtítulos, coronilla dentro', async () => {
  const { organAside, HEAD_2D, FACE_2D } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const A = 9 / 16, boxes = { pulmon: [[-0.35, 1.7, 0.05], [0.35, 2.38, 0.38]], corazon: [[-0.1, 1.85, 0.05], [0.12, 2.12, 0.25]], grupoAncho: [[-0.4, 1.5, 0.05], [0.4, 2.1, 0.5]] };
  for (const [name, box] of Object.entries(boxes)) for (const side of [1, -1]) for (const topFrac of [0.12, 0.27]) {
    const { camera, move } = organAside([0.2, 2.5, 5.4], [0, 2.2, 0], box, 1, 4, topFrac, side);
    const cam = camera.tracks[0].keyframes.at(-1).value, look = camera.tracks[1].keyframes.at(-1).value;
    assert.strictEqual(cam[1], look[1], 'cámara recta: sin inclinación');
    const hz = z => tan * (cam[2] - z), u = (x, z) => 0.5 + (x - cam[0]) / (2 * A * hz(z)), v = (y, z) => 0.5 - (y - cam[1]) / (2 * hz(z));
    const [mn, mx] = [move(box[0]), move(box[1])], zc = (mn[2] + mx[2]) / 2, tag = `${name} lado ${side} franja ${topFrac}`;
    assert.ok(v(mn[1], zc) - v(mx[1], zc) >= 0.15, `${tag}: órgano pequeño (${(v(mn[1], zc) - v(mx[1], zc)).toFixed(3)})`);
    assert.ok(mn[2] >= 0.05 - 1e-9, `${tag}: el órgano atraviesa el plano del muñeco`);
    const ol = Math.min(u(mn[0], mx[2]), u(mx[0], mx[2])), or = Math.max(u(mn[0], mx[2]), u(mx[0], mx[2])), fl = u(-FACE_2D.half, 0), fr = u(FACE_2D.half, 0);   // cara delantera: contorno más grande
    assert.ok(side > 0 ? ol >= fr - 1e-9 : or <= fl + 1e-9, `${tag}: el órgano tapa la cara`);
    assert.ok(ol >= 0 && or <= 1, `${tag}: órgano fuera de cuadro`);
    assert.ok(v(mx[1], mx[2]) >= topFrac - 1e-9 && v(mn[1], mx[2]) <= 0.62 + 1e-9, `${tag}: órgano en la franja o en los subtítulos`);
    assert.ok(v(FACE_2D.top, 0) >= topFrac - 1e-9 && v(FACE_2D.chin, 0) <= 0.62 + 1e-9, `${tag}: la franja o los subtítulos tapan la cara`);
    assert.ok(v(HEAD_2D.top, HEAD_2D.z) >= -1e-9, `${tag}: coronilla cortada`);
    assert.ok(fl >= -1e-9 && fr <= 1 + 1e-9, `${tag}: cara fuera de cuadro`);
    assert.ok(cam[2] <= 5.4 + 1e-9, `${tag}: no es un acercamiento`);
  }
});
