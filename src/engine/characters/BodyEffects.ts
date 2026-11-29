/**
 * Didactic body overlays for the articulated cartoon3d character, all anchored to the posed rig:
 *  - x-ray skeleton (schematic bones following posture and locomotion),
 *  - impact wave travelling along a configurable joint chain at every foot contact,
 *  - pain highlights on body zones, pulsing with the foot strike or on their own clock.
 * Pure functions of the rig and the scene clock (no frame state, no randomness). Every point is returned in
 * unscaled character-local space (the frame of the legs), so the renderer can draw it in one group.
 */
import type {V3} from './ArticulatedPose';
import {PIVOT,type BodyPose} from './BodyPosture';
import {cycleTime,gaitParams,locomotionWeight,type LocomotionSpec} from './Locomotion';

export const SKELETON_MODES=['none','xray'] as const;
export type SkeletonMode=typeof SKELETON_MODES[number];
export const BODY_JOINTS=['toe','ankle','knee','hip','pelvis','lumbar','thoracic','neck','head','shoulder','elbow','wrist'] as const;
export type BodyJoint=typeof BODY_JOINTS[number];
export const PAIN_ZONES=['foot','ankle','knee','hip','lumbar','thoracic','neck','shoulder','elbow','wrist'] as const;
export type PainZone=typeof PAIN_ZONES[number];
export const EFFECT_SIDES=['left','right','both'] as const;
export type EffectSide=typeof EFFECT_SIDES[number];
export const PAIN_SYNCS=['footStrike','pulse','steady'] as const;
export type PainSync=typeof PAIN_SYNCS[number];
export const DEFAULT_IMPACT_CHAIN:readonly BodyJoint[]=['ankle','knee','hip','lumbar'];
export const IMPACT_COLOR='#F59E0B';
export const PAIN_COLOR='#EF4444';

export type ImpactWaveSpec={chain?:BodyJoint[],color?:string,intensity?:number,side?:EffectSide,duration?:number,times?:number[],start?:number,end?:number};
export type PainHighlightSpec={zone:PainZone,side?:EffectSide,color?:string,intensity?:number,start?:number,end?:number,sync?:PainSync,size?:number};
export type EffectArm={shoulder:V3,elbow:V3,hand:V3};
/** Posed rig as drawn: legs in local space, arms in the upper frame, and the upper-body transform. */
export type EffectRig={pose:BodyPose,arms:[EffectArm,EffectArm],upper:{offset:V3,lean:number,twist?:number},hipCenter:V3,legSwing?:[number,number]};

const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const frac=(x:number)=>x-Math.floor(x);
const lerp3=(a:V3,b:V3,k:number):V3=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
export const dist3=(a:V3,b:V3)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

/** Upper (torso) frame → character-local, exactly as CartoonCharacter3D nests its groups (Euler XYZ: lean then twist). */
export function upperToLocal(q:V3,upper:EffectRig['upper']):V3{
 const d:V3=[q[0]-PIVOT[0],q[1]-PIVOT[1],q[2]-PIVOT[2]];
 const cy=Math.cos(upper.twist??0),sy=Math.sin(upper.twist??0);
 const r1:V3=[d[0]*cy+d[2]*sy,d[1],-d[0]*sy+d[2]*cy];
 const cx=Math.cos(upper.lean),sx=Math.sin(upper.lean);
 const r2:V3=[r1[0],r1[1]*cx-r1[2]*sx,r1[1]*sx+r1[2]*cx];
 return [PIVOT[0]+upper.offset[0]+r2[0],PIVOT[1]+upper.offset[1]+r2[1],PIVOT[2]+upper.offset[2]+r2[2]];
}
/** Spine landmarks in the upper frame (posterior third of the trunk, gentle lumbar lordosis). */
const SPINE_UPPER={sacrum:[0,1.16,-.13] as V3,lumbar:[0,1.36,-.16] as V3,thoracic:[0,1.80,-.17] as V3,neck:[0,2.30,-.06] as V3,head:[0,2.72,0] as V3};
const legPoint=(rig:EffectRig,i:number,p:V3):V3=>{
 const a=rig.legSwing?.[i]??0;if(!a)return p;
 const h=rig.pose.legs[i].hip,d:V3=[p[0]-h[0],p[1]-h[1],p[2]-h[2]],c=Math.cos(a),s=Math.sin(a);
 return [h[0]+d[0],h[1]+d[1]*c-d[2]*s,h[2]+d[1]*s+d[2]*c];
};
/** Character-local position of a joint (sign −1 = left, +1 = right; ignored for axial joints). */
export function jointPoint(rig:EffectRig,joint:BodyJoint,sign:number):V3{
 const i=sign<0?0:1,leg=rig.pose.legs[i],arm=rig.arms[i],up=(q:V3)=>upperToLocal(q,rig.upper);
 switch(joint){
 case 'toe':return legPoint(rig,i,leg.toe);
 case 'ankle':return legPoint(rig,i,leg.ankle);
 case 'knee':return legPoint(rig,i,leg.knee);
 case 'hip':return leg.hip;
 case 'pelvis':return rig.hipCenter;
 case 'lumbar':return up(SPINE_UPPER.lumbar);
 case 'thoracic':return up(SPINE_UPPER.thoracic);
 case 'neck':return up(SPINE_UPPER.neck);
 case 'head':return up(SPINE_UPPER.head);
 case 'shoulder':return up(arm.shoulder);
 case 'elbow':return up(arm.elbow);
 case 'wrist':return up(arm.hand);
 }
}
export type Bone={a:V3,b:V3,r:number,kind:'long'|'vertebra'|'pelvis'|'rib'|'joint'};
/**
 * Schematic skeleton on the posed rig: segmented spine (5 lumbar + 7 thoracic/cervical vertebrae), pelvis,
 * femur, tibia, foot, humerus, forearm, clavicles and four rib hoops. Long bones join the rig joints, so their
 * lengths equal the rig segments in every pose (they never stretch).
 */
