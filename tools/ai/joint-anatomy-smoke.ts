import assert from 'node:assert/strict';
import {POSTURES,resolvePosture} from '../../src/engine/characters/BodyPosture';
import {armTarget} from '../../src/engine/characters/ArticulatedPose';
import {LEG_R,MUSCLE_GROUPS,PELVIC_ORIGINS,UPPER_ARM_R,armsFor,bulge,muscleActivation,muscleFrames,muscleVisibility,onPelvis,revealOf,rigFor,type MuscleFrame} from '../../src/engine/anatomy/MuscleRig';
import {LIMB_R,cartoonRig,postureWeight,realisticBackGap,realisticLegs,realisticLieSupport} from '../../src/engine/characters/CartoonCharacter3D';
import {LIE_HEIGHT,PIVOT} from '../../src/engine/characters/BodyPosture';
import {REALISTIC_LEG_SCALE,bodyLook} from '../../src/engine/characters/Appearance';
import {PELVIS_DEPTH,PELVIS_PROFILE,TORSO_BASE} from '../../src/engine/characters/SculptedTorso';
import {compressionAt,fascicleAt,fascicleLayout,nerveRadiusAt,pulseIntensity,pulsesAt,type NerveConfig} from '../../src/engine/anatomy/PeripheralNerve';
import {fusiformRadius} from '../../src/engine/anatomy/RigMuscle3D';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
type V=[number,number,number];
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const len=(a:V)=>Math.hypot(...a);
/** Parameter along segment ab and distance to its axis. */
function onSegment(p:V,a:V,b:V){const ab=sub(b,a),t=dot(sub(p,a),ab)/dot(ab,ab);const q:V=[a[0]+ab[0]*t,a[1]+ab[1]*t,a[2]+ab[2]*t];return {t,d:len(sub(p,q))};}

// ---------- Schema contracts ----------
const character=(extra:Record<string,unknown>)=>entityProps.character.safeParse({visualStyle:'cartoon3d',...extra});
assert.ok(character({posture:'squat',postureFrom:'stand',muscles:[{group:'quadriceps',side:'both',intensity:.9,start:.5,end:3,pulse:true,reveal:'xray',color:'#ff0000'}]}).success);
assert.ok(character({muscles:MUSCLE_GROUPS.slice(0,8).map(group=>({group}))}).success,'every group is accepted');
assert.equal(character({muscles:MUSCLE_GROUPS.map(group=>({group}))}).success,false,'at most 8 muscle specs');
assert.equal(entityProps.character.safeParse({muscles:[{group:'biceps'}]}).success,false,'muscles require cartoon3d');
assert.equal(character({muscles:[{group:'quads'}]}).success,false,'unknown group');
assert.equal(character({muscles:[{group:'biceps',start:2,end:1}]}).success,false,'end after start');
assert.equal(character({muscles:[{group:'biceps',glow:true}]}).success,false,'strict muscle spec');
const nerve:NerveConfig={view:'oblique',fascicles:7,tissue:'mixed',compression:{at:.5,amount:.8,kind:'disc',start:.3,ramp:1},signal:{direction:'distal',count:3,speed:2.6}};
assert.ok(entityProps.anatomy.safeParse({type:'peripheralNerve',position:[0,1.6,0],nerve}).success);
assert.ok(entityProps.anatomy.safeParse({type:'peripheralNerve'}).success,'nerve parameters are optional');
assert.equal(entityProps.anatomy.safeParse({type:'heart',nerve}).success,false,'nerve requires peripheralNerve');
assert.equal(entityProps.anatomy.safeParse({type:'peripheralNerve',nerve:{compression:{kind:'tumor'}}}).success,false,'closed compressor list');
assert.equal(entityProps.anatomy.safeParse({type:'peripheralNerve',nerve:{fascicles:40}}).success,false,'fascicle budget');
// Backward compatibility: characters and organs without the new props parse unchanged.
assert.deepEqual(entityProps.character.parse({visualStyle:'cartoon3d',action:'idle'}),{visualStyle:'cartoon3d',action:'idle'});
assert.deepEqual(entityProps.anatomy.parse({type:'heart'}),{type:'heart'});

