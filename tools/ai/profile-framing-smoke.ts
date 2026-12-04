import assert from 'node:assert/strict';
import {profileCamera,profileLead,FACE_FRONT} from '../../src/engine/camera/ProfileFraming';
import {cameraAt,continuousCamera,characterSpan,continuousEntities} from '../../src/engine/director/timeline/Continuity';
import {resolveFrame} from '../../src/engine/director/timeline/TimelineEngine';
import {cartoonRig,characterClock} from '../../src/engine/characters/CartoonCharacter3D';
import {bodyLook,type AppearanceInput} from '../../src/engine/characters/Appearance';
import {sampleTrack} from '../../src/engine/director/timeline/KeyframeEngine';
/** Profile face closeups get looking room: the face (front of the head, where nose and mouth are) moves from the frame edge toward the centre. */
type V=[number,number,number];
const realistic={realism:'realistic' as const,age:'adult' as const},cartoon={realism:'cartoon' as const,age:'adult' as const};
const scene=(facing:number,position:V,lookAt:V,extra:any={},appearance:AppearanceInput=realistic):any=>({id:'s',start:0,end:2.5,camera:{mode:'static',position,lookAt},
 entities:[{id:'p',type:'character',start:0,props:{visualStyle:'cartoon3d',action:'laugh',facing,size:3.4,position:[0,0,0],appearance},tracks:[],...extra}]});
// Horizontal screen position (−1 left … 1 right, 9:16, vertical FOV 40°) of the face front of the actor at the origin.
const faceX=(c:{position:V;lookAt:V},facing:number,a:AppearanceInput=realistic)=>{
 const r=FACE_FRONT[a.realism==='realistic'?'realistic':'cartoon']*bodyLook(a).head,face:V=[Math.sin(facing)*r,c.lookAt[1],Math.cos(facing)*r];
 const fw=[c.lookAt[0]-c.position[0],0,c.lookAt[2]-c.position[2]],n=Math.hypot(fw[0],fw[2]),right=[-fw[2]/n,fw[0]/n],d=[face[0]-c.position[0],face[2]-c.position[2]];
 const x=d[0]*right[0]+d[1]*right[1],z=(d[0]*fw[0]+d[1]*fw[2])/n;return x/z/(Math.tan(20*Math.PI/180)*9/16);
};
const cases:[number,V,V,AppearanceInput][]=[[1.2,[0,2.45,1.45],[0,2.42,0],realistic],[-1.4,[.2,2.2,1.2],[0,2.45,0],realistic],[1.2,[0,2.15,1.3],[0,2.42,0],realistic],
 [1.2,[0,2.55,1.9],[0,2.52,0],cartoon],[-1.3,[0,2.55,1.9],[0,2.52,0],cartoon]];
