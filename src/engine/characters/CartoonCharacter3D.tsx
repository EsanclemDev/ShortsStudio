import {EmoteSprite} from './EmoteSprite';
import {LAYER,partLayer} from './RenderLayers';
import React from 'react';
import {useCurrentFrame,useVideoConfig} from 'remotion';
import {Quaternion,Vector3,type BufferGeometry} from 'three';
import type {entityProps} from '../director/schemas/EntitySchema';
import {armTarget,solveArm,type V3} from './ArticulatedPose';
import {PIVOT,SEAT_TOP,LIE_HEIGHT,BENCH_TOP,STRETCH_POSTURES,CALF_WALL_Z,stretchHands,type Posture,type BodyPose,headCenterY,landmark,lerp3,localToUpper,upperToLocal,resolvePosture,climbStep,stairStep,stairTreads,STAIR,seatPose,touchPlan,defaultPostureDuration,applyStartle,startleEnvelope} from './BodyPosture';
import {cycleTime,gaitParams,locomotionState,shotCadence,type LocomotionState,type LocomotionSpec} from './Locomotion';
import {liftFrame,BAR_HALF,PLATE_X,PLATE_RADIUS,BENCH,type LiftFrame} from './LiftExercise';
import {bodyLook,shadeColor as shade,REALISTIC_LEG_SCALE,type BodyLook} from './Appearance';
import {RealisticMaterial,surfaceKind} from './RealisticMaterial';
import {TORSO_BASE,TORSO_PROFILE,torsoPoints,PELVIS_PROFILE,PELVIS_DEPTH,pelvisPoints,deltoidCap,UPPER_ARM_RADII} from './SculptedTorso';
import {gripFor,handShape} from './RealisticHand';
import {faceAct,type Mood} from './RealisticFace';
import {NECK,neckHeadMotion,realisticHeadGeometry,realisticNeckGeometry,skinNeckGeometry} from './RealisticHead';
import {SHOE_PARTS,SOLE_DROP,footShadow,shoeQuaternion,soleBottom,type ShoeTone} from './RealisticShoe';
import {useEntityAppearFrame} from '../director/timeline/EntityClock';
import {useSceneShotBefore,useSceneShotFrames} from './SceneShot';
import type {ShotBefore} from '../director/timeline/Continuity';
import {LEG_MUSCLE_GROUPS,MUSCLE_COLOR,muscleActivation,muscleFrames,muscleSwell,muscleVisibility,type BodyRegion,type MuscleFrame,type MuscleRig} from '../anatomy/MuscleRig';
import {RigMuscle3D} from '../anatomy/RigMuscle3D';
import {ContactShadow} from '../lighting/ContactShadow';
import type {EffectRig} from './BodyEffects';
import {ImpactWave3D,PainHighlight3D,XraySkeleton} from './BodyEffects3D';
type Props=ReturnType<typeof entityProps.character.parse>;
const smooth=(x:number)=>{const e=Math.max(0,Math.min(1,x));return e*e*(3-2*e);};
const clamp01=(x:number)=>Math.max(0,Math.min(1,x));
/** Both leg segments share this radius, so a straight leg reads as one capsule and bending never changes thickness. */
export const LIMB_R=.13;
/** Sphere tessellation of body balls; realistic tapers use the same radial count so the cylinder rim and the end-cap equator share vertices (a 20-vs-28 mismatch drew a sawtooth seam on the neck). */
export const BALL_SEGMENTS=[28,20] as const,TAPER_SEGMENTS=BALL_SEGMENTS[0];
/** Realistic head-frame balls (hair cap, brows, beard) use the head mesh density: coarse facets crossing the head at a shallow angle drew a jagged hairline. */
export const HEAD_DETAIL_SEGMENTS=[64,48] as const;
const SHIN_LEN=.40;
const SEATED_POSTURES:readonly string[]=['sit','sitCrossLegs','kneel'];
type RigInput=Pick<Props,'expression'|'action'|'actionFrom'|'actionBlend'|'gestureHand'|'handTarget'|'posture'|'postureFrom'|'postureDuration'|'postureCycle'|'bodyTouch'|'seat'|'muscles'|'lieHeight'|'startleAt'|'startleIntensity'|'restPhase'|'locomotion'|'workout'|'appearance'>;
export type CharacterClock={t:number,ts:number,sceneT:number,shot?:number,before?:{shot:number,gait?:'walk'|'run',locomotion?:LocomotionSpec}[]};
/**
 * Character clocks: `t` acting time, `ts` posture time since entering the scene (scaled), `sceneT` scene seconds (unscaled),
 * `shot` seconds from the sceneT origin to the end of the current scene, given the entity's frames in that scene
 * (sceneFrames, from its appear frame): a character continuous across scenes measures each shot, not its whole span.
 * `before`: the shot (s) of each earlier scene of the continuous span (beforeFrames, in order), measured like `shot`, with its visible gait (implicit walk/run or explicit locomotion).
 */
/** preroll: los grupos que arrancan con el plano (start 0) se ven ya activos e hinchados en el primer fotograma; los que empiezan después no cambian. */
export function prerolledMuscle<T extends {start?:number,end?:number}>(spec:T,t:number,preroll:number):[T,number]{return preroll>0&&!spec.start?[{...spec,...(spec.end!==undefined&&{end:spec.end+preroll})},t+preroll]:[spec,t];}
/** preroll (s): el reloj de transiciones (ts: postura, toque, mezcla de acción) arranca adelantado, así el primer fotograma ya muestra la acción asentada (gancho visual). t (reposo/bucle) y sceneT no cambian. */
export function characterClock(frame:number,fps:number,appear:number,{startFrame=0,animationSpeed=1,animationOffset=0,preroll=0}:{startFrame?:number,animationSpeed?:number,animationOffset?:number,preroll?:number},sceneFrames?:number,beforeFrames?:ShotBefore[]):CharacterClock{
 let a=appear-(beforeFrames??[]).reduce((s,b)=>s+b.frames,0);
 const before=beforeFrames?.length?beforeFrames.map(({frames:f,gait,locomotion})=>{const s=Math.max(0,a+f-Math.max(startFrame,a))/fps;a+=f;return {shot:s,...(gait&&{gait}),...(locomotion&&{locomotion})};}):undefined;
 return {...(before&&{before}),...(sceneFrames!==undefined&&{shot:Math.max(0,appear+sceneFrames-Math.max(startFrame,appear))/fps}),t:Math.max(0,(frame-startFrame)/fps*animationSpeed+animationOffset),ts:Math.max(0,(frame-Math.max(startFrame,appear))/fps*animationSpeed)+preroll,sceneT:Math.max(0,(frame-Math.max(startFrame,appear))/fps)};
}
/** Time (s) the rig feeds to locomotionState: scene time plus, for an implicit gait, the phase carried from earlier shots of a
 * continuous span (an explicit locomotion restarts its own clock each shot). Pure; shared with the camera's looking room. */
export function gaitTime(p:{locomotion?:LocomotionSpec},gait:LocomotionSpec,{sceneT,before}:Pick<CharacterClock,'sceneT'|'before'>){
 const carried=p.locomotion?0:(before??[]).reduce((c,b)=>b.locomotion?cycleTime(b.locomotion,b.shot)/gaitParams(b.locomotion).period:c+(b.gait?b.shot*shotCadence(gaitParams({gait:b.gait}).cadence,b.shot)/120:0),0)*120/gaitParams(gait).cadence;
 return sceneT+carried;
}
/**
 * Weight (0..1) of a posture family during a transition, continuous in time: the arms join the destination
 * pose in the later part of the gesture (0.35→0.95 of it) and leave the origin pose in its first 45 %.
 */
export function postureWeight(inFamily:(p:string)=>boolean,posture:string,postureFrom:string|undefined,settle:number){
 const to=inFamily(posture),from=!!postureFrom&&postureFrom!==posture&&inFamily(postureFrom);
 if(!postureFrom||postureFrom===posture||settle>=1)return to?1:0;
 if(to&&from)return 1;
 if(to)return smooth((settle-.35)/.6);
 if(from)return 1-smooth(settle/.45);
 return 0;
}
/**
 * Pure whole-body rig of the cartoon character at a given clock: legs (BodyPosture), upper-body frame, solved arms
 * and vertical bounce. Every output is continuous in time (no booleans switching geometry between frames), so
 * posture transitions, contacts and highlighted muscles never pop. The React component only draws this.
 */
export function cartoonRig(p:RigInput,clock:CharacterClock){
 const rig=rigAt(p,clock);
 // Action switch (actionFrom/actionBlend): legs, trunk, bounce, head and arms travel from the previous action's rig
 // (a stride settling into a stance, the gait arm swing easing into a gesture). Outside the blend window the rig is untouched.
 if(!p.actionFrom||p.actionBlend===undefined||p.actionBlend>=1||p.actionFrom===(p.action??'idle'))return rig;
 const from={...p,action:p.actionFrom as RigInput['action'],actionFrom:undefined,actionBlend:undefined},back=BLEND_REF_SECONDS*blendX(p.actionBlend);
 // The elbow's way round is chosen on the origin seen near the switch (clock rewound with the window), not on the origin of
 // this frame: over a long window (0.35 s) the gait arm keeps swinging and the choice flipped near its end (elbow 0.50).
 const ref=rigAt(from,{...clock,t:Math.max(0,clock.t-back),ts:Math.max(0,clock.ts-back),sceneT:Math.max(0,clock.sceneT-back)}).arms;
 const b=blendRig(rigAt(from,clock),rig,p.actionBlend,ref);
 return {...b,kneeCap:capOf(b.pose.legs)};
}
// Knee cap grows continuously with flexion (hip–ankle distance 0.79 → 0.75; a straight leg measures 0.80), invisible on a straight leg.
const capOf=(legs:BodyPose['legs'])=>legs.map(l=>clamp01((.79-Math.hypot(l.ankle[0]-l.hip[0],l.ankle[1]-l.hip[1],l.ankle[2]-l.hip[2]))/.04)) as [number,number];
/**
 * Effective posture pair, the single rule for every posture reader (rig, leg pass, supports): a postureCycle (repeticiones
 * de pie ↔ sentadilla…) is the transition from→to going back and forth, so it wins over posture/postureFrom. Pure.
 */
