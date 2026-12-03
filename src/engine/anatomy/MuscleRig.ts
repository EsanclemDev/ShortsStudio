/**
 * Joint-linked muscle anatomy for the articulated cartoon character.
 * Every muscle is anchored to points of the posed rig (BodyPosture legs + solved arms), so it follows
 * squats, sitting, crossed legs or elbow flexion. Pure functions: same rig → same muscle frames.
 * Coordinates are unscaled character-local units (see BodyPosture). Upper-body muscles are returned in the
 * upper (torso) frame, leg muscles in character-local space, matching how CartoonCharacter3D draws each part.
 */
import {solveArm,armTarget,type V3} from '../characters/ArticulatedPose';
import {resolvePosture,TORSO,PIVOT,type BodyPose,type Leg} from '../characters/BodyPosture';

export const MUSCLE_GROUPS=['quadriceps','hamstrings','glutes','calves','tibialis','adductors','biceps','triceps','deltoids','forearms','pectorals','abdominals','lumbar'] as const;
export type MuscleGroup=typeof MUSCLE_GROUPS[number];
/** Groups drawn on the legs or buttocks. */
export const LEG_MUSCLE_GROUPS:readonly MuscleGroup[]=['quadriceps','hamstrings','glutes','calves','tibialis','adductors'];
export const MUSCLE_SIDES=['left','right','both'] as const;
export type MuscleSide=typeof MUSCLE_SIDES[number];
export const MUSCLE_REVEALS=['surface','xray'] as const;
export type MuscleReveal=typeof MUSCLE_REVEALS[number];
export type MuscleSpec={group:MuscleGroup,side?:MuscleSide,intensity?:number,color?:string,start?:number,end?:number,pulse?:boolean,reveal?:MuscleReveal,swell?:number};
export type Arm={shoulder:V3,elbow:V3,hand:V3};
/** Posed rig: legs in character-local space, arms in the upper frame. Index 0 = left (sign -1). */
/** Rigid pelvis frame (realistic body): rotation [lean,yaw,0] (Euler XYZ) about PIVOT+offset, raised by rise. */
export type PelvisFrame={lean:number,yaw:number,rise:number};
/** `pelvis` absent = pelvis fixed to the pose (cartoon pelvis ball). */
export type MuscleRig={pose:BodyPose,arms:[Arm,Arm],pelvis?:PelvisFrame};
/**
 * Carries a pelvis-anchored point (or direction, `dir`) from the pose frame into the rigid pelvis frame, exactly as
 * CartoonCharacter3D transforms the realistic pelvis shell. Every muscle origin/insertion on the pelvis goes through it.
 */
export function onPelvis(rig:MuscleRig,p:V3,dir=false):V3{
 const f=rig.pelvis;if(!f)return p;
 const o=rig.pose.offset,cy=Math.cos(f.yaw),sy=Math.sin(f.yaw),cx=Math.cos(f.lean),sx=Math.sin(f.lean);
 // Pelvis-frame points ignore offset x (like the cartoon pelvis ball); the shell group pivots at PIVOT+offset.
 const d:V3=dir?p:[p[0]-PIVOT[0],p[1]-PIVOT[1]-o[1],p[2]-PIVOT[2]-o[2]],a:V3=[d[0]*cy+d[2]*sy,d[1],-d[0]*sy+d[2]*cy];
 const r:V3=[a[0],a[1]*cx-a[2]*sx,a[1]*sx+a[2]*cx];
 return dir?r:[PIVOT[0]+o[0]+r[0],PIVOT[1]+o[1]+f.rise+r[1],PIVOT[2]+o[2]+r[2]];
}
/** Region of the character body that the muscle belongs to (the region becomes translucent in x-ray reveal). */
export type BodyRegion='thigh'|'shin'|'upperArm'|'forearm'|'torso'|'pelvis';
export type MuscleFrame={group:MuscleGroup,sign:number,part:number,reveal:MuscleReveal,space:'local'|'upper',region:BodyRegion,
 /** Axis endpoints on the muscle surface layer (already offset from the bone axis). */
 origin:V3,insertion:V3,
 /** Outward surface normal (unit, perpendicular to the axis). */
 normal:V3,width:number,thickness:number,
 /** Position (0..1) of the widest point of the belly along origin→insertion. */
 belly:number,
 /** Fraction of each end drawn as tendon (thin, pale). */
 tendon:number,
 /** Muscle length relative to the neutral standing pose (<1 shortened, >1 stretched). */
 ratio:number,
 /** Mechanical load 0..1 of the crossed joint (flexion of knee, hip, elbow or shoulder). */
 load:number};