for(const [f,pos,look,a] of cases){
 const s=scene(f,pos,look,{},a),before=faceX({position:pos,lookAt:look},f,a),after=faceX(cameraAt(s,0)!,f,a);
 assert.ok(Math.abs(after)<Math.abs(before)-.25,`${a.realism} facing ${f}: face ${before.toFixed(2)} → ${after.toFixed(2)} must move toward the centre`);
 assert.ok(Math.abs(after)<.55,`${a.realism} facing ${f}: face must sit inside the central band (${after.toFixed(2)})`);
 const c=profileCamera(s)!;   // truck only: same distance and angle
 assert.deepEqual(c.position!.map((v,i)=>+(v-c.lookAt![i]).toFixed(9)),pos.map((v,i)=>+(v-look[i]).toFixed(9)));
 console.log(`${a.realism} facing ${f}: face x ${before.toFixed(2)} → ${after.toFixed(2)}`);
}
const lead=(s:any,t=0)=>Math.hypot(...(profileLead(s,t)??[0,0,0]));
// Unchanged (numerically identical camera): frontal, 3/4 (|facing| ≤ π/4), wide shot.
for(const f of [0,.3,-.6,Math.PI/4,-Math.PI/4]){const s=scene(f,[0,2.45,1.45],[0,2.42,0]);assert.equal(profileLead(s),null);assert.equal(profileCamera(s),s.camera);}
assert.equal(profileLead(scene(1.2,[1,2.5,6],[0,2,0])),null);
// Animated facing that stays frontal/3/4 → the camera never moves.
const turnSmall=scene(0,[0,2.45,1.45],[0,2.42,0],{tracks:[{property:'facing',keyframes:[{time:0,value:-Math.PI/4},{time:2,value:Math.PI/4}]}]});
for(let i=0;i<=75;i++)assert.equal(profileCamera(turnSmall,i/30),turnSmall.camera);
// Animated facing frontal → profile: the lead follows the facing frame by frame, with no jump at the profile threshold.
const turn=scene(0,[0,2.45,1.45],[0,2.42,0],{tracks:[{property:'facing',keyframes:[{time:0,value:0},{time:2.4,value:1.3,easing:'easeInOut'}]}]});
const leads=Array.from({length:76},(_,i)=>lead(turn,i/30)),steps=leads.slice(1).map((v,i)=>Math.abs(v-leads[i])),full=lead(scene(1.3,[0,2.45,1.45],[0,2.42,0]));
assert.equal(leads[0],0);assert.ok(Math.abs(leads[75]-full)<.01*full,'ends on the static profile lead');
assert.ok(Math.max(...steps)<full/6,`max per-frame lead step ${Math.max(...steps).toFixed(4)} must stay well below the full lead ${full.toFixed(4)} (no pop)`);
for(let i=1;i<leads.length;i++)assert.ok(leads[i]>=leads[i-1]-1e-12,'monotonic while turning toward profile');
const video:any={fps:30,scenes:[turn]};let prev:V|undefined,maxCam=0;
for(let i=0;i<75;i++){const p=continuousCamera(video,turn,i)!.position as V;if(prev)maxCam=Math.max(maxCam,Math.hypot(p[0]-prev[0],p[2]-prev[2]));prev=p;}
assert.ok(maxCam<full/6,`camera per-frame travel ${maxCam.toFixed(4)}`);
console.log(`animated facing 0→1.3: lead 0 → ${leads[75].toFixed(3)}, max step/frame ${Math.max(...steps).toFixed(4)}, camera max travel/frame ${maxCam.toFixed(4)}`);
// Two actors: the lead applies to the closeup actor only when the partner is well behind; a nearby partner keeps the authored camera.
const two=(z:number)=>{const s=scene(1.2,[0,2.45,1.45],[0,2.42,0]);s.entities.push({...s.entities[0],id:'q',props:{...s.entities[0].props,position:[1.2,0,z]}});return s;};
assert.equal(profileLead(two(0)),null);
assert.ok(Math.abs(lead(two(-6))-lead(scene(1.2,[0,2.45,1.45],[0,2.42,0])))<1e-12);
// Moving camera or actor: eligibility is sampled per frame with a distance ramp (full ≤ 0.6·size, none ≥ 0.8·size) and eased over time.
const S=3.4,walkLead=(s:any)=>{const L=Array.from({length:76},(_,i)=>profileLead(s,i/30)??[0,0,0]),m=L.map(v=>Math.hypot(...v));return {m,step:Math.max(...L.slice(1).map((v,i)=>Math.hypot(v[0]-L[i][0],v[2]-L[i][2])))};};
const fullStatic=lead(scene(1.2,[0,2.45,.4*S],[0,2.42,0]));
const dolly=scene(1.2,[0,2.45,2*S],[0,2.42,0]);dolly.camera.tracks=[{property:'position',keyframes:[{time:0,value:[0,2.45,2*S]},{time:2.5,value:[0,2.45,.4*S],easing:'easeInOut'}]}];
const walker=scene(1.2,[0,2.45,1.45],[0,2.42,0],{tracks:[{property:'position',keyframes:[{time:0,value:[0,0,-3]},{time:2.5,value:[0,0,0]}]}]});
for(const [name,s] of [['dolly 2→0.4 size',dolly],['actor walks in',walker]] as const){
 const {m,step}=walkLead(s);
 assert.equal(m[0],0,`${name}: far away at the start, no lead`);assert.ok(Math.abs(m[75]-fullStatic)<.01*fullStatic,`${name}: ends on the static closeup lead`);
 assert.ok(step<=.01,`${name}: max lead step ${step.toFixed(4)} u/frame must be ≤ 0.01`);
 for(let i=1;i<m.length;i++)assert.ok(m[i]>=m[i-1]-1e-12,`${name}: monotonic while approaching`);
 console.log(`${name}: lead ${m[0].toFixed(3)} → ${m[75].toFixed(3)}, max step/frame ${step.toFixed(4)}`);
}
// Static ramp: partial between 0.6 and 0.8 sizes, none beyond.
const mid=lead(scene(1.2,[0,2.45,.7*S],[0,2.42,0]));assert.ok(mid>0&&mid<fullStatic,'partial lead inside the fade band');
assert.equal(profileLead(scene(1.2,[0,2.45,.8*S],[0,2.42,0])),null);
// Hard cut inside the camera track (step easing): the looking room cuts with the camera, never leaks across the cut.
const cut=scene(1.2,[0,2.45,2*S],[0,2.42,0]);cut.camera.tracks=[{property:'position',keyframes:[{time:0,value:[0,2.45,2*S]},{time:1.25,value:[0,2.45,.4*S],easing:'step'}]}];
{const m=Array.from({length:76},(_,i)=>lead(cut,i/30)),k=Math.round(1.25*30),leak=Math.max(...m.slice(0,k)),short=fullStatic-Math.min(...m.slice(k));
 console.log(`step cut at frame ${k}: lead before cut max ${leak.toFixed(4)}, shortfall after cut ${short.toFixed(4)}, jump at cut ${(m[k]-m[k-1]).toFixed(4)} (full ${fullStatic.toFixed(4)})`);
 assert.equal(leak,0,'wide shot before the cut keeps the authored camera');assert.ok(short<1e-9,'closeup after the cut opens on the full lead');}
