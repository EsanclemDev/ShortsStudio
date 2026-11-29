import assert from 'node:assert/strict';
import {LAYER,layerOrder,partLayer,SEQ_STEP} from '../../src/engine/characters/RenderLayers';
import {muscleActivation} from '../../src/engine/anatomy/MuscleRig';

// Layers are strictly ordered: opaque < translucent skin < muscle outline < muscle < skeleton < effects < halos.
const seq=[LAYER.opaque,LAYER.skin,LAYER.muscleOutline,LAYER.muscle,LAYER.skeleton,LAYER.effect,LAYER.halo];
for(let i=1;i<seq.length;i++)assert.ok(seq[i]>seq[i-1]);
// Every part inside a layer stays below the next layer and has a unique, stable order (no distance sort ties).
const orders=Array.from({length:200},(_,i)=>layerOrder(LAYER.skin,i));
assert.equal(new Set(orders).size,orders.length);
assert.ok(Math.max(...orders)<LAYER.muscleOutline);
assert.equal(layerOrder(LAYER.skin,7),layerOrder(LAYER.skin,7));
assert.ok(SEQ_STEP>0);
// Opaque parts write depth on layer 0; translucent ones never write depth and are layered.
assert.deepEqual(partLayer(1,LAYER.skin,5),{transparent:false,depthWrite:true,renderOrder:0});
const tr=partLayer(.34,LAYER.skin,5);assert.equal(tr.transparent,true);assert.equal(tr.depthWrite,false);assert.ok(tr.renderOrder>=LAYER.skin&&tr.renderOrder<LAYER.muscleOutline);
// Muscle pulse is smooth after the 0.3 s fade-in: frame-to-frame change at 30 fps stays small (no jumps), frequency ≤ 1.2 Hz.
let maxStep=0;for(let f=12;f<300;f++){const a=muscleActivation({pulse:true,intensity:.8},f/30,1),b=muscleActivation({pulse:true,intensity:.8},(f-1)/30,1);maxStep=Math.max(maxStep,Math.abs(a-b));}
assert.ok(maxStep<.06,`pulse step ${maxStep}`);
console.log('render-layers-smoke OK');
