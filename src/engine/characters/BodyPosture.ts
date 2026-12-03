/**
 * Deterministic whole-body posture model for the articulated cartoon character.
 * Coordinates are unscaled character-local units (ground y=0, shoulders y≈2, scale size/3.4).
 * Pure functions only: no frame state, no randomness, so renders are reproducible.
 */
import {solveArm,type V3} from './ArticulatedPose';
import {bodyLook} from './Appearance';

export const POSTURES=['stand','sit','sitCrossLegs','squat','kneel','lie','hinge','hamstringStretch','seatedForwardFold','quadStretch','calfStretch','hipFlexorStretch'] as const;
/** Static stretches: held postures whose hands hold a body landmark or push a support, with subtle breathing sway. */
export const STRETCH_POSTURES:readonly Posture[]=['hamstringStretch','seatedForwardFold','quadStretch','calfStretch','hipFlexorStretch'];
/** Internal lift poses (not exposed as postures): supine on a weight bench with the feet on the floor. */
export type RigPosture=Posture|'benchSupine';
export const BENCH_TOP=.46;
export type Posture=typeof POSTURES[number];
export const BODY_LANDMARKS=['head','face','neck','chest','stomach','hip','thigh','knee','shin','foot'] as const;
export type BodyLandmark=typeof BODY_LANDMARKS[number];
export const LOWER_LANDMARKS:readonly BodyLandmark[]=['hip','thigh','knee','shin','foot'];

export const THIGH=.40, SHIN=.40, LEG_RADIUS=.13, HIP_Y=1.08, ANKLE_Y=.33;
export const PIVOT:V3=[0,HIP_Y,0];
export const SHOULDER_Y=1.99, ARM_REACH=.46+.43;
export const SEAT_TOP=.52;
/** Default top of the surface a lying body rests on (bed mattress), character-local units. */
export const LIE_HEIGHT=.55;
/** Supine trunk angle: slightly less than horizontal, the head resting on a pillow. */
export const LIE_LEAN=-1.40;
export type PostureOptions={lieHeight?:number};
/** Seated pelvis sits behind the standing feet, so a seat never appears under the feet before sitting down. */
export const SEAT_BACK=-.28;

const add=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a:V3,k:number):V3=>[a[0]*k,a[1]*k,a[2]*k];
const len=(a:V3)=>Math.hypot(...a);
const unit=(a:V3):V3=>len(a)>1e-7?mul(a,1/len(a)):[0,-1,0];
export const lerp3=(a:V3,b:V3,k:number):V3=>add(a,mul(sub(b,a),k));
const lerp=(a:number,b:number,k:number)=>a+(b-a)*k;

/** Leg described either by inverse kinematics (ankle + knee pole) or forward kinematics (thigh and shin directions). */
type LegSpec={hipX:number,ik?:{ankle:V3,pole:V3},fk?:{thigh:V3,shin:V3},toe:V3};
type PostureSpec={offset:V3,lean:number,legs:[LegSpec,LegSpec],seat:boolean};
export type Leg={hip:V3,knee:V3,ankle:V3,toe:V3};
export type BodyPose={offset:V3,lean:number,legs:[Leg,Leg],seat:boolean,stairs?:{ground:number,z:number,u:number}};