// ---------- Muscles follow the posed rig ----------
const check=(f:MuscleFrame,a:V,b:V,r:number,label:string)=>{
 for(const p of [f.origin,f.insertion]){const {t,d}=onSegment(p,a,b);
  assert.ok(t>-.12&&t<1.12,`${label}: anchor outside its segment (t=${t.toFixed(2)})`);
  assert.ok(d>r*.2&&d<r*1.25,`${label}: anchor not on the limb surface (d=${d.toFixed(3)})`);}
 assert.ok(Math.abs(len(f.normal)-1)<1e-6,`${label}: unit normal`);
 const axis=sub(f.insertion,f.origin);assert.ok(Math.abs(dot(f.normal,axis))/len(axis)<.35,`${label}: normal roughly perpendicular`);
};
const poses=[...POSTURES.map(p=>({name:p,pose:resolvePosture(p)})),{name:'stand→squat 50%',pose:resolvePosture('squat','stand',.5)},{name:'sit→sitCrossLegs 50%',pose:resolvePosture('sitCrossLegs','sit',.5)}];
for(const {name,pose} of poses){
 const rig=rigFor(pose);
 for(const [i,sign] of [[0,-1],[1,1]] as const){const leg=pose.legs[i];
  for(const g of ['quadriceps','hamstrings','adductors'] as const){const [f]=muscleFrames(rig,{group:g,side:sign<0?'left':'right'});assert.equal(f.sign,sign);check(f,leg.hip,leg.knee,LEG_R,`${name} ${g} ${sign}`);}
  for(const g of ['calves','tibialis'] as const){const [f]=muscleFrames(rig,{group:g,side:sign<0?'left':'right'});check(f,leg.knee,leg.ankle,LEG_R,`${name} ${g} ${sign}`);}
 }
}
// Quadriceps sit on the side away from the folded shin; hamstrings on the opposite side.
{const pose=resolvePosture('squat'),rig=rigFor(pose),leg=pose.legs[1];
 const [q]=muscleFrames(rig,{group:'quadriceps',side:'right'}),[h]=muscleFrames(rig,{group:'hamstrings',side:'right'});
 const towardShin=sub(leg.ankle,leg.knee);assert.ok(dot(q.normal,towardShin)<0,'quadriceps faces away from the shin');assert.ok(dot(h.normal,towardShin)>0,'hamstrings face the shin');
 // Squatting stretches the quadriceps (knee flexion) relative to standing.
 const [qs]=muscleFrames(rigFor(resolvePosture('stand')),{group:'quadriceps',side:'right'});
 assert.ok(Math.abs(qs.ratio-1)<1e-9,'neutral ratio is 1');assert.ok(q.ratio>1.05,'squat stretches quadriceps');assert.ok(q.load>.6,'deep knee flexion loads the quadriceps');assert.ok(qs.load<.1);}
// Biceps follow the forearm in a curl: flexed elbow → shorter, thicker biceps on the upper arm surface.
{const pose=resolvePosture('stand');const at=(t:number)=>rigFor(pose,'bicepsCurl',t);
 const ext=muscleFrames(at(0),{group:'biceps',side:'right'})[0],flex=muscleFrames(at(Math.PI/3),{group:'biceps',side:'right'})[0];
 assert.ok(flex.ratio<ext.ratio-.05,`biceps shortens with elbow flexion (${ext.ratio.toFixed(2)}→${flex.ratio.toFixed(2)})`);
 assert.ok(bulge(flex.ratio)>bulge(ext.ratio),'shortened biceps bulges');
 const arm=at(Math.PI/3).arms[1];check(flex,arm.shoulder,arm.elbow,UPPER_ARM_R,'curl biceps');
 const [tri]=muscleFrames(at(Math.PI/3),{group:'triceps',side:'right'});assert.ok(dot(tri.normal,flex.normal)<0,'triceps opposite biceps');}