// locomotion travel:'forward' moves the actor's root: a runner leaving a static closeup loses the looking room as it leaves.
const runner=scene(1.2,[0,2.45,1.45],[0,2.42,0],{props:{visualStyle:'cartoon3d',facing:1.2,size:3.4,position:[0,0,0],appearance:realistic,locomotion:{gait:'run',travel:'forward'}}});
{const {m,step}=walkLead(runner);console.log(`runner travel forward: lead ${m[0].toFixed(3)} → ${m[75].toFixed(3)}, max step/frame ${step.toFixed(4)}`);
 assert.ok(Math.abs(m[0]-lead(scene(1.2,[0,2.45,1.45],[0,2.42,0])))<.02,'starts on the closeup lead');assert.equal(m[75],0,'runner far from the camera: no lead');
 for(let i=1;i<m.length;i++)assert.ok(m[i]<=m[i-1]+1e-12,'monotonic while leaving');
 const inPlace=scene(1.2,[0,2.45,1.45],[0,2.42,0],{props:{...runner.entities[0].props,locomotion:{gait:'run'}}});assert.equal(lead(inPlace,2.4),lead(scene(1.2,[0,2.45,1.45],[0,2.42,0])),'treadmill keeps the lead');}
// The rig's clock starts at props.startFrame (characterClock): before it the runner has not travelled, so the lead is still the closeup lead.
{const late=scene(1.2,[0,2.45,1.45],[0,2.42,0],{props:{...runner.entities[0].props,startFrame:60}}),still=lead(scene(1.2,[0,2.45,1.45],[0,2.42,0])),at=(t:number)=>lead(late,t);
 console.log(`runner startFrame 60: lead at t=1.5 ${at(1.5).toFixed(4)}, t=2 ${at(2).toFixed(4)} (static ${still.toFixed(4)}), t=2.4 ${at(2.4).toFixed(4)}`);
 assert.ok(Math.abs(at(2)-still)<.02*still,'at startFrame the runner is still at its root');}
