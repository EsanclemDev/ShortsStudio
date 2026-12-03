import assert from 'node:assert/strict';
import {climbStep,stairStep,stairTreads,STAIR,SHIN,resolvePosture,THIGH} from '../../src/engine/characters/BodyPosture';
import {realisticLegs} from '../../src/engine/characters/CartoonCharacter3D';
import {soleBottom} from '../../src/engine/characters/RealisticShoe';
import {REALISTIC_LEG_SCALE} from '../../src/engine/characters/Appearance';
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

// Realistic stairs as rendered (legs scaled by K, steps from stairTreads): the stance sole rests ON its tread from the
// first frame (start, middle and end of the cycle), the staircase is anchored to the resting ankle (it does not slide
// with the animated legs) and the swinging shoe never cuts into a step.
{
 const P=1.1,K=REALISTIC_LEG_SCALE;let worstOverlap=0;
 for(let k=0;k<=220;k++){const t=k*P/220,rig=stairStep(stand,t,P),{pose,legLift}=realisticLegs(rig,K,1,0,.1),n=Math.floor(2*t/P);
  assert.equal(rig.stairs!.z,stand.legs[0].ankle[2],'staircase anchored to the resting ankle');
  const steps=stairTreads(rig.stairs!,rig.legs[0].hip[2],K);
  pose.legs.forEach((l,i)=>{
   assert.deepEqual(l.toe.map((v,c)=>+(v-l.ankle[c]).toFixed(9)),stand.legs[i].toe.map((v,c)=>+(v-stand.legs[i].ankle[c]).toFixed(9)),'flat foot keeps its resting pitch');
   const sole=l.toe[1]+soleBottom(l.ankle,l.toe)+legLift,back=l.toe[2]-.275,front=l.toe[2]+.285;
   const own=steps.filter(s=>Math.abs(s.z-l.ankle[2])<=s.depth/2),stance=(n+i)%2===0,under=own.map(s=>s.top);
   if(stance){assert.ok(Math.abs(sole-Math.max(0,...under))<.01,`t=${t.toFixed(3)}: stance sole ${sole.toFixed(3)} rests on its tread`);
    if(k===0||k===55||k===110)assert.ok(under.length===1&&under[0]>.05,`t=${t.toFixed(3)}: stance foot over a raised step, not the floor`);}
   // first frame: BOTH feet stand on raised treads (the trailing foot is not left on the floor)
   if(k===0)assert.ok(under.length===1&&under[0]>.05&&Math.abs(sole-under[0])<.01,`t=0: foot ${i} sole ${sole.toFixed(3)} on a raised tread (${under})`);
   // shoe box vs step box; the stance foot's own tread is its contact (checked above), everything else must stay clear
   for(const s of steps)if(!(stance&&own.includes(s)))worstOverlap=Math.max(worstOverlap,Math.min(s.top-sole,front-(s.z-s.depth/2),s.z+s.depth/2-back));
  });
 }
 assert.ok(worstOverlap<=0,`shoe-step overlap ${worstOverlap.toFixed(4)} (bounding box): the lifting foot clears the nosing`);
 console.log('stair foot contact smoke OK');
}