export function effectivePosture(p:Pick<RigInput,'posture'|'postureFrom'|'postureCycle'>){
 return {posture:p.postureCycle?.to??p.posture??'stand',postureFrom:p.postureCycle?.from??p.postureFrom};
}
/** Calf-stretch wall bars (local position) while calfStretch is either end of the effective transition; none with seat:false. Pure. */
export function calfWall(p:Pick<RigInput,'posture'|'postureFrom'|'postureCycle'|'seat'>):V3|undefined{
 const e=effectivePosture(p);
 return p.seat!==false&&(e.posture==='calfStretch'||e.postureFrom==='calfStretch')?[0,0,CALF_WALL_Z+.05]:undefined;
}
/** In-place gait of a plain walk/run action; the cadence avoids repeating one pose at the shot quarters (shotCadence). */
const implicitGait=(gait:'walk'|'run',shot?:number):LocomotionSpec=>({gait,travel:'inPlace',ground:false,cadence:shotCadence(gaitParams({gait}).cadence,shot)});
function rigAt(p:RigInput,{t,ts,sceneT,shot,before}:CharacterClock){
 // postureCycle: con periodo fijo, arranca en «from» (effectivePosture)
 const cycle=p.postureCycle,action=p.action??'idle',{posture,postureFrom}=effectivePosture(p),bodyTouch=p.bodyTouch;
 const postureDuration=p.postureDuration??defaultPostureDuration(posture,postureFrom);
 // restPhase (0..1): idle micro-motion (bounce, breath, head sway) returns to its phase at the clock origin t=0, so a looped short's last frame matches frame 0.
 const m=1-clamp01(p.restPhase??0);
 const w=Math.sin(t*(action==='run'?9:5)),transition=!!postureFrom&&postureFrom!==posture;
 const settle=cycle&&transition?Math.min(.999,(1-Math.cos(2*Math.PI*ts/cycle.period))/2):transition?Math.min(1,ts/postureDuration):1;
 // Hand–body contact: the selected hand moves to an anatomical landmark once the posture has settled, then rubs gently.
 const selSign=p.gestureHand==='left'?-1:1,touchK=bodyTouch?smooth((ts-(transition?postureDuration*(posture==='stand'?1:.7):0))/.45)*(p.locomotion?.end!==undefined?smooth((sceneT-p.locomotion.end)/.45):p.locomotion?0:1):0;
 const lieOpts={lieHeight:p.lieHeight};
 const plan=bodyTouch?touchPlan(posture,bodyTouch,selSign,lieOpts):undefined;
 // A standing body bends its knees toward a squat to reach low landmarks (knee, shin, foot).
 const crouching=!!plan&&plan.crouch>0&&settle>=1;

 // Startle (sobresalto): scene-relative onset, fast attack and ~0.6 s recovery; continuous so nothing pops.
 const startleK=p.startleAt===undefined?0:startleEnvelope(sceneT-p.startleAt)*(p.startleIntensity??1);
 const lying=posture==='lie'&&settle>=.5;
 const pose0=applyStartle(crouching?(posture==='lie'?resolvePosture('sit','lie',plan!.crouch*touchK,lieOpts):resolvePosture('squat','stand',plan!.crouch*touchK)):resolvePosture(posture,postureFrom,settle,lieOpts),lying?'lie':posture,startleK);
 // Breathing: visible chest rise when lying at rest, subtle otherwise (≈15 breaths/min).
 const breath=m*Math.sin(sceneT*Math.PI*2/4)*(lying?1:.3)*(1-Math.min(1,startleK));
 const grounded=posture==='stand'&&settle>=1&&!(plan&&plan.crouch>0&&touchK>0),walk=['walk','run'].includes(action)&&grounded;
 const look=bodyLook(p.appearance);
 // Realistic climbing walks up procedural stairs (drawn by the renderer); the cartoon keeps the in-place step-ups.
 const pose=action==='climb'&&grounded?(look.realistic?stairStep(pose0,t):climbStep(pose0,t)):pose0;
 // Continuous ground weight: 1 when standing still on both feet, fading during posture changes and crouched contacts.
 const groundK=(posture==='stand'?smooth(settle):0)*(1-(crouching?plan!.crouch*touchK:0));
 const extraLean=plan?plan.lean*touchK:0;
 const mood=startleK>.12?'surprised':p.expression??(action==='laugh'?'laugh':action==='surprised'?'surprised':['selfTickle','think'].includes(action)?'focused':['wave','talk','celebrate','dance','explain','thumbsUp'].includes(action)?'happy':'neutral');
 const headRoll=m*(mood==='confused'?Math.sin(t*1.6)*.03:action==='think'?0:mood==='laugh'?Math.sin(t*8)*.035:Math.sin(t*2)*.025)+(mood==='confused'?.14:action==='think'?.12:0);
 const headRotation:V3=[(mood==='laugh'?-.09+m*Math.sin(t*8)*.035:action==='think'?.09:-extraLean*.5)+look.headForward,0,headRoll];
 const touch=bodyTouch?landmark(pose,bodyTouch,selSign,look.head,headRotation):undefined;
 // Held stretches breathe: the trunk sinks a little deeper into the stretch on each exhalation (≈15 breaths/min).
 const isStretch=(x:string)=>(STRETCH_POSTURES as readonly string[]).includes(x);
 const stretchK=postureWeight(isStretch,posture,postureFrom,settle);
 const stretchSway=m*Math.sin(sceneT*Math.PI*2/4)*.035*stretchK;
 const upper={offset:pose.offset,lean:pose.lean+extraLean+stretchSway};
 const stretchTo=isStretch(posture)?stretchHands(posture as Posture,pose):undefined;
 const stretchFrom=transition&&postureFrom&&isStretch(postureFrom)?stretchHands(postureFrom as Posture,pose):undefined;
 const stretchToK=stretchTo?(transition?smooth((settle-.35)/.6):1)*(bodyTouch?0:1):0;
 const stretchFromK=stretchFrom?1-smooth(settle/.45):0;
 const laugh=(p.expression??(action==='laugh'?'laugh':'neutral'))==='laugh';
 const bounce=m*(laugh?Math.sin(t*10)*.035:walk?Math.abs(w)*.06:Math.sin(t*2)*(.008+.010*groundK));
 const toUpper=(q:V3)=>localToUpper(q,upper);
 const seatK=postureWeight(x=>SEATED_POSTURES.includes(x),posture,postureFrom,settle);
 const squatK=postureWeight(x=>x==='squat',posture,postureFrom,settle);
 const stool=p.seat===false?undefined:seatPose(posture,postureFrom);
 // Idle hands must not hide highlighted leg muscles: seated hands move beside the hips and squat arms reach forward
 // at shoulder height, blended by the muscles' own fade so the arms never jump when a highlight starts or ends.
 const armWindow=(m:{start?:number,end?:number})=>muscleVisibility(m,sceneT)>0?clamp01((sceneT-(m.start??0))/.6)*(m.end===undefined?1:clamp01((m.end-sceneT)/.6)):0;
 const legK=smooth(Math.max(0,...(p.muscles??[]).filter(m=>LEG_MUSCLE_GROUPS.includes(m.group)).map(armWindow)));
 const restOnThigh=(sign:number):V3=>{const l=landmark(pose,'thigh',sign).point;return lerp3(toUpper([l[0]+sign*.04,l[1]+.02,l[2]]),[sign*.62,1.36,.14],legK);};
 const squatArms=(sign:number):V3=>lerp3([sign*.26,1.78,.58],[sign*.30,2.02,.80],legK);
 const target=(sign:number,selected:boolean):V3=>{
  const ht=p.handTarget?toUpper(p.handTarget):undefined,base=m<1?lerp3(armTarget(action,sign,0,selected,ht),armTarget(action,sign,t,selected,ht),m):armTarget(action,sign,t,selected,ht);
  const idleArm=action==='idle'||(!selected&&!['explain','laugh','surprised','celebrate','dance','flex','exhausted','bicepsCurl','bicepsCurlFatigue','walk','run','climb'].includes(action));
  let out=base;
  if(idleArm){if(squatK>0)out=lerp3(out,squatArms(sign),squatK);if(seatK>0)out=lerp3(out,restOnThigh(sign),seatK);}
  // Startle: both arms fly out and up (Moro-like spread), then return.
  if(startleK>0)out=lerp3(out,[sign*1.02,2.30,.55],Math.min(1,startleK));
  // Static stretch contacts: hands join the destination stretch late in the transition and leave the origin one early.
  const i=sign<0?0:1;
  if(stretchTo&&stretchToK>0){const c=stretchTo[i];out=lerp3(out,c.space==='upper'?c.point:toUpper(c.point),stretchToK);}
  if(stretchFrom&&stretchFromK>0){const c=stretchFrom[i];out=lerp3(out,c.space==='upper'?c.point:toUpper(c.point),stretchFromK);}
  if(selected&&touch){const q=touch.space==='upper'?touch.point:toUpper(touch.point);const rub:V3=[q[0]+Math.sin(t*6)*.03,q[1]+Math.sin(t*5)*.02,q[2]];out=lerp3(out,rub,touchK);}
  return out;
 };
 const arms=[-1,1].map(sign=>solveArm([sign*.42,1.99,0],target(sign,sign===selSign),[sign*.7,-.8,.25])) as [ReturnType<typeof solveArm>,ReturnType<typeof solveArm>];
 const kneeCap=capOf(pose.legs);
 const legSwing=walk?w*.42:0;
 // Realistic pelvis: forward bends are hip flexion, so it tilts with the whole trunk lean (rigid lathes: no step at the waist);
 // on a seat or bed it rolls on its support instead of sinking into it or lifting off (rise keeps its rest low point).
 const pelvisRise=look.realistic&&(pose.seat||lying)?realisticPelvisLow(look,pose)-realisticPelvisLow(look,upper):0;
 const base={pose,upper:{...upper,twist:0},pelvis:{lean:upper.lean,yaw:0,rise:pelvisRise},arms,bounce,legSwing,extraLean,walk,w,selSign,stool,kneeCap,settle,startleK,breath,lying,touchK,groundK,seatK,squatK,stretchK,mood,look,headRotation,loco:undefined as LocomotionState|undefined,lift:undefined as LiftFrame|undefined};
 // Barbell lift (workout.exercise): the rep cycle drives legs and trunk, both hands are IK-locked to the bar grip.
 if(p.workout?.exercise&&!p.locomotion){
  const lift=liftFrame(p.workout.exercise,t,p.workout),lu={offset:lift.pose.offset,lean:lift.pose.lean};
  const pole=(sign:number):V3=>p.workout!.exercise==='squat'?[sign*.4,-1,-.6]:p.workout!.exercise==='benchPress'?[sign*1,-.2,-.4]:[sign*.7,-.8,.25];
  const liftArms=[-1,1].map((sign,i)=>solveArm([sign*.42,1.99,0],lift.hands[i],pole(sign))) as typeof arms;
  return {...base,pose:lift.pose,upper:{...lu,twist:0},pelvis:{lean:lu.lean,yaw:0,rise:0},arms:liftArms,bounce:0,legSwing:0,walk:false,stool:undefined,kneeCap:capOf(lift.pose.legs),lift};
 }
 // Gait cycle (Locomotion.ts) takes over legs, pelvis, trunk and arms while active; the body has no extra bounce so stance feet stay locked.
 // A realistic walk/run action without an explicit locomotion uses the same in-place gait cycle (knee flexion in swing,
 // contralateral arm swing, pelvis rotation, foot locking) instead of the stiff pendulum legs, so the stride reads in any frame.
 const gait:LocomotionSpec|undefined=p.locomotion??(walk&&look.realistic?implicitGait(action==='run'?'run':'walk',shot):undefined);
 // A character continuous across scenes keeps its stride at the cut: the implicit gait phase integrates the earlier shots,
 // each with the gait it showed (walk/run at its own shot cadence; no gait = the phase does not advance), instead of restarting at 0.
 // An explicit locomotion shot restarts its own clock, so the phase at its end is its own cycle count (cadence, start, slow motion).
 const loco=gait&&posture==='stand'?locomotionState(gait,gaitTime(p,gait,{sceneT,before})):undefined;
 if(!loco)return base;
 return {...base,pose:loco.pose,upper:{offset:loco.pose.offset,lean:loco.pose.lean,twist:loco.twist},pelvis:{lean:loco.pose.lean,yaw:loco.pelvisYaw,rise:0},arms:loco.arms,bounce:0,legSwing:0,walk:false,kneeCap:capOf(loco.pose.legs),loco};
}
/**
 * Pure blend of the action-driven parts of two rigs (k=0 → a, k=1 → b). Each arm is re-solved by IK from the blended
 * shoulder, hand and bend direction (elbow offset), so segment lengths hold and k=0/k=1 reproduce a/b exactly, whatever
 * produced them (gesture targets or the gait swing with its own elbow pole).
 */
