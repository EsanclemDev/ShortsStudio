import type {VideoConfig,Track} from '../director/VideoTypes';
import {bodyLook,type AppearanceInput} from '../characters/Appearance';
import {SKULL} from '../characters/RealisticHead';
import {sampleTrack} from '../director/timeline/KeyframeEngine';
import {locomotionState,type LocomotionSpec} from '../characters/Locomotion';
import {characterClock,gaitTime,effectivePosture} from '../characters/CartoonCharacter3D';
import {toFrame} from '../director/timeline/TimelineEngine';
import type {ShotBefore} from '../director/timeline/Continuity';

type Scene=VideoConfig['scenes'][number];
type Camera=NonNullable<Scene['camera']>;
type V=[number,number,number];
/** Facing beyond which the face reads as a profile (|sin facing| ≥ sin 0.9): full looking room. */
export const PROFILE_SIN=Math.sin(.9);
/** Below this |sin facing| there is no looking room; up to PROFILE_SIN it ramps in smoothly, so a turning actor never pops the camera.
 * 0.8 rad keeps every 3/4 shot (|facing| ≤ π/4) untouched. */
export const PROFILE_RAMP_SIN=Math.sin(.8);
/** Closeup: camera within this many actor sizes (horizontal) of the actor root. */
export const CLOSEUP_SIZES=.6;
/** Screen centre moves this fraction of the face front distance toward where the face points (looking room). */
export const LEAD=.6;
/** Front of the face along the facing axis, in head units (× bodyLook().head): realistic skull ellipse; cartoon nose tip (ball z .48 + .07). */
export const FACE_FRONT={realistic:SKULL.radii[2],cartoon:.555};

/** Lateral shift (world) that gives a profile face closeup its looking room at scene-local `time`, or null when the rule does not apply.
 * A face closeup aimed at the skull of an actor in profile leaves the ear centred and the face (nose, mouth, chin) against the
 * frame edge it looks at; trucking position and lookAt together along the camera's right axis keeps the angle and distance.
 * Facing, the actors' root positions and the camera are sampled at `time` with the engine's keyframe sampler, so a dolly or a
 * walking actor eases the lead in and out (distance ramp + Gaussian over time) instead of switching it. Pure and deterministic. */
