import assert from 'node:assert/strict';
import {ARM_SWINGS,FOOT_STRIKES,GAITS,cycleTime,gaitParams,locomotionState,rigPointWorld,shotCadence,type LocomotionSpec} from '../../src/engine/characters/Locomotion';
import {SHIN,THIGH} from '../../src/engine/characters/BodyPosture';
import {cartoonRig,characterClock} from '../../src/engine/characters/CartoonCharacter3D';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
import {resolveFrame} from '../../src/engine/director/timeline/TimelineEngine';
import {validateVideo} from '../../src/engine/director/VideoValidator';
import {CUT_ACTION_MAX_SECONDS,CUT_ACTION_SECONDS,characterSpan,continuousEntities} from '../../src/engine/director/timeline/Continuity';
import type {VideoConfig} from '../../src/engine/director/VideoTypes';
type V=[number,number,number];
const dist=(a:V,b:V)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const FPS=30,DUR=3;
const SLIP_TOL=.005;// character units (~6 mm): stance feet must not slide
const LEN_TOL=1e-6;

// Schema: valid gait, articulated-only, strict keys and interval checks.
assert.ok(entityProps.character.safeParse({visualStyle:'cartoon3d',locomotion:{gait:'run',cadence:180,footStrike:'forefoot',slowMotion:[{start:1,end:2,timeScale:.3}],guides:{hipLine:true,contact:true}}}).success);
assert.ok(!entityProps.character.safeParse({locomotion:{gait:'run'}}).success,'locomotion requires cartoon3d');
assert.ok(!entityProps.character.safeParse({visualStyle:'cartoon3d',locomotion:{gait:'sprint'}}).success);
assert.ok(!entityProps.character.safeParse({visualStyle:'cartoon3d',locomotion:{gait:'run',start:2,end:1}}).success);
assert.ok(!entityProps.character.safeParse({visualStyle:'cartoon3d',locomotion:{gait:'run',foo:1}}).success);

const specs:LocomotionSpec[]=[];
for(const gait of GAITS)for(const footStrike of FOOT_STRIKES)for(const overstride of [false,true])for(const armSwing of ARM_SWINGS)for(const travel of ['inPlace','forward'] as const)
 specs.push({gait,footStrike,overstride,armSwing,travel,shoulders:armSwing==='tense'?'tense':'relaxed'});
specs.push({gait:'run',slowMotion:[{start:1,end:2,timeScale:.3}]},{gait:'walk',speed:1.2},{gait:'run',cadence:190,strideLength:2.8,trunkLean:15});

