/**
 * Deterministic gait model (walk / jog / run) for the articulated cartoon3d character.
 * Pure functions of the scene clock: no frame state, no randomness.
 *
 * Biomechanics (one leg, phase u in [0,1), u=0 at initial contact):
 *  - stance [0,Î²): loading/contact (first 25 %), midstance, propulsion and toe-off (last 40 %, heel rises);
 *  - swing [Î²,1): early swing (knee flexes, foot lifts) and terminal swing (foot reaches forward for the next contact).
 *  Î² (duty factor) is 0.62 walking (double support), 0.42 jogging and 0.36 running (both feet airborne = flight).
 * The contralateral leg runs half a cycle later; each arm swings opposite to the leg of its side; the pelvis rotates
 * with the forward leg and the shoulders counter-rotate.
 *
 * Foot locking is exact by construction: a stance foot moves backwards in character space at the gait speed v,
 * while either the character root travels forward at v (`travel:'forward'`) or the ground scrolls back at v
 * (`travel:'inPlace'`, treadmill). Legs are solved with the existing two-bone IK, and the pelvis is lowered as much as
 * needed so no IK target is ever out of reach: segments are never stretched and feet never slide.
 * Coordinates: unscaled character-local units (ground y=0, +z = facing direction, scale size/3.4).
 */
import {solveArm,type V3} from './ArticulatedPose';
import {HIP_Y,SHIN,THIGH,type BodyPose,type Leg} from './BodyPosture';

export const GAITS=['walk','jog','run'] as const;
export type Gait=typeof GAITS[number];
export const FOOT_STRIKES=['heel','midfoot','forefoot'] as const;
export type FootStrike=typeof FOOT_STRIKES[number];
export const ARM_SWINGS=['relaxed','crossing','tense'] as const;
export type ArmSwing=typeof ARM_SWINGS[number];
export type SlowMotion={start:number,end:number,timeScale:number};
export type LocomotionSpec={gait:Gait,speed?:number,cadence?:number,strideLength?:number,start?:number,end?:number,
 footStrike?:FootStrike,overstride?:boolean,trunkLean?:number,armSwing?:ArmSwing,shoulders?:'relaxed'|'tense',
 travel?:'inPlace'|'forward',ground?:boolean,slowMotion?:SlowMotion[],guides?:{hipLine?:boolean,contact?:boolean}};
export type LegPhase='contact'|'midstance'|'propulsion'|'swing';

/** Character units per metre: the 0.80-unit leg stands for a ~0.90 m human leg. */
export const UNITS_PER_METRE=.89;
export const ANKLE_GROUND=HIP_Y-THIGH-SHIN;
/** Maximum hipâ€“ankle distance used for planning: just inside the IK limit (THIGH+SHIN-0.001). */
export const LEG_PLAN_REACH=THIGH+SHIN-.003;
const RAMP=.35;
const BASE:Record<Gait,{cadence:number,stride:number,duty:number,lift:number,lean:number,height:number,dip:number,width:number,yaw:number,land:number,span:number}>={
 walk:{cadence:110,stride:1.40,duty:.62,lift:.12,lean:3,height:1.07,dip:0,width:.20,yaw:.10,land:.18,span:.62},
 jog:{cadence:160,stride:1.80,duty:.42,lift:.22,lean:6,height:1.04,dip:.04,width:.17,yaw:.12,land:.12,span:.60},
 run:{cadence:175,stride:2.40,duty:.36,lift:.30,lean:8,height:1.03,dip:.06,width:.15,yaw:.14,land:.10,span:.62},
};
const STRIKE_PITCH:Record<FootStrike,number>={heel:.32,midfoot:.04,forefoot:-.30};
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const ease=(x:number)=>{const e=clamp(x,0,1);return e*e*(3-2*e);};
const lerp=(a:number,b:number,k:number)=>a+(b-a)*k;
const frac=(x:number)=>x-Math.floor(x);
const rotX=(v:V3,a:number):V3=>{const c=Math.cos(a),s=Math.sin(a);return [v[0],v[1]*c-v[2]*s,v[1]*s+v[2]*c];};
const add=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mix3=(a:V3,b:V3,k:number):V3=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];
const FOOT:V3=[0,-.07,.10];