const add=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a:V3,k:number):V3=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const len=(a:V3)=>Math.hypot(...a);
const unit=(a:V3,f:V3=[0,0,1]):V3=>len(a)>1e-7?mul(a,1/len(a)):f;
const lerp=(a:V3,b:V3,k:number):V3=>add(a,mul(sub(b,a),k));
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
/** Component of v perpendicular to axis. */
const perp=(v:V3,axis:V3):V3=>{const n=unit(axis);return sub(v,mul(n,dot(v,n)));};
/** Angle (rad) between segments a→b and b→c: 0 when straight. */
const flexion=(a:V3,b:V3,c:V3)=>{const u=unit(sub(b,a)),v=unit(sub(c,b));return Math.acos(clamp(dot(u,v),-1,1));};

/** Muscle axis offset from the bone axis, in limb radii: on the skin (surface) or inside a translucent limb (x-ray). */
export const SURFACE_DEPTH=.9, XRAY_DEPTH=.3;
/** Groups whose region is covered by clothing (shirt): shown in x-ray by default so they do not blend with the fabric. */
export const CLOTHED_GROUPS:readonly MuscleGroup[]=['biceps','triceps','deltoids','pectorals','abdominals','lumbar'];
export const revealOf=(spec:Pick<MuscleSpec,'group'|'reveal'>):MuscleReveal=>spec.reveal??(CLOTHED_GROUPS.includes(spec.group)?'xray':'surface');
export const LEG_R=.13, UPPER_ARM_R=.135, FOREARM_R=.105;
const IDLE_ARM_POLE=(sign:number):V3=>[sign*.7,-.8,.25];
export function armsFor(targets:[V3,V3]):[Arm,Arm]{
 return [-1,1].map((sign,i)=>{const a=solveArm([sign*.42,1.99,0],targets[i],IDLE_ARM_POLE(sign));return {shoulder:a.shoulder,elbow:a.elbow,hand:a.hand};}) as [Arm,Arm];
}
/** Rig used when no explicit arms are given: posture legs + resting arms. Handy for tests and previews. */
export function rigFor(pose:BodyPose,action='idle',t=0):MuscleRig{
 return {pose,arms:armsFor([armTarget(action,-1,t,false),armTarget(action,1,t,true)])};
}
/** Anterior direction of the thigh: away from the folded shin, blended with the body front for straight legs. */
function thighFront(leg:Leg):V3{
 const axis=sub(leg.knee,leg.hip);
 return unit(add(perp([0,0,1],axis),mul(perp(sub(leg.knee,leg.ankle),axis),2.2)),unit(perp([0,0,1],axis)));
}
/** Posterior direction of the shin (calf side): toward the hip when the knee is flexed. */
function shinBack(leg:Leg):V3{
 const axis=sub(leg.ankle,leg.knee);
 return unit(add(perp([0,0,-1],axis),mul(perp(sub(leg.hip,leg.knee),axis),2.2)),unit(perp([0,0,-1],axis)));
}
/** Anterior (flexor) side of the upper arm: toward the forearm when the elbow bends, else the body front. */
function armFront(arm:Arm):V3{
 const axis=sub(arm.elbow,arm.shoulder);
 return unit(add(perp([0,0,1],axis),mul(perp(sub(arm.hand,arm.elbow),axis),2.2)),unit(perp([0,0,1],axis)));
}
/** Turns a surface normal toward the outer (lateral) side of the limb: vastus lateralis, lateral hamstring and lateral gastrocnemius stay readable from side and 3/4 views, where the trunk hides the front of a flexed thigh. */
const lateralize=(n:V3,axis:V3,sign:number,k:number)=>unit(add(n,mul(unit(perp([sign,0,0],axis)),k)),n);
/** Point on the (upper-frame) torso ellipsoid in front of (x,y), with its outward normal. */
function torsoSurface(x:number,y:number,lift=0):{point:V3,normal:V3}{
 const c=TORSO.center,r=TORSO.radii;const dx=x/r[0],dy=(y-c[1])/r[1];
 const z=r[2]*Math.sqrt(Math.max(.05,1-dx*dx-dy*dy));
 const normal=unit([x/(r[0]*r[0]),(y-c[1])/(r[1]*r[1]),z/(r[2]*r[2])]);
 return {point:add([x,y,z+c[2]],mul(normal,lift)),normal};
}
/** Point on the back of the (upper-frame) torso ellipsoid at (x,y), with its outward (posterior) normal. */
function torsoBack(x:number,y:number):{point:V3,normal:V3}{
 const f=torsoSurface(x,y),c=TORSO.center;
 return {point:[f.point[0],f.point[1],2*c[2]-f.point[2]],normal:[f.normal[0],f.normal[1],-f.normal[2]]};
}
type Raw=Omit<MuscleFrame,'ratio'|'load'|'group'|'sign'|'reveal'>&{
 /** Length change (character units) from joint rotation: moment arm × angle, summed over crossed joints (ΔL = r·Δθ). */
 delta:number,joint:number,jointMax:number};
