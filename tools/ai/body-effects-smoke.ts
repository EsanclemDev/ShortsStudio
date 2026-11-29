import assert from 'node:assert/strict';
import {DEFAULT_IMPACT_CHAIN,dist3,footContacts,impactWaveState,jointPoint,painAmplitude,painAnchors,skeletonBones,timedContacts,upperToLocal,type EffectRig} from '../../src/engine/characters/BodyEffects';
import {cartoonRig} from '../../src/engine/characters/CartoonCharacter3D';
import {gaitParams,type LocomotionSpec} from '../../src/engine/characters/Locomotion';
import {SHIN,THIGH,localToUpper,resolvePosture} from '../../src/engine/characters/BodyPosture';
import {muscleFrames,rigFor,revealOf} from '../../src/engine/anatomy/MuscleRig';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
type V=[number,number,number];

// Schema: strict, articulated-only, intervals.
const ok=(p:object)=>entityProps.character.safeParse({visualStyle:'cartoon3d',...p}).success;
assert.ok(ok({skeleton:'xray',impactWave:{chain:['ankle','knee','hip','lumbar'],color:'#F59E0B',intensity:.9},painHighlight:[{zone:'lumbar',sync:'footStrike'},{zone:'knee',side:'right',start:1,end:3}],muscles:[{group:'lumbar'}]}));
assert.ok(ok({impactWave:{times:[.5,1,1.5],side:'left'}}));
assert.ok(!ok({impactWave:{chain:['ankle']}}),'chain needs two joints');
assert.ok(!ok({impactWave:{chain:['ankle','spleen']}}));
assert.ok(!ok({painHighlight:[{zone:'knee',glow:1}]}),'strict');
assert.ok(!ok({painHighlight:[{zone:'knee',start:3,end:2}]}));
assert.ok(!entityProps.character.safeParse({skeleton:'xray'}).success,'skeleton requires cartoon3d');
assert.ok(!entityProps.character.safeParse({painHighlight:[{zone:'knee'}]}).success,'pain requires cartoon3d');

// Lumbar erector spinae: two parts per side, x-ray by default, stretched by trunk flexion.
const stand=resolvePosture('stand');
const lum=muscleFrames(rigFor(stand),{group:'lumbar'});
assert.equal(lum.length,4);assert.ok(lum.every(f=>f.reveal==='xray'&&f.space==='upper'&&f.normal[2]<0),'on the back');
assert.equal(revealOf({group:'lumbar'}),'xray');
const bent=muscleFrames(rigFor({...stand,lean:.6}),{group:'lumbar'});
assert.ok(bent[0].ratio>lum[0].ratio+.01,'trunk flexion stretches the erectors');

// Upper frame transform inverts localToUpper (no twist).
const up={offset:[0,-.1,.05] as V,lean:.3};
const q:V=[.2,1.7,-.1];const back=upperToLocal(localToUpper(q,up),up);
assert.ok(dist3(back,q)<1e-9,'upperToLocal ∘ localToUpper = id');

