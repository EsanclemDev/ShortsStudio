import type {VideoConfig} from '../director/VideoTypes';
import {bodyLook,type AppearanceInput} from '../characters/Appearance';
type Scene=VideoConfig['scenes'][number];
type Camera=NonNullable<Scene['camera']>;
type V=[number,number,number];
/** Facing beyond which the face reads as a profile (|sin facing| ≥ sin 0.9). */
export const PROFILE_SIN=Math.sin(.9);
/** Closeup: camera within this many actor sizes (horizontal) of the actor root. */
export const CLOSEUP_SIZES=.6;
/** Screen centre moves this fraction of the head radius toward where the face points (looking room). */
export const LEAD=.6;

/** Lateral shift (world) that gives a profile face closeup its looking room, or null when the rule does not apply.
 * A face closeup aimed at the skull of an actor in profile leaves the ear centred and the face (nose, mouth, chin) against the
 * frame edge it looks at; trucking position and lookAt together along the camera's right axis keeps the angle and distance. Pure. */
export function profileLead(scene:Scene):V|null{
 const cam=scene.camera,actors=scene.entities.filter(e=>e.type==='character'&&e.props?.visualStyle==='cartoon3d');
 // shortcut: one articulated actor with a fixed facing; several actors or an animated facing keep the authored camera.
 if(!cam?.position||!cam.lookAt||actors.length!==1)return null;
 const e=actors[0],p=e.props as {facing?:number;size?:number;position?:V;appearance?:AppearanceInput};
 if((e.tracks??[]).some(t=>/^(props\.)?facing$/.test(t.property)))return null;
 const f=p.facing??0,size=p.size??4,root=p.position??[0,0,0];
 if(!Number.isFinite(f)||Math.abs(Math.sin(f))<PROFILE_SIN)return null;
 const [px,,pz]=cam.position,[lx,,lz]=cam.lookAt;
 if(Math.hypot(px-root[0],pz-root[2])>CLOSEUP_SIZES*size)return null;
 const fx=lx-px,fz=lz-pz,n=Math.hypot(fx,fz);if(n<1e-6)return null;
 const right:V=[-fz/n,0,fx/n],k=size/3.4,ahead=LEAD*.55*bodyLook(p.appearance).head*k;   // .55·head: front of the head (RealisticHead ellipse)
 const along=(Math.sin(f)*right[0]+Math.cos(f)*right[2])*ahead;
 return [right[0]*along,0,right[2]*along];
}
/** The scene camera with the profile looking room applied (unchanged when profileLead does not apply). */
export function profileCamera(scene:Scene):Camera|undefined{
 const d=profileLead(scene),cam=scene.camera;if(!d||!cam)return cam;
 const mv=(v:V):V=>[v[0]+d[0],v[1]+d[1],v[2]+d[2]];
 return {...cam,position:mv(cam.position as V),lookAt:mv(cam.lookAt as V),tracks:cam.tracks?.map(t=>t.property==='position'||t.property==='lookAt'?{...t,keyframes:t.keyframes.map(k=>({...k,value:mv(k.value as V)}))}:t)};
}