/** Derived cycle parameters (character units, seconds). */
export function gaitParams(spec:LocomotionSpec){
 const b=BASE[spec.gait];
 const cadence=clamp(spec.cadence??(spec.speed&&spec.strideLength?spec.speed*120/spec.strideLength:b.cadence),40,220);
 const strideM=spec.strideLength??(spec.speed?spec.speed*120/cadence:b.stride);
 const duty=b.duty,period=120/cadence;// one stride = two steps
 const strideU=Math.min(strideM*UNITS_PER_METRE,b.span/duty);
 const span=strideU*duty,speedU=strideU/period;
 const strike=spec.footStrike??(spec.overstride||spec.gait==='walk'?'heel':'midfoot');
 const land=spec.overstride?.42:b.land;
 return {gait:spec.gait,cadence,period,duty,strideU,span,speedU,strike,land,lift:b.lift,height:b.height,dip:b.dip,width:b.width,yaw:b.yaw,
  lean:clamp(spec.trunkLean??b.lean,-10,30)*Math.PI/180,clampedStride:strideM*UNITS_PER_METRE>strideU+1e-9};
}
/** Local time scale (slow motion) at scene time t: the smallest scale among the intervals covering t, 1 elsewhere. */
export function timeScaleAt(spec:Pick<LocomotionSpec,'slowMotion'>,t:number){
 let k=1;for(const s of spec.slowMotion??[])if(t>=s.start&&t<s.end)k=Math.min(k,s.timeScale);return k;
}
/** Cycle time Ï„: integral of the local time scale since the start of the locomotion (exact, piecewise constant). */
export function cycleTime(spec:Pick<LocomotionSpec,'slowMotion'|'start'>,t:number){
 const t0=spec.start??0;if(t<=t0)return 0;
 const cuts=[t0,t,...(spec.slowMotion??[]).flatMap(s=>[s.start,s.end])].filter(x=>x>=t0&&x<=t).sort((a,b)=>a-b);
 let tau=0;for(let i=1;i<cuts.length;i++){const a=cuts[i-1],b=cuts[i];if(b>a)tau+=(b-a)*timeScaleAt(spec,(a+b)/2);}
 return tau;
}
/**
 * Cadence (steps/min) near the nominal one, within the natural range (-15 %/+18 %), whose stride is out of phase with the
 * quarters of the shot: the five evenly spaced views (0/25/50/75/100 %) are k = 1..4 quarters apart, so the cadence maximises
 * the smallest cycle offset ‖k·a‖ (a = cycles per quarter; best 0.2) and all five show different gait phases, not the
 * same pose every half shot. Without a shot length the nominal cadence is kept. Pure.
 */
export function shotCadence(nominal:number,shot?:number){
 if(!shot||!(shot>0))return nominal;
 let best=nominal,score=-Infinity;
 for(let c=Math.round(nominal*.85);c<=Math.round(nominal*1.18);c++){const a=shot/4*c/120;
  const s=Math.min(...[1,2,3,4].map(k=>{const u=frac(k*a);return Math.min(u,1-u);}))-.25*Math.abs(c-nominal)/nominal;if(s>score+1e-9){score=s;best=c;}}
 return best;
}
/** Amplitude 0..1: ramps in when the gait starts after the scene start and out before its end. */
export function locomotionWeight(spec:LocomotionSpec,t:number){
 const t0=spec.start??0;if(t<t0)return 0;if(spec.end!==undefined&&t>=spec.end)return 0;
 return (t0>0?ease((t-t0)/RAMP):1)*(spec.end!==undefined?ease((spec.end-t)/RAMP):1);
}
export function legPhase(u:number,duty:number):LegPhase{
 if(u<duty){const a=u/duty;return a<.25?'contact':a<.6?'midstance':'propulsion';}
 return 'swing';
}
/** Foot pitch (rad, + = toes up) along the cycle: strike angle at contact, flat in midstance, plantarflexed at toe-off. */
function footPitch(u:number,duty:number,p0:number){
 if(u<duty){const a=u/duty;return a<.25?lerp(p0,0,ease(a/.25)):a<.6?0:lerp(0,-.55,ease((a-.6)/.4));}
 const s=(u-duty)/(1-duty);return s<.5?lerp(-.55,-.2,ease(s/.5)):lerp(-.2,p0,ease((s-.5)/.5));
}
export type LocomotionState={k:number,tau:number,timeScale:number,pose:BodyPose,twist:number,pelvisYaw:number,shoulderLift:number,
 arms:[ReturnType<typeof solveArm>,ReturnType<typeof solveArm>],travel:number,groundShift:number,phases:[LegPhase,LegPhase],
 flight:boolean,contacts:[{point:V3,opacity:number},{point:V3,opacity:number}],params:ReturnType<typeof gaitParams>};

