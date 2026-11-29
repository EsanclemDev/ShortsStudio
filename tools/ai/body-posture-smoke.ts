import assert from 'node:assert/strict';
import {STRETCH_POSTURES,ARM_REACH,BODY_LANDMARKS,LEG_RADIUS,LOWER_LANDMARKS,POSTURES,SHIN,SHOULDER_Y,THIGH,landmark,localToUpper,resolvePosture,segmentDistance,touchPlan,upperToLocal,defaultPostureDuration,seatPose} from '../../src/engine/characters/BodyPosture';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
type V=[number,number,number];
const dist=(a:V,b:V)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

// Segment distance is analytic and exact on simple cases.
assert.ok(Math.abs(segmentDistance([0,0,0],[1,0,0],[0,1,0],[1,1,0])-1)<1e-9);
assert.ok(Math.abs(segmentDistance([0,0,0],[1,0,0],[.5,-1,1],[.5,1,1])-1)<1e-9);
assert.ok(Math.abs(segmentDistance([0,0,0],[1,0,0],[2,0,0],[3,0,0])-1)<1e-9);

// Static stretches own both hands (stretchHands); bodyTouch is rejected by the schema for them (lift-stretch-smoke covers their contacts).
for(const p of POSTURES.filter(x=>!(STRETCH_POSTURES as readonly string[]).includes(x))){
 const pose=resolvePosture(p);
 for(const leg of pose.legs){
  // Bone lengths are preserved (IK may clamp only when the target is unreachable).
  assert.ok(Math.abs(dist(leg.hip,leg.knee)-THIGH)<.01,`${p}: thigh length`);
  assert.ok(Math.abs(dist(leg.knee,leg.ankle)-SHIN)<.01,`${p}: shin length`);
  // Nothing goes through the floor (shoe/knee radius ≈ .12–.13).
  assert.ok(leg.ankle[1]>=.12&&leg.knee[1]>=.12&&leg.toe[1]>=.05,`${p}: below ground`);
 }
 const [L,R]=pose.legs;
 // Limbs never interpenetrate beyond soft contact (summed radii .26, allowed contact .06).
 const clearance=Math.min(segmentDistance(L.hip,L.knee,R.hip,R.knee)+.04,segmentDistance(L.knee,L.ankle,R.knee,R.ankle),segmentDistance(R.knee,R.ankle,L.hip,L.knee),segmentDistance(R.hip,R.knee,L.knee,L.ankle));
 assert.ok(clearance>=2*LEG_RADIUS-.065,`${p}: legs interpenetrate (${clearance.toFixed(3)})`);
 // Every landmark is reachable by its own hand, possibly with a bounded forward lean.
 // Kneeling knees/shins/feet rest on the floor: touching them is best-effort, not a supported contact.
 for(const name of BODY_LANDMARKS)for(const sign of [-1,1]){
  if(p==='kneel'&&['knee','shin','foot'].includes(name))continue;
  const plan=touchPlan(p,name,sign);
  const target=plan.space==='upper'?plan.point:localToUpper(plan.point,{offset:plan.pose.offset,lean:plan.pose.lean+plan.lean});
  assert.ok(dist([sign*.42,SHOULDER_Y,0],target)<=ARM_REACH+1e-6,`${p}: ${name} unreachable`);
  assert.ok(plan.lean<=1.05&&plan.crouch<=1,`${p}: ${name} implausible bend`);
  if(p!=='stand'&&p!=='lie')assert.equal(plan.crouch,0);
 }
}
// Standing knee/foot contact bends the knees instead of folding the trunk beyond 0.6 rad.
for(const n of ['knee','shin','foot'] as const){const plan=touchPlan('stand',n,1);assert.ok(plan.crouch>0&&plan.lean<=.6+1e-9,`stand: ${n} plan`);}
// Seated postures place the pelvis over the stool and the feet on the floor.
const sit=resolvePosture('sit');
assert.ok(sit.seat&&sit.legs.every(l=>Math.abs(l.ankle[1]-.33)<.02));
// Crossed legs: the right knee rests above the supporting thigh and toward the midline.
const cross=resolvePosture('sitCrossLegs');
assert.ok(cross.legs[1].knee[1]>cross.legs[0].knee[1]+.12&&cross.legs[1].knee[0]<0);
// Transitions are continuous and land exactly on both postures.
const a=resolvePosture('sit','stand',0),b=resolvePosture('sit','stand',1),stand=resolvePosture('stand');
assert.deepEqual(a.legs[0].ankle,stand.legs[0].ankle);assert.deepEqual(b,sit);
// Joints move < .085 units per frame at 30 fps with the default durations (no visible pops).
for(const [to,from] of [['sitCrossLegs','stand'],['stand','sitCrossLegs'],['sitCrossLegs','sit'],['sit','sitCrossLegs'],['sit','stand'],['stand','sit'],['squat','stand'],['kneel','stand']] as const){
 const n=Math.round(defaultPostureDuration(to,from)*30);let prev=resolvePosture(to,from,0);
 for(let i=1;i<=n;i++){const cur=resolvePosture(to,from,i/n);for(const k of [0,1] as const)for(const j of ['knee','ankle','toe'] as const)assert.ok(dist(prev.legs[k][j],cur.legs[k][j])<.085,`${from}->${to}: ${j} jump`);prev=cur;}
}
// The seat stays put during a transition: it is anchored to the seated posture, not to the blended pelvis.
assert.deepEqual(seatPose('sit','stand')?.offset,resolvePosture('sit').offset);assert.deepEqual(seatPose('stand','sitCrossLegs')?.offset,resolvePosture('sitCrossLegs').offset);assert.equal(seatPose('squat','stand'),undefined);
// Contact points never lie inside the trunk volume (forearm through torso).
for(const p of POSTURES.filter(x=>!(STRETCH_POSTURES as readonly string[]).includes(x)))for(const n of LOWER_LANDMARKS)for(const sg of [-1,1]){const pose=resolvePosture(p),pt=landmark(pose,n,sg).point,u=localToUpper(pt,pose);const q=Math.hypot(u[0]/(.49+.13),(u[1]-1.66)/(.59+.13),u[2]/(.32+.13));assert.ok(q>=.999,`${p}: ${n} inside torso`);}
// Upper-frame transform is an exact inverse.
const probe:V=[.3,1.7,.2],q=upperToLocal(probe,{offset:[0,-.4,-.02],lean:.4}),back=localToUpper(q,{offset:[0,-.4,-.02],lean:.4});
assert.ok(dist(probe,back)<1e-9);
// Lower-body landmarks are listed consistently.
assert.ok(LOWER_LANDMARKS.every(l=>landmark(sit,l,1).space==='local'));
// Determinism: identical input → identical output.
assert.deepEqual(resolvePosture('squat','stand',.37),resolvePosture('squat','stand',.37));

// Schema: articulated posture needs cartoon3d; unknown values are rejected.
assert.ok(entityProps.character.safeParse({visualStyle:'cartoon3d',posture:'sitCrossLegs',postureFrom:'stand',bodyTouch:'thigh',expression:'confused'}).success);
assert.equal(entityProps.character.safeParse({posture:'sit'}).success,false);
assert.equal(entityProps.character.safeParse({visualStyle:'cartoon3d',posture:'lotus'}).success,false);
assert.equal(entityProps.character.safeParse({visualStyle:'cartoon3d',posture:'sit',postureDuration:10}).success,false);
console.log('body-posture smoke OK');
