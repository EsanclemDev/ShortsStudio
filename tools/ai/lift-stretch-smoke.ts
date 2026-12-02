import assert from 'node:assert/strict';
import {calfWall,cartoonRig,effectivePosture} from '../../src/engine/characters/CartoonCharacter3D';
import {CALF_WALL_Z,SHIN,STRETCH_POSTURES,THIGH,upperToLocal,type BodyPose} from '../../src/engine/characters/BodyPosture';
import {LIFT_EXERCISES,PLATE_RADIUS,BENCH,liftPose,repDepth} from '../../src/engine/characters/LiftExercise';
import {bodyLook} from '../../src/engine/characters/Appearance';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
type V=[number,number,number];
const dist=(a:V,b:V)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const angle=(a:V,b:V,c:V)=>{const u=[a[0]-b[0],a[1]-b[1],a[2]-b[2]],w=[c[0]-b[0],c[1]-b[1],c[2]-b[2]];return Math.acos(Math.max(-1,Math.min(1,(u[0]*w[0]+u[1]*w[1]+u[2]*w[2])/(Math.hypot(...u)*Math.hypot(...w)))))*180/Math.PI;};
const clock=(s:number)=>({t:s,ts:s,sceneT:s});
type Rig=ReturnType<typeof cartoonRig>;
/** Shared biomechanical invariants: bone lengths, nothing under the floor, elbows/knees inside their range, reachable hands. */
function checkBody(name:string,r:Rig,{lifted=[] as number[]}={}){
 const pose=r.pose as BodyPose;
 pose.legs.forEach((l,i)=>{
  assert.ok(Math.abs(dist(l.hip,l.knee)-THIGH)<.01&&Math.abs(dist(l.knee,l.ankle)-SHIN)<.01,`${name}: leg ${i} length`);
  assert.ok(l.knee[1]>=.12&&l.ankle[1]>=.12&&l.toe[1]>=.05,`${name}: leg ${i} below ground`);
  const knee=angle(l.hip,l.knee,l.ankle);
  assert.ok(knee>=25&&knee<=180.5,`${name}: knee angle ${knee.toFixed(0)}`);
  if(!lifted.includes(i)&&pose.offset[1]>-.6)assert.ok(l.ankle[1]<=.40,`${name}: support foot ${i} off the floor (${l.ankle[1].toFixed(2)})`);
 });
 r.arms.forEach((a,i)=>{
  assert.ok(!a.clamped,`${name}: hand ${i} cannot reach its target`);
  assert.ok(Math.abs(dist(a.shoulder,a.elbow)-.46)<.01&&Math.abs(dist(a.elbow,a.hand)-.43)<.01,`${name}: arm ${i} length`);
  const elbow=angle(a.shoulder,a.elbow,a.hand);assert.ok(elbow>=30,`${name}: elbow hyperflexed ${elbow.toFixed(0)}`);
 });
 assert.ok(Math.abs(r.upper.lean)<=1.5,`${name}: trunk lean`);
}
const handLocal=(r:Rig,i:number)=>upperToLocal(r.arms[i].hand as V,r.upper);

