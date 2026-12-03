import assert from 'node:assert/strict';
import {cleanTextureSize} from '../../src/engine/characters/Character3D';

// Sin distancia: escalón medio (1632x2136), igual que antes.
assert.deepEqual(cleanTextureSize(4), [1632, 2136]);
const h=(d:number)=>cleanTextureSize(4,d)[1];
assert.equal(h(12),1760);   // plano abierto: 1,25x ya cabe en el escalón bajo
assert.equal(h(7),2136);    // plano medio
assert.equal(h(4),2640);    // plano cerrado: tope
assert.equal(h(1),2640);    // nunca por encima del tope
for(const d of[12,7,4]){const px=4*1920/(2*d*Math.tan(Math.PI/9));assert.ok(h(d)>=1.25*px||h(d)===2640,'suelo 1,25x');}
console.log('clean-texture-smoke ok');
