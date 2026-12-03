import assert from 'node:assert/strict';
import {ELBOW_FLEX, SHOULDER_ARC, aimAngle, pointArm} from '../../src/engine/characters/Character';
import {pointTargetSvg} from '../../src/engine/characters/Character3D';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
// point 2D con objetivo (handTarget): sin objetivo, los mismos ángulos que antes (franja sobre la cabeza); con objetivo, el índice
// apunta a su proyección relativa al hombro dentro de los rangos de hombro, codo y muñeca.
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
// Pose de point (characterAnimations): rightArm −85, rightElbow −15; hombro derecho del SVG (300+120, 390), brazo 65×80, antebrazo 30×70.
const SH = [420, 390] as const, arm = (target?: readonly [number, number], side = 1, shoulder: readonly [number, number] = SH) => pointArm(side, -85, -15, shoulder, 80, 70, 1, 1, target);

// 1) Sin objetivo: valores medidos antes del cambio (mismos píxeles; ver docs/motor-v2/capturas/81-point2d-objetivo).
for (const [side, sh, elbow, r] of [[1, SH, -104.00765976386629, -29.977451881268635], [1, [458, 390], -106.67591084120099, -33.70804094152046], [-1, [180, 390], -51.65142283749992, 2.1724675086980456]] as const) {
  const p = arm(undefined, side, sh);
  assert.equal(p.armAngle, -85);
  assert.ok(Math.abs(p.elbowAngle - elbow) < 1e-9 && Math.abs(p.r - r) < 1e-9, `sin objetivo cambió: ${p.elbowAngle} ${p.r}`);
}

// Límites anatómicos: dirección del brazo en SHOULDER_ARC (relativa al lado), flexión de codo 0..ELBOW_FLEX, muñeca ±60 respecto al antebrazo.
const limits = (side: number, p: ReturnType<typeof arm>, label: string) => {
  const upper = wrap(Math.atan2(side * 65, -80) * 180 / Math.PI + p.armAngle), fore = wrap(Math.atan2(-side * 30, -70) * 180 / Math.PI + p.armAngle + p.elbowAngle);
  const s = wrap(side * upper - 85) + 85, flex = side * wrap(fore - upper);
  assert.ok(s >= SHOULDER_ARC[0] - 1e-9 && s <= SHOULDER_ARC[1] + 1e-9, `${label}: hombro ${s}`);
  assert.ok(flex >= -1e-9 && flex <= ELBOW_FLEX + 1e-9, `${label}: codo ${flex}`);
  assert.ok(Math.abs(wrap(p.r - fore)) <= 60 + 1e-9, `${label}: muñeca ${wrap(p.r - fore)}`);
};

// 2) Objetivo de la escena a la derecha y a la altura del hombro 2D: el índice ~horizontal (90°).
const size = 3.4, shoulderY = (size * 0.5 - 0.45 + (500 - 390) * size / 1100) * 3.4 / size;
const right = pointTargetSvg([2.2, shoulderY, 0], size);
assert.ok(Math.abs(right[1] - 390) < 1e-9 && right[0] > 900, `proyección ${right}`);
const pr = arm(right);
assert.ok(Math.abs(wrap(pr.r - 90)) < 10, `derecha: índice a ${pr.r.toFixed(1)}°`);
limits(1, pr, 'derecha');

// 3) Abajo-izquierda (cruza el cuerpo con la mano derecha): orientado hacia abajo-izquierda, dentro de límites y sin superar el error del ángulo pedido.
const dl = pointTargetSvg([-0.9, 0.5, 0], size), pd = arm(dl), want = aimAngle(pd.wrist[0], pd.wrist[1], dl);
assert.ok(pd.r < -90 && pd.r > -180, `abajo-izquierda: índice a ${pd.r.toFixed(1)}°`);
assert.ok(Math.abs(wrap(pd.r - want)) < 10, `abajo-izquierda: error ${wrap(pd.r - want).toFixed(1)}°`);
limits(1, pd, 'abajo-izquierda');

// 4) Fuera de rango (detrás de la espalda no existe en 2D; arriba cruzando del todo): se satura en el límite, sin saltos raros.
for (const t of [[-400, -200], [100, 1000], [300, -130], [430, 300]] as const) limits(1, arm(t), `objetivo ${t}`);
// Fundido: el peso 0 deja la pose tal cual.
const z = pointArm(1, -85, -15, SH, 80, 70, 1, 0, right);
assert.ok(z.armAngle === -85 && z.elbowAngle === -15 && z.r === 0);

// 5) Esquema: handTarget en cartoon2d sólo con point.
assert.ok(entityProps.character.safeParse({visualStyle: 'cartoon2d', action: 'point', handTarget: [1, 1.6, 0]}).success);
assert.ok(!entityProps.character.safeParse({visualStyle: 'cartoon2d', action: 'wave', handTarget: [1, 1.6, 0]}).success);
console.log(`point2d-target-smoke OK (derecha ${pr.r.toFixed(1)}°, abajo-izquierda ${pd.r.toFixed(1)}° vs ${want.toFixed(1)}°)`);