export function skeletonBones(rig:EffectRig):Bone[]{
 const up=(q:V3)=>upperToLocal(q,rig.upper),out:Bone[]=[];
 for(const sign of [-1,1]){
  const i=sign<0?0:1,leg=rig.pose.legs[i],arm=rig.arms[i];
  const hip=leg.hip,knee=legPoint(rig,i,leg.knee),ankle=legPoint(rig,i,leg.ankle),toe=legPoint(rig,i,leg.toe);
  out.push({a:hip,b:knee,r:.045,kind:'long'},{a:knee,b:ankle,r:.04,kind:'long'},{a:ankle,b:toe,r:.03,kind:'long'});
  out.push({a:up(arm.shoulder),b:up(arm.elbow),r:.038,kind:'long'},{a:up(arm.elbow),b:up(arm.hand),r:.032,kind:'long'});
  out.push({a:up([sign*.06,2.18,.02]),b:up(arm.shoulder),r:.025,kind:'long'});
  for(const p of [hip,knee,ankle,up(arm.shoulder),up(arm.elbow)])out.push({a:p,b:p,r:.06,kind:'joint'});
  out.push({a:rig.hipCenter,b:[hip[0],hip[1]+.12,hip[2]-.02],r:.07,kind:'pelvis'});
 }
 // Spine: 12 vertebrae from sacrum to neck; the 5 lumbar ones are the largest.
 const pts=[SPINE_UPPER.sacrum,SPINE_UPPER.lumbar,SPINE_UPPER.thoracic,SPINE_UPPER.neck];
 const along=(u:number):V3=>{const x=u*(pts.length-1),k=Math.min(pts.length-2,Math.floor(x));return lerp3(pts[k],pts[k+1],x-k);};
 for(let v=0;v<12;v++){const u0=v/12+.012,u1=(v+1)/12-.012;out.push({a:up(along(u0)),b:up(along(u1)),r:v<5?.06:.045,kind:'vertebra'});}
 for(let k=0;k<4;k++){const y=1.66+k*.13;out.push({a:up([0,y,-.02]),b:up([0,y,-.02]),r:.34-.035*k-(k===0?.02:0),kind:'rib'});}
 return out;
}