// An actor continuing from the previous scene shares one Sequence from the start of its span (appearFrame > 0, `before` shots):
// the looking room reads the root with that same clock (characterClock + gaitTime), measured here against cartoonRig itself.
{const fps=30,still=lead(scene(1.2,[0,2.45,1.45],[0,2.42,0]));
 const two=(startFrame:number,loco1?:any):any=>{const a=scene(1.2,[0,2.45,6],[0,2,0]),b=scene(1.2,[0,2.45,1.45],[0,2.42,0]);a.id='a';a.end=2;b.id='b';b.start=2;b.end=4.5;
  if(loco1)a.entities[0].props.locomotion=loco1;b.entities[0].props={...b.entities[0].props,startFrame,locomotion:{gait:'run',travel:'forward'}};return {fps,width:1080,height:1920,scenes:[a,b]};};
 for(const [name,startFrame,loco1] of [['appearFrame 60, startFrame 75',75],['continues running, startFrame 30',30,{gait:'run',travel:'forward'}],['continues, startFrame 0',0,{gait:'run',travel:'forward'}]] as [string,number,any?][]){
  const v=two(startFrame,loco1),b=v.scenes[1],sp=characterSpan(v,b,'p')!,appear=60-sp.start,p=b.entities[0].props;
  assert.equal(appear,60,`${name}: continuous Sequence from the previous scene`);
  const rig=(i:number)=>cartoonRig(p,characterClock(appear+i,fps,appear,p,75,sp.before)).loco?.travel??0;
  const old=(i:number)=>lead(b,i/fps),now=(i:number)=>Math.hypot(...(profileLead(b,i/fps,fps,id=>characterSpan(v,b,id))??[0,0,0]));
  const go=Array.from({length:75},(_,i)=>i).find(i=>rig(i)>0)!,cam=(i:number)=>{const c=continuousCamera(v,b,i)!.lookAt as V,s=b.camera.lookAt as V;return Math.hypot(c[0]-s[0],c[2]-s[2]);};
  console.log(`${name}: rig travels from frame ${go}; lead old/new at f0 ${old(0).toFixed(4)}/${now(0).toFixed(4)}, f30 ${old(30).toFixed(4)}/${now(30).toFixed(4)}, f45 ${old(45).toFixed(4)}/${now(45).toFixed(4)}, f74 ${old(74).toFixed(4)}/${now(74).toFixed(4)} (static ${still.toFixed(4)})`);
  // Before the rig moves (beyond the 2σ smoothing window) the closeup lead holds; once it has run off, the lead is gone.
  for(let i=0;i<go-9;i++)assert.ok(Math.abs(now(i)-still)<1e-9,`${name}: frame ${i} rig still at its root`);
  assert.equal(now(74),0,`${name}: runner gone at the end of the shot`);assert.ok(Math.abs(cam(74)-now(74))<1e-9,`${name}: continuousCamera applies the same lead`);
  if(startFrame===0)for(let i=0;i<75;i++)assert.ok(Math.abs(now(i)-old(i))<1e-12,`${name}: explicit locomotion restarts each shot, same as appearFrame 0`);
 }
 // No span (single scene, no continuity): identical to the scene-only call.
 for(let i=0;i<75;i++){assert.equal(profileLead(runner,i/30,30,()=>undefined)?.join(),profileLead(runner,i/30)?.join());}
}
// Effective posture (postureCycle wins over posture, as the rig's effectivePosture): the root travels only while it is stand.
{const still=lead(scene(1.2,[0,2.45,1.45],[0,2.42,0])),run={gait:'run',travel:'forward'};
 for(const [name,extra] of [['cycle stand↔squat',{postureCycle:{from:'stand',to:'squat',period:2}}],['cycle squat↔stand, posture squat',{posture:'squat',postureCycle:{from:'squat',to:'stand',period:2}}]] as [string,any][]){
  const s=scene(1.2,[0,2.45,1.45],[0,2.42,0],{props:{...runner.entities[0].props,locomotion:run,...extra}}),p=s.entities[0].props;
  const rig=(i:number)=>cartoonRig(p,characterClock(i,30,0,p,75)).loco?.travel??0,m=Array.from({length:75},(_,i)=>lead(s,i/30));
  console.log(`${name} + travel forward: rig travel f74 ${rig(74).toFixed(3)}, lead f0 ${m[0].toFixed(4)} f45 ${m[45].toFixed(4)} f74 ${m[74].toFixed(4)}`);
  if(rig(74)===0)for(let i=0;i<75;i++)assert.ok(Math.abs(m[i]-still)<1e-9,`${name}: rig stays at its root (squat end), the lead holds at frame ${i}`);
  else assert.equal(m[74],0,`${name}: rig walks off (effective posture stand), no lead`);
 }}