const FOOT_FLAT:V3=[0,-.12,.10];
const sitLeg=(sign:number):LegSpec=>({hipX:sign*.22,ik:{ankle:[sign*.24,ANKLE_Y,.40+SEAT_BACK],pole:[0,1,1]},toe:FOOT_FLAT});
/** Index 0 is the left leg (sign -1), index 1 the right leg (sign +1). */
function spec(posture:RigPosture,o:PostureOptions={}):PostureSpec{
 switch(posture){
 // Hip hinge (deadlift bottom, bending over): hips back, shins near vertical, trunk forward with a neutral spine.
 case 'hinge':return {offset:[0,-.28,-.26],lean:1.08,seat:false,legs:[-1,1].map(s=>({hipX:s*.24,ik:{ankle:[s*.26,ANKLE_Y,.04],pole:[s*.3,0,1]},toe:FOOT_FLAT})) as [LegSpec,LegSpec]};
 // Standing hamstring stretch: right heel forward on the floor (toes up, knee almost straight), hinge over it, support knee soft.
 case 'hamstringStretch':return {offset:[0,-.18,-.10],lean:.90,seat:false,legs:[
  {hipX:-.22,ik:{ankle:[-.22,ANKLE_Y,-.14],pole:[0,0,1]},toe:FOOT_FLAT},
  {hipX:.22,ik:{ankle:[.24,ANKLE_Y-.04,.40],pole:[0,1,.2]},toe:[0,.10,.10]}]};
 // Long sitting on the floor, legs extended together, folding forward to reach the feet.
 case 'seatedForwardFold':return {offset:[0,.26-HIP_Y,-.30],lean:.95,seat:false,legs:[-1,1].map(s=>({hipX:s*.17,fk:{thigh:[s*.02,-.04,1],shin:[0,0,1]},toe:[0,.11,.07]})) as [LegSpec,LegSpec]};
 // Standing quadriceps stretch: right knee points down beside the support knee, heel pulled to the glute by the right hand.
 case 'quadStretch':return {offset:[0,-.02,.04],lean:-.28,seat:false,legs:[
  {hipX:-.22,ik:{ankle:[-.20,ANKLE_Y,.02],pole:[0,0,1]},toe:[0,-.07,.10]},
  {hipX:.22,fk:{thigh:[0,-1,-.42],shin:[0,.90,-.44]},toe:[0,.02,-.12]}]};
 // Calf stretch against a wall: staggered stance, back leg straight with the heel down, front knee bent, body inclined.
 case 'calfStretch':return {offset:[0,-.10,.14],lean:.30,seat:false,legs:[
  {hipX:-.22,ik:{ankle:[-.22,ANKLE_Y,-.32],pole:[0,0,1]},toe:FOOT_FLAT},
  {hipX:.22,ik:{ankle:[.24,ANKLE_Y,.50],pole:[0,0,1]},toe:FOOT_FLAT}]};
 // Kneeling hip-flexor lunge: back knee and instep on the floor, front foot flat ahead, pelvis low and trunk upright.
 case 'hipFlexorStretch':return {offset:[0,.53-HIP_Y,0],lean:-.06,seat:false,legs:[
  {hipX:-.22,fk:{thigh:[0,-1,-.18],shin:[0,-.02,-1]},toe:[0,-.02,-.10]},
  {hipX:.22,ik:{ankle:[.24,ANKLE_Y,.62],pole:[0,1,1]},toe:FOOT_FLAT}]};
 // Supine on a bench (bench press): pelvis on the bench top, knees bent, feet flat on the floor ahead.
 case 'benchSupine':return {offset:[0,BENCH_TOP+.24-HIP_Y,0],lean:LIE_LEAN-.08,seat:false,legs:[-1,1].map(s=>({hipX:s*.24,ik:{ankle:[s*.40,ANKLE_Y,.56],pole:[s*.3,1,.6]},toe:FOOT_FLAT})) as [LegSpec,LegSpec]};
 // Supine on a surface at lieHeight: trunk rotated back around the hip pivot (front faces up), legs extended toward +z, toes up.
 case 'lie':{const h=o.lieHeight??LIE_HEIGHT;return {offset:[0,h+.24-HIP_Y,-.02+SEAT_BACK],lean:LIE_LEAN,seat:false,legs:[-1,1].map(s=>({hipX:s*.20,fk:{thigh:[s*.04,-.16,1],shin:[s*.02,.02,1]},toe:[0,.11,.07]})) as [LegSpec,LegSpec]};}
 case 'sit':return {offset:[0,-.40,-.02+SEAT_BACK],lean:.06,legs:[sitLeg(-1),sitLeg(1)],seat:true};
 case 'sitCrossLegs':return {offset:[0,-.40,-.02+SEAT_BACK],lean:.04,seat:true,legs:[
  {hipX:-.28,ik:{ankle:[-.28,ANKLE_Y,.52+SEAT_BACK],pole:[0,1,1]},toe:FOOT_FLAT},
  // Thigh-over-thigh cross (found by constrained search): right knee rests over the left thigh, shin hangs in front of the left knee.
  // Thick cartoon limbs allow ≤0.06 soft contact (clearance ≥0.20 for 0.26 summed radii), as real crossed legs do.
  {hipX:.10,fk:{thigh:[-.6,.8,.8],shin:[-.2,-.5,1]},toe:[0,-.06,.13]}]};
 // Hips back, trunk fairly upright and knees tracking outward over the feet: thighs stay visible beside the trunk.
 case 'squat':return {offset:[0,-.42,-.30],lean:.26,seat:false,legs:[-1,1].map(s=>({hipX:s*.26,ik:{ankle:[s*.36,ANKLE_Y,.08],pole:[s*.75,.3,1]},toe:FOOT_FLAT})) as [LegSpec,LegSpec]};
 case 'kneel':return {offset:[0,-.52,0],lean:.02,seat:false,legs:[-1,1].map(s=>({hipX:s*.22,fk:{thigh:[0,-1,.33],shin:[0,0,-1]},toe:[0,-.02,-.10]})) as [LegSpec,LegSpec]};
 default:return {offset:[0,0,0],lean:0,seat:false,legs:[-1,1].map(s=>({hipX:s*.22,ik:{ankle:[s*.22,HIP_Y-THIGH-SHIN,.02],pole:[0,0,1]},toe:[0,-.07,.10]})) as [LegSpec,LegSpec]};
 }
}
function legFrom(s:LegSpec,offset:V3):Leg{
 const hip:V3=[s.hipX,HIP_Y+offset[1],offset[2]];
 if(s.fk){const knee=add(hip,mul(unit(s.fk.thigh),THIGH)),ankle=add(knee,mul(unit(s.fk.shin),SHIN));return {hip,knee,ankle,toe:add(ankle,s.toe)};}
 const {elbow:knee,hand:ankle}=solveArm(hip,s.ik!.ankle,s.ik!.pole,THIGH,SHIN);
 return {hip,knee,ankle,toe:add(ankle,s.toe)};
}
export function postureSeat(p:RigPosture){return spec(p).seat;}
const viaSit=(p:RigPosture)=>p==='sitCrossLegs'||p==='lie';
/** Default transition length (s): crossing from/to standing chains two gestures (sit, then cross). */
export function defaultPostureDuration(to:Posture='stand',from?:Posture){return from&&from!==to&&(viaSit(to)||viaSit(from))&&to!=='sit'&&from!=='sit'?1.5:.9;}
export const posed=(p:RigPosture,o?:PostureOptions):BodyPose=>{const b=spec(p,o);return {offset:b.offset,lean:b.lean,legs:b.legs.map(l=>legFrom(l,b.offset)) as [Leg,Leg],seat:b.seat};};
const ease=(k:number)=>{const e=Math.max(0,Math.min(1,k));return e*e*(3-2*e);};
function mix(a:BodyPose,b:BodyPose,s:number,lift=0):BodyPose{
 const legs=[0,1].map(i=>{const A=a.legs[i],B=b.legs[i];
  // The crossing leg (index 1, forward-kinematic in sitCrossLegs) travels on an arc over the supporting knee instead of through it.
  const arc:V3=i===1&&lift?[0,Math.sin(Math.PI*s)*lift,Math.sin(Math.PI*s)*lift*.6]:[0,0,0];
  // Blend hip and ankle, then re-solve the knee with two-bone IK (pole = blended knee): bone lengths stay exact mid-transition.
  const hip=lerp3(A.hip,B.hip,s),ankleT=add(lerp3(A.ankle,B.ankle,s),arc),kneeT=add(lerp3(A.knee,B.knee,s),arc);
  const mid=lerp3(hip,ankleT,.5),{elbow:knee,hand:ankle}=solveArm(hip,ankleT,sub(kneeT,mid),THIGH,SHIN);
  return {hip,knee,ankle,toe:add(ankle,lerp3(sub(A.toe,A.ankle),sub(B.toe,B.ankle),s))};}) as [Leg,Leg];
 return {offset:lerp3(a.offset,b.offset,s),lean:lerp(a.lean,b.lean,s),legs,seat:a.seat||b.seat};
}
/**
 * Resolves the body pose. `k` (0..1) blends from `from` to `to`.
 * Crossing/uncrossing legs is phased through a plain sit (first sit down, then lift the leg over), as people do.
 */
