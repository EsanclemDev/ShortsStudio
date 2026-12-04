'use strict';
// build.mjs → loopBack (G3): la vuelta de cámara a la pose del frame 0 no corta la mano del gesto activo en ningún frame,
// aunque las dos poses extremas sí la encuadren (el giro intermedio, con position y lookAt interpolados por separado, la saca).
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
const { keepGestures } = require('./camera-director.cjs');
const FPS = 30, BLEND = 0.35;   // = ACTION_BLEND_SECONDS (PropertyResolver.ts)
const sample = (k, t) => { let i = k.findIndex(f => f.time > t); if (i < 0) return k.at(-1).value; if (i === 0) return k[0].value; const a = k[i - 1], b = k[i]; if (b.easing === 'step') return a.value; const u = (t - a.time) / (b.time - a.time), e = b.easing === 'easeInOut' ? u * u * (3 - 2 * u) : u; return a.value.map((v, j) => v + (b.value[j] - v) * e); };
const presenter = keys => ({ id: 'presenter', type: 'character', start: 0, props: { visualStyle: 'cartoon3d', action: keys[0].value, size: 3.4, position: [0, 0, 0], facing: 0 }, tracks: [{ property: 'action', keyframes: keys }] });
const cutAt = (sc, cam, a, t) => { const who = sc.entities.find(e => e.type === 'character'), pos = cam.position, look = cam.lookAt;
  return !!keepGestures({ ...sc, camera: { mode: 'static', position: pos.length ? sample(pos, t) : pos, lookAt: look.length ? sample(look, t) : look, tracks: [] },
    entities: sc.entities.map(e => e === who ? { ...e, props: { ...e.props, action: a }, tracks: [] } : e) }, 9 / 16, true); };

test('G3 3D: plano de tres cuartos cerrado que vuelve a un frontal; ambos extremos encuadran el point pero el giro lo cortaba', async () => {
  const { loopBack } = await load();
  const near = { position: [2.95, 2.73, 4.63], lookAt: [0.04, 2.53, -0.03] }, front = { position: [0, 2.77, 6.3], lookAt: [0, 2.77, 0] };
  const first = { id: 'scene-1', start: 0, end: 3, entities: [presenter([{ time: 0, value: 'talk' }])], camera: { mode: 'static', ...front, tracks: [{ property: 'position', keyframes: [{ time: 0, value: front.position }] }] } };
  const last = { id: 'scene-9', start: 20, end: 24, entities: [presenter([{ time: 0, value: 'talk' }, { time: 1, value: 'point', easing: 'step' }])], camera: { mode: 'static', ...near, tracks: [{ property: 'position', keyframes: [{ time: 0, value: near.position }] }] } };
  const stat = c => ({ position: [{ time: 0, value: c.position }], lookAt: [{ time: 0, value: c.lookAt }] });
  assert.ok(!cutAt(last, stat(near), 'point', 0) && !cutAt(last, stat(front), 'point', 0), 'premisa: los dos extremos encuadran la mano del point');
  const lerp = { position: [{ time: 0, value: near.position }, { time: 1, value: front.position, easing: 'easeInOut' }], lookAt: [{ time: 0, value: near.lookAt }, { time: 1, value: front.lookAt, easing: 'easeInOut' }] };
  assert.ok(Array.from({ length: 31 }, (_, n) => n / 30).some(t => cutAt(last, lerp, 'point', t)), 'premisa: a mitad del giro la mano del point queda fuera');

  const warn = console.warn; console.warn = () => {};
  try { loopBack(first, last); } finally { console.warn = warn; }
  const d = last.end - last.start, cam = Object.fromEntries(last.camera.tracks.filter(t => /^(position|lookAt)$/.test(t.property)).map(t => [t.property, t.keyframes]));
  assert.deepStrictEqual(cam.position.at(-1).value, front.position, 'el bucle sigue exacto: no se aleja la cámara');
  const k = last.entities[0].tracks.find(t => t.property === 'action').keyframes;
  for (let f = 0; f <= Math.floor(d * FPS); f++) {
    const t = f / FPS, i = k.findLastIndex(x => x.time <= t + 1e-9), acts = [k[i].value, ...(i > 0 && t - k[i].time < BLEND ? [k[i - 1].value] : [])];   // durante el fundido cuentan las dos
    for (const a of acts) assert.ok(!cutAt(last, cam, a, t), `mano de ${a} cortada en t=${t.toFixed(2)} s (${JSON.stringify(k)})`);
  }
  const pt = k.findIndex(x => x.value === 'point');
  assert.ok(k[pt + 1].time - k[pt].time >= 1, 'G4: sigue señalando al menos 1 s');
});
