import assert from 'node:assert/strict';
import {climbStep,resolvePosture,THIGH} from '../../src/engine/characters/BodyPosture';
const stand=resolvePosture('stand','stand',1);
const at=(t:number)=>climbStep(stand,t,1.1);
// a quarter period: left leg up (knee forward and high), right leg planted
const q=at(1.1/4),[l,r]=q.legs;
assert.ok(l.knee[2]-l.hip[2]>THIGH*.8,'lifted knee goes forward');
assert.ok(l.knee[1]>stand.legs[0].knee[1]+.2,'lifted knee rises');
assert.deepEqual(r,stand.legs[1],'support leg stays planted');
// half a period later the legs swap
const h=at(1.1*3/4);
assert.ok(h.legs[1].knee[2]-h.legs[1].hip[2]>THIGH*.8,'the other leg lifts');
assert.deepEqual(h.legs[0],stand.legs[0]);
assert.ok(q.lean>stand.lean,'leans forward');
assert.deepEqual(at(.37),at(.37),'deterministic');
console.log('climb smoke OK');