export function resolvePosture(to:RigPosture='stand',from?:RigPosture,k=1,o?:PostureOptions):BodyPose{
 if(!from||from===to||k>=1)return posed(to,o);
 if(k<=0)return {...posed(from,o),seat:spec(from).seat||spec(to).seat};
 const cross=(p:RigPosture)=>p==='sitCrossLegs';
 // Lying down / getting up and crossing legs are phased through a plain sit, as people do.
 if((viaSit(to)||viaSit(from))&&from!=='sit'&&to!=='sit'){
  const split=viaSit(to)?.35:.65;
  const out=k<split?resolvePosture('sit',from,k/split,o):resolvePosture(to,'sit',(k-split)/(1-split),o);
  return {...out,seat:true};
 }
 const s=ease(k);
 return mix(posed(from,o),posed(to,o),s,cross(to)||cross(from)?.28:0);
}
/** Posture whose seat stays in the scene: the seat is placed once, where the seated pelvis will be (or was). */
export function seatPose(to:Posture='stand',from?:Posture):BodyPose|undefined{
 if(spec(to).seat)return posed(to);
 if(from&&spec(from).seat)return posed(from);
 return undefined;
}
/** Upper-body frame: points authored in standing coordinates are moved by offset and rotated forward by `lean` around the hip pivot. */
export function upperToLocal(p:V3,pose:Pick<BodyPose,'offset'|'lean'>):V3{
 const d=sub(p,PIVOT),c=Math.cos(pose.lean),s=Math.sin(pose.lean);
 return add(add(PIVOT,pose.offset),[d[0],d[1]*c-d[2]*s,d[1]*s+d[2]*c]);
}
export function localToUpper(p:V3,pose:Pick<BodyPose,'offset'|'lean'>):V3{
 const d=sub(sub(p,PIVOT),pose.offset),c=Math.cos(-pose.lean),s=Math.sin(-pose.lean);
 return add(PIVOT,[d[0],d[1]*c-d[2]*s,d[1]*s+d[2]*c]);
}
const HAND=.13;
function outside(p:V3,center:V3,radii:V3):V3{
 const d=sub(p,center),r:V3=[radii[0]+HAND,radii[1]+HAND,radii[2]+HAND];
 const q=Math.hypot(d[0]/r[0],d[1]/r[1],d[2]/r[2]);
 if(q>=1)return p;
 // Push forward (toward camera side, +z) when the point is near the body axis, otherwise radially.
 const dir:V3=Math.abs(d[0])<.05&&Math.abs(d[2])<.05?[0,0,1]:d;const n=unit([dir[0]/r[0],dir[1]/r[1],dir[2]/r[2]]);
 return add(center,[n[0]*r[0],n[1]*r[1],n[2]*r[2]]);
}
export const TORSO={center:[0,1.66,0] as V3,radii:[.49,.59,.32] as V3};
export const headCenterY=(scale:number)=>2.72-(1-scale)*.63;
/** Clears a character-local contact point out of the pelvis and (posed) torso volumes. */
export function clearOfBody(p:V3,pose:Pick<BodyPose,'offset'|'lean'>):V3{
 const pelvis=outside(p,[0,1.11+pose.offset[1],pose.offset[2]],[.38,.24,.29]);
 return upperToLocal(outside(localToUpper(pelvis,pose),TORSO.center,TORSO.radii),pose);
}
/** Landmark position. Upper-body landmarks are returned in the upper frame; lower-body landmarks in character-local space (clear of the trunk). */
export function landmark(pose:BodyPose,name:BodyLandmark,sign:number,headScale?:number,headRotation?:V3):{point:V3,space:'upper'|'local'}{
 const leg=pose.legs[sign<0?0:1];
 switch(name){
 case 'head':return {point:[sign*.40,2.78,.25],space:'upper'};
 case 'face':{
  const scale=headScale??bodyLook().head,[pitch,,roll]=headRotation??[0,0,0];
  // Cheek in head coordinates, transformed in the same Z then X order as the rendered head.
  const x=sign*.36,y=-.12,z=.42;
  const rolledY=x*Math.sin(roll)+y*Math.cos(roll);
  return {point:[
   scale*(x*Math.cos(roll)-y*Math.sin(roll)),
   headCenterY(scale)+scale*(rolledY*Math.cos(pitch)-z*Math.sin(pitch)),
   scale*(rolledY*Math.sin(pitch)+z*Math.cos(pitch)),
  ],space:'upper'};
 }
 case 'neck':return {point:[sign*.10,2.18,.30],space:'upper'};
 case 'chest':return {point:[sign*.16,1.86,.36],space:'upper'};
 case 'stomach':return {point:[sign*.10,1.56,.40],space:'upper'};
 case 'hip':return {point:clearOfBody(add(leg.hip,[sign*.14,.06,.06]),pose),space:'local'};
 case 'thigh':return {point:clearOfBody(add(lerp3(leg.hip,leg.knee,.6),[0,.12,.06]),pose),space:'local'};
 case 'knee':return {point:clearOfBody(add(leg.knee,[0,.13,.06]),pose),space:'local'};
 case 'shin':return {point:clearOfBody(add(lerp3(leg.knee,leg.ankle,.45),[0,.02,.14]),pose),space:'local'};
 default:return {point:add(leg.ankle,[0,.08,.18]),space:'local'};
 }
}
/** Extra forward lean (radians) needed so the shoulder can reach a character-local target; bounded so the trunk stays plausible. */
export function reachLean(pose:BodyPose,target:V3,sign:number,maxExtra=1.05){
 for(let i=0;i*.05<=maxExtra+1e-9;i++){const extra=Math.min(maxExtra,i*.05);
  const shoulder=upperToLocal([sign*.42,SHOULDER_Y,0],{offset:pose.offset,lean:pose.lean+extra});
  if(len(sub(target,shoulder))<=ARM_REACH-.03)return extra;
 }
 return maxExtra;
}
const reaches=(pose:BodyPose,target:V3,sign:number,extra:number)=>len(sub(target,upperToLocal([sign*.42,SHOULDER_Y,0],{offset:pose.offset,lean:pose.lean+extra})))<=ARM_REACH-.03;
/**
 * Whole-body plan for a hand→own-body contact. Seated/squat postures only lean the trunk; a standing body first bends
 * its knees (blend toward squat, `crouch` 0..1) before using a strong trunk lean, as people do to touch knee, shin or foot.
 */