function surfaceOnLimb(a:V3,b:V3,from:number,to:number,normal:V3,limbR:number,depth:number):[V3,V3]{
 const off=mul(normal,limbR*depth);return [add(lerp(a,b,from),off),add(lerp(a,b,to),off)];
}
/**
 * Bony origins on the realistic pelvis, in the rest pelvis frame relative to PIVOT (x mirrored by side): anterior inferior iliac spine
 * (rectus femoris), ischial tuberosity (hamstrings), pubic body/inferior ramus (adductors). They lie under the pelvis shell, so each
 * muscle emerges from it toward its femoral/tibial insertion (joint-anatomy smoke checks every posture stays inside the body).
 */
export const PELVIC_ORIGINS={aiis:[.17,.08,.08],ischium:[.12,-.06,-.05],pubis:[.10,-.04,.02]} as const satisfies Record<string,V3>;
const pelvic=(rig:MuscleRig,at:keyof typeof PELVIC_ORIGINS,sign:number):V3=>{const [x,y,z]=PELVIC_ORIGINS[at],o=rig.pose.offset;return onPelvis(rig,[PIVOT[0]+sign*x,PIVOT[1]+o[1]+y,PIVOT[2]+o[2]+z]);};
function raw(rig:MuscleRig,group:MuscleGroup,sign:number,depth=SURFACE_DEPTH):Raw[]{
 const i=sign<0?0:1,leg=rig.pose.legs[i],arm=rig.arms[i];
 const kneeFlex=flexion(leg.hip,leg.knee,leg.ankle);
 // Hip flexion: angle between the trunk axis (rotated by lean) and the reversed thigh; 0 when standing.
 const up:V3=[0,Math.cos(rig.pose.lean),Math.sin(rig.pose.lean)];
 const hipFlex=Math.acos(clamp(dot(unit(sub(leg.hip,leg.knee)),up),-1,1));
 const elbowFlex=flexion(arm.shoulder,arm.elbow,arm.hand);
 const shoulderFlex=Math.acos(clamp(dot(unit(sub(arm.elbow,arm.shoulder)),[0,-1,0]),-1,1));
 switch(group){
 case 'quadriceps':{const n=lateralize(thighFront(leg),sub(leg.knee,leg.hip),sign,.75);const [o,ins]=surfaceOnLimb(leg.hip,leg.knee,.16,1.0,n,LEG_R,depth);
  // The quadriceps crosses the knee (insertion on the tibial tuberosity): it stretches in a squat.
  const vasti:Raw={part:0,space:'local',region:'thigh',origin:o,insertion:ins,normal:n,width:.28,thickness:.17,belly:.62,tendon:.06,delta:.05*kneeFlex-.015*hipFlex,joint:kneeFlex,jointMax:2.0};
  if(!rig.pelvis)return [vasti];
  // Realistic pelvis: the rectus femoris (biarticular) is drawn apart, from the AIIS on the tilted pelvis to the patellar tendon; hip flexion shortens it.
  const nf=thighFront(leg),rf=surfaceOnLimb(leg.hip,leg.knee,0,1.0,nf,LEG_R,depth)[1];
  return [vasti,{part:1,space:'local',region:'thigh',origin:pelvic(rig,'aiis',sign),insertion:rf,normal:nf,width:.17,thickness:.12,belly:.55,tendon:.08,delta:.05*kneeFlex-.045*hipFlex,joint:kneeFlex,jointMax:2.0}];}
 case 'hamstrings':{const n=lateralize(mul(thighFront(leg),-1),sub(leg.knee,leg.hip),sign,.5);const [o0,ins]=surfaceOnLimb(leg.hip,leg.knee,.16,1.0,n,LEG_R,depth);const o=rig.pelvis?pelvic(rig,'ischium',sign):o0;
  return [{part:0,space:'local',region:'thigh',origin:o,insertion:ins,normal:n,width:.24,thickness:.15,belly:.5,tendon:.08,delta:-.045*kneeFlex+.05*hipFlex,joint:kneeFlex,jointMax:2.0}];}
 case 'adductors':{const ax=sub(leg.knee,leg.hip);const n=unit(perp([-sign,0,.35],ax));const [o0,ins]=surfaceOnLimb(leg.hip,leg.knee,.08,.80,n,LEG_R,depth);const o=rig.pelvis?pelvic(rig,'pubis',sign):o0;
  return [{part:0,space:'local',region:'thigh',origin:o,insertion:ins,normal:n,width:.15,thickness:.10,belly:.35,tendon:.08,delta:.02*hipFlex,joint:hipFlex,jointMax:2.0}];}
 case 'glutes':{
  // Gluteus maximus: posterior pelvis → upper posterolateral femur; drawn on the buttock, visible from 3/4 views.
  const back=unit([sign*.55,.1,-1]);const pelvisC:V3=[sign*.19,1.13+rig.pose.offset[1],rig.pose.offset[2]];
  const o=onPelvis(rig,add(add(pelvisC,[0,.16,0]),mul(back,.22)));const knee=lerp(leg.hip,leg.knee,.32);
  const ins=add(knee,mul(unit(add(mul(thighFront(leg),-1),[sign*.6,0,0])),LEG_R*.8));
  return [{part:0,space:'local',region:'pelvis',origin:o,insertion:ins,normal:onPelvis(rig,unit(add(back,[0,0,0])),true),width:.32,thickness:.17,belly:.38,tendon:.04,delta:.065*hipFlex,joint:hipFlex,jointMax:2.1}];}
 case 'calves':{const n=lateralize(shinBack(leg),sub(leg.ankle,leg.knee),sign,.6);const [o,ins]=surfaceOnLimb(leg.knee,leg.ankle,-.02,.78,n,LEG_R*.95,depth);
  return [{part:0,space:'local',region:'shin',origin:o,insertion:ins,normal:n,width:.22,thickness:.15,belly:.32,tendon:.18,delta:-.03*kneeFlex,joint:kneeFlex,jointMax:2.0}];}
 case 'tibialis':{const n=mul(shinBack(leg),-1);const [o,ins]=surfaceOnLimb(leg.knee,leg.ankle,.10,.92,n,LEG_R*.95,depth);
  return [{part:0,space:'local',region:'shin',origin:o,insertion:ins,normal:n,width:.11,thickness:.08,belly:.35,tendon:.25,delta:0,joint:kneeFlex,jointMax:2.0}];}
 case 'biceps':{const n=armFront(arm);const [o,ins]=surfaceOnLimb(arm.shoulder,arm.elbow,.16,1.0,n,UPPER_ARM_R,depth);
  // Insertion on the radial tuberosity: elbow flexion shortens the biceps (it thickens).
  return [{part:0,space:'upper',region:'upperArm',origin:o,insertion:ins,normal:n,width:.18,thickness:.13,belly:.55,tendon:.10,delta:-.05*elbowFlex,joint:elbowFlex,jointMax:2.4}];}
 case 'triceps':{const n=mul(armFront(arm),-1);const [o,ins]=surfaceOnLimb(arm.shoulder,arm.elbow,.12,1.02,n,UPPER_ARM_R,depth);
  return [{part:0,space:'upper',region:'upperArm',origin:o,insertion:ins,normal:n,width:.18,thickness:.12,belly:.40,tendon:.14,delta:.045*elbowFlex,joint:elbowFlex,jointMax:2.4}];}
 case 'forearms':{const ax=sub(arm.hand,arm.elbow);const n=unit(add(perp([0,0,1],ax),mul(perp(sub(arm.shoulder,arm.elbow),ax),1.2)),unit(perp([0,0,1],ax)));
  const [o,ins]=surfaceOnLimb(arm.elbow,arm.hand,.06,.78,n,FOREARM_R,depth);
  return [{part:0,space:'upper',region:'forearm',origin:o,insertion:ins,normal:n,width:.14,thickness:.10,belly:.28,tendon:.22,delta:-.01*elbowFlex,joint:elbowFlex,jointMax:2.4}];}
 case 'deltoids':{const ax=sub(arm.elbow,arm.shoulder);const n=unit(perp([sign,.35,.15],ax));
  const o=add(arm.shoulder,add(mul(unit(ax),-.10),mul(n,UPPER_ARM_R*depth)));const ins=add(lerp(arm.shoulder,arm.elbow,.50),mul(n,UPPER_ARM_R*depth));
  return [{part:0,space:'upper',region:'upperArm',origin:o,insertion:ins,normal:n,width:.27,thickness:.15,belly:.30,tendon:.05,delta:-.05*shoulderFlex,joint:shoulderFlex,jointMax:2.6}];}
 case 'pectorals':{const a=torsoSurface(sign*.07,1.86,.0),hum=add(lerp(arm.shoulder,arm.elbow,.16),[0,0,.06]);
  const mid=torsoSurface(sign*.24,1.88,.01);const ins=lerp(mid.point,hum,.55);
  return [{part:0,space:'upper',region:'torso',origin:a.point,insertion:ins,normal:unit(add(mid.normal,[0,.0,.2])),width:.30,thickness:.11,belly:.38,tendon:.05,delta:.03*shoulderFlex,joint:shoulderFlex,jointMax:2.6}];}
 case 'abdominals':{
  // Rectus abdominis: three tendinous segments per side (the readable "six-pack" pattern).
  return [1.30,1.46,1.62].map((y,part)=>{const s=torsoSurface(sign*.095,y,.0),e=torsoSurface(sign*.098,y+.13,.0);const nrm=unit(add(s.normal,e.normal));
   return {part,space:'upper' as const,region:'torso' as const,origin:s.point,insertion:e.point,normal:nrm,width:.15,thickness:.06,belly:.5,tendon:.06,delta:-.08*rig.pose.lean,joint:rig.pose.lean,jointMax:1.2};});}
 case 'lumbar':{
  // Erector spinae (lumbar part): paraspinal column from the sacrum up the lower back, two parts per side.
  // Trunk flexion (forward lean) stretches it; it is anchored to the torso so it follows lean and twist.
  return [[1.18,1.46],[1.44,1.76]].map(([y0,y1],part)=>{const s=torsoBack(sign*.12,y0),e=torsoBack(sign*.11,y1);const nrm=unit(add(s.normal,e.normal));
   return {part,space:'upper' as const,region:'torso' as const,origin:s.point,insertion:e.point,normal:nrm,width:.14,thickness:.09,belly:.45,tendon:.08,delta:.07*rig.pose.lean,joint:Math.abs(rig.pose.lean),jointMax:1.2};});}
 }
}
let neutral:MuscleRig|undefined;
const neutralRig=()=>neutral??=rigFor(resolvePosture('stand'));
/** Neutral (standing, resting arms) length and joint-driven length offset of each muscle. */
const restCache=new Map<string,{length:number,delta:number}>();
function restLength(group:MuscleGroup,sign:number,part:number,depth:number,pelvic:boolean){
 const key=`${group}:${sign}:${part}:${depth}:${pelvic}`;let v=restCache.get(key);
 if(v===undefined){const r=raw(pelvic?{...neutralRig(),pelvis:{lean:0,yaw:0,rise:0}}:neutralRig(),group,sign,depth)[part];v={length:len(sub(r.insertion,r.origin)),delta:r.delta};restCache.set(key,v);}
 return v;
}
export const sidesOf=(side:MuscleSide='both')=>side==='left'?[-1]:side==='right'?[1]:[-1,1];
/** Resolves the muscle geometry frames for one specification on a posed rig. */
export function muscleFrames(rig:MuscleRig,spec:Pick<MuscleSpec,'group'|'side'|'reveal'>):MuscleFrame[]{
 const out:MuscleFrame[]=[],reveal=revealOf(spec),depth=reveal==='xray'?XRAY_DEPTH:SURFACE_DEPTH;
 for(const sign of sidesOf(spec.side))for(const r of raw(rig,spec.group,sign,depth)){
  const rest=restLength(spec.group,sign,r.part,depth,!!rig.pelvis),ratio=(rest.length+r.delta-rest.delta)/Math.max(1e-6,rest.length);
  const {delta:_d,joint,jointMax,...frame}=r;
  out.push({...frame,group:spec.group,sign,reveal,ratio,load:clamp(joint/jointMax)});
 }
 return out;
}
/** Volume conservation: a shortened muscle bulges, a stretched one thins (bounded to stay readable). */
export const bulge=(ratio:number)=>clamp(1/Math.sqrt(Math.max(.2,ratio)),.88,1.35);
/**
 * Activation envelope 0..1 at time `t` (seconds on the character's scene clock): fades in after `start`,
 * out before `end`, optional pulse, and brighter while the crossed joint is loaded.
 */