// Both sides, multipart groups, region and reveal defaults.
{const rig=rigFor(resolvePosture('stand'));
 assert.equal(muscleFrames(rig,{group:'glutes'}).length,2);assert.equal(muscleFrames(rig,{group:'abdominals',side:'left'}).length,3);
 assert.equal(revealOf({group:'biceps'}),'xray');assert.equal(revealOf({group:'quadriceps'}),'surface');assert.equal(revealOf({group:'biceps',reveal:'surface'}),'surface');
 for(const g of MUSCLE_GROUPS)for(const f of muscleFrames(rig,{group:g}))assert.ok([...f.origin,...f.insertion,...f.normal,f.ratio,f.load].every(Number.isFinite),`${g}: finite frame`);}
// Arms given explicitly match rigFor (same solver as the character).
assert.deepEqual(armsFor([armTarget('idle',-1,0,false),armTarget('idle',1,0,true)]),rigFor(resolvePosture('stand')).arms);
// Determinism: same rig → identical frames.
assert.deepEqual(muscleFrames(rigFor(resolvePosture('sitCrossLegs','stand',.4),'bicepsCurl',1.3),{group:'quadriceps'}),muscleFrames(rigFor(resolvePosture('sitCrossLegs','stand',.4),'bicepsCurl',1.3),{group:'quadriceps'}));
// Fusiform profile: thin tendons, belly at the requested position.
assert.ok(fusiformRadius(.02,.5,.1)<.25&&Math.abs(fusiformRadius(.5,.5,.1)-1)<1e-9&&fusiformRadius(.3,.5,.1)<1);

// ---------- Activation timing (scene clock) ----------
const spec={group:'quadriceps' as const,intensity:1,start:1,end:3};
assert.equal(muscleActivation(spec,.5,1),0);assert.equal(muscleActivation(spec,3.5,1),0);assert.equal(muscleVisibility(spec,.9),0);
assert.ok(muscleActivation(spec,2,1)>.95&&muscleActivation(spec,2,0)<muscleActivation(spec,2,1),'load brightens');
assert.ok(muscleActivation({...spec,pulse:true},2.2,1)!==muscleActivation({...spec,pulse:true},2.4,1),'pulse varies');
assert.equal(muscleActivation({},0,0),0,'fades in from the start');assert.ok(muscleVisibility({},.31)===1);

// ---------- Peripheral nerve ----------
assert.equal(compressionAt(nerve,0),0);assert.ok(Math.abs(compressionAt(nerve,5)-.8)<1e-9);
assert.ok(compressionAt(nerve,.8)>0&&compressionAt(nerve,.8)<.8,'compression ramps');
assert.equal(compressionAt({...nerve,compression:{...nerve.compression,end:2,ramp:.5}},3),0,'compression releases');
const R0=nerveRadiusAt(nerve,.5,0),Rc=nerveRadiusAt(nerve,.5,.8);
assert.ok(Rc<R0*.6,`nerve narrows under the compressor (${R0}→${Rc})`);
assert.ok(Math.abs(nerveRadiusAt(nerve,.02,.8)-R0)<R0*.02,'far segments keep their calibre');
for(const n of [1,3,4,7,12]){const lay=fascicleLayout(n);assert.equal(lay.length,n);
 for(const f of lay)assert.ok(Math.hypot(f.y,f.z)+f.r<=1+1e-9,`fascicle ${n} inside the epineurium`);
 for(let i=0;i<lay.length;i++)for(let j=i+1;j<lay.length;j++)assert.ok(Math.hypot(lay[i].y-lay[j].y,lay[i].z-lay[j].z)>=lay[i].r+lay[j].r-1e-9,`fascicles ${n} do not overlap`);}