export function touchPlan(posture:Posture,name:BodyLandmark,sign:number,o?:PostureOptions):{crouch:number,lean:number,pose:BodyPose,point:V3,space:'upper'|'local'}{
 const base=resolvePosture(posture,undefined,1,o),first=landmark(base,name,sign);
 if(first.space==='upper')return {crouch:0,lean:0,pose:base,...first};
 // Standing bends the knees toward a squat; lying curls up toward sitting (pelvis stays in place on the surface).
 if(posture==='stand'||posture==='lie')for(let ki=0;ki<=10;ki++){const k=ki/10;
  const pose=posture==='lie'?resolvePosture('sit','lie',k,o):resolvePosture('squat','stand',k),lm=landmark(pose,name,sign);
  for(let ei=0;ei<=(posture==='lie'?21:12);ei++){const extra=ei*.05;if(reaches(pose,lm.point,sign,extra))return {crouch:k,lean:extra,pose,...lm};}
 }
 return {crouch:0,lean:reachLean(base,first.point,sign),pose:base,...first};
}
/** Closest distance between segments ab and cd (used to test limb interpenetration). */
export function segmentDistance(p1:V3,q1:V3,p2:V3,q2:V3){
 const d1=sub(q1,p1),d2=sub(q2,p2),r=sub(p1,p2),dot=(x:V3,y:V3)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2];
 const a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,r),clamp=(x:number)=>Math.max(0,Math.min(1,x));
 let s=0,t=0;
 if(a<=1e-9&&e<=1e-9)return len(r);
 if(a<=1e-9)t=clamp(f/e);
 else{const c=dot(d1,r);if(e<=1e-9)s=clamp(-c/a);else{const b=dot(d1,d2),den=a*e-b*b;s=den>1e-9?clamp((b*f-c*e)/den):0;t=(b*s+f)/e;if(t<0){t=0;s=clamp(-c/a);}else if(t>1){t=1;s=clamp((b-c)/a);}}}
 return len(sub(add(p1,mul(d1,s)),add(p2,mul(d2,t))));
}

