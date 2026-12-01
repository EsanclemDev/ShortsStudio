import assert from 'node:assert/strict';
import {SHOE_PARTS,SOLE_DROP,shoeQuaternion} from '../../src/engine/characters/RealisticShoe';
// Zapatilla: suela, puntera, talón, cuello y cordones; de pie no gira; con la puntera estirada sí.
const tones=new Set(SHOE_PARTS.map(p=>p.tone));for(const t of ['outsole','midsole','upper','cap','heel','collar','lace'])assert.ok(tones.has(t as never),t);
const bottom=Math.min(...SHOE_PARTS.map(p=>p.center[1]-p.radii[1]));assert.ok(Math.abs(bottom+.09)<.002,'suela a -0,09 del dedo');
assert.ok(Math.abs(.211-SOLE_DROP+bottom)<.002,'de pie la suela toca el suelo');
const flat=shoeQuaternion([0,.281,.02],[0,.211,.12]);assert.ok(Math.abs(flat.w-1)<1e-9,'pie de pie: sin giro');
const kneel=shoeQuaternion([0,.3,0],[0,.28,-.1]);assert.ok(Math.abs(kneel.w)<.5,'puntera hacia atrás: gira');
assert.equal(shoeQuaternion([0,0,0],[0,0,0]).w,1);
console.log('realistic-shoe-smoke OK');