/** Continuous span of an actor across scenes (Continuity.characterSpan): first frame of its shared Sequence and its earlier shots. */
/** `entry`: at a soft entry (transition none) the eased position and size the rig gets from Continuity.continuousEntities. */
export type ActorSpan=(id:string)=>{start:number;before:ShotBefore[];entry?:(t:number,b:{position?:V;size?:number})=>{position?:V;size?:number}}|undefined;
export function profileLead(scene:Scene,time=0,fps=30,span?:ActorSpan):V|null{
 const cam=scene.camera;if(!cam?.position||!cam.lookAt)return null;
 type P={startFrame?:number;facing?:number;size?:number;position?:V;appearance?:AppearanceInput;posture?:string;postureFrom?:string;postureCycle?:{from:string;to:string;period:number};locomotion?:LocomotionSpec};
 const at=(tracks:{property:string}[]|undefined,re:RegExp,fallback:V,t:number):V=>{const k=(tracks as Track[]|undefined)?.find(x=>re.test(x.property));return k?sampleTrack(k,t) as V:fallback;};
 const chars=scene.entities.filter(e=>e.type==='character'&&e.props?.visualStyle==='cartoon3d');
 const camTracks=cam.tracks?.filter(t=>t.property==='position'||t.property==='lookAt'),posTrack=/^(props\.)?position$/,facingTrack=/^(props\.)?facing$/,sizeTrack=/^(props\.)?size$/;
 // Instantaneous lead (scalar along the camera's right axis at t) and that axis.
 const facingAt=(e:typeof chars[number],t:number)=>{const k=(e.tracks??[]).find(x=>facingTrack.test(x.property));return k?sampleTrack(k,t-(e.start??0)):(e.props as P).facing??0;};
 // Rig clock inputs per actor, as EntityRenderer gives them: appear frame inside its continuous Sequence and the earlier shots.
 const spans=new Map(chars.map(e=>{const sp=span?.(e.id),fwd=(e.props as P).locomotion?.travel==='forward'&&sp;return [e,{appear:fwd?Math.max(0,toFrame(scene.start,fps)+toFrame(e.start??0,fps)-sp.start):0,before:fwd?sp.before:undefined,entry:sp?.entry}];}));
 // Root and size at t as the rig gets them (resolveProps): position and size tracks, then the soft-entry ease from the previous shot (span.entry).
 const placeAt=(e:typeof chars[number],t:number)=>{const p=e.props as P,lt=t-(e.start??0),k=(e.tracks as Track[]|undefined)?.find(x=>posTrack.test(x.property)),z=(e.tracks as Track[]|undefined)?.find(x=>sizeTrack.test(x.property)),b={position:k?sampleTrack(k,lt) as V:p.position,size:z?sampleTrack(z,lt) as number:p.size},m={...b,...spans.get(e)!.entry?.(lt,b)};return {position:m.position??[0,0,0] as V,size:m.size??4};};
 // Root at t: placeAt plus the locomotion `travel:'forward'` displacement the rig applies (same characterClock, gaitTime and
 // locomotionState, along the facing, × size/3.4), only while the effective posture (postureCycle wins) is stand, as the rig.
 const rootAt=(e:typeof chars[number],t:number):V=>{const p=e.props as P,lt=t-(e.start??0),{position:r,size}=placeAt(e,t);
  if(p.locomotion?.travel!=='forward'||effectivePosture(p as Parameters<typeof effectivePosture>[0]).posture!=='stand')return r;
  const f=facingAt(e,t),{appear,before}=spans.get(e)!,d=(locomotionState(p.locomotion,gaitTime(p,p.locomotion,characterClock(appear+lt*fps,fps,appear,p,undefined,before)))?.travel??0)*size/3.4;if(typeof f!=='number'||!d)return r;
  return [r[0]+d*Math.sin(f),r[1],r[2]+d*Math.cos(f)];};
 const sample=(t:number):{along:number;right:V}|null=>{
  const [px,,pz]=at(camTracks,/^position$/,cam.position as V,t),[lx,,lz]=at(camTracks,/^lookAt$/,cam.lookAt as V,t);
  const fx=lx-px,fz=lz-pz,n=Math.hypot(fx,fz);if(n<1e-6)return null;
  const actors=chars.map(e=>{const p=e.props as P,r=rootAt(e,t),size=placeAt(e,t).size;return {e,p,size,d:Math.hypot(px-r[0],pz-r[2])/size};}).sort((a,b)=>a.d-b.d);
  if(!actors.length)return null;
  // Closeup reach CLOSEUP_SIZES (full) fading out by CLOSEUP_FADE; several actors: every partner must be well behind (≥ 2× the reach, fading in from 2× the fade start).
  let w=ramp(CLOSEUP_FADE,CLOSEUP_SIZES,actors[0].d);for(const a of actors.slice(1))w*=ramp(2*CLOSEUP_SIZES-(CLOSEUP_FADE-CLOSEUP_SIZES),2*CLOSEUP_SIZES,a.d);
  const right:V=[-fz/n,0,fx/n];if(w===0)return {along:0,right};
  const {e,p,size:s}=actors[0],look=bodyLook(p.appearance),f=facingAt(e,t);
  if(typeof f!=='number'||!Number.isFinite(f))return {along:0,right};
  const x=(Math.abs(Math.sin(f))-PROFILE_RAMP_SIN)/(PROFILE_SIN-PROFILE_RAMP_SIN);if(x<=0)return {along:0,right};
  const size=LEAD*FACE_FRONT[look.realistic?'realistic':'cartoon']*look.head*s/3.4;
  return {along:w*(x>=1?1:x*x*(3-2*x))*size*(Math.sin(f)*right[0]+Math.cos(f)*right[2]),right};
 };
 const now=sample(time);if(!now)return null;
 let along=now.along;
 // Anything animated (facing, an actor's root, the camera): zero-lag Gaussian over the known tracks, inside the scene, so the truck eases over ~0.4 s.
 if(camTracks?.length||chars.some(e=>(e.tracks??[]).some(t=>facingTrack.test(t.property)||posTrack.test(t.property)||sizeTrack.test(t.property))||(e.props as P).locomotion?.travel==='forward'||spans.get(e)!.entry)){
  // The window never crosses a 'step' keyframe (camera, facing, root or size): a hard cut cuts the looking room too (as sampleInertial).
  let lo=0,hi=scene.end-scene.start,w=0;along=0;
  for(const [tracks,t0] of [[camTracks,0],...chars.map(e=>[e.tracks?.filter(t=>facingTrack.test(t.property)||posTrack.test(t.property)||sizeTrack.test(t.property)),e.start??0])] as [{keyframes:{time:number;easing?:string}[]}[]|undefined,number][])
   for(const tr of tracks??[])for(const k of tr.keyframes)if(k.easing==='step'){const c=k.time+t0;if(c<=time)lo=Math.max(lo,c);else hi=Math.min(hi,c-1e-6);}
  for(let i=-6;i<=6;i++){const s=i/3,g=Math.exp(-s*s/2);along+=g*(sample(Math.min(Math.max(time+s*FACING_SIGMA,lo),hi))?.along??0);w+=g;}
  along/=w;
 }
 return along===0?null:[now.right[0]*along,0,now.right[2]*along];
}
/** Smoothstep weight: 1 at or inside `full`, 0 at or beyond `zero` (either order). */
const ramp=(zero:number,full:number,d:number)=>{const x=(zero-d)/(zero-full);return x<=0?0:x>=1?1:x*x*(3-2*x);};
/** Beyond CLOSEUP_SIZES the looking room fades out, reaching 0 at this many actor sizes (a dolly or a walk never switches it). */
export const CLOSEUP_FADE=.8;
/** Time smoothing (s) of the looking room when the facing is animated. */
export const FACING_SIGMA=.15;
/** The scene camera at scene-local `time` with the profile looking room applied (the same object when profileLead does not apply). */
export function profileCamera(scene:Scene,time=0,fps=30,span?:ActorSpan):Camera|undefined{
 const d=profileLead(scene,time,fps,span),cam=scene.camera;if(!d||!cam)return cam;
 const mv=(v:V):V=>[v[0]+d[0],v[1]+d[1],v[2]+d[2]];
 return {...cam,position:mv(cam.position as V),lookAt:mv(cam.lookAt as V),tracks:cam.tracks?.map(t=>t.property==='position'||t.property==='lookAt'?{...t,keyframes:t.keyframes.map(k=>({...k,value:mv(k.value as V)}))}:t)};
}