// A. Static stretches: held at t=0 (settled), mid and end; contacts on the body/support and breathing sway.
for(const posture of STRETCH_POSTURES){
 const leans:number[]=[];
 for(const s of [0,2,4.5]){
  const r=cartoonRig({posture},clock(s));
  checkBody(`${posture}@${s}`,r,{lifted:posture==='quadStretch'?[1]:[]});
  leans.push(r.upper.lean);
  const [L,R]=r.pose.legs,hl=handLocal(r,0),hr=handLocal(r,1);
  if(posture==='hamstringStretch'){assert.ok(R.ankle[2]>L.ankle[2]+.4&&R.toe[1]>R.ankle[1],'hamstring: front heel forward, toes up');assert.ok(angle(R.hip,R.knee,R.ankle)>=160,'hamstring: front knee almost straight');assert.ok(dist(hr,R.knee)<.35,'hamstring: hand on front leg');}
  if(posture==='seatedForwardFold'){assert.ok(r.pose.legs.every(l=>l.ankle[1]<.3&&Math.abs(l.knee[1]-l.ankle[1])<.05),'fold: legs extended on the floor');assert.ok(dist(hr,R.ankle)<.45,'fold: hands toward the feet');}
  if(posture==='quadStretch'){assert.ok(R.ankle[1]>.9&&R.ankle[2]<r.pose.offset[2],'quad: heel up behind the glute');assert.ok(dist(hr,R.ankle)<.16,'quad: hand holds the ankle');assert.ok(Math.abs(L.ankle[1]-.28)<.06,'quad: support foot on the floor');}
  if(posture==='calfStretch'){assert.ok(L.ankle[2]<R.ankle[2]-.6&&angle(L.hip,L.knee,L.ankle)>=165,'calf: back leg straight behind');assert.ok(Math.abs(hl[2]-(CALF_WALL_Z-.13))<.03&&Math.abs(hr[2]-(CALF_WALL_Z-.13))<.03,'calf: palms on the wall');}
  if(posture==='hipFlexorStretch'){assert.ok(L.knee[1]<.16,'hip flexor: back knee on the floor');assert.ok(Math.abs(R.ankle[1]-.33)<.03&&R.ankle[2]>.5,'hip flexor: front foot flat ahead');}
 }
 assert.ok(Math.max(...leans)-Math.min(...leans)>.01,`${posture}: held stretch must breathe (not static)`);
}
// Transitions stand → stretch are continuous: hands never jump between consecutive frames (30 fps).
for(const posture of STRETCH_POSTURES){
 let prev:V[]|undefined;
 for(let f=0;f<=60;f++){const r=cartoonRig({posture,postureFrom:'stand',postureDuration:1.2},clock(f/30));
  const h=[handLocal(r,0),handLocal(r,1)];
  if(prev)h.forEach((p,i)=>assert.ok(dist(p,prev![i])<.2,`${posture}: hand ${i} jumps at frame ${f}`));
  prev=h;
  if(f===0||f===30||f===60)checkBody(`stand→${posture}@${f}`,r,{lifted:posture==='quadStretch'?[1]:[]});
 }
}
// postureCycle with calfStretch (antes la espaldera sólo miraba posture/postureFrom y faltaba en todo el ciclo): the wall bars
// are there in every frame, fixed, and the palms reach them at the stretch end; same rule (effectivePosture) as the rig.
{const old=(p:{posture?:string,postureFrom?:string,postureCycle?:unknown,seat?:boolean})=>(p.seat??true)&&((p.posture??'stand')==='calfStretch'||p.postureFrom==='calfStretch');
 for(const [from,to] of [['stand','calfStretch'],['calfStretch','stand']] as const){const q={postureCycle:{from,to,period:2}};let oldN=0,newN=0,palmN=0;
  for(let f=0;f<=120;f+=2){const s=f/30,r=cartoonRig(q,clock(s)),w=calfWall(q),k=to==='calfStretch'?r.settle:1-r.settle;
   if(old(q))oldN++;if(w)newN++;
   assert.deepEqual(w,[0,0,CALF_WALL_Z+.05],`ciclo ${from}↔${to} t=${s.toFixed(2)}: espaldera presente y fija`);
   assert.deepEqual(effectivePosture(q),{posture:to,postureFrom:from},'ciclo: postura efectiva');
   if(k>=.98){palmN++;[0,1].forEach(i=>assert.ok(Math.abs(handLocal(r,i)[2]-(CALF_WALL_Z-.13))<.03,`ciclo ${from}↔${to} t=${s.toFixed(2)}: palma ${i} en la espaldera`));}
   if(f%30===0)checkBody(`ciclo ${from}↔${to}@${s}`,r);}
  assert.ok(palmN>0,`ciclo ${from}↔${to}: llega al estiramiento`);
  assert.ok(oldN===0&&newN===61,`ciclo ${from}↔${to}: espaldera antes ${oldN}/61, ahora ${newN}/61`);}
 assert.equal(calfWall({postureCycle:{from:'stand',to:'calfStretch',period:2},seat:false}),undefined,'seat:false: la escena trae su apoyo');
 assert.equal(calfWall({postureCycle:{from:'stand',to:'squat',period:2},posture:'calfStretch'}),undefined,'el ciclo manda sobre posture');
 // Without postureCycle nothing changes: same answer as the old rule.
 for(const posture of [undefined,'stand','calfStretch','squat'] as const)for(const postureFrom of [undefined,'stand','calfStretch'] as const)for(const seat of [undefined,true,false]){
  const p={posture,postureFrom,seat};assert.equal(!!calfWall(p),old(p),`sin ciclo: igual que antes (${JSON.stringify(p)})`);
  assert.deepEqual(effectivePosture(p),{posture:posture??'stand',postureFrom},'sin ciclo: posture/postureFrom tal cual');}}