// Soft entry (transition none) of a continuous actor: the rig eases position/size from the previous shot (continuousEntities);
// the looking room reads that same eased root, so it does not truck the camera while the actor is still far from it.
{const v:any={fps:30,width:1080,height:1920,scenes:[scene(1.2,[0,2.45,1.45],[0,2.42,0]),scene(1.2,[0,2.45,1.45],[0,2.42,0])]},[a,b]=v.scenes,still=lead(scene(1.2,[0,2.45,1.45],[0,2.42,0]));
 a.id='a';a.end=2;a.entities[0].props={...a.entities[0].props,position:[0,0,-6]};b.id='b';b.start=2;b.end=4.5;
 const rigZ=(i:number)=>(continuousEntities(v,resolveFrame(v,60+i))[0].props.position as V)[2],off=(c:{lookAt:V})=>Math.hypot(c.lookAt[0]-(b.camera.lookAt as V)[0],c.lookAt[2]-(b.camera.lookAt as V)[2]);
 const m=Array.from({length:75},(_,i)=>off(cameraAt(b,i/30,30,v)!)),cam=Array.from({length:75},(_,i)=>off(continuousCamera(v,b,i) as {lookAt:V}));
 console.log(`soft entry from z=-6: rig z f0 ${rigZ(0).toFixed(2)} f5 ${rigZ(5).toFixed(2)} f11 ${rigZ(11).toFixed(2)}; lead f0 ${m[0].toFixed(4)} f5 ${m[5].toFixed(4)} f10 ${m[10].toFixed(4)} f20 ${m[20].toFixed(4)}; camera f0 ${cam[0].toFixed(4)} f7 ${cam[7].toFixed(4)} f14 ${cam[14].toFixed(4)} (full ${still.toFixed(4)})`);
 assert.equal(rigZ(0),-6,'rig opens on the previous position');assert.ok(m[0]<.05*still,`no looking room while the actor is 6 u away (${m[0].toFixed(4)})`);
 assert.ok(cam[0]<.05*still,'continuousCamera opens without the lead');for(let i=20;i<75;i++)assert.ok(Math.abs(m[i]-still)<1e-9,`lead settles by frame ${i}`);
 for(let i=1;i<75;i++){assert.ok(m[i]>=m[i-1]-1e-12&&cam[i]>=cam[i-1]-1e-12,'monotonic while the actor arrives');assert.ok(cam[i]-cam[i-1]<still/6,`camera step ${(cam[i]-cam[i-1]).toFixed(4)} u/frame`);}
 // Same place and size across the soft cut: no entry, camera identical to the scene's own.
 a.entities[0].props.position=[0,0,0];for(let i=0;i<75;i++)assert.equal(JSON.stringify(cameraAt(b,i/30,30,v)),JSON.stringify(cameraAt(b,i/30)));}
// Size track (resolveProps applies it to the rig): the looking room follows the size the rig draws at t, not the static props.size.
// Reference: a static scene with the track's size at t; the residual is only the ±2σ time smoothing. Before: 42–53 px off.
{const pxPer=1/(Math.hypot(.03,1.45)*Math.tan(20*Math.PI/180)*9/16)*540;
 for(const [name,kf] of [['grow 2.4→3.4',[{time:0,value:2.4},{time:2.5,value:3.4}]],['shrink 3.4→2.4',[{time:0,value:3.4},{time:2.5,value:2.4}]],['pulse 3.4→4.2→3.4',[{time:0,value:3.4},{time:1.25,value:4.2,easing:'easeInOut'},{time:2.5,value:3.4,easing:'easeInOut'}]]] as [string,any][]){
  const tr={property:'size',keyframes:kf},s=scene(1.2,[0,2.45,1.45],[0,2.42,0],{tracks:[tr]});let max=0;
  for(let i=0;i<75;i++){const t=i/30,ref=scene(1.2,[0,2.45,1.45],[0,2.42,0]);ref.entities[0].props.size=sampleTrack(tr as any,t);max=Math.max(max,Math.abs(lead(s,t)-lead(ref,t))*pxPer);}
  console.log(`size track ${name}: max looking-room deviation ${max.toFixed(1)} px`);assert.ok(max<3,`${name}: lead must follow the rig's size (${max.toFixed(1)} px)`);}}
const s0=scene(0,[0,2.45,1.45],[0,2.42,0]);assert.equal(profileCamera(s0),s0.camera);
console.log('profile-framing-smoke OK');
