import assert from 'node:assert/strict';
import {getCharacterPose} from '../../src/engine/animations/characterAnimations';
import {RUN, WALK} from '../../src/engine/animations/frontalGait';
import {handDepth} from '../../src/engine/characters/Character';
// Braceo 2D de frente (G0): amplitud mínima en oposición, perspectiva de la mano (adelantada mayor, atrasada menor), mano adelantada
// hacia la línea media, límites articulares y ARM_2D (autoencuadre) = alcance real medido, sin recorte de la mano.
// shortcut: geometría del brazo copiada de Character.tsx (hombro (300±120, 390), brazo 65×80·cos, antebrazo 30×70·cos); si cambia, actualizar.
const rad = (d: number) => (d * Math.PI) / 180, rot = (a: number, x: number, y: number) => [x * Math.cos(rad(a)) - y * Math.sin(rad(a)), x * Math.sin(rad(a)) + y * Math.cos(rad(a))];
type Pose = ReturnType<typeof getCharacterPose>;
const arm = (p: Pose, side: -1 | 1) => {
  const L = side < 0, A = (L ? p.leftArm : p.rightArm) ?? 0, e = (L ? p.leftElbow : p.rightElbow) ?? 0;
  const s = (L ? p.leftArmSwing : p.rightArmSwing) ?? 0, f = (L ? p.leftElbowFlex : p.rightElbowFlex) ?? 0;
  const sh = [side * 120 + (p.shoulderShift ?? 0), 390 - ((L ? p.leftShoulderLift : p.rightShoulderLift) ?? 0)];
  const u = rot(A, side * 65, 80 * Math.cos(rad(s))), v = rot(A + e, -side * 30, 70 * Math.cos(rad(s + f)));
  const elbow = [sh[0] + u[0], sh[1] + u[1]], wrist = [elbow[0] + v[0], elbow[1] + v[1]];
  // Longitudes: la proyección frontal nunca supera el segmento real (brazo √(65²+80²), antebrazo √(30²+70²)); no se estira para alcanzar.
  assert.ok(Math.hypot(u[0], u[1]) <= Math.hypot(65, 80) + 1e-9 && Math.hypot(v[0], v[1]) <= Math.hypot(30, 70) + 1e-9, 'segmento estirado');
  return {s, f, elbow, wrist, k: handDepth(s, f)};
};
const out: string[] = [];
// build.mjs tiene await de nivel superior: se importa dinámicamente (tsx ejecuta este smoke como CommonJS).
// @ts-ignore build.mjs es JS sin tipos (sin .d.ts); sólo se usa ARM_2D.
void import('../claude-studio/build.mjs').then(({ARM_2D}) => {
for (const [action, g, minDy, elbowRange] of [['walk', WALK, 75, [5, 100]], ['run', RUN, 100, [55, 125]]] as const) {
  let dy = 0, reach = 0, top = Infinity, kFront = 0, kBack = Infinity;
  const N = 240;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * g.period, p = getCharacterPose(action, t), l = arm(p, -1), r = arm(p, 1);
    // Límites articulares (skill biomechanics): hombro sagital ±45°, codo 0–145°, y codo de carrera en torno a 90° (55–125).
    for (const a of [l, r]) {
      assert.ok(Math.abs(a.s) <= 45 && a.f >= 0 && a.f <= 145, `${action} t=${t.toFixed(3)}: ángulo fuera de rango (${a.s}, ${a.f})`);
      assert.ok(a.f >= elbowRange[0] && a.f <= elbowRange[1], `${action} t=${t.toFixed(3)}: codo ${a.f.toFixed(1)}`);
      reach = Math.max(reach, Math.abs(a.elbow[0]) + 25, Math.abs(a.wrist[0]) + 45 * a.k);
      top = Math.min(top, a.elbow[1] - 25, a.wrist[1] - 45 * a.k);
    }
    // Oposición: siempre un brazo adelante y otro atrás (sumas opuestas) y, con braceo pleno, la mano adelantada más alta, mayor y más dentro.
    assert.ok(Math.abs(l.s + r.s) < 1e-6, `${action}: brazos no opuestos`);
    const [front, back] = l.s > r.s ? [l, r] : [r, l];
    if (front.s > 0.9 * g.arm) {
      assert.ok(back.wrist[1] - front.wrist[1] > minDy, `${action} t=${t.toFixed(3)}: mano adelantada sólo ${(back.wrist[1] - front.wrist[1]).toFixed(1)} px más alta`);
      assert.ok(Math.abs(front.wrist[0]) < Math.abs(back.wrist[0]) - 15, `${action} t=${t.toFixed(3)}: mano adelantada no va hacia la línea media`);
      kFront = Math.max(kFront, front.k); kBack = Math.min(kBack, back.k);
    }
    dy = Math.max(dy, Math.abs(l.wrist[1] - r.wrist[1]));
  }
  // Perspectiva: la mano adelantada se ve al menos un 20 % mayor que la atrasada (y 1 en reposo: el resto de acciones no cambia).
  assert.ok(kFront / kBack > 1.2, `${action}: perspectiva de la mano ${kFront.toFixed(2)}/${kBack.toFixed(2)}`);
  // Poses en t = 0, mitad y final: el final repite el inicio y a mitad de ciclo los brazos se intercambian (simetría).
  const p0 = getCharacterPose(action, 0), pm = getCharacterPose(action, g.period / 2), p1 = getCharacterPose(action, g.period);
  assert.ok(Math.abs((p0.leftArmSwing ?? 0) - (p1.leftArmSwing ?? 0)) < 1e-9 && Math.abs((p0.leftElbowFlex ?? 0) - (p1.leftElbowFlex ?? 0)) < 1e-9, `${action}: ciclo no cierra`);
  assert.ok(Math.abs((p0.leftArmSwing ?? 0) - (pm.rightArmSwing ?? 0)) < 1e-9 && Math.abs((p0.leftElbowFlex ?? 0) - (pm.rightElbowFlex ?? 0)) < 1e-9, `${action}: mitad no simétrica`);
  // Autoencuadre: ARM_2D cubre el alcance real con la mano escalada (la mano no se recorta).
  const [[tr, tt]] = (ARM_2D as Record<string, number[][]>)[action];
  assert.ok(tr >= reach, `${action}: ARM_2D alcance ${tr}, medido ${reach.toFixed(1)}`);
  assert.ok(tt <= top, `${action}: ARM_2D altura ${tt}, medida ${top.toFixed(1)}`);
  out.push(`${action} braceo ${dy.toFixed(1)} px, mano ${kFront.toFixed(2)}/${kBack.toFixed(2)}, alcance ${reach.toFixed(1)}, altura ${top.toFixed(1)}`);
}
assert.equal(handDepth(0, 0), 1, 'reposo sin perspectiva');
console.log(`arm-swing-2d-smoke OK (${out.join('; ')})`);
}).catch(e => { console.error(e); process.exit(1); });
