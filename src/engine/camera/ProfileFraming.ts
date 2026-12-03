import type {VideoConfig} from '../director/VideoTypes';
import {bodyLook,type AppearanceInput} from '../characters/Appearance';
import {SKULL} from '../characters/RealisticHead';
import {sampleTrack} from '../director/timeline/KeyframeEngine';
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
 * An animated `facing` is sampled at `time` with the engine's keyframe sampler. Pure and deterministic. */
export function profileLead(scene:Scene,time=0):V|null{
 const cam=scene.camera;if(!cam?.position||!cam.lookAt)return null;
 const [px,,pz]=cam.position,[lx,,lz]=cam.lookAt;
 type P={facing?:number;size?:number;position?:V;appearance?:AppearanceInput};
 const actors=scene.entities.filter(e=>e.type==='character'&&e.props?.visualStyle==='cartoon3d').map(e=>{const p=e.props as P,r=p.position??[0,0,0];return {e,p,d:Math.hypot(px-r[0],pz-r[2])/(p.size??4)};}).sort((a,b)=>a.d-b.d);
 // Several actors: only the closeup actor, and only when every partner is well behind (≥ 2× the closeup reach), so the truck cannot push one out.
 // shortcut: eligibility uses the authored position/size and camera (not their tracks); facing is the only per-frame input.
 if(!actors.length||actors[0].d>CLOSEUP_SIZES||actors.slice(1).some(a=>a.d<2*CLOSEUP_SIZES))return null;
 const fx=lx-px,fz=lz-pz,n=Math.hypot(fx,fz);if(n<1e-6)return null;
 const {e,p}=actors[0],look=bodyLook(p.appearance),right:V=[-fz/n,0,fx/n],size=LEAD*FACE_FRONT[look.realistic?'realistic':'cartoon']*look.head*(p.size??4)/3.4;
 const lead=(f:unknown)=>{
  if(typeof f!=='number'||!Number.isFinite(f))return 0;
  const x=(Math.abs(Math.sin(f))-PROFILE_RAMP_SIN)/(PROFILE_SIN-PROFILE_RAMP_SIN);if(x<=0)return 0;
  return (x>=1?1:x*x*(3-2*x))*size*(Math.sin(f)*right[0]+Math.cos(f)*right[2]);
 };
 const track=(e.tracks??[]).find(t=>/^(props\.)?facing$/.test(t.property));let along=0;
 if(!track)along=lead(p.facing??0);
 else{// Animated facing: zero-lag Gaussian over the (known) facing track, inside the scene, so a fast turn eases the truck in over ~0.4 s.
  const end=scene.end-scene.start;let w=0;
  for(let i=-6;i<=6;i++){const s=i/3,g=Math.exp(-s*s/2),t=Math.min(Math.max(time+s*FACING_SIGMA,0),end);along+=g*lead(sampleTrack(track,t-(e.start??0)));w+=g;}
  along/=w;
 }
 return along===0?null:[right[0]*along,0,right[2]*along];
}
/** Time smoothing (s) of the looking room when the facing is animated. */
export const FACING_SIGMA=.15;
/** The scene camera at scene-local `time` with the profile looking room applied (the same object when profileLead does not apply). */
export function profileCamera(scene:Scene,time=0):Camera|undefined{
 const d=profileLead(scene,time),cam=scene.camera;if(!d||!cam)return cam;
 const mv=(v:V):V=>[v[0]+d[0],v[1]+d[1],v[2]+d[2]];
 return {...cam,position:mv(cam.position as V),lookAt:mv(cam.lookAt as V),tracks:cam.tracks?.map(t=>t.property==='position'||t.property==='lookAt'?{...t,keyframes:t.keyframes.map(k=>({...k,value:mv(k.value as V)}))}:t)};
}