/** Whole-body gait pose at scene time t, or undefined when the locomotion is not active. */
export function locomotionState(spec:LocomotionSpec,t:number):LocomotionState|undefined{
 const k=locomotionWeight(spec,t);if(k<=0)return undefined;
 const g=gaitParams(spec),tau=cycleTime(spec,t),cyc=tau/g.period,p0=STRIKE_PITCH[g.strike];
 const zc=g.land*k,span=g.span*k;
 // Legs: index 0 = left (sign -1) starts at contact, right leg half a cycle later.
 const us=[frac(cyc),frac(cyc+.5)];
 const yaw=g.yaw*k*Math.cos(2*Math.PI*us[0]);
 const feet=us.map((u,i)=>{const sign=i?1:-1,x=sign*lerp(.22,g.width,k);
  let z:number,lift=0;
  if(u<g.duty)z=zc-span*(u/g.duty);
  else{const s=(u-g.duty)/(1-g.duty);z=(zc-span)+span*ease(s);lift=g.lift*k*Math.sin(Math.PI*s);}
  const pitch=footPitch(u,g.duty,p0)*k;
  const raise=Math.max(0,-Math.sin(pitch))*.12;
  return {ankle:[x,ANKLE_GROUND+raise+lift,z] as V3,pitch,u,sign};});
 // Lateral weight shift: the pelvis travels over the stance foot (peak at its midstance), ~4 cm walking, less when running.
 const sway=-(g.gait==='walk'?.035:.02)*k*Math.cos(2*Math.PI*(us[0]-g.duty/2));
 const hips=[-1,1].map(sign=>{const x=sign*.22;return [x*Math.cos(yaw)+sway,0,-x*Math.sin(yaw)] as V3;});
 // Pelvis height: gait nominal with a small midstance dip (running), lowered whenever a foot would be out of reach.
 const stanceDip=g.dip*k*Math.max(...us.map(u=>u<g.duty?Math.sin(Math.PI*u/g.duty):0));
 let hipY=lerp(HIP_Y,g.height,k)-stanceDip;
 feet.forEach((f,i)=>{const dx=f.ankle[0]-hips[i][0],dz=f.ankle[2]-hips[i][2];hipY=Math.min(hipY,f.ankle[1]+Math.sqrt(Math.max(0,LEG_PLAN_REACH**2-dx*dx-dz*dz)));});
 const legs=feet.map((f,i)=>{const hip:V3=[hips[i][0],hipY,hips[i][2]];const {elbow:knee,hand:ankle}=solveArm(hip,f.ankle,[0,0,1],THIGH,SHIN);
  return {hip,knee,ankle,toe:add(ankle,rotX(FOOT,-f.pitch))} as Leg;}) as [Leg,Leg];
 const lean=g.lean*k+(g.gait==='walk'?0:.03*k*Math.cos(4*Math.PI*us[0]));
 const pose:BodyPose={offset:[sway,hipY-HIP_Y,0],lean,legs,seat:false};
 // Arms (upper-body frame): contralateral swing, forward when the same-side leg is back.
 const style=spec.armSwing??'relaxed',tense=spec.shoulders==='tense'||style==='tense',shoulderLift=(tense?.09:0)*k;
 const run=g.gait!=='walk';
 const arms=[-1,1].map((sign,i)=>{const f=-Math.cos(2*Math.PI*us[i]),fw=(f+1)/2;
  const shoulder:V3=[sign*.42,1.99+shoulderLift,0];
  const rest:V3=[sign*.54,1.14,.03];
  let fwd:V3,back:V3,pole:V3;
  if(!run){fwd=[sign*.50,1.34,.40];back=[sign*.50,1.20,-.30];pole=[sign*.7,-.8,-.2];}// ~25° shoulder flexion with the elbow bending forward, ~20° extension back
  else if(style==='tense'){fwd=[sign*.34,1.82,.30];back=[sign*.40,1.66,-.06];pole=[sign*.5,-.3,-1];}
  else{fwd=[sign*.40,1.62,.38];back=[sign*.46,1.30,-.30];pole=[sign*.25,-.3,-1];}
  if(style==='crossing'&&run)fwd=[-sign*.08,1.58,.36];
  if(style==='crossing'&&!run)fwd=[sign*.10,1.24,.26];
  const target=mix3(rest,mix3(back,fwd,fw),k);
  return solveArm(shoulder,[target[0],target[1]+shoulderLift*.6,target[2]],pole);}) as LocomotionState['arms'];
 const travel=spec.travel==='forward'?g.speedU*tau:0,groundShift=spec.travel==='forward'?0:-g.speedU*tau;
 const strikeOffset=g.strike==='heel'?-.06:g.strike==='forefoot'?.10:.03;
 const contacts=feet.map(f=>{const st=f.u<g.duty,s=st?1:1-ease((f.u-g.duty)/(1-g.duty)/.25);
  return {point:[f.ankle[0],.006,f.ankle[2]+strikeOffset] as V3,opacity:st?1:Math.max(0,s)};}) as LocomotionState['contacts'];
 const phases=us.map(u=>legPhase(u,g.duty)) as [LegPhase,LegPhase];
 return {k,tau,timeScale:timeScaleAt(spec,t),pose,twist:-.7*yaw,pelvisYaw:yaw,shoulderLift,arms,travel,groundShift,phases,flight:phases.every(p=>p==='swing'),contacts,params:g};
}
/** Phase events of one leg within the cycle (fractions of a stride), for planning cuts and slow motion. */
export function gaitEvents(spec:LocomotionSpec){
 const g=gaitParams(spec);
 return {period:g.period,duty:g.duty,contact:0,midstance:g.duty*.42,toeOff:g.duty,midSwing:(1+g.duty)/2,flight:g.duty<.5};
}
export const RIG_POINTS=['hip','leftKnee','rightKnee','leftFoot','rightFoot','leftHand','rightHand','chest','head'] as const;
export type RigPoint=typeof RIG_POINTS[number];
/**
 * World-space position of a rig point of a cartoon3d character (for close-ups of feet, knees, hips or hands).
 * `pose`/`arms`/`upper` come from cartoonRig; travel is the locomotion root displacement.
 */