/** Most recent foot contact of the locomotion at scene time t: cycle-time elapsed since it and the leg sign. */
export type FootContact={sign:number,since:number};
export function footContacts(spec:LocomotionSpec,t:number):FootContact[]{
 if(locomotionWeight(spec,t)<=0)return [];
 const g=gaitParams(spec),tau=cycleTime(spec,t),cyc=tau/g.period;
 // Leg 0 (left) strikes at cycle 0, leg 1 (right) half a stride later (see Locomotion.ts).
 return [[-1,0],[1,.5]].flatMap(([sign,off])=>cyc-off<0?[]:[{sign,since:frac(cyc-off)*g.period}]);
}
/** Contacts from explicit scene times (no locomotion): alternating feet unless a side is fixed. */
export function timedContacts(times:number[],t:number,side:EffectSide='both'):FootContact[]{
 const past=[...times].sort((a,b)=>a-b).map((x,i)=>({x,sign:side==='left'?-1:side==='right'?1:i%2?1:-1})).filter(c=>c.x<=t);
 const last=new Map<number,number>();for(const c of past)last.set(c.sign,c.x);
 return [...last].map(([sign,x])=>({sign,since:t-x}));
}
const sideOk=(side:EffectSide|undefined,sign:number)=>!side||side==='both'||(side==='left')===(sign<0);
const inWindow=(s:{start?:number,end?:number},t:number)=>t>=(s.start??0)&&(s.end===undefined||t<=s.end);
const windowFade=(s:{start?:number,end?:number},t:number)=>!inWindow(s,t)?0:(s.start?clamp((t-s.start)/.25):1)*(s.end===undefined?1:clamp((s.end-t)/.25));
export function contactsFor(spec:{times?:number[],side?:EffectSide},locomotion:LocomotionSpec|undefined,t:number){
 const c=spec.times?.length?timedContacts(spec.times,t,spec.side):locomotion?footContacts(locomotion,t):[];
 return c.filter(x=>sideOk(spec.side,x.sign)).sort((a,b)=>a.since-b.since);
}
export type ImpactWaveState={sign:number,progress:number,strength:number,path:V3[],head:V3,ring:number};
/** Point at arc-length fraction u (0..1) of a polyline. */
export function alongPath(path:V3[],u:number):V3{
 const L=path.slice(1).map((p,i)=>dist3(path[i],p)),total=L.reduce((a,b)=>a+b,0);
 let d=clamp(u)*total;for(let i=0;i<L.length;i++){if(d<=L[i]||i===L.length-1)return lerp3(path[i],path[i+1],L[i]>0?clamp(d/L[i]):0);d-=L[i];}
 return path[path.length-1];
}
/** Impact wave at scene time t: front position along the chain of the leg that last touched down, or undefined. */
export function impactWaveState(spec:ImpactWaveSpec,locomotion:LocomotionSpec|undefined,rig:EffectRig,t:number):ImpactWaveState|undefined{
 const fade=windowFade(spec,t);if(fade<=0)return undefined;
 const dur=spec.duration??.42,c=contactsFor(spec,locomotion,t)[0];if(!c||c.since>dur)return undefined;
 const chain=spec.chain?.length?spec.chain:DEFAULT_IMPACT_CHAIN;
 const path=chain.map(j=>jointPoint(rig,j,c.sign));
 const progress=clamp(c.since/dur);
 return {sign:c.sign,progress,strength:clamp(spec.intensity??.9)*fade*(1-.35*progress),path,head:alongPath(path,progress),ring:clamp(c.since/(dur*.6))};
}
/** Pain highlight amplitude 0..1 at time t: decays after each foot strike, sinus pulse or steady. */
export function painAmplitude(spec:PainHighlightSpec,locomotion:LocomotionSpec|undefined,t:number,impact?:ImpactWaveSpec):number{
 const fade=windowFade(spec,t);if(fade<=0)return 0;
 const base=clamp(spec.intensity??.9);
 const sync=spec.sync??(locomotion||impact?.times?.length?'footStrike':'pulse');
 if(sync==='steady')return fade*base;
 if(sync==='footStrike'){
  const c=contactsFor({times:impact?.times,side:spec.side==='both'?undefined:spec.side},locomotion,t)[0];
  // Resting glow 0.45 so the zone stays readable between strikes; spike to 1 at each contact.
  const spike=c?Math.exp(-c.since/.22):0;
  return fade*base*(.45+.55*spike);
 }
 return fade*base*(.6+.4*(.5+.5*Math.sin((t-(spec.start??0))*Math.PI*2*1.1)));
}
/** Character-local anchor points of a pain zone (one per side for paired zones, slightly off the bone toward the skin). */
export function painAnchors(spec:Pick<PainHighlightSpec,'zone'|'side'>,rig:EffectRig):{point:V3,sign:number,radius:number}[]{
 const axial=['lumbar','thoracic','neck'].includes(spec.zone);
 const signs=axial?[0]:spec.side==='left'?[-1]:spec.side==='right'?[1]:[-1,1];
 const back=(p:V3)=>upperToLocal(p,rig.upper),R:Record<PainZone,number>={foot:.13,ankle:.12,knee:.15,hip:.17,lumbar:.18,thoracic:.18,neck:.12,shoulder:.16,elbow:.12,wrist:.10};
 return signs.map(sign=>{
  let point:V3;
  switch(spec.zone){
  case 'lumbar':point=back([0,1.38,-.24]);break;
  case 'thoracic':point=back([0,1.82,-.26]);break;
  case 'neck':point=back([0,2.24,-.14]);break;
  case 'foot':point=lerp3(jointPoint(rig,'ankle',sign),jointPoint(rig,'toe',sign),.6);break;
  default:point=jointPoint(rig,spec.zone as BodyJoint,sign);
  }
  return {point,sign,radius:R[spec.zone]};
 });
}
