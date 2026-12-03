import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Character, CHARACTER_DEFAULTS, handLayers, heldObjectWeight, type HandGesture} from '../../src/engine/characters/Character';
import {blendedPose, mixPose} from '../../src/engine/characters/Character3D';
import {getCharacterPose, type CharacterAction, type CharacterPose} from '../../src/engine/animations/characterAnimations';
// Fundido 2D entre acciones (Character3D.mixPose): campos ausentes con el default real de Character, mano/objeto/cara sin saltos, identidad fuera del fundido.
const T = 1.2, pose = (a: CharacterAction) => getCharacterPose(a, T);

// 1. Defaults: los que declara CHARACTER_DEFAULTS son los que aplica Character (mismo SVG con el campo omitido o explícito).
const svg = (p: object) => renderToStaticMarkup(React.createElement(Character, {heldObject: 'waterBottle', ...p}));
assert.equal(svg({}), svg({objectOffsetX: CHARACTER_DEFAULTS.objectOffsetX, objectOffsetY: CHARACTER_DEFAULTS.objectOffsetY, mouthOpen: CHARACTER_DEFAULTS.mouthOpen, gestureBlend: 1}), 'defaults de Character');
// Un campo ausente parte de / llega a ese default, no de 0 (talk no tiene objectOffsetY; drink sí).
assert.equal(pose('talk').objectOffsetY, undefined);
assert.equal(mixPose(pose('talk'), pose('drink'), 0).objectOffsetY, CHARACTER_DEFAULTS.objectOffsetY);
assert.equal(mixPose(pose('drink'), pose('talk'), 1).objectOffsetY, CHARACTER_DEFAULTS.objectOffsetY);
assert.equal(mixPose(pose('point'), pose('walk'), 0).leftHipFlex, 0, 'el resto de ausentes = 0');

// 2. Continuidad: estado visual efectivo (números con default + opacidad de cada forma de mano, objeto y cara).
const GESTURES: HandGesture[] = ['fist', 'thumbsUp', 'open', 'point'];
const visual = (p: CharacterPose) => {
  const r = p as Record<string, unknown>, v: Record<string, number> = {};
  for (const [k, x] of Object.entries(r)) if (typeof x === 'number' && !k.endsWith('Blend')) v[k] = x;
  for (const [k, d] of Object.entries(CHARACTER_DEFAULTS)) if (!k.endsWith('Blend')) v[k] ??= d;
  const g = p.gestureBlend ?? 1;
  for (const side of ['left', 'right'] as const) {
    const layers = handLayers((r[side + 'Hand'] as HandGesture) ?? 'fist', r[side + 'HandFrom'] as HandGesture | undefined, g);
    for (const s of GESTURES) v[`${side}:${s}`] = layers.filter(([x]) => x === s).reduce((m, [, o]) => Math.max(m, o), 0);
  }
  v.object = heldObjectWeight(p.heldObject ?? 'none', p.heldObjectFrom, g);
  const e = p.expressionBlend ?? 1, from = p.expressionFrom && p.expressionFrom !== p.expression && e < 1 ? p.expressionFrom : undefined;
  for (const s of ['neutral', 'happy', 'surprised', 'effort', 'tired', 'confused']) v['face:' + s] = (p.expression === s ? (from ? e : 1) : 0) + (from === s ? 1 - e : 0);
  return v;
};
// Secuencia real: acción a, fundido k = 0..1 a pasos dk, acción b. Devuelve el salto máximo por campo relativo a su recorrido.
const DK = 0.01;
const worstJump = (from: CharacterAction, to: CharacterAction, mix = mixPose) => {
  const seq = [pose(from), ...Array.from({length: 1 / DK + 1}, (_, i) => mix(pose(from), pose(to), i * DK)), pose(to)].map(visual);
  const keys = new Set(seq.flatMap(Object.keys));
  let worst = {field: '', ratio: 0, jump: 0};
  for (const k of keys) {
    const val = (v: Record<string, number>) => v[k] ?? 0, span = Math.max(1, Math.abs(val(seq.at(-1)!) - val(seq[0])));
    for (let i = 1; i < seq.length; i++) {
      const jump = Math.abs(val(seq[i]) - val(seq[i - 1])), ratio = jump / (span * DK);
      if (ratio > worst.ratio) worst = {field: k, ratio, jump};
    }
  }
  return worst;
};
for (const [a, b] of [['talk', 'point'], ['point', 'walk'], ['drink', 'talk'], ['point', 'talk'], ['talk', 'drink']] as const) {
  const w = worstJump(a, b);
  // Pendiente máxima 2 (crossFade de la mano) sobre el recorrido del campo: ningún salto mayor que dos pasos lineales.
  assert.ok(w.ratio <= 2 + 1e-6, `${a}→${b}: salto en ${w.field} (${w.jump.toFixed(3)} por paso ${DK})`);
}
// Las formas cambian de verdad durante el fundido: a mitad la mano de señalar y la abierta son opacas a la vez.
const mid = mixPose(pose('point'), pose('talk'), 0.5);
assert.deepEqual(handLayers(mid.rightHand!, mid.rightHandFrom, mid.gestureBlend!), [['point', 1], ['open', 1]]);
assert.equal(heldObjectWeight(mixPose(pose('drink'), pose('talk'), 0.25).heldObject!, 'waterBottle', 0.25), 0.75, 'la botella se desvanece');

// 3. Identidad fuera del fundido: blend ausente o >= 1 es exactamente getCharacterPose.
for (const a of ['talk', 'point', 'walk', 'drink'] as const) {
  assert.deepEqual(blendedPose(a, undefined, undefined, T), getCharacterPose(a, T));
  assert.deepEqual(blendedPose(a, 'point', 1, T), getCharacterPose(a, T));
  assert.deepEqual(blendedPose(a, 'point', undefined, T), getCharacterPose(a, T));
}
// Sin cambio de forma no se añaden campos de fundido (Character pinta una sola mano / ningún objeto extra).
const same = mixPose(pose('talk'), pose('talk'), 0.5);
assert.equal(same.rightHandFrom, undefined); assert.equal(same.heldObjectFrom, undefined); assert.equal(same.expressionFrom, undefined);
// SVG de un fundido a mitad: dos manos derechas superpuestas y la botella a medias.
assert.ok(renderToStaticMarkup(React.createElement(Character, mixPose(pose('drink'), pose('point'), 0.5))).includes('scale(0.8)'), 'botella a escala 0,8 a mitad');
console.log('mix-pose-2d-smoke OK');