export function rigPointWorld(point:RigPoint,{position=[0,0,0],size=4,facing=0}:{position?:V3,size?:number,facing?:number},rig:{pose:BodyPose,arms:[{hand:V3},{hand:V3}],upper:{offset:V3,lean:number},travel?:number}):V3{
 const up=(p:V3):V3=>{const d:V3=[p[0],p[1]-HIP_Y,p[2]],c=Math.cos(rig.upper.lean),s=Math.sin(rig.upper.lean);return [d[0]+rig.upper.offset[0],HIP_Y+rig.upper.offset[1]+d[1]*c-d[2]*s,rig.upper.offset[2]+d[1]*s+d[2]*c];};
 const L=rig.pose.legs;
 const local:V3=point==='hip'?[0,L[0].hip[1],(L[0].hip[2]+L[1].hip[2])/2]:point==='leftKnee'?L[0].knee:point==='rightKnee'?L[1].knee:point==='leftFoot'?L[0].ankle:point==='rightFoot'?L[1].ankle
  :point==='leftHand'?up(rig.arms[0].hand):point==='rightHand'?up(rig.arms[1].hand):point==='chest'?up([0,1.80,.2]):up([0,2.72,0]);
 const sc=size/3.4,z=local[2]+(rig.travel??0),c=Math.cos(facing),s=Math.sin(facing);
 return [position[0]+sc*(local[0]*c+z*s),position[1]+sc*local[1],position[2]+sc*(-local[0]*s+z*c)];
}
