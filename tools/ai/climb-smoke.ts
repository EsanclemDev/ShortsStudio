import assert from 'node:assert/strict';
import {climbStep,stairStep,STAIR,SHIN,resolvePosture,THIGH} from '../../src/engine/characters/BodyPosture';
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

// Realistic climbing on procedural stairs (stairStep): feet ride real steps and the knees truly flex.
{
 const P=1.1,G=stand.legs[0].ankle[1],len=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const angle=(l:typeof stand.legs[0])=>{const a=[l.hip[0]-l.knee[0],l.hip[1]-l.knee[1],l.hip[2]-l.knee[2]],b=[l.ankle[0]-l.knee[0],l.ankle[1]-l.knee[1],l.ankle[2]-l.knee[2]];return Math.acos((a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/len(a,[0,0,0])/len(b,[0,0,0]))*180/Math.PI;};
 for(let k=0;k<44;k++){const t=k*P/44,p=stairStep(stand,t,P),{u}=p.stairs!;
  assert.equal(p.stairs!.ground,G);
  const n=Math.floor(2*t/P),stance=p.legs[n%2];
  assert.ok(Math.abs(stance.ankle[1]-(G+STAIR.rise*(1-u)))<1e-9,'stance foot rides its step');
  for(const l of p.legs){assert.ok(l.ankle[1]>=G-1e-9,'no foot below the floor');assert.ok(Math.abs(len(l.hip,l.knee)-THIGH)<.01&&Math.abs(len(l.knee,l.ankle)-SHIN)<.01,'bone lengths kept');assert.ok(l.knee[2]>=Math.min(l.hip[2],l.ankle[2])-1e-9,'knee bends forward');}
  const q=stairStep(stand,t+1e-4,P);for(let i=0;i<2;i++)assert.ok(len(q.legs[i].ankle,p.legs[i].ankle)<.01,'continuous, also across steps');
 }
 const s0=stairStep(stand,0,P);
 assert.ok(angle(s0.legs[0])<115,'stance knee on the upper step is clearly bent');
 assert.ok(s0.lean>stand.lean,'leans forward');
 assert.deepEqual(stairStep(stand,.37,P),stairStep(stand,.37,P),'deterministic');
 console.log('stair climb smoke OK');
}