export function muscleActivation(spec:Pick<MuscleSpec,'intensity'|'start'|'end'|'pulse'>,t:number,load=0){
 const start=spec.start??0,end=spec.end??Infinity,fade=.3;
 if(t<start||t>end)return 0;
 const env=clamp((t-start)/fade)*(Number.isFinite(end)?clamp((end-t)/fade):1);
 const base=clamp(spec.intensity??.8);
 const pulse=spec.pulse?.72+.28*Math.sin((t-start)*Math.PI*2*1.2):1;
 return clamp(env*base*pulse*(.62+.38*clamp(load)));
}
/** Envelope used for geometry visibility (muscle stays drawn while fading). */
/** Transient swelling ("pump"): 0 → spec.swell over the first 40 % of the interval (≤1.5 s, smoothstep), held, released in the last 0.3 s. */
export function muscleSwell(spec:Pick<MuscleSpec,'swell'|'start'|'end'>,t:number){
 const s=Math.max(0,Math.min(.6,spec.swell??0)),start=spec.start??0,end=spec.end??Infinity;if(!s||t<start||t>end)return 0;
 const rise=Number.isFinite(end)?Math.min(1.5,(end-start)*.4):1.5,u=clamp((t-start)/Math.max(1e-6,rise)),e=u*u*(3-2*u);
 return s*e*(Number.isFinite(end)?clamp((end-t)/.3):1);
}
export function muscleVisibility(spec:Pick<MuscleSpec,'start'|'end'>,t:number){
 const start=spec.start??0,end=spec.end??Infinity;if(t<start||t>end)return 0;
 return clamp((t-start)/.3)*(Number.isFinite(end)?clamp((end-t)/.3):1);
}
/** Default activation colour per group family (agonist red); callers may override with `color`. */
export const MUSCLE_COLOR='#e8323c';