type ArmChain=ReturnType<typeof solveArm>;
/**
 * Arm timing inside the blend window: the incoming k is smoothstep(x) of the window's time x (PropertyResolver and
 * Continuity), whose peak speed is 1.5× the average. The arms re-time it to a trapezoidal speed profile with the same peak
 * acceleration (6) and the lowest peak speed it allows (3−√3 ≈ 1.27): a long hand travel (walk → point) moves ~15 % slower
 * at its fastest, still starts and ends at rest and still lands at k=1 when the window closes. Pure; armK(0)=0, armK(1)=1.
 */
const ARM_V=3-Math.sqrt(3),ARM_R=ARM_V/6;
// Window time x of a blend weight k=smoothstep(x) (inverse smoothstep).
const blendX=(k:number)=>k<=0?0:k>=1?1:.5-Math.sin(Math.asin(Math.max(-1,Math.min(1,1-2*k)))/3);
// Longest blend window (Continuity's cut on action max and PropertyResolver's ACTION_BLEND_SECONDS): rewinding the origin by
// this × x keeps the way-round reference within 0.15 s of the switch for every window (0.2–0.35 s).
const BLEND_REF_SECONDS=.35;
export function armK(k:number){
 if(k<=0||k>=1)return k<=0?0:1;
 const x=blendX(k);
 return x<=ARM_R?ARM_V*x*x/(2*ARM_R):x>=1-ARM_R?1-ARM_V*(1-x)*(1-x)/(2*ARM_R):ARM_V*(x-ARM_R/2);
}
export function blendRig<R extends {pose:BodyPose,upper:{offset:V3,lean:number,twist:number},pelvis:{lean:number,yaw:number,rise:number},bounce:number,legSwing:number,headRotation:V3,arms:[ArmChain,ArmChain]}>(a:R,b:R,k:number,ref:[ArmChain,ArmChain]=a.arms):R{
 const n=(x:number,y:number)=>x+(y-x)*k,ka=armK(k);
 // Each hand takes the straight path but never comes closer to its shoulder than both end poses (the arm does not fold
 // through the body mid-blend); the bend (elbow offset from the shoulder–hand line) is blended too, so the elbow keeps its side.
 const rel=(c:ArmChain,q:V3):V3=>[q[0]-c.shoulder[0],q[1]-c.shoulder[1],q[2]-c.shoulder[2]];
 const bend=(c:ArmChain):V3=>{const d=rel(c,c.hand),e=rel(c,c.elbow),s=(e[0]*d[0]+e[1]*d[1]+e[2]*d[2])/(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]||1);return [e[0]-d[0]*s,e[1]-d[1]*s,e[2]-d[2]*s];};
 // The origin bend travels with the arm line (minimal rotation from its shoulder–hand direction to the blended one) and
 // turns around that line, by ka, the twist that lands it on the destination bend (a fixed-frame bend turns nearly parallel
 // to a far-swept arm and the elbow flipped). Of the two ways round, the one whose halfway elbow sits down and outward wins
 // (weighed against the short way), so the choice holds while the gait arm keeps moving and the twist nears 180°.
 const unit=(v:V3):V3=>{const l=Math.hypot(...v)||1;return [v[0]/l,v[1]/l,v[2]/l];};
 const dot=(p:V3,q:V3)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2],cross=(p:V3,q:V3):V3=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
 const carry=(v:V3,f:V3,t:V3):V3=>{const c=dot(f,t);if(c<-.999)return v;const x=cross(f,t),w=cross(x,v),s=dot(x,v)/(1+c);return [v[0]*c+w[0]+x[0]*s,v[1]*c+w[1]+x[1]*s,v[2]*c+w[2]+x[2]*s];};
 const turn=(v:V3,x:V3,g:number):V3=>{const w=cross(x,v),cs=Math.cos(g),sn=Math.sin(g);return [v[0]*cs+w[0]*sn,v[1]*cs+w[1]*sn,v[2]*cs+w[2]*sn];};
 const arms=b.arms.map((c,i)=>{const o=a.arms[i],sh=lerp3(o.shoulder,c.shoulder,ka);
  const ra=rel(o,o.hand),rb=rel(c,c.hand),la=Math.hypot(...ra),lb=Math.hypot(...rb),u=lerp3(ra,rb,ka),lu=Math.hypot(...u)||1,r=Math.max(lu,Math.min(la,lb))/lu;
  const d=unit(u),da=unit(ra),db=unit(rb),nb=unit(bend(c)),t=unit(carry(bend(o),da,db)),na=unit(carry(bend(o),da,d));
  const way=(t:V3)=>{let f=Math.atan2(dot(cross(t,nb),db),dot(t,nb));const m=turn(t,db,f/2);if(.5*Math.cos(f/2)+Math.sign(sh[0])*m[0]-m[1]<0)f-=2*Math.PI*Math.sign(f);return f;};
  // The way round is decided on `ref` (by default this frame's origin): this frame's twist takes the turn nearest to it.
  const g=ref[i],w=way(unit(carry(bend(g),unit(rel(g,g.hand)),db))),raw=way(t),phi=raw+2*Math.PI*Math.round((w-raw)/(2*Math.PI));
  return solveArm(sh,[sh[0]+u[0]*r,sh[1]+u[1]*r,sh[2]+u[2]*r],turn(na,d,phi*ka));}) as R['arms'];
 const legs=b.pose.legs.map((l,i)=>{const m=a.pose.legs[i];return {...l,hip:lerp3(m.hip,l.hip,k),knee:lerp3(m.knee,l.knee,k),ankle:lerp3(m.ankle,l.ankle,k),toe:lerp3(m.toe,l.toe,k)};}) as BodyPose['legs'];
 return {...b,pose:{...b.pose,offset:lerp3(a.pose.offset,b.pose.offset,k),lean:n(a.pose.lean,b.pose.lean),legs},upper:{offset:lerp3(a.upper.offset,b.upper.offset,k),lean:n(a.upper.lean,b.upper.lean),twist:n(a.upper.twist,b.upper.twist)},pelvis:{lean:n(a.pelvis.lean,b.pelvis.lean),yaw:n(a.pelvis.yaw,b.pelvis.yaw),rise:n(a.pelvis.rise,b.pelvis.rise)},bounce:n(a.bounce,b.bounce),legSwing:n(a.legSwing,b.legSwing),headRotation:lerp3(a.headRotation,b.headRotation,k),arms};
}
/** Treadmill-style ground strip that scrolls backwards at the gait speed, so locked stance feet stay fixed on it. */
const GaitGround:React.FC<{shift:number,opacity:number}>=({shift,opacity})=>{
 const gap=.5,first=((shift%gap)+gap)%gap;
 return <group>
  <mesh position={[0,.002,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[1.5,4.2]}/><meshStandardMaterial color="#3b4250" roughness={.9} transparent opacity={.85*opacity}/></mesh>
  {Array.from({length:9},(_,i)=>{const z=first-2+i*gap;return z<-2.05||z>2.05?null:<mesh key={i} position={[0,.004,z]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[1.4,.05]}/><meshBasicMaterial color="#c9d2e3" transparent opacity={.75*opacity}/></mesh>;})}
 </group>;
};
/** Optional teaching guides: vertical line through the hip and ground mark at each stance foot's contact point. */
const GaitGuides:React.FC<{loco:LocomotionState,hipLine:boolean,contact:boolean,opacity:number}>=({loco,hipLine,contact,opacity})=>{
 const hip=loco.pose.legs[0].hip,hz=(loco.pose.legs[0].hip[2]+loco.pose.legs[1].hip[2])/2;
 return <group>
  {hipLine&&<mesh position={[0,hip[1]/2,hz]}><boxGeometry args={[.025,hip[1],.025]}/><meshBasicMaterial color="#ffd23f" transparent opacity={.9*opacity}/></mesh>}
  {contact&&loco.contacts.map((c,i)=>c.opacity>.02&&<mesh key={i} position={c.point} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.07,.11,28]}/><meshBasicMaterial color={i?'#ff6b6b':'#4dd4ff'} transparent opacity={c.opacity*opacity}/></mesh>)}
 </group>;
};
/** Procedural barbell between the two grips (upper-body frame): bar, collars and plates follow the solved hands. */
const Barbell:React.FC<{a:V3,b:V3,mat:(c:string,alpha?:number)=>React.ReactNode}>=({a,b,mat})=>{
 const mid=new Vector3(...a).add(new Vector3(...b)).multiplyScalar(.5),dir=new Vector3(...b).sub(new Vector3(...a)).normalize();
 const q=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),dir);
 return <group position={mid.toArray() as V3} quaternion={q}>
  <mesh><cylinderGeometry args={[.035,.035,BAR_HALF*2,14]}/>{mat('#b9bec7')}</mesh>
  {[-1,1].map(e=><group key={e}>
   <mesh position={[0,e*(PLATE_X-.12),0]}><cylinderGeometry args={[.07,.07,.06,16]}/>{mat('#8a9099')}</mesh>
   <mesh position={[0,e*PLATE_X,0]}><cylinderGeometry args={[PLATE_RADIUS,PLATE_RADIUS,.11,32]}/>{mat('#2b3040')}</mesh>
   <mesh position={[0,e*(PLATE_X+.10),0]}><cylinderGeometry args={[PLATE_RADIUS*.78,PLATE_RADIUS*.78,.08,28]}/>{mat('#d94f3d')}</mesh>
  </group>)}
 </group>;
};
/** Cartoon toe landmark height of a foot resting on the floor (standing rig). */
const RIG_TOE_FLOOR=.211;
/** Cartoon knee joint height when kneeling (knee resting on the floor). */
const RIG_KNEE_FLOOR=.18;
const vsub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],vadd=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
/** Rodrigues rotation of v about the unit axis u by angle a. */
const rotate=(v:V3,u:V3,a:number):V3=>{const c=Math.cos(a),s=Math.sin(a),d=(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])*(1-c);return [v[0]*c+(u[1]*v[2]-u[2]*v[1])*s+u[0]*d,v[1]*c+(u[2]*v[0]-u[0]*v[2])*s+u[1]*d,v[2]*c+(u[0]*v[1]-u[1]*v[0])*s+u[2]*d];};
const soleY=(l:{ankle:V3,toe:V3})=>l.toe[1]+soleBottom(l.ankle,l.toe);
/**
 * Realistic proportions (Vitruvian canon): legs REALISTIC_LEG_SCALE longer than the shared rig with the same joint angles.
 * Support contacts decide legLift: the lowest sneaker sole stays as high above the floor as the cartoon toe (standing,
 * sitting, squatting), a kneeling knee (rig knee at the floor) rests its kneecap (kneeR) on the floor and the shin pivots
 * on it so the shoe tip touches without crossing the floor, and a trunk resting on a support (supportK: lying, bench)
 * sinks by backGap so the realistic back rests on it, while planted feet are re-solved by two-bone IK onto the floor. Bone lengths are exact. Pure, so testable.
 */
