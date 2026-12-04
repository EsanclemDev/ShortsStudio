'use strict';
// Calibración del modelo de brazos de spatial.cjs (nube que usa camera-director.keepGestures) contra el rig real:
// ArticulatedPose.ts (armTarget/solveArm) y RealisticHand.ts (handShape), importados del motor sin copiar constantes.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const spatial = require('./spatial.cjs');
const chars = f => pathToFileURL(path.join(__dirname, '../src/engine/characters', f)).href;
const rigSrc = fs.readFileSync(path.join(__dirname, '../src/engine/characters/ArticulatedPose.ts'), 'utf8');
const SHOULDER = s => [s * .42, 1.99, 0], POLE = s => [s * .7, -.8, .25];
const GESTURES = ['bicepsCurl', 'bicepsCurlFatigue', 'flex', 'celebrate', 'wave', 'point', 'explain', 'talk', 'thumbsUp', 'think', 'drink', 'surprised', 'laugh'];

test('el espejo de spatial.cjs reproduce armTarget/solveArm del rig en todas sus acciones', async () => {
  const rig = await import(chars('ArticulatedPose.ts'));
  const actions = [...new Set([...rigSrc.matchAll(/action==='(\w+)'|case '(\w+)'|\['(\w+)','(\w+)'\]\.includes\(action\)/g).flatMap(m => m.slice(1).filter(Boolean)), 'idle'])];
  assert.ok(actions.includes('bicepsCurl') && actions.includes('climb') && actions.length >= 20, actions.join());
  let worst = 0;
  for (const a of actions) for (const sign of [-1, 1]) for (const sel of [false, true]) for (const target of [undefined, [sign * .9, 2.1, .3]]) for (let i = 0; i <= 120; i++) {
    const t = i / 30, m = spatial.armTarget(a, sign, t, sel, target), r = rig.armTarget(a, sign, t, sel, target);
    const sm = spatial.solveArm(SHOULDER(sign), m, POLE(sign)), sr = rig.solveArm(SHOULDER(sign), r, POLE(sign));
    for (const [p, q] of [[m, r], [sm.hand, sr.hand], [sm.elbow, sr.elbow]]) worst = Math.max(worst, ...p.map((x, k) => Math.abs(x - q[k])));
    assert.ok(worst < 1e-9, `${a} sign ${sign} t ${t}: espejo ≠ rig (${worst})`);
  }
});

test('keepGestures mide la mano (no el codo): nube de mano vs mano realista del rig, en unidades y en px', async () => {
  const rig = await import(chars('ArticulatedPose.ts')), hand = await import(chars('RealisticHand.ts')), { Vector3 } = await import('three');
  // Plano de referencia: cámara a 2,25 u del plano de la mano (final del acercamiento wow de un curl), FOV vertical 40°, 1080 px de ancho.
  const pxPerUnit = 540 / (Math.tan(Math.PI / 9) * 9 / 16 * 2.25);
  for (const action of GESTURES) {
    let rigX = 0;
    for (let i = 0; i <= 240; i++) for (const sign of [-1, 1]) {
      const a = rig.solveArm(SHOULDER(sign), rig.armTarget(action, sign, i / 60, sign === 1), POLE(sign));
      const h = hand.handShape(a.elbow, a.hand, sign, hand.gripFor(action, sign === 1)), palmX = Math.hypot(...h.palm.radii.map((r, j) => r * new Vector3(...[0, 1, 2].map(k => +(k === j))).applyQuaternion(h.palm.quaternion).x));   // semieje x exacto del elipsoide de la palma
      rigX = Math.max(rigX, Math.abs(h.palm.center[0]) + palmX, ...h.bones.flatMap(b => [Math.abs(b.a[0]) + b.r, Math.abs(b.b[0]) + b.r]));
    }
    const cloud = spatial.armCloud({ action, appearance: { realism: 'realistic' } }), allX = Math.max(...cloud.map(p => Math.abs(p[0]))), handX = Math.max(...cloud.hands.map(p => Math.abs(p[0])));
    const before = (allX - rigX) * pxPerUnit, after = (handX - rigX) * pxPerUnit;
    if (process.env.ARM_CAL) console.log(action, 'rig', rigX.toFixed(3), 'antes', allX.toFixed(3), before.toFixed(0) + 'px', 'después', handX.toFixed(3), after.toFixed(0) + 'px');
    if (action === 'point') assert.ok(hand.HAND_TO_FOREARM === .7, 'spatial.cjs usa HAND_TO_FOREARM 0,7 para la punta de los dedos');
    if (action === 'bicepsCurl') {
      // Antes: el codo del curl (x 0,889) dominaba la nube → 0,28 u ≈ 330 px de más; después: la mano, a < 0,07 u (la bola de mano cartoon ±0,13 es algo más ancha que la mano realista relajada).
      assert.ok(allX > .85 && before > 250, `antes ${allX.toFixed(3)} u, ${before.toFixed(0)} px`);
      assert.ok(handX >= rigX - .01 && handX - rigX < .07, `después ${handX.toFixed(3)} vs rig ${rigX.toFixed(3)}`);
    }
    // La nube de mano no deja fuera la mano realista más de 0,02 u (flex: el pulgar del puño, 17 px; lo absorbe GESTURE_MARGIN 0,06 ≈ 32 px) ni la infla más de 0,13 u (laugh: manos juntas, la bola es más ancha).
    assert.ok(handX - rigX > -.02 && handX - rigX < .13, `${action}: nube ${handX.toFixed(3)} vs rig ${rigX.toFixed(3)} (${after.toFixed(0)} px)`);
  }
});

test('la nube de gesto de actorAt excluye codos pero conserva cabeza, tronco y manos', () => {
  const e = { type: 'character', props: { visualStyle: 'cartoon3d', action: 'bicepsCurl', size: 3.4, position: [0, 0, 0] } };
  const a = spatial.actorAt(e, 0), x = pts => Math.max(...pts.map(p => Math.abs(p[0])));
  assert.ok(x(a.upper) > .95, 'upper sigue incluyendo el codo (encuadres de cuerpo)');
  assert.ok(x(a.gesture) < .7, `gesture ${x(a.gesture)}`);
  assert.ok(Math.max(...a.gesture.map(p => p[1])) >= Math.max(...a.head.map(p => p[1])) - 1e-9, 'la cabeza sigue dentro');
});