for(const spec of specs){
 const label=JSON.stringify(spec);
 let flight=0,double=0;
 const stanceAnchor:[number|undefined,number|undefined]=[undefined,undefined];
 for(let f=0;f<=DUR*FPS;f++){
  const t=f/FPS,s=locomotionState(spec,t)!;
  assert.ok(s,`${label} active at ${t}`);
  // Determinism: same time → identical pose.
  if(f===0||f===DUR*FPS/2||f===DUR*FPS)assert.equal(JSON.stringify(locomotionState(spec,t)),JSON.stringify(s));
  s.pose.legs.forEach((l,i)=>{
   assert.ok(Math.abs(dist(l.hip,l.knee)-THIGH)<LEN_TOL,`${label} thigh length t=${t}`);
   assert.ok(Math.abs(dist(l.knee,l.ankle)-SHIN)<LEN_TOL,`${label} shin length t=${t}`);
   assert.ok(dist(l.hip,l.ankle)<=THIGH+SHIN-.001+1e-9,`${label} leg within reach`);
   assert.ok(l.ankle[1]>=.28-1e-9,`${label} ankle above ground`);
   // Knee bends forward only (no hyperextension): knee in front of the hip–ankle line.
   const a=(l.knee[1]-l.hip[1])/(l.ankle[1]-l.hip[1]||1e-9),lineZ=l.hip[2]+(l.ankle[2]-l.hip[2])*a;
   assert.ok(l.knee[2]>=lineZ-1e-3,`${label} knee hyperextended t=${t}`);
   // Foot locking: a stance ankle keeps its ground position (world for travel, treadmill frame otherwise).
   const ground=l.ankle[2]+(spec.travel==='forward'?s.travel:-s.groundShift);
   if(s.phases[i]!=='swing'){if(stanceAnchor[i]===undefined)stanceAnchor[i]=ground;assert.ok(Math.abs(ground-stanceAnchor[i]!)<SLIP_TOL,`${label} foot ${i} slides ${Math.abs(ground-stanceAnchor[i]!)} t=${t}`);}
   else stanceAnchor[i]=undefined;
  });
  s.arms.forEach(a=>{assert.ok(Math.abs(dist(a.shoulder,a.elbow)-.46)<LEN_TOL&&Math.abs(dist(a.elbow,a.hand)-.43)<LEN_TOL,`${label} arm lengths`);assert.ok(!a.clamped,`${label} arm target reachable`);});
  if(s.flight)flight++;if(s.phases.every(p=>p!=='swing'))double++;
  // Contralateral arm swing: the arm opposite to the forward leg is ahead.
  const [L,R]=s.pose.legs,gap=L.ankle[2]-R.ankle[2];
  if(Math.abs(gap)>.3&&spec.armSwing!=='crossing')assert.ok(Math.sign(s.arms[1].hand[2]-s.arms[0].hand[2])===Math.sign(gap),`${label} arm swing not contralateral t=${t}`);
 }
 if(spec.gait==='walk'){assert.equal(flight,0,`${label} walking has no flight`);assert.ok(double>0,`${label} walking has double support`);}
 else{assert.ok(flight>0,`${label} running has flight`);assert.equal(double,0,`${label} running has no double support`);}
}

// Phases in t = 0 (left contact), middle and end of a cycle; overstride lands the foot far ahead of the hip.
for(const gait of GAITS){
 const g=gaitParams({gait});
 const at=(over:boolean,u:number)=>locomotionState({gait,overstride:over},u*g.period)!;
 assert.equal(at(false,0).phases[0],'contact');
 assert.equal(at(false,g.duty*.45).phases[0],'midstance');
 assert.equal(at(false,g.duty*.9).phases[0],'propulsion');
 assert.equal(at(false,(1+g.duty)/2).phases[0],'swing');
 const reach=(over:boolean)=>{const l=at(over,0).pose.legs[0];return l.ankle[2]-l.hip[2];};
 assert.ok(reach(true)>.3,`${gait} overstride lands ahead of the hip`);
 assert.ok(reach(false)<.2,`${gait} proper landing under the hip`);
}
// Foot strike: heel strike lands toes up, forefoot strike toes down.
{const pitchOf=(fs:'heel'|'forefoot')=>{const l=locomotionState({gait:'run',footStrike:fs},0)!.pose.legs[0];return l.toe[1]-l.ankle[1];};
 assert.ok(pitchOf('heel')>pitchOf('forefoot')+.05);}

// Local slow motion: the cycle clock advances at timeScale inside the interval and at 1 outside.
{const spec={gait:'run' as const,slowMotion:[{start:1,end:2,timeScale:.3}]};
 assert.ok(Math.abs(cycleTime(spec,1)-1)<1e-9&&Math.abs(cycleTime(spec,2)-1.3)<1e-9&&Math.abs(cycleTime(spec,3)-2.3)<1e-9);}
// Ramp: a gait starting later begins from the standing pose.
{const s=locomotionState({gait:'run',start:1},1)!;assert.equal(s,undefined);const r=locomotionState({gait:'run',start:1},1.05)!;assert.ok(r.k<.2);}