const flex=(a:V,b:V,c:V)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-b[0],c[1]-b[1],c[2]-b[2]];const d=(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/Math.hypot(...u)/Math.hypot(...v);return Math.acos(Math.max(-1,Math.min(1,d)));};
const FPS=30,DUR=2.4;
for(const gait of ['walk','jog','run'] as const){
 const loco:LocomotionSpec={gait,travel:'inPlace'};
 const period=gaitParams(loco).period;
 let waves=0,prevContactT=-1;
 for(const t of [0,DUR/2,DUR,...Array.from({length:DUR*FPS},(_,f)=>f/FPS)].sort((a,b)=>a-b)){
  const r=cartoonRig({visualStyle:'cartoon3d',locomotion:loco} as never,{t,ts:t,sceneT:t});
  const rig:EffectRig={pose:r.pose,arms:[r.arms[0],r.arms[1]],upper:r.upper,hipCenter:[0,1.11+r.pose.offset[1],r.pose.offset[2]]};
  // Long bones keep the rig segment lengths (never stretched) and joint limits hold.
  const bones=skeletonBones(rig).filter(b=>b.kind==='long');
  for(let i=0;i<2;i++){const leg=r.pose.legs[i];
   const fem=bones.find(b=>dist3(b.a,leg.hip)<1e-9&&dist3(b.b,leg.knee)<1e-9)!,tib=bones.find(b=>dist3(b.a,leg.knee)<1e-9&&dist3(b.b,leg.ankle)<1e-9)!;
   assert.ok(fem&&tib,`${gait} bones anchored at t=${t}`);
   assert.ok(Math.abs(dist3(fem.a,fem.b)-THIGH)<.003&&Math.abs(dist3(tib.a,tib.b)-SHIN)<.003,`${gait} bone length at t=${t}`);
   const k=flex(leg.hip,leg.knee,leg.ankle)*180/Math.PI;assert.ok(k>=0&&k<=150,`${gait} knee ${k}`);
  }
  // Impact wave: present right after each contact, front starts at the ankle and climbs to the lumbar spine.
  const w=impactWaveState({},loco,rig,t);const c=footContacts(loco,t).sort((a,b)=>a.since-b.since)[0];
  assert.ok(c,`${gait} has contacts`);
  if(c.since<=.42){assert.ok(w,`${gait} wave after contact t=${t}`);assert.ok(Math.abs(w!.progress-c.since/.42)<1e-9);
   const ankle=jointPoint(rig,'ankle',c.sign),lumbar=jointPoint(rig,'lumbar',c.sign);
   if(w!.progress===0)assert.ok(dist3(w!.head,ankle)<1e-9);
   assert.ok(w!.head[1]>=ankle[1]-1e-9&&w!.head[1]<=lumbar[1]+1e-9,'front on the chain');
   assert.equal(w!.path.length,DEFAULT_IMPACT_CHAIN.length);
   if(t-c.since>prevContactT+1e-6){waves++;prevContactT=t-c.since;}
  } else assert.equal(w,undefined);
  // Pain synced to the strike: spike at contact, resting glow between strikes.
  const a=painAmplitude({zone:'lumbar'},loco,t);assert.ok(a>=.4&&a<=.91,`${gait} pain ${a}`);
  assert.equal(painAnchors({zone:'knee'},rig).length,2);assert.equal(painAnchors({zone:'lumbar'},rig).length,1);
 }
 assert.ok(waves>=Math.floor(DUR/period*2)-1,`${gait}: one wave per step (${waves})`);
 const atContact=painAmplitude({zone:'knee'},loco,period/2+1e-4),between=painAmplitude({zone:'knee'},loco,period/2+period/4);
 assert.ok(atContact>between+.2,`${gait} pain pulses with the strike`);
}
// Without locomotion: explicit times, alternating feet.
const still=cartoonRig({visualStyle:'cartoon3d'} as never,{t:1,ts:1,sceneT:1});
const srig:EffectRig={pose:still.pose,arms:[still.arms[0],still.arms[1]],upper:still.upper,hipCenter:[0,1.11,0]};
assert.deepEqual(timedContacts([.5,1.0],1.1,'both').sort((a,b)=>a.since-b.since).map(c=>c.sign),[1,-1]);
assert.equal(impactWaveState({times:[1]},undefined,srig,.9),undefined,'before the time');
assert.ok(impactWaveState({times:[1]},undefined,srig,1.1),'after the time');
assert.equal(impactWaveState({times:[1],start:2},undefined,srig,1.1),undefined,'outside window');
assert.equal(painAmplitude({zone:'knee',start:1,end:2},undefined,.5),0);
assert.ok(painAmplitude({zone:'knee',sync:'steady',start:1,end:3},undefined,2)>.85);
// Determinism.
assert.deepEqual(impactWaveState({},{gait:'run'},srig,.731),impactWaveState({},{gait:'run'},srig,.731));
console.log('body-effects-smoke ok');