const rotX=(v:V3,a:number):V3=>{const c=Math.cos(a),n=Math.sin(a);return [v[0],v[1]*c-v[2]*n,v[1]*n+v[2]*c];};
/** Startle envelope (0..1): ~80 ms attack, recovered by 0.6 s, as a hypnic jerk or acoustic startle reflex. */
export function startleEnvelope(tau:number){if(tau<=0)return 0;if(tau<.08)return ease(tau/.08);return 1-ease((tau-.08)/.52);}
/**
 * Whole-body startle applied to a resolved pose. Legs move as rigid rotations about hip and knee, so segment
 * lengths are preserved exactly; the trunk lifts (lying) or jerks back (sitting/standing) and the body jolts up.
 */
export function applyStartle(pose:BodyPose,posture:Posture,k:number):BodyPose{
 if(k<=0)return pose;
 const lying=posture==='lie',standing=posture==='stand';
 const dy=(lying?.10:standing?.07:.05)*k;
 const legs=pose.legs.map((l,i)=>{const side=i?1.12:.9;
  const hipA=standing?0:-(lying?.55:.25)*k*side,kneeA=standing?0:(lying?.75:-.55)*k*side;
  const knee=add(l.hip,rotX(sub(l.knee,l.hip),hipA));
  const ankle=add(knee,rotX(rotX(sub(l.ankle,l.knee),hipA),kneeA));
  const toe=add(ankle,rotX(rotX(sub(l.toe,l.ankle),hipA),kneeA));
  const up:V3=[0,dy,0];return {hip:add(l.hip,up),knee:add(knee,up),ankle:add(ankle,up),toe:add(toe,up)};}) as [Leg,Leg];
 return {...pose,offset:add(pose.offset,[0,dy,0]),lean:pose.lean+(lying?.42:-.12)*k,legs};
}

