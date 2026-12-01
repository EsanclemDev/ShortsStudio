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

test('organPush sin restricción (2D) conserva el acercamiento antiguo', async () => {
  const { organPush } = await import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
  const { look, H } = frame(organPush([0, 2.5, 5.4], [0, 2.2, 0], [0, 1.4, 0.35], 0.5, 1, 4, null));
  assert.strictEqual(look[1], 1.4);
  assert.ok(Math.abs(H - 2 * tan * 2.75) < 0.05);
});