export function realisticLegs(rig:BodyPose,K:number,groundK:number,supportK:number,kneeR:number,backGap=0,surface?:number):{pose:BodyPose,legLift:number}{
 if(K===1)return {pose:rig,legLift:0};
 const scaled=rig.legs.map(l=>{const knee=lerp3(l.hip,l.knee,K),ankle:V3=[knee[0]+(l.ankle[0]-l.knee[0])*K,knee[1]+(l.ankle[1]-l.knee[1])*K,knee[2]+(l.ankle[2]-l.knee[2])*K];return {...l,knee,ankle,toe:vadd(ankle,vsub(l.toe,l.ankle))};}) as BodyPose['legs'];
 // On stairs both feet leave the floor in turn: lift from the floor-level ankle so the body does not bob with the steps,
 // plus STAIR.base rises (the lowest foot stands on a step, as stairTreads draws it).
 if(rig.stairs)return {pose:{...rig,legs:scaled},legLift:(K-1)*(rig.legs[0].hip[1]-rig.stairs.ground)+K*STAIR.rise*STAIR.base-SOLE_DROP*groundK};
 const air=Math.max(0,Math.min(...rig.legs.map(l=>l.toe[1]))-RIG_TOE_FLOOR),soleLift=air-Math.min(...scaled.map(soleY));
 // Knee support weight per leg: rig knee on the floor (0 from 0.3 above it, so the body settles smoothly) under a descending thigh (not a seated, extended leg).
 const kneeW=rig.legs.map(l=>smooth(1-(l.knee[1]-RIG_KNEE_FLOOR)/.3)*smooth(((l.hip[1]-l.knee[1])/Math.hypot(...vsub(l.knee,l.hip))-.5)/.3)),w=Math.max(...kneeW);
 const kneeBottom=Math.min(...scaled.map((l,i)=>kneeW[i]>0?l.knee[1]-kneeR:Infinity));
 const kneeLift=w>0?Math.max(0,Math.min(...rig.legs.map(l=>l.knee[1]))-RIG_KNEE_FLOOR)-kneeBottom:soleLift;
 // A supported trunk sinks by backGap (the realistic back is shallower than the cartoon one) so it rests on the support.
 const legLift=(soleLift+(kneeLift-soleLift)*w)*(1-supportK)-backGap*supportK;
 const legs=scaled.map((l,i)=>{const o=rig.legs[i];
  if(kneeW[i]>0&&soleY(l)+legLift<-1e-4){
   // Kneeling: the shin (with the foot, ankle angle kept) pivots up on the knee until the shoe clears the floor.
   const shin=vsub(l.ankle,l.knee),c:V3=[shin[2],0,-shin[0]],n=Math.hypot(c[0],c[2]);if(n<1e-6)return l;
   const u:V3=[-c[0]/n,0,-c[2]/n],at=(a:number)=>{const ankle=vadd(l.knee,rotate(shin,u,a));return {...l,ankle,toe:vadd(ankle,rotate(vsub(l.toe,l.ankle),u,a))};};
   let lo=0,hi=.8;for(let k=0;k<24;k++){const m=(lo+hi)/2;if(soleY(at(m))+legLift<0)lo=m;else hi=m;}
   return at(hi);
  }
  // Legs resting on the support (lying): the longer leg swings up rigidly around the hip until knee and heel clear the surface.
  if(surface!==undefined&&supportK>0&&kneeW[i]<=0&&o.toe[1]>RIG_TOE_FLOOR+.02){
   const low=(q:typeof l)=>Math.min(q.knee[1]-kneeR,q.ankle[1]-kneeR*2/3,soleY(q))+legLift-surface;if(low(l)>=0)return l;
   const at=(a:number)=>{const r=(p:V3)=>vadd(l.hip,rotate(vsub(p,l.hip),[1,0,0],-a));return {...l,knee:r(l.knee),ankle:r(l.ankle),toe:r(l.toe)};};
   let lo=0,hi=.8;for(let k=0;k<24;k++){const m=(lo+hi)/2;if(low(at(m))<0)lo=m;else hi=m;}
   return at(hi*supportK);
  }
  const ik=kneeW[i]>0||o.toe[1]>RIG_TOE_FLOOR+.02?0:Math.max(supportK,w);
  if(ik<=0||Math.abs(soleY(l)+legLift)<.003)return l;
  // Planted foot of a supported body: two-bone IK (lengths ×K) puts the sole on the floor with the same foot angle.
  const foot=vsub(l.toe,l.ankle),y=-legLift-soleBottom(l.ankle,l.toe)-foot[1];
  // Blend the target (not the joints) so partial weights keep exact bone lengths.
  const s=solveArm(l.hip,[l.ankle[0],l.ankle[1]+(y-l.ankle[1])*ik,l.ankle[2]],vsub(l.knee,l.hip),K*Math.hypot(...vsub(o.knee,o.hip)),K*Math.hypot(...vsub(o.ankle,o.knee)));
  return {...l,knee:s.elbow,ankle:s.hand,toe:vadd(s.hand,foot)};
 }) as BodyPose['legs'];
 return {pose:{...rig,legs},legLift};
}
/** Depth the realistic trunk back lacks versus the cartoon one that defines the support contact (trunk half-depth .27·torso depth; the lathe trunk is squashed to 0.8 of its profile). */
/**
 * Realistic trunk and pelvis z half-depths at profile radius 1 (lathe section ×0.8): a muscular back is thicker, as wide as it grows
 * (latissimus and trapezius with upper-body muscularity, look.chest); the glutes keep the pelvis lathe (a deeper seat would lift the
 * supine back off its support, since the pelvis is the lowest point on the bench). Pure.
 */
export const realisticDepth=(look:BodyLook)=>({back:.27*look.torso[1]*.8*look.chest,pelvis:.27*look.torso[1]*.8*PELVIS_DEPTH});
/** Realistic back depth (z) of the trunk lathe at height y (character units, upper frame). Pure. */
export const realisticBackAt=(look:BodyLook,y:number)=>{const p=TORSO_PROFILE,v=y-TORSO_BASE,i=p.findIndex(q=>q[1]>=v);if(i<=0)return i<0?0:realisticDepth(look).back*p[0][0];const [r0,y0]=p[i-1],[r1,y1]=p[i];return realisticDepth(look).back*(r0+(r1-r0)*(v-y0)/(y1-y0));};
export const realisticBackGap=(cartoonDepth:number,realDepth:number)=>.27*(cartoonDepth-.8*realDepth*Math.max(...TORSO_PROFILE.map(p=>p[0])));
/** Lowest point of the realistic pelvis lathe (front and back profile lines, rotated with the posture lean about x). Pure. */
export const realisticPelvisLow=(look:BodyLook,pose:Pick<BodyPose,'offset'|'lean'>)=>{const d=realisticDepth(look).pelvis;return Math.min(...PELVIS_PROFILE.flatMap(([r,y])=>[-1,1].map(s=>upperToLocal([0,TORSO_BASE+y,s*r*d],pose)[1])));};
/**
 * Realistic supine body on its bed (posture lie, surface h): sink of the settled trunk (lathe back line and pelvis lathe)
 * down to h, pillow height (and z of the skull's lowest point) that fills the gap under the smaller realistic head, and the bed extent along z. Pure.
 */
/** Lowest point of the realistic supine trunk (lathe back line with its muscular depth, and pelvis) for a supine rig pose. Pure. */
export const realisticTrunkLow=(look:BodyLook,p:Pick<BodyPose,'offset'|'lean'>)=>{const D=realisticDepth(look).back;return Math.min(realisticPelvisLow(look,p),...TORSO_PROFILE.map(([r,y])=>upperToLocal([0,TORSO_BASE+y,-r*D],p)[1]));};
/** Sink of the realistic supine body on the bench (BENCH_TOP): its lowest back or glute point rests on the bench, whatever the muscularity. Pure. */
export const realisticBenchGap=(look:BodyLook)=>realisticTrunkLow(look,resolvePosture('benchSupine'))-BENCH_TOP;
export function realisticLieSupport(look:BodyLook,K:number,h=LIE_HEIGHT){
 const p=resolvePosture('lie',undefined,1,{lieHeight:h}),up={offset:p.offset,lean:p.lean},hy=headCenterY(look.head)+look.neck,a=look.headForward;
 const trunk=realisticTrunkLow(look,up);
 // Skull and hair cap of the realistic head (head frame, rotated by the resting head pitch).
 const head=([[.02,0,.64,.55],[.24,-.06,.47,.55]] as const).flatMap(([cy,cz,ry,rz])=>Array.from({length:72},(_,k)=>{const f=k/72*2*Math.PI,y=(cy+ry*Math.cos(f))*look.head,z=(cz+rz*Math.sin(f))*look.head;
  return upperToLocal([0,hy+y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)],up);})).reduce((m,q)=>q[1]<m[1]?q:m);
 const headZ=head[2],toeZ=Math.max(...p.legs.map(l=>l.hip[2]+K*(l.ankle[2]-l.hip[2])+l.toe[2]-l.ankle[2]));
 return {gap:trunk-h,pillow:head[1]-trunk,headZ,zHead:headZ-.38,zFeet:toeZ+.22};
}
/**
 * Realistic thigh root (proximal ball of the thigh taper, relative to the hip joint): the femoral head sits in the pelvis, so the
 * root offset turns with the pelvis frame (hip flexion no longer leaves it behind the tilted seat). When its back would leave the pelvis
 * shell, half the overshoot shrinks the radius (never below 70 %) and half slides the ball forward in the pelvis frame: the back stays
 * inside (no second buttock or crease under the glutes) while the front keeps the full thigh line (no neck under muscular hips). Pure.
 */