/**
 * Hand contacts of a static stretch (index 0 left hand, 1 right hand), in character-local space unless `space` says
 * 'upper'. Points are derived from the resolved legs, so hands stay on the body during transitions and breathing.
 * `wall` (calfStretch) is the local z of the support surface the palms push against.
 */
export const CALF_WALL_Z=1.22;
export function stretchHands(posture:Posture,pose:BodyPose):[{point:V3,space:'upper'|'local'},{point:V3,space:'upper'|'local'}]|undefined{
 const [L,R]=pose.legs;
 switch(posture){
 // Both palms slide down the front (straight) leg, just above the knee.
 case 'hamstringStretch':return [{point:add(lerp3(L.knee,L.hip,.35),[-.06,.12,.12]),space:'local'},{point:add(lerp3(R.knee,R.ankle,.15),[.04,.14,.04]),space:'local'}];
 // Hands reach along the extended shins toward the feet.
 case 'seatedForwardFold':return [0,1].map(i=>{const l=pose.legs[i];return {point:add(lerp3(l.knee,l.ankle,.85),[0,.17,.02]),space:'local' as const};}) as [{point:V3,space:'local'},{point:V3,space:'local'}];
 // Right hand grips the raised ankle behind the glute; left arm out to the side for balance.
 case 'quadStretch':return [{point:[-.98,1.80,.22],space:'upper'},{point:add(R.ankle,[.08,.07,-.02]),space:'local'}];
 // Palms flat on the wall at shoulder height.
 case 'calfStretch':return [-1,1].map(s=>({point:[s*.36,1.80+pose.offset[1],CALF_WALL_Z-.13],space:'local' as const})) as [{point:V3,space:'local'},{point:V3,space:'local'}];
 // Hands rest on the front knee.
 case 'hipFlexorStretch':return [{point:[-.56,1.34,.12],space:'upper'},{point:add(R.knee,[.12,.14,.02]),space:'local'}];
 default:return undefined;
 }
}

/** Stair geometry of stairStep in rig units: rise, tread and how far behind the ankle's rest position a foot leaves its step
 *  (the leg is straight at rest, so the foot path sits mostly ahead of the hip). `base`: rises between the floor and the
 *  lowest tread a foot stands on, so the trailing foot pushes off a step (never the bare floor), also on the first frame.
 *  `carry`: during the lift the swing foot first moves back slightly faster than its step, so the toe clears the riser ahead. */
