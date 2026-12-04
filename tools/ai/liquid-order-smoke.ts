import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {anchorLiquidSort} from '../../src/engine/liquids/LiquidSort';

// Réplica del orden de translúcidos de three 0.178 (projectObject + reversePainterSortStable).
type Item = {id: number; renderOrder: number; z: number; name: string};
const projScreen = new THREE.Matrix4();
const item = (o: THREE.Mesh): Item => {
  const s = (o as THREE.Mesh & {boundingSphere?: THREE.Sphere}).boundingSphere;
  if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
  const c = (s ?? o.geometry.boundingSphere!).center;
  const v = new THREE.Vector4(c.x, c.y, c.z, 1);
  v.applyMatrix4(o.matrixWorld).applyMatrix4(projScreen);
  return {id: o.id, renderOrder: o.renderOrder, z: v.z, name: o.name};
};
const sortTransparent = (items: Item[]) => [...items].sort((a, b) => a.renderOrder - b.renderOrder || (a.z !== b.z ? b.z - a.z : a.id - b.id));

const camera = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.1, 100);
camera.position.set(0.4, 1.9, 6.2);
camera.lookAt(0, 1.5, 0);
camera.updateMatrixWorld();
projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

// Líquido como lo montan LiquidVolume/LiquidContainer: piezas en el origen del grupo, giradas o escaladas.
const liquid = (at: [number, number, number]) => {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = 0.37;
  const parts: [string, (m: THREE.Mesh) => void][] = [
    ['base', () => {}],
    ['fondo', m => m.rotation.set(Math.PI / 2, 0, 0)],
    ['cuerpo', m => m.scale.set(1, 1.37, 1)],
    ['superficie', m => m.rotation.set(-Math.PI / 2, 0, 0)],
    ['vaso', () => {}],
    ['borde', m => m.rotation.set(Math.PI / 2, 0, 0)],
  ];
  const meshes = parts.map(([name, f]) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1).translate(0, 0.5, 0));
    m.name = name;
    f(m);
    anchorLiquidSort(m);
    g.add(m);
    return m;
  });
  g.updateMatrixWorld(true);
  return meshes;
};
// Muñeco 2D: plano translúcido, renderOrder 0, centro a media altura.
const doll = (z: number) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.4));
  m.position.set(0, 1.25, z);
  m.name = 'muneco';
  m.updateMatrixWorld(true);
  return m;
};

for (const [label, liquidZ, expectLiquidFirst] of [['detrás', -1.2, true], ['delante', 1.2, false]] as const) {
  const parts = liquid([0.2, 0, liquidZ]).map(item);
  assert.ok(parts.every(p => p.z === parts[0].z), `${label}: las piezas del líquido empatan en profundidad de forma exacta`);
  const order = sortTransparent([item(doll(0)), ...parts]).map(i => i.name);
  assert.deepEqual(order.filter(n => n !== 'muneco'), ['base', 'fondo', 'cuerpo', 'superficie', 'vaso', 'borde'], `${label}: orden interno por montaje`);
  assert.equal(order.indexOf('muneco'), expectLiquidFirst ? order.length - 1 : 0, `${label}: el líquido se ordena por distancia frente al muñeco 2D`);
}

// Ningún renderOrder fijo en los líquidos y todas las mallas ancladas.
for (const f of ['LiquidVolume.tsx', 'LiquidContainer.tsx', 'LiquidRipple.tsx']) {
  const src = fs.readFileSync(`src/engine/liquids/${f}`, 'utf8');
  assert.ok(!/renderOrder/.test(src), `${f} sin renderOrder fijo`);
  const meshes = src.match(/<mesh\b[^>]*>/gs) ?? [];
  assert.ok(meshes.length > 0 && meshes.every(m => m.includes('ref={anchorLiquidSort}') && !/\bposition=/.test(m)), `${f}: mallas ancladas y sin position`);
}
console.log('liquid-order-smoke OK');