export function realisticThighRoot(look:BodyLook,pose:Pick<BodyPose,'offset'>,pelvis:{lean:number,yaw:number,rise:number},hip:V3):{center:V3,radius:number}{
 const LR=LIMB_R*look.limb,R=LR*look.thigh*1.15,h=LR-.05,cl=Math.cos(pelvis.lean),sl=Math.sin(pelvis.lean),cy=Math.cos(pelvis.yaw),sy=Math.sin(pelvis.yaw);
 const center:V3=[0,h*cl,h*sl];// Rx(lean)·Ry(yaw)·[0,h,0]
 // Root centre in the rest pelvis frame: inverse Euler XYZ of (hip − pivot), plus the unrotated offset.
 const d=[hip[0]-PIVOT[0]-pose.offset[0],hip[1]-PIVOT[1]-pose.offset[1]-pelvis.rise,hip[2]-PIVOT[2]-pose.offset[2]];
 const y1=d[1]*cl+d[2]*sl,z1=-d[1]*sl+d[2]*cl,qx=d[0]*cy-z1*sy,qz=d[0]*sy+z1*cy,y=y1+h+PIVOT[1]-TORSO_BASE;
 const p=PELVIS_PROFILE,i=p.findIndex(q=>q[1]>=y);if(i<=0)return {center,radius:R};
 const [r0,y0]=p[i-1],[r1,y2]=p[i],W=.49*look.torso[0]*look.chest,rx=(r0+(r1-r0)*(y-y0)/(y2-y0))*W,rz=rx/W*realisticDepth(look).pelvis;
 if(Math.abs(qx)>=rx)return {center,radius:R};
 const k=Math.min(.3*R,Math.max(0,R-qz-rz*Math.sqrt(1-(qx/rx)**2)+.006)/2);// .006: the shell narrows above and below the centre
 return {center:[center[0]+k*sy,center[1]-k*cy*sl,center[2]+k*cy*cl],radius:R-k};// forward = Rx(lean)·Ry(yaw)·[0,0,1]
}
/** Realistic seat top above the floor (the seated body is lifted by its own legLift): under the realistic pelvis shell or the thigh roots, whichever is lower, so the glutes rest on it. */
export function realisticSeatTop(seated:BodyPose,K:number,look:BodyLook):number{
 const limbR=LIMB_R*look.limb,pelvis=realisticPelvisLow(look,seated),root=realisticThighRoot(look,seated,{lean:seated.lean,yaw:0,rise:0},seated.legs[0].hip),thighs=seated.legs[0].hip[1]+root.center[1]-root.radius;
 return Math.min(pelvis,thighs)+realisticLegs(seated,K,0,0,limbR*look.thigh*.78).legLift;
}
/** Postures seated on the floor: the realistic pelvis rests on the floor and the longer legs lie on it (like the lying body on its bed). */
const floorSeated=(x:string)=>x==='seatedForwardFold';
/**
 * The realistic leg pass of a rig frame, shared by the renderer and the smokes: which support carries the body (bench, bed when lying,
 * the floor under the pelvis when seated on it) and the resulting lifted legs. The cartoon (K = 1) returns the rig unchanged. Pure.
 */
