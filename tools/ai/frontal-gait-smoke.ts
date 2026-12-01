import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Character} from '../../src/engine/characters/Character';
import {getCharacterPose} from '../../src/engine/animations/characterAnimations';
import {RUN, WALK, legLength, sample} from '../../src/engine/animations/frontalGait';
// Caminar y correr del muñeco 2D frontal (G0): pie de apoyo fijo, pie de balanceo levantado, vuelo al correr, brazos en oposición,
// bote en la fase correcta, sin piernas en tijera ni ladeo, y ciclo que cierra sin saltos.
const GROUND = 190;   // suelo: cadera sin bajar + pierna recta (px del SVG)
const feet = (p: ReturnType<typeof getCharacterPose>) => [
  (p.hipDrop ?? 0) + legLength(p.leftHipFlex ?? 0, p.leftKneeFlex ?? 0),
  (p.hipDrop ?? 0) + legLength(p.rightHipFlex ?? 0, p.rightKneeFlex ?? 0)];
for (const [action, g] of [['walk', WALK], ['run', RUN]] as const) {
  let flight = 0, lift = 0, air = 0;
  for (let i = 0; i < 200; i++) {
    const t = (i / 200) * g.period, p = getCharacterPose(action, t), [l, r] = feet(p);
    assert.ok(Math.max(l, r) <= GROUND + 1e-6, `${action} t=${t}: pie bajo el suelo`);
    const phaseL = (t / g.period) % 1, phaseR = (phaseL + 0.5) % 1;
    const stanceFeet = [[phaseL, l], [phaseR, r]].filter(([q]) => q < g.stance).map(([, y]) => y);
    // Apoyo medio (sin talón despegado): ese pie está exactamente en el suelo; al final del apoyo el talón puede despegarse unos px.
    const mid = [[phaseL, l], [phaseR, r]].filter(([q]) => q > 0.05 && q < 0.4 * g.stance / 0.6).map(([, y]) => y);
    if (stanceFeet.length) { assert.ok(Math.abs(Math.max(l, r) - GROUND) < 1e-6, `${action} t=${t}: ningún pie en el suelo`); for (const y of mid) assert.ok(y > GROUND - 1, `${action} t=${t}: pie de apoyo medio despegado ${GROUND - y}`); }
    else { flight++; air = Math.max(air, GROUND - Math.max(l, r)); }
    lift = Math.max(lift, GROUND - Math.min(l, r));
    // Sin tijera lateral ni ladeo del cuerpo: el pie de apoyo no se desplaza en horizontal.
    assert.equal(p.leftLeg, 0); assert.equal(p.rightLeg, 0); assert.equal(p.rotation, 0); assert.equal(p.offsetY, 0);
    // Oposición: el brazo izquierdo va adelante cuando la pierna derecha está adelantada en el contacto.
    if (Math.abs(phaseR - 0.95) < 0.02) assert.ok((p.leftArmSwing ?? 0) > 0.9 * g.arm && (p.rightArmSwing ?? 0) < 0);
  }
  if (action === 'walk') { assert.equal(flight, 0, 'caminar no tiene vuelo'); assert.ok(lift > 35, `caminar: pie levanta ${lift}`); }
  else { assert.ok(flight > 30 && flight < 70, `correr: ~30 % de vuelo (${flight}/200)`); assert.ok(air > 8, `correr: los dos pies en el aire ${air}`); assert.ok(lift > 70, `correr: rodilla alta ${lift}`); }
  // Bucle sin saltos: el último instante del ciclo empalma con el primero.
  const a = getCharacterPose(action, 0), b = getCharacterPose(action, g.period - 1e-6);
  for (const k of ['leftHipFlex', 'rightKneeFlex', 'leftArmSwing', 'hipDrop'] as const) assert.ok(Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 1e-3, `${action} ${k} cierra`);
  // Derivada nula en las claves: interpolación continua.
  assert.ok(Math.abs(sample(g.hip, 0.999999) - sample(g.hip, 0)) < 1e-3);
}
// Bote al caminar: la cadera está más alta en el apoyo medio que en el doble apoyo.
const hd = (t: number) => getCharacterPose('walk', t).hipDrop ?? 0;
assert.ok(hd(0.3 * WALK.period) < hd(0) - 5, `caminar: bote ${hd(0)} → ${hd(0.3)}`);
// Correr: lo más alto en mitad del vuelo, lo más bajo en el apoyo medio.
const hr = (q: number) => getCharacterPose('run', q * RUN.period).hipDrop ?? 0;
assert.ok(hr(0.425) < hr(0) && hr(0.15) > hr(0), 'correr: vuelo arriba, apoyo medio abajo');
// El SVG escorza: con la rodilla de balanceo flexionada la zapatilla sube.
const svg = (p: object) => renderToStaticMarkup(React.createElement(Character, p));
assert.notEqual(svg({leftHipFlex: 40, leftKneeFlex: 90}), svg({}));
assert.ok(svg({hipDrop: 12}).includes('viewBox="0 -12 600 1000"'));
assert.equal(svg({}), svg({leftHipFlex: 0, leftArmSwing: 0, hipDrop: 0}), 'reposo idéntico');
console.log('frontal-gait-smoke OK');