export const STAIR={rise:.2,tread:.32,back:.25,base:1,carry:1.1};
/** Climbing a staircase that scrolls down and back under the body (stays in place, like a stair machine).
 *  The stance foot rides its step from one rise up to the floor while that leg extends; the swing foot arcs onto the
 *  next step. Knees by planar 2-bone IK, so hip and knee really flex. `stairs` tells the renderer where to draw the steps. */
export function stairStep(p:BodyPose,t:number,period=1.1):BodyPose{
 const c=2*t/period,n=Math.floor(c),u=c-n,{rise:R,tread:T,back:B,carry:A}=STAIR;
 const e=(x:number)=>{const k=Math.min(1,Math.max(0,x));return k*k*(3-2*k);};
 // swing: the foot first rises while drifting back a little faster than the scrolling steps (toe clear of the approaching
 // riser), then travels forward; (1+A)·e−A·u still lands exactly at the next stance start (continuous at u=0 and u=1)
 const legs=p.legs.map((leg,i)=>{
  const G=leg.ankle[1],z0=leg.ankle[2],stance=(n+i)%2===0;
  const ankle:V3=stance?[leg.ankle[0],G+R*(1-u),z0+T*(1-u-B)]:[leg.ankle[0],G+R*e(u/.4)+.12*Math.sin(Math.PI*u),z0+T*((1+A)*e((u-.2)/.8)-A*u-B)];
  const dy=ankle[1]-leg.hip[1],dz=ankle[2]-leg.hip[2],L=Math.min(THIGH+SHIN-1e-3,Math.hypot(dy,dz));
  const a=(THIGH*THIGH-SHIN*SHIN+L*L)/(2*L),h=Math.sqrt(Math.max(0,THIGH*THIGH-a*a)),uy=dy/L,uz=dz/L;
  // knee bends forward (+z): perpendicular of the hip→ankle direction in the sagittal plane
  const knee:V3=[(leg.hip[0]+ankle[0])/2,leg.hip[1]+uy*a+uz*h,leg.hip[2]+uz*a-uy*h];
  // the foot keeps its resting (flat) pitch so the sole lies on the tread, not toes-down through it
  return {hip:leg.hip,knee,ankle,toe:add(ankle,sub(leg.toe,leg.ankle))};
 }) as [Leg,Leg];
 // ground/z: resting ankle, the fixed reference of the staircase (the animated ankles move with the steps)
 return {...p,lean:p.lean+.2,legs,stairs:{ground:p.legs[0].ankle[1],z:p.legs[0].ankle[2],u}};
}
/** Steps drawn under stairStep for a rig scaled by K about the hip (K=1 cartoon proportions): tread top above the floor,
 *  tread centre z and depth. Step j=1 carries the stance foot: the shoe toe ends at its riser and the heel overhangs the nosing. */
export const TREAD_AHEAD=.16;
export function stairTreads(s:{z:number,u:number},hipZ:number,K:number):{j:number,top:number,z:number,depth:number}[]{
 return [-2,-1,0,1,2,3,4,5,6].map(j=>({j,top:K*STAIR.rise*(j+STAIR.base-s.u),z:hipZ+K*(s.z+STAIR.tread*(j-s.u-STAIR.back)-hipZ)+TREAD_AHEAD,depth:K*STAIR.tread})).filter(q=>q.top>.005);
}
/** Climbing in place: alternating step-ups (hip ~70° and knee bent, shin vertical) with a forward lean.
 *  Stairs are not drawn; the motion alone reads as climbing. Pure function of time (deterministic). */
export function climbStep(p:BodyPose,t:number,period=1.1):BodyPose{
 const legs=p.legs.map((leg,i)=>{
  const s=Math.max(0,Math.sin(2*Math.PI*t/period+i*Math.PI)),k=s*s*(3-2*s),a=1.2*k;
  const knee:V3=[leg.hip[0],leg.hip[1]-THIGH*Math.cos(a),leg.hip[2]+THIGH*Math.sin(a)];
  const ankle:V3=[knee[0],knee[1]-SHIN,knee[2]-.04*k];
  return k<.001?leg:{hip:leg.hip,knee,ankle,toe:add(ankle,FOOT_FLAT)};
 }) as [Leg,Leg];
 return {...p,lean:p.lean+.16,legs};
}