export function realisticLegPass(r:{pose:BodyPose,groundK:number,settle:number,look:BodyLook,lift?:{bench?:boolean},pelvis?:{lean:number,rise:number}},q:Pick<RigInput,'posture'|'postureFrom'|'postureCycle'|'lieHeight'|'appearance'|'seat'>){
 // A postureCycle is the same transition as postureFrom→posture (same rule as rigAt): bed and bedside from frame 0 too.
 const p={...q,...effectivePosture(q)};
 const {look,lift}=r,posture=p.posture??'stand',K=look.realistic?REALISTIC_LEG_SCALE:1,lieH=p.lieHeight??LIE_HEIGHT;
 const floorK=postureWeight(floorSeated,posture,p.postureFrom,r.settle);
 // The floor takes the pelvis only once the knees have passed (last quarter of sitting down, first of getting up): no drop through a kneel.
 const supportK=lift?.bench?1:Math.max(postureWeight(x=>x==='lie',posture,p.postureFrom,r.settle),smooth((floorK-.75)/.25));
 // Realistic lying: the trunk rests on the bed top (lieHeight) and the longer legs lie on it; the cartoon is unchanged.
 const bed=K!==1&&!lift?.bench&&(posture==='lie'||p.postureFrom==='lie')?realisticLieSupport(look,K,lieH):undefined;
 const kR=LIMB_R*look.limb*look.thigh*.78,floor=K!==1&&!lift?.bench&&!bed&&(floorSeated(posture)||floorSeated(p.postureFrom??''));
 // Seated on the floor: the settled realistic pelvis (lean and roll as drawn) sinks onto the floor and the longer legs swing up on the hips until the heels rest on it.
 const floorGap=()=>{const q=resolvePosture('seatedForwardFold'),pv=r.pelvis??{lean:q.lean,rise:0};return realisticPelvisLow(look,{offset:[q.offset[0],q.offset[1]+pv.rise,q.offset[2]],lean:q.lean+pv.lean-r.pose.lean});};
 const gap=bed?bed.gap:lift?.bench&&K!==1?realisticBenchGap(look):floor?floorGap():realisticBackGap(bodyLook({...p.appearance,realism:undefined}).torso[1],look.torso[1]);
 let out=realisticLegs(r.pose,K,r.groundK,supportK,kR,gap,bed?lieH:floor?0:undefined);
 // Sitting down on the floor: the body never sinks a knee, shin or sole below the floor on its way down (the swung legs move with the lift, so re-check).
 for(let k=0,g=gap;floor&&supportK>0&&k<4;k++){const low=Math.min(...out.pose.legs.map(l=>Math.min(l.knee[1]-kR,l.ankle[1]-kR*2/3,soleY(l))))+out.legLift;if(low>-1e-3)break;g+=low/supportK;out=realisticLegs(r.pose,K,r.groundK,supportK,kR,g,0);}
 // The bed stands from frame 0 whenever the body lies in the scene: off the bed the realistic body stands beside it (bedside, lateral
 // shift in character units, its floor support unchanged) and moves onto it only once its legs swing up over the mattress (lying 65→90 %).
 const lieK=posture==='lie'?r.settle:p.postureFrom==='lie'?1-r.settle:1;
 const bedside=bed&&p.seat!==false?(BED_HALF_WIDTH+Math.max(...r.pose.legs.map(l=>Math.abs(l.hip[0])))+kR+.06)*(1-smooth((lieK-.65)/.25)):0;
 return {...out,supportK,bed,bedside};
}
/** World (x, z) shift of the body's floor marks for a local lateral shift sideX (bedside): character scale size/3.4, then the group's yaw. */
export const groundShift=(sideX:number,size:number,yaw:number):[number,number]=>[sideX*size/3.4*Math.cos(yaw),-sideX*size/3.4*Math.sin(yaw)];
/** Half width of the realistic procedural bed (base box 1.38 wide). */
export const BED_HALF_WIDTH=.69;
// No wall-clock animations: all geometry and acting depend on the exact render frame.
export const CartoonCharacter3D: React.FC<Props> = ({position=[0,0,0],size=4,opacity=1,action='idle',actionFrom,actionBlend,appearance,mouthOpen=0,startFrame=0,animationSpeed=1,animationOffset=0,preroll,drinkContainer='waterBottle',facing=0,expression,expressionFrom,expressionBlend,gestureHand='right',handTarget,posture='stand',postureFrom,postureCycle,postureDuration:durationProp,bodyTouch,seat=true,seatColor='#6f7d92',muscles,lieHeight,startleAt,startleIntensity,restPhase,locomotion,skeleton,impactWave,painHighlight,workout,emote,emoteAt=0,emoteSide})=>{
 const neckSkin=React.useRef<{rest:BufferGeometry;g:BufferGeometry}>(undefined);React.useEffect(()=>()=>neckSkin.current?.g.dispose(),[]);
 const frame=useCurrentFrame(),{fps,durationInFrames}=useVideoConfig(),appear=useEntityAppearFrame(),sceneFrames=useSceneShotFrames(),beforeFrames=useSceneShotBefore();
 const clock=characterClock(frame,fps,appear,{startFrame,animationSpeed,animationOffset,preroll},sceneFrames??durationInFrames-appear,beforeFrames);
 const {t,sceneT}=clock;
 // While the expression changes, discrete mood cues (head tilt, cartoon face) switch halfway; the realistic face blends continuously.
 const exprMid=expressionFrom&&(expressionBlend??1)<.5?expressionFrom:expression;
 const {pose:rigPose,upper,pelvis,arms,bounce,legSwing,groundK,selSign,stool,kneeCap,settle,startleK,breath,lying,loco,lift,stretchK,mood,look,headRotation}=cartoonRig({expression:exprMid,action,actionFrom,actionBlend,gestureHand,handTarget,posture,postureFrom,postureCycle,postureDuration:durationProp,bodyTouch,seat,muscles,lieHeight,startleAt,startleIntensity,restPhase,locomotion,workout,appearance},clock);
 const K=look.realistic?REALISTIC_LEG_SCALE:1,lieH=lieHeight??LIE_HEIGHT,calfWallAt=calfWall({posture,postureFrom,postureCycle,seat});
 const {pose,legLift,bed,bedside}=realisticLegPass({pose:rigPose,groundK,settle,look,lift,pelvis},{posture,postureFrom,postureCycle,lieHeight,appearance,seat}),stairs=rigPose.stairs;
 // Beside the bed on the camera side when seen in profile (local +x turns to world -z·sin(facing)).
 const sideX=bedside*(Math.sin(facing)>0?-1:1);
 const yaw=facing+(handTarget||bodyTouch||lying||loco||lift||stretchK>0?0:Math.sin(t*1.5)*.035*(1-(restPhase??0))),shadowShift=groundShift(sideX,size,yaw);
 const laugh=mood==='laugh',smile=mood==='happy'||laugh,wide=mood==='surprised',confused=mood==='confused';
 // Lying at rest before a startle the eyes stay closed (asleep); the startle opens them.
 const asleep=lying&&startleK<.05&&(startleAt===undefined||clock.sceneT<startleAt)&&!expression;
 const rest=restPhase??0,blink=asleep?.10:Math.max(.10,Math.min(1,Math.abs((t%3.1)-1.5)*14))*(1-rest)+rest;
 // Realistic facial acting: irregular blinks, lids and brows by mood, saccades biased toward the action, speech accents and head micro-motion.
 const face=look.realistic?faceAct({...(expressionFrom&&expression&&mood===exprMid?{mood:expression,moodFrom:expressionFrom,moodBlend:expressionBlend}:{mood:mood as Mood}),t,asleep,talking:['talk','explain','point'].includes(action)||mouthOpen>.05,gazeBias:action==='point'?[selSign*.8,.1]:action==='think'?[selSign*.5,.7]:action==='exhausted'?[0,-.6]:[0,0],rest}):undefined;
 const skin=appearance?.skinColor??'#eab18b',shirt0=look.shirt,hair=look.hairColor,shorts=look.legs,shoe=appearance?.shoeColor??'#f4f3ec',legSkin=look.pants?shorts:skin,LR=LIMB_R*look.limb;const shirt=shirt0;
 // Realistic look: physically based surfaces (skin rim/fake subsurface, cloth sheen, glossy eyes); the cartoon default keeps its standard material.
 const skinColors=[skin,shade(skin,.96)],eyeColors=['#f4efe8',look.eyeColor,'#12161c'];
 const mat=(color:string,alpha=opacity)=>look.realistic?<RealisticMaterial key={(alpha<1?"t":"o")+color} color={color} kind={surfaceKind(color,skinColors,eyeColors)} opacity={alpha}/>:<meshStandardMaterial key={alpha<1?"t":"o"} color={color} roughness={.48} transparent={alpha<1} opacity={alpha} depthWrite={alpha>=1}/>;
 // Stable per-part draw order: translucent skin parts are layered by declaration order, never by camera distance.
 let skinSeq=0;const ro=(alpha:number)=>partLayer(alpha,LAYER.skin,skinSeq++).renderOrder;
 // Realistic sneaker tones from the single shoe colour: darker cap/heel/collar/laces, white midsole, grey rubber outsole.
 const shoeTones:Record<ShoeTone,string>={upper:shoe,cap:shade(shoe,.93),heel:shade(shoe,.86),collar:shade(shoe,.62),lace:shade(shoe,.78),midsole:'#fbfaf6',outsole:'#8b9099'};
 const ball=(p:V3,s:V3,color:string,alpha=opacity,q?:Quaternion,seg:readonly [number,number]=BALL_SEGMENTS)=><mesh position={p} scale={s} quaternion={q} renderOrder={ro(alpha)}><sphereGeometry args={[1,seg[0],seg[1]]}/>{mat(color,alpha)}</mesh>;
 const segment=(a:V3,b:V3,r:number,color:string,alpha=opacity)=>{const delta=new Vector3(...b).sub(new Vector3(...a)),distance=delta.length();const q=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),delta.normalize());return <mesh position={a.map((v,i)=>(v+b[i])/2) as V3} quaternion={q} renderOrder={ro(alpha)}><capsuleGeometry args={[r,Math.max(.001,distance-2*r),8,16]}/>{mat(color,alpha)}</mesh>;};
 // Limb whose hemispherical ends are centred on the joints: two limbs sharing a joint overlap seamlessly at any angle.
 const limb=(a:V3,b:V3,r:number,color:string,alpha=opacity)=>{const delta=new Vector3(...b).sub(new Vector3(...a)),distance=delta.length();const q=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),delta.normalize());return <mesh position={a.map((v,i)=>(v+b[i])/2) as V3} quaternion={q} renderOrder={ro(alpha)}><capsuleGeometry args={[r,Math.max(.001,distance),8,16]}/>{mat(color,alpha)}</mesh>;};
 // Realistic limb: a tapered cylinder whose end spheres match each end radius, so consecutive segments blend with no visible joint.
 // Realistic hand: palm + jointed fingers and thumb along the forearm (RealisticHand.ts).
 const hand=(elbow:V3,wrist:V3,sign:number,selected:boolean,color:string,alpha=opacity)=>{const h=handShape(elbow,wrist,sign,gripFor(action,selected),actionFrom?gripFor(actionFrom,selected):undefined,actionBlend??1);return <><mesh position={h.palm.center} quaternion={h.palm.quaternion} scale={h.palm.radii} renderOrder={ro(alpha)}><sphereGeometry args={[1,24,16]}/>{mat(color,alpha)}</mesh>{h.bones.map((b,i)=><React.Fragment key={i}>{segment(b.a,b.b,b.r,color,alpha)}</React.Fragment>)}</>;};
 const taper=(a:V3,b:V3,ra:number,rb:number,color:string,alpha=opacity)=>{const delta=new Vector3(...b).sub(new Vector3(...a)),distance=delta.length();const q=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),delta.normalize());return <>{ball(a,[ra,ra,ra],color,alpha,q)}<mesh position={a.map((v,i)=>(v+b[i])/2) as V3} quaternion={q} renderOrder={ro(alpha)}><cylinderGeometry args={[rb,ra,Math.max(.001,distance),TAPER_SEGMENTS,1,true]}/>{mat(color,alpha)}</mesh>{ball(b,[rb,rb,rb],color,alpha,q)}</>;};
 // Realistic neck: one sculpted lathe from the trapezius to inside the head (RealisticHead.ts), no cylinder/ball rim.
 const headPos:V3=[0,headCenterY(look.head)+look.neck,0],headRot=(face?headRotation.map((r,i)=>r+face.head[i]):headRotation) as V3;
 // The upper neck is skinned to the head's rotation (per-character geometry), so the jaw fillet never opens a rim when the head turns or tilts.
 const neck=(b:V3,headPos:V3,headRot:V3,color:string,alpha=opacity)=>{const a=NECK.base,delta=new Vector3(...b).sub(new Vector3(...a)),L=delta.length(),q=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),delta.normalize()),rest=realisticNeckGeometry(L);
  if(neckSkin.current?.rest!==rest){neckSkin.current?.g.dispose();neckSkin.current={rest,g:rest.clone()};}
  return <mesh position={a} quaternion={q} geometry={skinNeckGeometry(rest,neckSkin.current.g,L,neckHeadMotion(a,q,headPos,headRot))} renderOrder={ro(alpha)}>{mat(color,alpha)}</mesh>;};
 const mouth= Math.max(mouthOpen,laugh?.85+Math.sin(t*12)*.1:wide?.65:action==='talk'||action==='explain'?.12+Math.abs(Math.sin(t*10))*.35:0);
 const browTilt=(sign:number)=>confused?(sign>0?.30:-.12):sign*(mood==='focused'?-.23:wide?.16:.06);
 const hipCenter:V3=[0,1.11+pose.offset[1],pose.offset[2]];
 // Joint-linked anatomy: muscles anchored to the posed rig, timed on the scene clock (seconds since the character entered the scene).
 const rig:MuscleRig={pose,arms:[arms[0],arms[1]],pelvis:look.realistic?pelvis:undefined};
 const shown=(muscles??[]).flatMap((s0,k)=>{const [spec,mt]=prerolledMuscle(s0,sceneT,preroll??0),visibility=muscleVisibility(spec,mt);if(visibility<=0)return [];return muscleFrames(rig,spec).map(f=>({f,k,visibility,activation:muscleActivation(spec,mt,f.load),swell:muscleSwell(spec,mt),color:spec.color??MUSCLE_COLOR,xray:f.reveal==='xray'}));});
 const xrayed=(region:BodyRegion,sign=0)=>shown.some(m=>m.xray&&m.f.region===region&&(sign===0||m.f.sign===sign));
 // Skeleton x-ray: the whole body (not the face) turns translucent so the bones read through it.
 const skeletonOn=skeleton==='xray';
 // With the x-ray skeleton the head is see-through like the rest of the skin (otherwise an opaque head hides the skull/spine in flexed postures).
 const headAlpha=skeletonOn?Math.min(opacity,.55):opacity,ballH=(p:V3,s:V3,color:string,alpha=opacity)=>ball(p,s,color,Math.min(alpha,skeletonOn&&color===hair?Math.min(opacity,.18):headAlpha),undefined,look.realistic?HEAD_DETAIL_SEGMENTS:BALL_SEGMENTS);
 const skinAlpha=(region:BodyRegion,sign=0)=>skeletonOn?Math.min(opacity,.26):xrayed(region,sign)?Math.min(opacity,.34):opacity;
 const effectRig:EffectRig={pose,arms:[arms[0],arms[1]],upper,hipCenter,legSwing:legSwing?[-legSwing,legSwing]:undefined};
 const drawMuscle=(m:typeof shown[number],base?:V3)=><RigMuscle3D key={m.k+':'+m.f.group+':'+m.f.sign+':'+m.f.part} frame={m.f as MuscleFrame} base={base} color={m.color} activation={m.activation} swell={m.swell} visibility={m.visibility*opacity} xray={m.xray} order={shown.indexOf(m)}/>;
 return <><group position={position} scale={size/3.4} rotation={[0,yaw,0]}>
  {loco&&locomotion&&locomotion.ground!==false&&locomotion.travel!=='forward'&&<GaitGround shift={loco.groundShift} opacity={opacity}/>}
  <group position={[sideX,bounce+legLift,loco?.travel??0]}>
  {loco&&<GaitGuides loco={loco} hipLine={!!locomotion?.guides?.hipLine} contact={!!locomotion?.guides?.contact} opacity={opacity}/>}
  {stairs&&K!==1&&(()=>{const floor=-(bounce+legLift);
   // step j: top at floor+rise·(j−u); its tread is centred under the foot that stands on it (a little ahead, toward the toe)
   // solid flight: each step is a block from the floor up to its tread, so the stairs read as one staircase (not floating boxes)
   return stairTreads(stairs,rigPose.legs[0].hip[2],K).map(q=><mesh key={q.j} position={[0,floor+q.top/2,q.z]} receiveShadow castShadow><boxGeometry args={[1.6,q.top,q.depth+.002]}/>{mat(q.j%2?'#a7b0ba':'#9aa3ad')}</mesh>);})()}
  {stool&&(()=>{const top=K===1?SEAT_TOP:realisticSeatTop(stool,K,look);return <group position={[(stool.legs[0].hip[0]+stool.legs[1].hip[0])/2,K===1?0:-legLift,stool.offset[2]]}>
   <mesh position={[0,top-.05,0]}><cylinderGeometry args={[.36,.34,.10,32]}/>{mat(seatColor)}</mesh>
   <mesh position={[0,(top-.10)/2,0]}><cylinderGeometry args={[.06,.07,top-.10,16]}/>{mat('#3f4756')}</mesh>
   <mesh position={[0,.02,0]}><cylinderGeometry args={[.28,.30,.04,28]}/>{mat('#3f4756')}</mesh>
  </group>;})()}
  {look.realistic?<group position={[PIVOT[0]+pose.offset[0],PIVOT[1]+pose.offset[1]+pelvis.rise,PIVOT[2]+pose.offset[2]]} rotation={[pelvis.lean,pelvis.yaw,0]}>{/* Sculpted pelvis continuing the trunk lathe (same section, shallower), tilted with the trunk and yawed with the hip line. */}<mesh position={[-PIVOT[0],TORSO_BASE-PIVOT[1],-PIVOT[2]]} scale={[1,1,realisticDepth(look).pelvis*(1+.075*breath)/(.49*look.torso[0]*look.chest)]} renderOrder={ro(skinAlpha('pelvis'))}><latheGeometry args={[pelvisPoints(.49*look.torso[0]*look.chest),40]}/>{mat(shorts,skinAlpha('pelvis'))}</mesh></group>:ball(hipCenter,[.38,.24,.29],shorts,skinAlpha('pelvis'))}
  {shown.filter(m=>m.f.region==='pelvis').map(m=>drawMuscle(m))}
  {pose.legs.map((leg,i)=>{const sign=i?1:-1;const swing=sign*legSwing;const rel=(p:V3):V3=>[p[0]-leg.hip[0],p[1]-leg.hip[1],p[2]-leg.hip[2]];
   return <group key={sign} position={leg.hip} rotation={[swing,0,0]}>
    {(()=>{
     const th=skinAlpha('thigh',sign),sh=skinAlpha('shin',sign),k=kneeCap[i]*.125;
     const root=look.realistic?realisticThighRoot(look,pose,pelvis,leg.hip):undefined;
     const hip:V3=root?root.center:[0,-.05+LR,0],knee=rel(leg.knee),ankle=rel(leg.ankle);
     // Realistic: the shin reaches the ankle so the trouser hem sinks into the sneaker collar (no floating foot).
     const shinEnd=look.realistic?ankle:lerp3(ankle,knee,LR/SHIN_LEN);
     const quadStart=lerp3(hip,knee,.3),quadEnd=lerp3(hip,knee,.85);
     const calfStart=lerp3(knee,ankle,.12),calfEnd=lerp3(knee,ankle,.5);
     const support=(lieHeight??LIE_HEIGHT)-leg.hip[1]-bounce-legLift;
     // A capsule stays above the support if its radius fits below both ends of its axis.
     const supportedRadius=(a:V3,b:V3,r:number)=>lying&&settle>=1
      ?Math.max(0,Math.min(r,Math.min(a[1],b[1])-support-.0005))
      :r;
     return <>
      {look.realistic?taper(hip,knee,supportedRadius(hip,knee,root!.radius),supportedRadius(hip,knee,LR*look.thigh*.78),legSkin,th):limb(hip,knee,supportedRadius(hip,knee,LR*look.thigh),legSkin,th)}
      {look.def[1]>.05&&<>
       {segment(quadStart,quadEnd,supportedRadius(quadStart,quadEnd,LR*(1+.5*look.def[1])),shade(legSkin,1.12),th)}
       {segment(calfStart,calfEnd,supportedRadius(calfStart,calfEnd,LR*(1+.4*look.def[1])),shade(legSkin,1.1),sh)}
      </>}
      {k>.002&&!look.realistic&&ball(knee,[k,k,k],legSkin,Math.min(th,sh))}
      {look.realistic?taper(knee,shinEnd,supportedRadius(knee,shinEnd,LR*look.thigh*.78),supportedRadius(knee,shinEnd,LR*look.shin*.52),legSkin,sh):limb(knee,shinEnd,supportedRadius(knee,shinEnd,LR*look.shin),legSkin,sh)}
     </>;
    })()}
    {shown.filter(m=>(m.f.region==='thigh'||m.f.region==='shin')&&m.f.sign===sign).map(m=>drawMuscle(m,leg.hip))}
    {look.realistic
     ?<group position={rel(leg.toe)} quaternion={shoeQuaternion(leg.ankle,leg.toe)}>{SHOE_PARTS.map((q,j)=><React.Fragment key={j}>{ball(q.center,q.radii,shoeTones[q.tone],skeletonOn?Math.min(opacity,.4):opacity)}</React.Fragment>)}</group>
     :ball(rel(leg.toe),[.20,.12,.29],shoe,skeletonOn?Math.min(opacity,.4):opacity)}
   </group>;})}
  {/* Realistic: soft contact shadow under each shoe on the flat floor, fading as the foot lifts (no floating feet).
      shortcut: flat floor only; stairs and lying skip it (the floor under the foot is a step/bed), add a per-surface floor height if needed. */}
  {look.realistic&&!stairs&&!lying&&pose.legs.map((leg,i)=>{const f=footShadow(leg.hip,leg.ankle,leg.toe,(i?1:-1)*legSwing,-(bounce+legLift));
   return f.opacity>.01&&<group key={'fs'+i} position={[f.x,-(bounce+legLift)+.01,f.z]} rotation={[0,f.yaw,0]}><ContactShadow position={[0,0,0]} size={.62*f.scale} opacity={.55*f.opacity*opacity}/></group>;})}
  <group position={[PIVOT[0]+upper.offset[0],PIVOT[1]+upper.offset[1],PIVOT[2]+upper.offset[2]]} rotation={[upper.lean,upper.twist,0]}><group position={[-PIVOT[0],-PIVOT[1],-PIVOT[2]]}>
   {/* Realistic: the smaller head sits on a visible neck instead of resting on the trunk. */}
   {look.neck>0&&(look.realistic?neck([0,2.10+look.neck,NECK.topZ],headPos,headRot,skin,skinAlpha('torso')):limb([0,2.06,-.02],[0,2.10+look.neck,-.02],.1,skin,skinAlpha('torso')))}
   <group position={headPos} rotation={headRot} scale={look.head}>{emote&&<EmoteSprite kind={emote} age={(frame-appear)/fps-emoteAt} headRadius={1} side={emoteSide}/>}
    {look.realistic?<mesh geometry={realisticHeadGeometry()} renderOrder={ro(headAlpha)}>{mat(skin,headAlpha)}</mesh>:ballH([0,0,0],[.57,.63,.49],skin)}
    {/* Hair cap recedes up and back with age (entradas); a thin fringe ring keeps the silhouette. */}
    {look.realistic
     ?<>{ballH([0,.24,-.06],[.545,.47,.55],hair)}{ballH([0,.36,.18],[.47,.2,.38],hair)}</>
     :ballH([0,.31+look.recession*.10,-.07-look.recession*.13],[.575,.34-look.recession*.06,.49-look.recession*.04],hair)}
    {look.recession>0&&!look.realistic&&[-1,1].map(sign=><React.Fragment key={sign}>{ballH([sign*.47,.05,-.10],[.12,.22,.30],hair)}</React.Fragment>)}
    {look.facialHair==='beard'&&<>{ballH([0,-.36,.26],[.44,.30,.27],hair)}{ballH([0,-.17,.45],[.17,.045,.04],hair)}</>}
    {look.facialHair==='mustache'&&ballH([0,-.165,.455],[.18,.05,.045],hair)}
    {look.facialHair==='stubble'&&ballH(look.realistic?[0,-.36,.14]:[0,-.33,.25],look.realistic?[.42,.25,.42]:[.46,.29,.255],hair,Math.min(opacity,look.realistic?.16:.35))}
    {look.lines>0&&[-1,1].map(sign=><mesh key={'l'+sign} position={[sign*.36,.03,.33]} rotation={[0,sign*.7,sign*.3]}><boxGeometry args={[.07,.012,.01]}/>{mat('#b47a62',opacity*look.lines)}</mesh>)}
    {[-1,1].map(sign=><group key={sign}>
     {face?(()=>{const o=Math.min(1.25,face.open),[gx,gy]=face.gaze,ix=sign*.18+gx,iy=.06+gy;return <>
      {/* Realistic eye (pushed forward so it reads out of the skull): white, iris and pupil that follow the gaze, upper lid set by mood and blink, lower lid raised by a smile. */}
      {ballH([sign*.53,-.03,.02],[.075,.13,.07],skin)}
      {ballH([sign*.18,.06,.47],[.10,.075*o,.05],'#f4efe8')}
      {ballH([ix,iy,.508],[.046,Math.min(.05,.07*o),.02],look.eyeColor)}
      {ballH([ix,iy,.523],[.021,Math.min(.025,.04*o),.01],'#12161c')}
      {o>.45&&ballH([ix+.014,iy+.016,.53],[.009,.009,.004],'#ffffff')}
      {ballH([sign*.18,.06+.075*o+.035,.475],[.115,.05,.06],skin)}
      {face.lower>.05&&ballH([sign*.18,.06-.075*o-.03+.03*face.lower,.468],[.1,.035,.05],skin)}
     </>;})():look.realistic?null:<>
     {ballH([sign*.57,-.03,0],[.11,.15,.1],skin)}
     {ballH([sign*.19,.06,.43],[.115,(laugh?.06:wide?.16:.13)*blink,.06],'#ffffff')}
     {ballH([sign*.19,.06,.487],[.052,(laugh?.028:.079)*blink,.022],'#202938')}
     </>}
     <group position={[sign*.19,face?.235+.045*face.brow[sign>0?1:0]:.255+(confused&&sign>0?.05:0),.42]} rotation={[0,0,face?sign*(.04+.22*Math.max(0,-face.brow[sign>0?1:0])-.08*Math.max(0,face.brow[sign>0?1:0])):browTilt(sign)]}>{ballH(look.realistic?[-sign*.01,-.06,.04]:[0,0,0],look.realistic?[.12,.016,.025]:[.13,.027,.03],hair)}</group>
     {smile&&!face&&ballH([sign*.34,-.13,.39],[.07,.04,.027],'#d88b7a')}
    </group>)}
    {look.realistic?<>{ballH([0,-.05,.52],[.065,.14,.09],skin)}{ballH([0,-.16,.5],[.1,.05,.07],shade(skin,.96))}</>:ballH([0,-.08,.48],[.085,.08,.07],skin)}
    {/* Realistic mouth on the jaw surface: lips, corners lifted by the smile, dark cavity and teeth when open. */}
    {face?(()=>{const op=Math.min(1,mouth),lip=shade(skin,.82),w=1+.12*Math.max(0,face.smile),c=.05*face.smile;return <group position={[confused?.03:0,-.30,.505]} rotation={[0,0,confused?.12:0]}>
      {op>.06&&ballH([0,-.012-op*.03,-.004],[.11*w,.012+op*.05,.018],'#4a2027')}
      {op>.06&&face.smile>.3&&ballH([0,.006,.004],[.085*w,.012,.012],'#f3eee6')}
      {ballH([0,.012,.006],[.12*w,.017,.026],lip)}
      {ballH([0,-.024-op*.065,.004],[.105*w,.021,.027],lip)}
      {[-1,1].map(s=><React.Fragment key={s}>{ballH([s*.118*w,c-.004,.0],[.022,.016,.02],lip)}</React.Fragment>)}
     </group>;})():mouth>.06? <>{ballH([0,-.25,.435],[smile?.20:.145,.045+mouth*.13,.044],'#642f37')}{smile&&ballH([0,-.207,.472],[.14,.035,.014],'#fff7eb')}</>:smile?<mesh position={[0,-.21,.456]} rotation={[0,0,Math.PI]} scale={[1,.48,1]}><torusGeometry args={[.16,.025,10,24,Math.PI]}/>{mat('#713a3c')}</mesh>:<group position={[confused?.05:0,-.23,.45]} rotation={[0,0,confused?.22:0]}>{ballH([0,0,0],[confused?.09:.115,.024,.025],'#65333a')}</group>}
   </group>
   {(()=>{const W=.49*look.torso[0]*look.chest,D=.27*look.torso[1]*(1+.075*breath),waist=.74-.1*look.def[0],a=skinAlpha('torso');
    if(a<1)return ball([0,1.645,0],[W,.575+.012*breath,D],shirt,a);
    // Realistic trunk: one sculpted lathe surface (hips, waist, rib cage, chest, rounded shoulders) with no seams between volumes.
    if(look.realistic)return <mesh position={[0,TORSO_BASE,0]} scale={[1,1+.012*breath,realisticDepth(look).back*(1+.075*breath)/W]} renderOrder={ro(a)}><latheGeometry args={[torsoPoints(W),40]}/>{mat(shirt,a)}</mesh>;
    return <>{ball([0,1.80,0],[W,.42+.012*breath,D],shirt,a)}{ball([0,1.47,-.01],[W*waist,.40,D*.9],shirt,a)}{ball([0,1.64,0],[W*(.8-.06*look.def[0]),.36,D*.95],shirt,a)}</>;
   })()}
   {skinAlpha('torso')>=1&&look.def[0]>.05&&(()=>{
    const u=look.def[0],W=.49*look.torso[0]*look.chest,Dp=.27*look.torso[1],cut=shade(shirt,.82),hi=shade(shirt,1.08);
    const pec=smooth((u-.05)/(1-.05)),abs=smooth((u-.35)/(1-.35));
    return <>
    {[-1,1].map(x=><React.Fragment key={'pec'+x}>{ball([x*W*.42,1.93,Dp*.8],[W*.42*pec,(.13+.05*u)*pec,(.09+.06*u)*pec],hi)}{ball([x*W*.42,1.86,Dp*.78],[W*.4*pec,.04*pec,(.08+.05*u)*pec],cut)}</React.Fragment>)}
    {abs>0&&[0,1,2].map(r=>[-1,1].map(x=><React.Fragment key={'ab'+r+x}>{ball([x*.08,1.68-r*.12,Dp*(.88-.04*r)],[.07*abs,.05*abs,(.035+.02*u)*abs],hi)}</React.Fragment>))}
    {abs>0&&ball([0,1.57,Dp*.84],[.012*abs,.25*abs,.04*abs],cut)}
   </>;})()}
   {shown.filter(m=>m.f.space==='upper').map(m=>drawMuscle(m))}
   {[-1,1].map((sign,i)=>{const selected=sign===selSign;const arm=arms[i];return <group key={sign}>{look.realistic&&<>{taper([sign*.09,2.15,-.05],[arm.shoulder[0]*.86,arm.shoulder[1]+.04,arm.shoulder[2]-.01],.06,.1,shirt,skinAlpha('torso'))}{(d=>taper(d.a,d.b,d.ra,d.rb,shirt,skinAlpha('upperArm',sign)))(deltoidCap(arm.shoulder,arm.elbow,look.limb*look.upperArm))}</>}
    {look.realistic?taper(arm.shoulder,arm.elbow,UPPER_ARM_RADII[0]*look.limb*look.upperArm,UPPER_ARM_RADII[1]*look.limb*look.upperArm,shirt,skinAlpha('upperArm',sign)):segment(arm.shoulder,arm.elbow,.135*look.limb*look.upperArm,shirt,skinAlpha('upperArm',sign))}{look.def[0]>.05&&<>{ball(arm.shoulder,[.17+.08*look.def[0],.15+.07*look.def[0],look.realistic?Math.min(.17+.08*look.def[0],arm.shoulder[2]+realisticBackAt(look,arm.shoulder[1])):.17+.08*look.def[0]],shade(shirt,1.08),skinAlpha('upperArm',sign))}{segment(lerp3(arm.shoulder,arm.elbow,.35),lerp3(arm.shoulder,arm.elbow,.8),(.135+.07*look.def[0])*look.limb,shade(shirt,1.05),skinAlpha('upperArm',sign))}{segment(lerp3(arm.elbow,arm.hand,.12),lerp3(arm.elbow,arm.hand,.5),(.105+.045*look.def[0])*look.limb,skin,skinAlpha('forearm',sign))}</>}{look.realistic?taper(arm.elbow,arm.hand,.09*look.limb*look.forearm,.06*look.limb*look.forearm,skin,skinAlpha('forearm',sign)):segment(arm.elbow,arm.hand,.105*look.limb*look.forearm,skin,skinAlpha('forearm',sign))}{look.realistic?hand(arm.elbow,arm.hand,sign,selected,skin,skeletonOn?Math.min(opacity,.4):opacity):ball(arm.hand,[.13,.15,.12],skin,skeletonOn?Math.min(opacity,.4):opacity)}
    {action==='thumbsUp'&&selected&&ball([arm.hand[0],arm.hand[1]+.14,arm.hand[2]],[.055,.12,.055],skin)}
    {action==='drink'&&selected&&<group position={[arm.hand[0],arm.hand[1]+.06,arm.hand[2]+.12]} rotation={[.25,0,-sign*.23]}><mesh><cylinderGeometry args={[.115,.115,.32,24]}/>{mat(drinkContainer==='energyCan'?'#203642':'#49a9df')}</mesh><mesh position={[0,.18,0]}><cylinderGeometry args={[.07,.09,.055,20]}/>{mat('#f5f8fa')}</mesh></group>}
   </group>})}
   {lift&&<Barbell a={arms[0].hand} b={arms[1].hand} mat={mat}/>}
  </group></group>
  {/* The bench stands on the floor: undo the realistic body lift (0 for the cartoon). */}
  {lift?.bench&&<group position={[0,-legLift,(BENCH.zFront+BENCH.zBack)/2+pose.offset[2]]}>
   <mesh position={[0,BENCH.top-.06,0]}><boxGeometry args={[BENCH.width,.12,BENCH.zFront-BENCH.zBack]}/>{mat(seatColor)}</mesh>
   {[-1,1].map(e=><mesh key={e} position={[0,(BENCH.top-.12)/2,e*(BENCH.zFront-BENCH.zBack)*.38]}><boxGeometry args={[.12,BENCH.top-.12,.12]}/>{mat('#3f4756')}</mesh>)}
  </group>}
  {/* Realistic bed (seat:false when the scene brings its own): mattress top at lieHeight, base on the floor, pillow up to the head.
     It is there from frame 0 at full opacity whenever the body lies in the scene; the standing body waits beside it (sideX). */}
  {bed&&seat&&(()=>{const m=Math.min(.2,lieH),len=bed.zFeet-bed.zHead,zc=(bed.zFeet+bed.zHead)/2,a=opacity;return <group position={[-sideX,-legLift,0]}>
   {m>.02&&<mesh position={[0,lieH-m/2,zc]} receiveShadow><boxGeometry args={[1.3,m,len]}/>{mat('#e8e4dc',a)}</mesh>}
   {lieH-m>.01&&<mesh position={[0,(lieH-m)/2,zc]} receiveShadow castShadow><boxGeometry args={[1.38,lieH-m,len+.06]}/>{mat(seatColor,a)}</mesh>}
   {bed.pillow>.02&&<mesh position={[0,lieH+bed.pillow/2-.015,bed.headZ]} scale={[.36,bed.pillow/2+.015,.22]}><sphereGeometry args={[1,28,16]}/>{mat('#f6f3ec',a)}</mesh>}
  </group>;})()}
  {calfWallAt&&<group position={calfWallAt}>{/* Open support (wall bars): palms on the top rail, the body stays visible from the front. */}
   {[-1,1].map(e=><mesh key={e} position={[e*.85,1.05,0]}><cylinderGeometry args={[.05,.05,2.1,14]}/>{mat('#9aa3b2')}</mesh>)}
   {[.75,1.80+pose.offset[1]].map((y,i)=><mesh key={'r'+i} position={[0,y,0]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.045,.045,1.8,14]}/>{mat('#c8ccd6')}</mesh>)}
  </group>}
  {skeletonOn&&<XraySkeleton rig={effectRig} opacity={opacity}/>}
  {impactWave&&<ImpactWave3D spec={impactWave} locomotion={loco?locomotion:undefined} rig={effectRig} t={sceneT} opacity={opacity}/>}
  {(painHighlight??[]).map((ph,i)=><PainHighlight3D key={i} spec={ph} locomotion={loco?locomotion:undefined} impact={impactWave} rig={effectRig} t={sceneT} opacity={opacity}/>)}
 </group></group>
 {/* Contact shadow under the body: it follows the bedside shift (world floor plane, so it does not tilt with the body). */}
 <ContactShadow position={[position[0]+shadowShift[0],position[1]+.015,position[2]+shadowShift[1]]} size={size*.55} opacity={.6*opacity}/></>;
};