// Fascicles stay inside the compressed nerve.
for(const f of fascicleLayout(7)){const q=fascicleAt(nerve,f,.5,.8);assert.ok(Math.abs(q.y)+q.r<=Rc+1e-9,'fascicle squeezed with the nerve');}
// Impulses: full before the compression, attenuated inside and past it, in the travel direction.
assert.ok(pulseIntensity(nerve,.2,.8)>.99);assert.ok(pulseIntensity(nerve,.5,.8)<.6);assert.ok(pulseIntensity(nerve,.85,.8)<.35,'conduction block distal to the compression');
assert.equal(pulseIntensity(nerve,.85,0),1,'no compression → no attenuation');
const proximal:NerveConfig={...nerve,signal:{...nerve.signal,direction:'proximal'}};
assert.ok(pulseIntensity(proximal,.15,.8)<.35&&pulseIntensity(proximal,.85,.8)>.99,'proximal travel is attenuated on the proximal side');
const p1=pulsesAt(nerve,1.4),p2=pulsesAt(nerve,1.5);
assert.ok(p1.length>0&&p1.every(p=>p.u>=0&&p.u<=1),'pulses on the nerve');assert.deepEqual(pulsesAt(nerve,1.4),p1,'deterministic pulses');
assert.notDeepEqual(p1,p2,'pulses travel');assert.ok(p2[0].u>p1[0].u||p2.length!==p1.length,'distal travel');
assert.equal(pulsesAt({...nerve,signal:{...nerve.signal,start:2}},1).length,0,'signal starts on time');
// Late-time average: distal pulses are dimmer than proximal ones once compressed.
{const late=Array.from({length:40},(_,i)=>pulsesAt(nerve,4+i*.05,i%3)).flat();const before=late.filter(p=>p.u<.35),after=late.filter(p=>p.u>.7);
 const avg=(x:typeof late)=>x.reduce((s,p)=>s+p.intensity,0)/x.length;assert.ok(before.length&&after.length&&avg(after)<avg(before)*.4,'pulses fade past the compression');}
// Realistic rigid pelvis: pelvic anchors (glute origin, normal) ride the pelvis frame (lean/yaw/rise about PIVOT+offset);
// the femoral insertion stays on the thigh; without a pelvis frame (cartoon) nothing changes.
{const near=(a:V,b:V,e=1e-9)=>len(sub(a,b))<e;
 const rest=(r:ReturnType<typeof cartoonRig>,p:V):V=>{const f=r.pelvis,o=r.pose.offset;let d:V=[p[0]-PIVOT[0]-o[0],p[1]-PIVOT[1]-o[1]-f.rise,p[2]-PIVOT[2]-o[2]];
  d=[d[0],d[1]*Math.cos(f.lean)+d[2]*Math.sin(f.lean),-d[1]*Math.sin(f.lean)+d[2]*Math.cos(f.lean)];return [d[0]*Math.cos(f.yaw)-d[2]*Math.sin(f.yaw),d[1],d[0]*Math.sin(f.yaw)+d[2]*Math.cos(f.yaw)];};
 const stand=rigFor(resolvePosture('stand'));
 for(const [a,b] of muscleFrames(stand,{group:'glutes'}).map((f,i)=>[f,muscleFrames({...stand,pelvis:{lean:0,yaw:0,rise:0}},{group:'glutes'})[i]]))assert.ok(near(a.origin,b.origin,1e-12)&&near(a.normal,b.normal,1e-12),'neutral pelvis frame = no frame');
 const ref=muscleFrames(stand,{group:'glutes'}).map(f=>sub(f.origin,[PIVOT[0],PIVOT[1],PIVOT[2]]));
 const at=(p:object,s:number)=>cartoonRig({...p,appearance:{realism:'realistic'}},{t:s,ts:s,sceneT:s});
 let worst=0;
 for(const [name,r] of [['lie',at({posture:'lie',postureFrom:'stand'},3)],['fold',at({posture:'seatedForwardFold',postureFrom:'stand'},3)],['squat',at({posture:'squat',postureFrom:'stand'},3)],['sit',at({posture:'sit',postureFrom:'stand',lieHeight:.5},3)],['walk',at({posture:'stand',locomotion:{gait:'walk'}},1.3)],['run',at({posture:'stand',locomotion:{gait:'run'}},.9)]] as const){
  const plain:any={pose:r.pose,arms:[r.arms[0],r.arms[1]]},withP={...plain,pelvis:r.pelvis};
  muscleFrames(withP,{group:'glutes'}).forEach((f,i)=>{const old=muscleFrames(plain,{group:'glutes'})[i];
   assert.ok(near(rest(r,f.origin),ref[i]),`${name}: glute origin fixed in the pelvis frame`);
   assert.ok(near(f.normal,onPelvis(withP,old.normal,true))&&near(f.insertion,old.insertion),`${name}: normal rotated, femoral insertion unchanged`);
   worst=Math.max(worst,len(sub(f.origin,old.origin)));});}
 assert.ok(worst>.2,`the pose-frame glute was off the tilted pelvis (max ${worst.toFixed(3)})`);}
