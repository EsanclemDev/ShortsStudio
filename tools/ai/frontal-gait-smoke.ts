import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Character, SOLE} from '../../src/engine/characters/Character';
import {getCharacterPose} from '../../src/engine/animations/characterAnimations';
import {RUN, WALK, legLength, sample, upperBodyLean} from '../../src/engine/animations/frontalGait';
// Caminar y correr del muñeco 2D frontal (G0): pie de apoyo fijo, pie de balanceo levantado, vuelo al correr, brazos en oposición,
// bote en la fase correcta, sin piernas en tijera ni ladeo, y ciclo que cierra sin saltos.
const GROUND = 190;   // suelo: cadera sin bajar + pierna recta (px del SVG)
const feet = (p: ReturnType<typeof getCharacterPose>) => [
  (p.hipDrop ?? 0) + legLength(p.leftHipFlex ?? 0, p.leftKneeFlex ?? 0),
  (p.hipDrop ?? 0) + legLength(p.rightHipFlex ?? 0, p.rightKneeFlex ?? 0)];
// Muñeca en px del SVG con la geometría del brazo de Character.tsx (hombro, brazo 65×80·cos, antebrazo 30×70·cos, giros frontales).
// shortcut: copia la geometría de Character.tsx; si cambian sus medidas del brazo, actualizar aquí.
const rad = (d: number) => (d * Math.PI) / 180, rot = (a: number, x: number, y: number) => [x * Math.cos(rad(a)) - y * Math.sin(rad(a)), x * Math.sin(rad(a)) + y * Math.cos(rad(a))];
const wrist = (p: ReturnType<typeof getCharacterPose>, side: -1 | 1) => {
  const L = side < 0, A = (L ? p.leftArm : p.rightArm) ?? 0, e = (L ? p.leftElbow : p.rightElbow) ?? 0;
  const s = (L ? p.leftArmSwing : p.rightArmSwing) ?? 0, f = (L ? p.leftElbowFlex : p.rightElbowFlex) ?? 0;
  const u = rot(A, side * 65, 80 * Math.cos(rad(s))), v = rot(A + e, -side * 30, 70 * Math.cos(rad(s + f)));
  return [300 + side * 120 + (p.shoulderShift ?? 0) + u[0] + v[0], 390 - ((L ? p.leftShoulderLift : p.rightShoulderLift) ?? 0) + u[1] + v[1]];
};
const swingDy: Record<string, number> = {}, meanLift: Record<string, number> = {}, elbows: Record<string, number[]> = {};
for (const [action, g] of [['walk', WALK], ['run', RUN]] as const) {
  let flight = 0, lift = 0, air = 0, dy = 0;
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
    // Braceo legible de frente: la mano del brazo adelantado (opuesto a la pierna adelantada) sube y se acerca a la línea media.
    const [wl, wr] = [wrist(p, -1), wrist(p, 1)];
    dy = Math.max(dy, Math.abs(wl[1] - wr[1]));
    if (Math.abs(phaseR - 0.95) < 0.02) assert.ok(wr[1] - wl[1] > 50 && 300 - wl[0] < wr[0] - 300, `${action} t=${t}: mano izquierda adelantada arriba y hacia dentro`);
    if (Math.abs(phaseL - 0.95) < 0.02) assert.ok(wl[1] - wr[1] > 50 && wr[0] - 300 < 300 - wl[0], `${action} t=${t}: mano derecha adelantada arriba y hacia dentro`);
    assert.deepEqual(getCharacterPose(action, t), p, 'determinista');
  }
  swingDy[action] = dy; meanLift[action] = 0; elbows[action] = [];
  for (let i = 0; i < 200; i++) { const p = getCharacterPose(action, (i / 200) * g.period); meanLift[action] += ((p.leftShoulderLift ?? 0) + (p.rightShoulderLift ?? 0)) / 400; elbows[action].push(p.leftElbowFlex ?? 0); }
  if (action === 'walk') { assert.equal(flight, 0, 'caminar no tiene vuelo'); assert.ok(lift > 35, `caminar: pie levanta ${lift}`); }
  else { assert.ok(flight > 30 && flight < 70, `correr: ~30 % de vuelo (${flight}/200)`); assert.ok(air > 8, `correr: los dos pies en el aire ${air}`); assert.ok(lift > 70, `correr: rodilla alta ${lift}`); }
  // Bucle sin saltos: el último instante del ciclo empalma con el primero en todas las propiedades numéricas, y el ciclo dura un
  // número entero de frames a 30 y 60 fps (el frame N del vídeo repite exactamente el frame 0).
  const a = getCharacterPose(action, 0), b = getCharacterPose(action, g.period - 1e-6), c = getCharacterPose(action, g.period);
  // blink queda fuera: el parpadeo es un evento propio cada 3 s, independiente de la zancada.
  for (const [k, v] of Object.entries(a)) if (typeof v === 'number' && k !== 'blink') {
    assert.ok(Math.abs(v - (b as any)[k]) < 1e-3, `${action} ${k} cierra`);
    assert.ok(Math.abs(v - (c as any)[k]) < 1e-9, `${action} ${k}: periodo exacto`);
  }
  for (const fps of [30, 60]) assert.ok(Math.abs(g.period * fps - Math.round(g.period * fps)) < 1e-9, `${action}: ${g.period * fps} frames por ciclo a ${fps} fps`);
  // Cintura escapular: contra-rotación con la pelvis (el hombro adelantado es el del lado de la pierna atrasada), hombro adelantado
  // elevado y sin encogimiento permanente (cada hombro vuelve a su altura de reposo o por debajo en cada ciclo).
  let shDy = 0, minLift = Infinity, maxLift = -Infinity, sumLift = 0, twisted = 0;
  for (let i = 0; i < 200; i++) {
    const p = getCharacterPose(action, (i / 200) * g.period), lL = p.leftShoulderLift ?? 0, lR = p.rightShoulderLift ?? 0, sh = p.shoulderShift ?? 0;
    const pelvis = (p.leftHipFlex ?? 0) - (p.rightHipFlex ?? 0);   // > 0: pierna izquierda adelantada (pelvis girada con la izquierda delante)
    if (Math.abs(sh) > 0.5 * g.twist && Math.abs(pelvis) > 10) { twisted++; assert.ok(sh * pelvis < 0, `${action} i=${i}: hombros giran con la pelvis, no contra ella`); }
    // shoulderShift < 0: hombro derecho protraído (adelante). Ese hombro es el más alto.
    if (Math.abs(sh) > 0.8 * g.twist) assert.ok(sh < 0 ? lR > lL : lL > lR, `${action} i=${i}: el hombro adelantado no sube`);
    shDy = Math.max(shDy, Math.abs(lL - lR)); minLift = Math.min(minLift, lL, lR); maxLift = Math.max(maxLift, lL, lR); sumLift += lL + lR;
  }
  assert.ok(twisted > 40, `${action}: contra-rotación visible en ${twisted}/200`);
  assert.ok(shDy > 0.9 * g.shrug, `${action}: diferencia de altura de hombros ${shDy.toFixed(1)} px`);
  assert.ok(minLift <= g.raise && maxLift <= g.raise + g.shrug + 1e-9 && sumLift / 400 < g.raise + 0.25 * g.shrug, `${action}: hombros encogidos (min ${minLift}, media ${sumLift / 400})`);
  // Rebote del tronco (hipDrop: + abajo). Lo más bajo cerca del apoyo medio (pierna de apoyo vertical, flexión de cadera 0); al caminar,
  // lo más alto en el apoyo medio y lo más bajo al entrar en el doble apoyo; al correr, lo más alto en mitad del vuelo.
  let lo = -Infinity, tl = 0, hi = Infinity, th = 0;
  for (let i = 0; i < 400; i++) { const q = i / 800, h = getCharacterPose(action, q * g.period).hipDrop ?? 0; if (h > lo) { lo = h; tl = q; } if (h < hi) { hi = h; th = q; } }
  let vertical = 0; while (sample(g.hip, vertical) > 0) vertical += 1e-3;
  if (action === 'walk') { assert.ok(tl > 0.44 && tl <= 0.5 + 0.1, `caminar: lo más bajo en fase ${tl}`); assert.ok(Math.abs(th - vertical) < 0.06, `caminar: lo más alto en ${th}, apoyo medio ${vertical}`); }
  else { assert.ok(Math.abs(tl - vertical) < 0.03, `correr: lo más bajo en ${tl}, apoyo medio ${vertical}`); assert.ok(Math.abs(th - (g.stance + 0.5) / 2) < 0.02, `correr: lo más alto en ${th}`); }
  // Derivada nula en las claves: interpolación continua.
  assert.ok(Math.abs(sample(g.hip, 0.999999) - sample(g.hip, 0)) < 1e-3);
}
// Amplitud visible del braceo (diferencia de altura de muñecas): antes 21 px al caminar y 85 al correr.
assert.ok(swingDy.walk > 60, `caminar: braceo ${swingDy.walk.toFixed(1)} px`);
assert.ok(swingDy.run > swingDy.walk + 15, `correr: braceo ${swingDy.run.toFixed(1)} px > caminar`);
// Al correr los hombros bajan y quedan relajados (no se encogen): cintura escapular más baja en promedio que al caminar; codo en torno a 90°.
assert.ok(meanLift.run < meanLift.walk - 1, `correr: hombros ${(meanLift.run - meanLift.walk).toFixed(2)} px respecto a caminar (encogidos)`);
// Distancia hombro–oreja en el dibujo final (con el escorzo del tronco de Character3D), 8 frames por ciclo: correr no acorta el cuello
// respecto a caminar/reposo. Antes: reposo 155,3, caminar 154,7, correr 137,1 px (mín. 131,1). Oreja = extremo lateral de la cabeza
// (elipse rx 160 en (300,220), gira headTilt sobre (300,340)); hombro = esquina superior de la manga (300 ± 150 + shift, 375 − lift).
// shortcut: geometría copiada de Character.tsx; si cambian cabeza o camiseta, actualizar.
const neck = (action: 'idle' | 'walk' | 'run', period: number) => {
  let sum = 0, min = Infinity;
  for (let i = 0; i < 8; i++) {
    const p = getCharacterPose(action, (i / 8) * period), L = upperBodyLean(p.trunkLean ?? 0), a = rad(p.headTilt ?? 0);
    // Escorzo por tramos (contenido del SVG, + abajo): bajo `split` intacto, entre `neck` y `split` escalado sy, sobre `neck` sólo trasladado.
    const lean = (y: number) => y >= L.split ? y : y >= L.neck ? L.split + (y - L.split) * L.sy : y + (L.split - L.neck) * (1 - L.sy);
    for (const s of [-1, 1]) {
      const ex = 300 + s * 160 * Math.cos(a) + 120 * Math.sin(a), ey = 340 + s * 160 * Math.sin(a) - 120 * Math.cos(a);
      const d = Math.hypot(300 + s * 150 + (p.shoulderShift ?? 0) - ex, lean(375 - ((s < 0 ? p.leftShoulderLift : p.rightShoulderLift) ?? 0)) - lean(ey));
      sum += d / 16; min = Math.min(min, d);
    }
  }
  return {mean: sum, min};
};
const nIdle = neck('idle', 1), nWalk = neck('walk', WALK.period), nRun = neck('run', RUN.period);
assert.ok(nRun.mean >= Math.min(nIdle.mean, nWalk.mean) - 2 && nRun.min >= nWalk.min - 4, `correr: hombros encogidos (hombro–oreja ${nRun.mean.toFixed(1)}/mín ${nRun.min.toFixed(1)} px; caminar ${nWalk.mean.toFixed(1)}/${nWalk.min.toFixed(1)}, reposo ${nIdle.mean.toFixed(1)})`);
const dev90 = (a: number[]) => a.reduce((m, e) => m + Math.abs(e - 90), 0) / a.length;
assert.ok(dev90(elbows.run) < dev90(elbows.walk) && Math.abs(elbows.run.reduce((m, e) => m + e, 0) / 200 - 90) < 1, 'correr: codo en torno a 90°');
assert.equal(WALK.raise, 0);
// Inclinación del tronco al correr vista de frente: el tronco se escorza y la cabeza (rígida sobre los hombros) baja > 25 px; caminar sin inclinación.
const lean = upperBodyLean(getCharacterPose('run', 0.1).trunkLean ?? 0);
assert.ok((lean.split - lean.neck) * (1 - lean.sy) > 25, `correr: cabeza baja ${(lean.split - lean.neck) * (1 - lean.sy)}`);
assert.equal(getCharacterPose('walk', 0.1).trunkLean ?? 0, 0);
assert.equal(getCharacterPose('idle', 0.1).trunkLean, undefined);
// Bote al caminar: la cadera está más alta en el apoyo medio que en el doble apoyo.
const hd = (t: number) => getCharacterPose('walk', t).hipDrop ?? 0;
assert.ok(hd(0.3 * WALK.period) < hd(0) - 5, `caminar: bote ${hd(0)} → ${hd(0.3)}`);
// Correr: lo más alto en mitad del vuelo, lo más bajo en el apoyo medio.
const hr = (q: number) => getCharacterPose('run', q * RUN.period).hipDrop ?? 0;
assert.ok(hr(0.425) < hr(0) && hr(0.15) > hr(0), 'correr: vuelo arriba, apoyo medio abajo');
// Amortiguación al correr (G0, iteración 58): del contacto al apoyo medio la cadera sólo baja (antes repuntaba 2,5 px tras el contacto
// porque la rodilla aterrizaba parada). Muestreo a 30 puntos de la fase de carga; caminar sube a propósito (péndulo invertido).
let runVertical = 0; while (sample(RUN.hip, runVertical) > 0) runVertical += 1e-3;
for (let i = 1, prevDrop = hr(0); i <= 30; i++) {
  const h = hr((i / 30) * runVertical);
  assert.ok(h >= prevDrop - 0.05, `correr: la cadera sube ${(prevDrop - h).toFixed(2)} px entre el contacto y el apoyo medio (fase ${((i / 30) * runVertical).toFixed(3)})`);
  prevDrop = h;
}
assert.ok(hr(runVertical) - hr(0) > 8, `correr: la cadera baja ${(hr(runVertical) - hr(0)).toFixed(1)} px del contacto al apoyo medio`);
// El SVG escorza: con la rodilla de balanceo flexionada la zapatilla sube.
const svg = (p: object) => renderToStaticMarkup(React.createElement(Character, p));
assert.notEqual(svg({leftHipFlex: 40, leftKneeFlex: 90}), svg({}));
assert.ok(svg({hipDrop: 12}).includes('viewBox="0 -12 600 1000"'));
assert.equal(svg({}), svg({leftHipFlex: 0, leftArmSwing: 0, hipDrop: 0}), 'reposo idéntico');
// Doble apoyo al caminar (G0, iteración 57): con el talón despegado la punta sigue en el suelo (flexión plantar, la zapatilla se estira
// hacia abajo). Antes ningún frame tenía las dos suelas en el suelo (el pie de atrás flotaba hasta 27 px). Suela = pie + toeReach.
const soles = (p: ReturnType<typeof getCharacterPose>) => feet(p).map((y, i) => y + ((i ? p.rightToeReach : p.leftToeReach) ?? 0));
for (const [action, g, minBoth] of [['walk', WALK, 5], ['run', RUN, 0]] as const) {
  const n = Math.round(g.period * 30); let both = 0, air = 0, step = 0, prev = soles(getCharacterPose(action, 0));
  for (let i = 1; i <= n; i++) {
    const p = getCharacterPose(action, i / 30), s = soles(p);
    assert.ok(s.every((y) => y <= GROUND + 1e-6), `${action} f=${i}: suela bajo el suelo`);
    assert.ok(Math.max(p.leftToeReach ?? 0, p.rightToeReach ?? 0) <= 0.6 * SOLE, `${action} f=${i}: pie inclinado más de lo plausible`);
    if (s.every((y) => y > GROUND - 0.5)) both++; if (s.every((y) => y < GROUND - 0.5)) air++;
    step = Math.max(step, ...s.map((y, k) => Math.abs(y - prev[k]))); prev = s;
  }
  assert.ok(both >= minBoth && both <= 0.35 * n, `${action}: doble apoyo en ${both}/${n} frames`);
  if (action === 'run') { assert.equal(both, 0, 'correr sin doble apoyo'); assert.ok(air >= 4, `correr: vuelo en ${air}/${n} frames`); }
  assert.ok(step < 36, `${action}: la suela salta ${step.toFixed(1)} px en un frame`);
}
assert.ok(svg({leftToeReach: 20}).includes(`scale(1 ${1 + 20 / SOLE})`), 'la zapatilla se estira hacia el suelo');
console.log(`frontal-gait-smoke OK (braceo caminar ${swingDy.walk.toFixed(1)} px, correr ${swingDy.run.toFixed(1)} px; hombros con contra-rotación y rebote en fase)`);