// B. Barbell lifts: hands IK-locked to the bar, bar level, plates above floor/bench, feet planted, reps cycle.
for(const exercise of LIFT_EXERCISES){
 const workout={reps:3,period:2,fail:false,exercise};
 const depths:number[]=[];
 for(const s of [0,.5,1,1.5,2,5]){
  const r=cartoonRig({workout},clock(s));
  assert.ok(r.lift,`${exercise}: lift frame`);
  checkBody(`${exercise}@${s}`,r);
  const a=handLocal(r,0),b=handLocal(r,1),bar:V=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
  // Grip targets are reached exactly (≤ 0.03 tolerance): the bar follows the hands.
  r.arms.forEach((arm,i)=>assert.ok(dist(arm.hand as V,r.lift!.hands[i] as V)<.03,`${exercise}: hand ${i} off the bar`));
  assert.ok(Math.abs(a[1]-b[1])<.03&&Math.abs(a[2]-b[2])<.03,`${exercise}: bar not level`);
  assert.ok(bar[1]>=PLATE_RADIUS-.01,`${exercise}: plates through the floor`);
  if(exercise!=='benchPress')r.pose.legs.forEach(l=>assert.ok(l.ankle[1]<=.36&&Math.abs(l.ankle[0])<.5,`${exercise}: feet planted`));
  else{r.pose.legs.forEach(l=>assert.ok(Math.abs(l.ankle[1]-.33)<.03,'bench: feet on the floor'));assert.ok(bar[1]>BENCH.top+.6,'bench: bar above the chest');}
  if(exercise==='overheadPress')assert.ok(bar[2]>=.45,'press: bar path stays in front of the face');
  depths.push(r.lift!.depth);
 }
 assert.ok(Math.max(...depths)-Math.min(...depths)>.8,`${exercise}: full range of motion`);
}
// Exercise end ranges are biomechanically meaningful.
{const sq=liftPose('squat',1).pose;assert.ok(sq.legs[0].hip[1]<.75,'squat bottom: hips low');
 const dl=liftPose('deadlift',0);assert.ok(dl.pose.lean>.9,'deadlift start: hip hinge');
 assert.ok(liftPose('deadlift',1).pose.lean<.05,'deadlift lockout: tall');}
// struggle: slower concentric phase + deterministic tremor.
{const w={reps:2,period:2,fail:false,exercise:'squat' as const};
 const a=repDepth('squat',1.4,{...w,struggle:true}),b=repDepth('squat',1.4,w),c=repDepth('squat',1.4,{...w,struggle:true});
 assert.ok(a.tremor>0&&b.tremor===0,'struggle adds tremor');const ascent=(cfg:typeof w&{struggle?:boolean})=>{let n=0,peak=false;for(let i=0;i<200;i++){const d=repDepth('squat',i/100,cfg).depth;if(d>.97)peak=true;else if(peak&&d>.05)n++;}return n;};
 assert.ok(ascent({...w,struggle:true})>ascent(w)*1.2,'struggle slows the ascent');assert.deepEqual(a,c,'struggle is deterministic');
 const r=cartoonRig({workout:{...w,struggle:true}},clock(1.4));checkBody('squat struggle',r);}

// C. Appearance.
{const y=bodyLook(),ad=bodyLook({age:'adult',build:'stocky',facialHair:'beard',outfitColor:'#2a6f97'}),sr=bodyLook({age:'senior',build:'slim'});
 assert.ok(ad.head<y.head&&ad.recession>0&&ad.torso[0]>1&&ad.shirt==='#2a6f97'&&ad.legs!=='#334b79'&&ad.pants,'adult look');
 assert.ok(sr.head<=ad.head&&sr.recession>ad.recession&&sr.torso[0]<1&&sr.hairColor!==y.hairColor,'senior look');}

// Schema: new props parse, lifts require cartoon3d.
const ok=(p:unknown)=>entityProps.character.safeParse(p).success;
assert.ok(ok({visualStyle:'cartoon3d',posture:'quadStretch',postureFrom:'stand',postureDuration:1.2}));
assert.ok(ok({visualStyle:'cartoon3d',workout:{reps:5,period:2.4,exercise:'deadlift',struggle:true}}));
assert.ok(ok({visualStyle:'cartoon3d',appearance:{age:'adult',build:'stocky',facialHair:'mustache',legwear:'pants',outfitColor:'#334455'}}));
assert.ok(!ok({visualStyle:'cartoon3d',posture:'quadStretch',bodyTouch:'knee'}),'stretch owns the hands');
assert.ok(!ok({visualStyle:'cartoon3d',posture:'sit',workout:{reps:3,exercise:'squat'}}),'lift sets the pose');
assert.ok(!ok({workout:{reps:5,exercise:'benchPress'}}),'lift without cartoon3d must fail');
assert.ok(!ok({visualStyle:'cartoon3d',appearance:{age:'teen'}}));
assert.ok(entityProps.repCounter.safeParse({workout:{reps:5,exercise:'squat'}}).success,'repCounter shares the workout');
console.log('lift-stretch smoke ok');