// Realistic pelvis: rectus femoris (AIIS), hamstrings (ischial tuberosity) and adductors (pubis) are born on the tilted pelvis and keep their
// insertions; in every posture their axis stays within the body (pelvis shell ∪ both thighs, as drawn) instead of crossing the skin or floating.
{const look=bodyLook({realism:'realistic'}),LR=LIMB_R*look.limb,W=.49*look.torso[0]*look.chest,D=.27*look.torso[1]*.8*PELVIS_DEPTH,P=PELVIS_PROFILE;
 // shortcut: mirrors CartoonCharacter3D's realistic leg pass (cartoonRig → realisticLegs); update both if that call changes.
 const drawn=(p:any,s:number)=>{const r=cartoonRig({...p,appearance:{realism:'realistic'}},{t:s,ts:s,sceneT:s}),bed=p.posture==='lie'?realisticLieSupport(look,REALISTIC_LEG_SCALE,LIE_HEIGHT):undefined;
  const supportK=postureWeight(x=>x==='lie',p.posture,p.postureFrom,r.settle);
  const {pose}=realisticLegs(r.pose,REALISTIC_LEG_SCALE,r.groundK,supportK,LR*look.thigh*.78,bed?bed.gap:realisticBackGap(bodyLook({}).torso[1],look.torso[1]),bed?LIE_HEIGHT:undefined);
  return {pose,arms:[r.arms[0],r.arms[1]],pelvis:r.pelvis} as any;};
 const toRest=(r:any,p:V):V=>{const f=r.pelvis,o=r.pose.offset;let d:V=[p[0]-PIVOT[0]-o[0],p[1]-PIVOT[1]-o[1]-f.rise,p[2]-PIVOT[2]-o[2]];
  d=[d[0],d[1]*Math.cos(f.lean)+d[2]*Math.sin(f.lean),-d[1]*Math.sin(f.lean)+d[2]*Math.cos(f.lean)];return [d[0]*Math.cos(f.yaw)-d[2]*Math.sin(f.yaw),d[1],d[0]*Math.sin(f.yaw)+d[2]*Math.cos(f.yaw)];};
 const shellOut=(q:V)=>{const y=q[1]-(TORSO_BASE-PIVOT[1]);if(y<P[0][1]||y>P[P.length-1][1])return Math.min(Math.abs(y-P[0][1]),Math.abs(y-P[P.length-1][1]));
  const i=Math.max(1,P.findIndex(v=>v[1]>=y)),k=(y-P[i-1][1])/(P[i][1]-P[i-1][1]),r=P[i-1][0]+(P[i][0]-P[i-1][0])*k;return (Math.hypot(q[0]/(r*W),q[2]/(r*D))-1)*r*D;};
 const thighOut=(p:V,leg:{hip:V,knee:V})=>{const A:V=[leg.hip[0],leg.hip[1]-.05+LR,leg.hip[2]],ab=sub(leg.knee,A),t=Math.max(0,Math.min(1,dot(sub(p,A),ab)/dot(ab,ab)));
  return len(sub(p,[A[0]+ab[0]*t,A[1]+ab[1]*t,A[2]+ab[2]*t]))-LR*look.thigh*(1.15-.37*t);};
 const origin={quadriceps:'aiis',hamstrings:'ischium',adductors:'pubis'} as const;let worst=0;
 for(const [name,p,s] of [['stand',{posture:'stand'},2],['sit',{posture:'sit',postureFrom:'stand'},3],['sitCrossLegs',{posture:'sitCrossLegs',postureFrom:'stand'},3],['lie',{posture:'lie',postureFrom:'stand'},3],['squat',{posture:'squat',postureFrom:'stand'},3],['hinge',{posture:'hinge',postureFrom:'stand'},3],['fold',{posture:'seatedForwardFold',postureFrom:'stand'},3],['hamstringStretch',{posture:'hamstringStretch',postureFrom:'stand'},3],['kneel',{posture:'kneel',postureFrom:'stand'},3],['walk',{posture:'stand',locomotion:{gait:'walk'}},1.3],['run',{posture:'stand',locomotion:{gait:'run'}},.9],['run 2',{posture:'stand',locomotion:{gait:'run'}},1.15]] as const){
  const r=drawn(p,s);
  for(const g of ['quadriceps','hamstrings','adductors'] as const)for(const reveal of ['surface','xray'] as const){
   const fs=muscleFrames(r,{group:g,reveal}),plain=muscleFrames({pose:r.pose,arms:r.arms},{group:g,reveal});
   assert.equal(fs.length,g==='quadriceps'?4:2,`${name} ${g}: realistic quadriceps = vasti + rectus femoris`);
   for(const f of fs){const L=PELVIC_ORIGINS[origin[g]],same=plain.find(q=>q.sign===f.sign)!;
    if(g!=='quadriceps'||f.part===1)assert.ok(len(sub(toRest(r,f.origin),[f.sign*L[0],L[1],L[2]]))<1e-9,`${name} ${g} ${f.sign}: origin fixed on its pelvic landmark`);
    if(g!=='quadriceps'||f.part===0)assert.ok(len(sub(f.insertion,same.insertion))<1e-12,`${name} ${g}: insertion unchanged`);
    for(let k=0;k<=20;k++){const q:V=[0,1,2].map(j=>f.origin[j]+(f.insertion[j]-f.origin[j])*k/20) as V;
     const out=Math.min(thighOut(q,r.pose.legs[0]),thighOut(q,r.pose.legs[1]),shellOut(toRest(r,q)));worst=Math.max(worst,out);
     // Surface muscles sit on the skin by design (axis ≈.03 out, belly bulging); the crossed-leg groin chord of the adductors is the worst case (≈.054).
     assert.ok(out<.06,`${name} ${g}/${reveal} ${f.sign}: axis leaves the body by ${out.toFixed(3)} at ${k/20}`);}}}}
 // Anatomical sides in the pelvis frame: AIIS above and in front of the hip joint, ischium below and behind, pubis medial to it.
 const A=PELVIC_ORIGINS,hipX=resolvePosture('stand').legs[1].hip[0];
 assert.ok(A.aiis[1]>0&&A.aiis[2]>0&&A.ischium[1]<0&&A.ischium[2]<0&&A.pubis[0]<hipX&&A.pubis[0]<A.ischium[0]&&A.aiis[0]<hipX,'pelvic origins on the right side of the hip joint');
 // Neutral realistic pelvis: ratio 1; in a seated hip flexion the rectus femoris slackens versus the vasti while the hamstrings stretch.
 const stand={...rigFor(resolvePosture('stand')),pelvis:{lean:0,yaw:0,rise:0}};
 for(const g of ['quadriceps','hamstrings','adductors'] as const)for(const f of muscleFrames(stand,{group:g}))assert.ok(Math.abs(f.ratio-1)<1e-9,`${g}: neutral ratio 1`);
 const sit=drawn({posture:'sit',postureFrom:'stand'},3),[vasti,rf]=muscleFrames(sit,{group:'quadriceps',side:'right'}),[ham]=muscleFrames(sit,{group:'hamstrings',side:'right'});
 assert.ok(rf.ratio<vasti.ratio&&ham.ratio>1,'hip flexion: rectus femoris slackens versus vasti, hamstrings stretch');
 console.log(`  thigh muscles on the realistic pelvis: max axis excess ${worst.toFixed(3)}`);}
console.log('joint-anatomy smoke OK');
