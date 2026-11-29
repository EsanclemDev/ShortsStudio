/**
 * Deterministic barbell lifts for the articulated cartoon character (squat, deadlift, bench press, overhead press).
 * Pure functions: the body pose comes from BodyPosture blends, the hands are IK targets and the bar is placed between
 * the solved hands, so the bar always follows the grip. Coordinates are unscaled character-local units (ground y=0).
 */
import {type V3} from './ArticulatedPose';
import {BENCH_TOP,localToUpper,resolvePosture,upperToLocal,type BodyPose} from './BodyPosture';
import {getWorkoutState,type WorkoutConfig} from '../animations/workout';

export const LIFT_EXERCISES=['squat','deadlift','benchPress','overheadPress'] as const;
export type LiftExercise=typeof LIFT_EXERCISES[number];
/** Plate radius: plates must clear the floor (deadlift bottom) and the bench. */
export const PLATE_RADIUS=.40;
export const BAR_HALF=1.15, PLATE_X=.92;

const add=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const lerp3=(a:V3,b:V3,k:number):V3=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const ease=(x:number)=>{const e=Math.max(0,Math.min(1,x));return e*e*(3-2*e);};

export type LiftFrame={
 /** 0 = start of the rep, 1 = end of range (squat bottom, deadlift lockout, bench at chest, press lockout). */
 depth:number,
 pose:BodyPose,
 /** Hand grip targets in the upper-body frame (index 0 left, 1 right). */
 hands:[V3,V3],
 bench:boolean,
 tremor:number,
 count:number,
 failed:boolean,
};
/** Subtle deterministic tremor (no randomness): two incommensurate sines. */
export const tremorOffset=(t:number,amp:number):V3=>amp<=0?[0,0,0]:[0,amp*(Math.sin(t*37.1)*.6+Math.sin(t*53.7)*.4),amp*.5*Math.sin(t*44.3)];

/**
 * Rep phase. Without struggle: smooth cosine cycle. With struggle, the effortful (concentric) half of each rep takes
 * 65 % of the period and slows near the sticking point, the eccentric half is quicker.
 */
export function repDepth(exercise:LiftExercise,t:number,workout:WorkoutConfig&{struggle?:boolean}){
 const st=getWorkoutState(t,workout),period=Math.max(.1,workout.period??1.8);
 // Deadlift and overhead press start with the concentric half; squat and bench press start with the eccentric half.
 const concentricFirst=exercise==='deadlift'||exercise==='overheadPress';
 let d=st.lift;
 if(workout.struggle&&!st.failed&&!st.done){
  const u=(t%period)/period,split=concentricFirst?.65:.35;
  // Remap so the concentric half lasts 65 % of the period; the sticking region (mid-range) is crossed slowly.
  const half=u<split?u/split*.5:.5+(u-split)/(1-split)*.5;
  const slow=(x:number)=>x+.10*Math.sin(2*Math.PI*x);
  const concentric=concentricFirst?half<.5:half>=.5;
  const h=concentric?(concentricFirst?slow(half*2)/2:.5+slow((half-.5)*2)/2):half;
  d=(1-Math.cos(2*Math.PI*h))/2;
 }
 // Fatigue/failure tremor grows with effort; `struggle` adds a constant subtle shake.
 const tremor=(workout.struggle?.010:0)+.016*st.fatigue*d+.02*st.struggle;
 return {depth:d,tremor,count:st.count,failed:st.failed};
}
const mirror=(p:V3):[V3,V3]=>[[-p[0],p[1],p[2]],p];
/** Exercise key poses at a given depth (0..1). Hand targets are in the upper frame. */
export function liftPose(exercise:LiftExercise,depth:number,t=0,tremor=0):Omit<LiftFrame,'count'|'failed'|'tremor'>&{tremor:number}{
 const k=ease(depth),shake=tremorOffset(t,tremor);
 switch(exercise){
 case 'squat':{
  // High-bar back squat: bar on the upper back behind the neck, wide grip; trunk leans with the squat.
  const pose=resolvePosture('squat','stand',k),grip:V3=[.66,2.12,-.36];
  return {depth,pose,hands:mirror(add(grip,shake)),bench:false,tremor};
 }
 case 'deadlift':{
  // Depth 0 = bar on the floor (hip hinge), 1 = lockout standing tall. Arms hang straight, bar stays over mid-foot.
  const pose=resolvePosture('stand','hinge',k);
  // Straight hanging arms: the bar sits a straight arm (0.83) below the shoulder, over mid-foot (z 0.32 → 0.20).
  const shoulder=upperToLocal([.42,1.99,0],pose),z=.32-.12*k,dz=z-shoulder[2];
  const local=add([.48,shoulder[1]-Math.sqrt(Math.max(0,.83*.83-dz*dz-.06*.06)),z],shake);
  const toUp=(q:V3)=>localToUpperFrame(q,pose);
  return {depth,pose,hands:[toUp([-local[0],local[1],local[2]]),toUp(local)],bench:false,tremor};
 }
 case 'benchPress':{
  // Supine on the bench; depth 0 = arms locked out above the shoulders, 1 = bar touching the lower chest.
  const pose=resolvePosture('benchSupine');
  const shoulder=upperToLocal([.42,1.99,0],pose);
  const top:V3=[.52,shoulder[1]+.80,shoulder[2]+.10],bottom:V3=[.58,shoulder[1]+.44,shoulder[2]+.20];
  const local=add(lerp3(top,bottom,k),shake);
  return {depth,pose,hands:[localToUpperFrame([-local[0],local[1],local[2]],pose),localToUpperFrame(local,pose)],bench:true,tremor};
 }
 default:{
  // Standing overhead press, bar travels from the front rack to lockout in front of the face (never through the head).
  const pose=resolvePosture('stand');
  const rack:V3=[.52,2.16,.58],lock:V3=[.44,2.64,.50];
  return {depth,pose,hands:mirror(add(lerp3(rack,lock,k),shake)),bench:false,tremor};
 }
 }
}
const localToUpperFrame=(q:V3,pose:BodyPose)=>localToUpper(q,pose);
export function liftFrame(exercise:LiftExercise,t:number,workout:WorkoutConfig&{struggle?:boolean}):LiftFrame{
 const r=repDepth(exercise,t,workout);
 const f=liftPose(exercise,r.depth,t,r.tremor);
 return {...f,count:r.count,failed:r.failed};
}
/** Bench geometry (local units): top at BENCH_TOP, under the pelvis and trunk of the supine pose. */
export const BENCH={top:BENCH_TOP,zFront:.32,zBack:-1.35,width:.62};