// Rig integration: the character rig uses the gait pose with no extra bounce; rig points map to world space.
{const clock={t:.4,ts:.4,sceneT:.4};const rig=cartoonRig({locomotion:{gait:'run'}},clock);
 assert.ok(rig.loco);assert.equal(rig.bounce,0);assert.equal(JSON.stringify(rig.pose),JSON.stringify(rig.loco!.pose));
 const foot=rigPointWorld('leftFoot',{position:[1,0,0],size:3.4,facing:0},{...rig,travel:rig.loco!.travel});
 assert.ok(dist(foot,[1+rig.pose.legs[0].ankle[0],rig.pose.legs[0].ankle[1],rig.pose.legs[0].ankle[2]])<1e-9);
 const idle=cartoonRig({},clock);assert.equal(idle.loco,undefined);}
// Plain walk/run action (realistic): in-place gait cycle with knee flexion and opposed arms; cadence out of phase with
// the shot quarters (frames at 0/25/50/75/100 % differ), segment lengths kept; cartoon look unchanged.
{const real={realism:'realistic'} as const;
 assert.equal(shotCadence(110),110);
 for(const shot of [2,3.3,4.4,5,6.6,8]){const c=shotCadence(110,shot),a=(shot/4*c/120)%1;
  assert.ok(c>=94&&c<=130,`cadencia natural ${c}`);assert.ok(Math.min(a,1-a)>=.1,`fase no repetida en los cuartos (${shot}s → ${a.toFixed(2)})`);}
 for(const action of ['walk','run'] as const){const shot=4.4,quarter=[0,.25,.5,.75,1].map(q=>cartoonRig({action,appearance:real},{t:q*shot,ts:q*shot,sceneT:q*shot,shot}));
  let knee=0;for(const r of quarter){assert.ok(r.loco,`${action}: ciclo de marcha activo`);assert.equal(r.legSwing,0);
   r.pose.legs.forEach(l=>{assert.ok(Math.abs(dist(l.hip,l.knee)-THIGH)<LEN_TOL&&Math.abs(dist(l.knee,l.ankle)-SHIN)<LEN_TOL,`${action}: longitudes`);
    const u=[l.knee[0]-l.hip[0],l.knee[1]-l.hip[1],l.knee[2]-l.hip[2]],v=[l.ankle[0]-l.knee[0],l.ankle[1]-l.knee[1],l.ankle[2]-l.knee[2]];
    const flex=Math.acos(Math.min(1,(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/THIGH/SHIN));assert.ok(flex<2.4,`${action}: rodilla en rango`);knee=Math.max(knee,flex);});}
  assert.ok(knee>(action==='run'?.9:.35),`${action}: rodilla flexionada en el balanceo (${knee.toFixed(2)} rad)`);
  const gaps=quarter.map(r=>r.pose.legs[1].ankle[2]-r.pose.legs[0].ankle[2]);assert.ok(Math.max(...gaps)-Math.min(...gaps)>.15,`${action}: los cuartos no repiten la pose`);}
 assert.equal(cartoonRig({action:'walk'},{t:1,ts:1,sceneT:1,shot:4.4}).loco,undefined,'cartoon por defecto sin cambios');
 // Character continuous across two scenes (one Sequence for the whole span): each scene's QA frames (visual-check: a+floor((b-a-1)·q))
 // must show different gait phases, so the cadence comes from the scene length, not the span (the old shot = Sequence duration).
 for(const action of ['walk','run'] as const){const scenes=[[0,99],[99,249]],span=249;
  for(const [a,b] of scenes){const qa=[0,.25,.5,.75,1].map(q=>Math.floor((b-a-1)*q));
   const spread=(shot:number)=>{const g=qa.map(f=>{const r=cartoonRig({action,appearance:real},{...characterClock(a+f,FPS,a,{},b-a),shot});return r.pose.legs.flatMap(l=>[l.knee,l.ankle]);});return Math.min(...g.flatMap((x,i)=>g.slice(i+1).map(y=>Math.max(...x.map((p,k)=>dist(p,y[k]))))));};
   const shot=characterClock(a,FPS,a,{},b-a).shot!,after=spread(shot),before=spread(span/FPS);
   console.log(`  continua ${action} escena ${(b-a)/FPS}s: mínima distancia entre poses QA (rodillas/tobillos) con el tramo ${before.toFixed(3)} → ahora ${after.toFixed(3)}`);
   assert.equal(shot,(b-a)/FPS,'shot = duración de la escena');
   assert.ok(after>.1,`${action}: los cuartos de la escena ${(b-a)/FPS}s no repiten la pose (${after.toFixed(3)})`);}}
 // Same continuous character: the gait phase carries across the cut (no pose jump). Scene 2 integrates scene 1's shot.
 for(const action of ['walk','run'] as const){const cut=99,end=249;
  const prev=[{frames:cut,gait:action}];
  const legs=(f:number,before?:typeof prev)=>{const c=f<cut?characterClock(f,FPS,0,{},cut):characterClock(f,FPS,cut,{},end-cut,before);
   return cartoonRig({action,appearance:real},c).pose.legs.flatMap(l=>[l.knee,l.ankle]);};
  const jump=(x:V[],y:V[])=>Math.max(...x.map((p,k)=>dist(p,y[k])));
  let step=0;for(let f=1;f<end;f++)if(f!==cut)step=Math.max(step,jump(legs(f-1,prev),legs(f,prev)));
  const before=jump(legs(cut-1),legs(cut)),after=jump(legs(cut-1,prev),legs(cut,prev));
  console.log(`  corte ${action}: salto de pose (rodillas/tobillos) ${before.toFixed(3)} → ${after.toFixed(3)} (paso normal máx ${step.toFixed(3)})`);
  assert.ok(after<=step*1.5,`${action}: salto en el corte ${after.toFixed(3)} > 1,5 × paso normal ${step.toFixed(3)}`);
  assert.equal(JSON.stringify(characterClock(10,FPS,0,{},cut,[])),JSON.stringify(characterClock(10,FPS,0,{},cut)),'sin planos previos no cambia');}}
// Gait change at a continuous cut (run → walk, walk → run), through the director chain (span, continuity, clock): each earlier
// shot carries the phase at the cadence of the gait it showed, and the action seen at the cut blends into the new one, so the
// legs never jump more than a normal frame step (before: the phase used the current gait's cadence and the action popped).
for(const [A,B] of [['run','walk'],['walk','run']] as const){
 const ch=(action:string)=>({id:'p',type:'character',props:{visualStyle:'cartoon3d',action,appearance:{realism:'realistic'}}});
 const v=validateVideo({schemaVersion:1,id:'g',title:'g',fps:FPS,width:1080,height:1920,duration:8.3,scenes:[
  {id:'a',environment:'studio',start:0,end:3.3,entities:[ch(A)]},{id:'b',environment:'studio',start:3.3,end:8.3,entities:[ch(B)]}]}) as unknown as VideoConfig;
 const span=characterSpan(v,v.scenes[1],'p')!;assert.deepEqual(span.before,[{frames:99,gait:A}],'plano previo con su marcha');
 const legs=(F:number)=>{const s=resolveFrame(v,F),e=continuousEntities(v,s).find(e=>e.id==='p')!,sp=characterSpan(v,s.scene,'p')!;
  const c=characterClock(F-sp.start,FPS,s.startFrame-sp.start,{},s.durationInFrames,sp.before);
  return cartoonRig(e.props as Parameters<typeof cartoonRig>[0],c).pose.legs.flatMap(l=>[l.knee,l.ankle]) as V[];};
 const jump=(x:V[],y:V[])=>Math.max(...x.map((p,k)=>dist(p,y[k])));
 const cut=99,win=Math.round(.35*FPS);let step=0,atCut=0;
 for(let f=1;f<249;f++){const j=jump(legs(f-1),legs(f));if(f>=cut&&f<=cut+win)atCut=Math.max(atCut,j);else step=Math.max(step,j);}
 console.log(`  corte ${A} → ${B}: salto máx (rodillas/tobillos) ${atCut.toFixed(3)} (paso normal máx ${step.toFixed(3)})`);
 assert.ok(atCut<=step,`${A} → ${B}: salto en el corte ${atCut.toFixed(3)} > paso normal ${step.toFixed(3)}`);}
// Explicit locomotion in an earlier shot carries its own phase (its cadence, start and slow motion) into the next shot's
// implicit gait, so the legs do not jump at the cut (before: the explicit clock was ignored and the next shot restarted at 0).
for(const [loco,B] of [[{gait:'walk',cadence:118},'walk'],[{gait:'run',cadence:168,slowMotion:[{start:1,end:1.6,timeScale:.5}]},'run'],[{gait:'jog'},'run']] as const){
 const v=validateVideo({schemaVersion:1,id:'l',title:'l',fps:FPS,width:1080,height:1920,duration:8.3,scenes:[
  {id:'a',environment:'studio',start:0,end:3.3,entities:[{id:'p',type:'character',props:{visualStyle:'cartoon3d',action:B,locomotion:{...loco,travel:'inPlace',ground:false},appearance:{realism:'realistic'}}}]},
  {id:'b',environment:'studio',start:3.3,end:8.3,entities:[{id:'p',type:'character',props:{visualStyle:'cartoon3d',action:B,appearance:{realism:'realistic'}}}]}]}) as unknown as VideoConfig;
 const legs=(F:number)=>{const s=resolveFrame(v,F),e=continuousEntities(v,s).find(e=>e.id==='p')!,sp=characterSpan(v,s.scene,'p')!;
  const c=characterClock(F-sp.start,FPS,s.startFrame-sp.start,{},s.durationInFrames,sp.before);
  return cartoonRig(e.props as Parameters<typeof cartoonRig>[0],c).pose.legs.flatMap(l=>[l.knee,l.ankle]) as V[];};
 const jump=(x:V[],y:V[])=>Math.max(...x.map((p,k)=>dist(p,y[k])));
 const cut=99;let step=0;for(let f=1;f<249;f++)if(f!==cut)step=Math.max(step,jump(legs(f-1),legs(f)));
 const atCut=jump(legs(cut-1),legs(cut));
 console.log(`  corte locomotion ${loco.gait} → ${B}: salto de pose (rodillas/tobillos) ${atCut.toFixed(3)} (paso normal máx ${step.toFixed(3)})`);
 assert.ok(atCut<=step*1.5,`locomotion ${loco.gait} → ${B}: salto en el corte ${atCut.toFixed(3)} > 1,5 × paso normal ${step.toFixed(3)}`);}
// Cut on action: with a hard `cut` the continuous character eases out of the gesture seen at the cut (≤ CUT_ACTION_SECONDS)
// instead of popping; position/size keep the new framing (no blend), and other transitions (fade…) stay untouched.
for(const [A,B] of [['talk','explain'],['point','talk'],['think','wave']] as const){
 const ch=(action:string,x:number)=>({id:'p',type:'character',props:{visualStyle:'cartoon3d',action,position:[x,0,0],appearance:{realism:'realistic'}}});
 const make=(type:'cut'|'fade')=>validateVideo({schemaVersion:1,id:'c',title:'c',fps:FPS,width:1080,height:1920,duration:8.3,scenes:[
  {id:'a',environment:'studio',start:0,end:3.3,entities:[ch(A,0)]},{id:'b',environment:'studio',start:3.3,end:8.3,transition:{type},entities:[ch(B,1)]}]}) as unknown as VideoConfig;
 const pts=(v:VideoConfig,F:number)=>{const s=resolveFrame(v,F),e=continuousEntities(v,s).find(e=>e.id==='p')!,sp=characterSpan(v,s.scene,'p')!;
  const r=cartoonRig(e.props as Parameters<typeof cartoonRig>[0],characterClock(F-sp.start,FPS,s.startFrame-sp.start,{},s.durationInFrames,sp.before));
  return {pos:e.props.position,p:[...r.pose.legs.flatMap(l=>[l.knee,l.ankle]),...r.arms.flatMap(a=>[a.elbow,a.hand])] as V[]};};
 const jump=(x:V[],y:V[])=>Math.max(...x.map((p,k)=>dist(p,y[k])));
 const cut=99,win=Math.round(CUT_ACTION_SECONDS*FPS)+1;
 const atCut=(v:VideoConfig)=>{let m=0;for(let f=cut;f<=cut+win;f++)m=Math.max(m,jump(pts(v,f-1).p,pts(v,f).p));return m;};
 const cutV=make('cut'),fadeV=make('fade');let step=0;for(let f=1;f<249;f++)if(f<cut||f>cut+win)step=Math.max(step,jump(pts(cutV,f-1).p,pts(cutV,f).p));
 const before=atCut(fadeV),after=atCut(cutV);
 console.log(`  corte en acción ${A} → ${B}: salto máx (rodillas/tobillos/codos/manos) sin mezcla ${before.toFixed(3)} → con cut ${after.toFixed(3)} (paso normal máx ${step.toFixed(3)})`);
 assert.ok(after<=before*.45,`${A} → ${B}: el corte en acción no reduce el salto (${before.toFixed(3)} → ${after.toFixed(3)})`);
 assert.deepEqual(pts(cutV,cut).pos,[1,0,0],'cut: la posición abre ya en el nuevo encuadre');
 {const st=resolveFrame(fadeV,cut+1);assert.equal(continuousEntities(fadeV,st),st.entities,'fade: sin mezcla');}
 assert.equal(continuousEntities(cutV,resolveFrame(cutV,cut+win)).find(e=>e.id==='p')!.props.actionFrom,undefined,'la mezcla termina en la ventana');}
// Cut on action out of a walk/run (realistic and cartoon): the gait arm swing eases into the gesture instead of popping at the cut
// (before: the swing was not blended, 0.36–0.46 realistic and 0.63–1.04 cartoon on the first frame). The first frame of the cut
// stays ≤ 0.2; talk/explain stay ≤ 0.2 over the whole window (point's own travel, ~1 unit in 0.2 s, is faster by nature).
// Arm chains keep their lengths while blending.
for(const realistic of [true,false])for(const A of ['walk','run'] as const)for(const B of ['talk','explain','point'] as const){
 const ch=(action:string)=>({id:'p',type:'character',props:{visualStyle:'cartoon3d',action,...(realistic&&{appearance:{realism:'realistic'}})}});
 const v=validateVideo({schemaVersion:1,id:'w',title:'w',fps:FPS,width:1080,height:1920,duration:8.3,scenes:[
  {id:'a',environment:'studio',start:0,end:3.3,entities:[ch(A)]},{id:'b',environment:'studio',start:3.3,end:8.3,transition:{type:'cut'},entities:[ch(B)]}]}) as unknown as VideoConfig;
 const arms=(F:number)=>{const s=resolveFrame(v,F),e=continuousEntities(v,s).find(e=>e.id==='p')!,sp=characterSpan(v,s.scene,'p')!;
  return cartoonRig(e.props as Parameters<typeof cartoonRig>[0],characterClock(F-sp.start,FPS,s.startFrame-sp.start,{},s.durationInFrames,sp.before)).arms;};
 const jump=(x:ReturnType<typeof arms>,y:ReturnType<typeof arms>)=>Math.max(...x.flatMap((a,i)=>[dist(a.elbow,y[i].elbow),dist(a.hand,y[i].hand)]));
 // The window grows with the hand travel (Continuity.cutSeconds): measure until the blend ends.
 const blending=(F:number)=>!!continuousEntities(v,resolveFrame(v,F)).find(e=>e.id==='p')!.props.actionFrom;
 const cut=99;let win=0;while(blending(cut+win))win++;let peak=0,hand=0,elbow=0;
 for(let f=cut;f<=cut+win;f++){const r=arms(f),p=arms(f-1);peak=Math.max(peak,jump(p,r));
  r.forEach((a,i)=>{hand=Math.max(hand,dist(a.hand,p[i].hand));elbow=Math.max(elbow,dist(a.elbow,p[i].elbow));});
  r.forEach(a=>assert.ok(Math.abs(dist(a.shoulder,a.elbow)-.46)<LEN_TOL&&Math.abs(dist(a.elbow,a.hand)-.43)<LEN_TOL,`${A} → ${B}: longitudes del brazo f=${f}`));}
 const first=jump(arms(cut-1),arms(cut)),label=`${realistic?'realista':'cartoon'} ${A} → ${B}`;
 console.log(`  corte en acción ${label}: ventana ${(win/FPS).toFixed(3)} s, salto de brazos primer frame ${first.toFixed(3)}, máx ventana ${peak.toFixed(3)} (mano ${hand.toFixed(3)}, codo ${elbow.toFixed(3)})`);
 // Long hand travel (→ point, 0,8–1,06 units): the window grows to 0,27–0,35 s, so the hand stays ≤ 0,18 per frame (with a
 // fixed 0,2 s window: 0,22–0,28) and the elbow ≤ 0,2 (its way round is chosen near the cut, it no longer flips late).
 assert.ok(hand<=.18,`${label}: tirón de mano en la ventana ${hand.toFixed(3)}`);assert.ok(elbow<=.2,`${label}: giro de codo en la ventana ${elbow.toFixed(3)}`);
 assert.ok(win<=Math.ceil(CUT_ACTION_MAX_SECONDS*FPS),`${label}: ventana ${win} frames > máximo`);
 if(B==='point')assert.ok(win>Math.ceil(CUT_ACTION_SECONDS*FPS),`${label}: el gesto largo no alarga la ventana (${win} frames)`);
 assert.ok(first<=.2,`${label}: tirón de brazos en el corte ${first.toFixed(3)}`);
 if(B!=='point')assert.ok(peak<=.2,`${label}: salto de brazos en la ventana ${peak.toFixed(3)}`);}
// Proportional cut window: short gestures (hand travel ≤ 0,6) keep exactly CUT_ACTION_SECONDS, a long one grows (≤ the max) and
// never passes half the scene.
{const ch=(action:string)=>({id:'p',type:'character',props:{visualStyle:'cartoon3d',action,appearance:{realism:'realistic'}}});
 const make=(A:string,B:string,end:number)=>validateVideo({schemaVersion:1,id:'s',title:'s',fps:FPS,width:1080,height:1920,duration:end,scenes:[
  {id:'a',environment:'studio',start:0,end:3.3,entities:[ch(A)]},{id:'b',environment:'studio',start:3.3,end,transition:{type:'cut'},entities:[ch(B)]}]}) as unknown as VideoConfig;
 const frames=(v:VideoConfig)=>{let n=0;while(continuousEntities(v,resolveFrame(v,99+n)).find(e=>e.id==='p')!.props.actionFrom)n++;return n;};
 for(const [A,B] of [['talk','explain'],['think','wave'],['walk','talk']] as const)assert.equal(frames(make(A,B,8.3)),Math.ceil(CUT_ACTION_SECONDS*FPS),`${A} → ${B}: un gesto corto mantiene ${CUT_ACTION_SECONDS} s`);
 const long=frames(make('idle','point',8.3)),half=frames(make('idle','point',3.6));
 console.log(`  ventana proporcional: corto ${Math.ceil(CUT_ACTION_SECONDS*FPS)} frames, idle → point ${long} frames, escena de 0,3 s ${half} frames`);
 assert.ok(long>Math.ceil(CUT_ACTION_SECONDS*FPS)&&long<=Math.ceil(CUT_ACTION_MAX_SECONDS*FPS),`idle → point: ventana ${long} frames`);
 assert.ok(half<=Math.ceil(.15*FPS),`idle → point en escena de 0,3 s: ventana ${half} frames > media escena`);}
// Outside the blend window the rig is the plain one; at actionBlend 1 the blend is a no-op.
{const c={t:1,ts:1,sceneT:1,shot:4};for(const appearance of [undefined,{realism:'realistic' as const}])
 assert.equal(JSON.stringify(cartoonRig({action:'talk',actionFrom:'walk',actionBlend:1,appearance},c)),JSON.stringify(cartoonRig({action:'talk',appearance},c)));}
console.log(`locomotion-smoke ok (${specs.length} gait variants)`);
