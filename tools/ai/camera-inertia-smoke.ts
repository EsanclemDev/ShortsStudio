import assert from 'node:assert/strict';
import {sampleInertial,sampleTrack} from '../../src/engine/director/timeline/KeyframeEngine';
import {dofStrength} from '../../src/engine/director/renderers/ConfiguredCamera';
const V=(z:number)=>[0,2,z] as [number,number,number];
const move={property:'position',keyframes:[{time:0,value:V(6)},{time:1,value:V(6),easing:'linear'},{time:2,value:V(3),easing:'easeInOut'}]};
const z=(t:number)=>(sampleInertial(move as never,t,.12) as number[])[2];
// no lag: holds and the midpoint of the move stay where the track puts them
assert.ok(Math.abs(z(.3)-6)<1e-9,'hold stays put');
assert.ok(Math.abs(z(1.5)-4.5)<1e-3,'centred window: no delay behind the narration');
assert.ok(Math.abs(z(2.6)-3)<1e-9,'arrives');
// inertia: the move starts and stops gently (smaller acceleration spikes than the raw keyframes)
const raw=(t:number)=>(sampleTrack(move as never,t) as number[])[2],dt=1/30;
const acc=(f:(t:number)=>number)=>Math.max(...Array.from({length:90},(_,i)=>Math.abs(f(.5+i*dt+dt)-2*f(.5+i*dt)+f(.5+i*dt-dt))));
assert.ok(acc(z)<acc(raw)*.9,'smoother acceleration');
// a hard cut ('step') stays a cut: no smear across it
const cut={property:'position',keyframes:[{time:0,value:V(6)},{time:1,value:V(6)},{time:1,value:V(2),easing:'step'},{time:3,value:V(2)}]};
assert.ok(Math.abs((sampleInertial(cut as never,.99,.12) as number[])[2]-6)<1e-9);
assert.ok(Math.abs((sampleInertial(cut as never,1.01,.12) as number[])[2]-2)<1e-9,"a cut stays a cut");
assert.deepEqual(sampleInertial(move as never,1.37,.12),sampleInertial(move as never,1.37,.12),'deterministic');
// depth of field only in close shots, ramping in as the camera pushes in
assert.equal(dofStrength(10.2),0);assert.equal(dofStrength(7),0);
assert.ok(dofStrength(5.4)>0&&dofStrength(5.4)<dofStrength(2.8));
assert.ok(dofStrength(.5)<=12);
console.log('camera-inertia-smoke OK');
