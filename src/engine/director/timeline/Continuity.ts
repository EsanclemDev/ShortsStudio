import type {VideoConfig} from '../VideoTypes';
import {toFrame,resolveFrame,entityEndFrame} from './TimelineEngine';
import {sampleTrack} from './KeyframeEngine';
import {cartoonRig,characterClock,effectivePosture} from '../../characters/CartoonCharacter3D';
import {profileCamera} from '../../camera/ProfileFraming';
type Scene=VideoConfig['scenes'][number];
type Vec=[number,number,number];
import type {LocomotionSpec} from '../../characters/Locomotion';
export type ShotBefore={frames:number,gait?:'walk'|'run',locomotion?:LocomotionSpec};
// Gait seen at a shot's last frame, so the next shot carries the phase that was on screen: an implicit walk/run (at the
// shot's cadence) or an explicit locomotion (its own clock: cadence, start and slow motion), with the rig's rule: a locomotion
// walks while the effective posture (postureCycle wins) is stand; an implicit walk/run needs it settled, so never in a cycle.
function shotGait(video:VideoConfig,frame:number,id:string):Omit<ShotBefore,'frames'>{
 const p=resolveFrame(video,frame).entities.find(e=>e.id===id&&e.type==='character')?.props;
 if(!p||effectivePosture(p as Parameters<typeof effectivePosture>[0]).posture!=='stand')return {};
 if(p.locomotion)return {locomotion:p.locomotion as LocomotionSpec};
 return !p.postureCycle&&(p.action==='walk'||p.action==='run')?{gait:p.action}:{};
}
export function characterSpan(video:VideoConfig,scene:Scene,id:string){
 const scenes=video.scenes, i=scenes.indexOf(scene), fps=video.fps;
 const interval=(s:Scene)=>{const e=s.entities.find(e=>e.id===id&&e.type==='character');return e?{start:toFrame(s.start,fps)+toFrame(e.start??0,fps),end:toFrame(s.start,fps)+entityEndFrame(e.end,s.start,s.end,fps)}:undefined;};// same rounding as the scene, or the last frame drops and the chain breaks
 const current=interval(scene);if(!current)return undefined;
 let {start,end}=current;const before:ShotBefore[]=[];
 for(let j=i-1;j>=0;j--){const p=interval(scenes[j]);if(!p||p.end!==start)break;start=p.start;before.unshift({frames:p.end-p.start,gait:undefined,...shotGait(video,p.end-1,id)});}
 for(let j=i+1;j<scenes.length;j++){const n=interval(scenes[j]);if(!n||n.start!==end)break;end=n.end;}
 return {start,end,before};
}
// Soft entry (transition none) of a continuous character: position and size travel from the previous shot's (`a`) to this
// shot's (`b`) by `u`. Single rule for the rig (continuousEntities) and the camera's looking room (spanOf → profileLead).
export function entryMix(a:Record<string,unknown>,b:Record<string,unknown>,u:number){
 const ok=(v:unknown):v is Vec=>Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==='number'&&Number.isFinite(x)),out:{position?:Vec;size?:number}={};
 if(ok(a.position)&&ok(b.position)){const q=b.position;out.position=a.position.map((v,i)=>v+(q[i]-v)*u) as Vec;}
 if(typeof a.size==='number'&&typeof b.size==='number')out.size=a.size+(b.size-a.size)*u;
 return out;
}
const ENTRY_SECONDS=.35;
// The looking room follows each actor with the rig's own clock (appear frame and earlier shots of its continuous span) and,
// at a soft entry, the same eased position and size the rig gets from continuousEntities (`entry`, scene-local seconds).
const spanOf=(video:VideoConfig|undefined,scene:Scene)=>video&&((id:string)=>{
 const sp=characterSpan(video,scene,id),i=video.scenes.indexOf(scene),start=toFrame(scene.start,video.fps),e=scene.entities.find(e=>e.id===id&&e.type==='character');
 if(!sp||!e||i<1||start===0||(scene.transition?.type??'none')!=='none'||toFrame(e.start??0,video.fps)!==0)return sp;
 const from=resolveFrame(video,start-1).entities.find(b=>b.id===id&&b.type==='character')?.props,cur=resolveFrame(video,start).entities.find(b=>b.id===id&&b.type==='character')?.props;
 // Nothing to ease (same place and size, no position track): no entry, so the camera stays numerically unchanged.
 if(!from||!cur||!e.tracks?.some(t=>/^(props\.)?position$/.test(t.property))&&JSON.stringify(entryMix(from,cur,0))===JSON.stringify(entryMix(cur,cur,0)))return sp;
 const span=Math.min(ENTRY_SECONDS,(scene.end-scene.start)/2);
 return {...sp,entry:(t:number,b:{position?:Vec;size?:number})=>{if(span<=0||t>=span)return {};const x=t/span;return entryMix(from,b,x*x*(3-2*x));}};
});
export function cameraAt(scene:Scene,time:number,fps=30,video?:VideoConfig){const c=profileCamera(scene,time,fps,spanOf(video,scene));if(!c||!(c.position||c.lookAt||c.tracks?.length))return undefined;
 const get=(property:string,fallback:Vec):Vec=>{const t=c.tracks?.find(t=>t.property===property);return t?sampleTrack(t,time) as Vec:fallback;};
 return {position:get('position',c.position??[0,2.8,8]),lookAt:get('lookAt',c.lookAt??[0,1.7,0])};
}
// A short blend only reads as continuity when the shot barely changes. A large change of
// distance or aim squeezed into a few frames is a visible "pop" (wrong framing on frame 0
// and a whip-dolly): such scenes must open already on their own framing (hard cut).
export function cameraContinuable(a:{position:Vec;lookAt:Vec},b:{position:Vec;lookAt:Vec}){
 const d=(p:Vec,q:Vec)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
 const da=d(a.position,a.lookAt),db=d(b.position,b.lookAt),ref=Math.max(1e-6,Math.min(da,db));
 return Math.abs(da-db)/ref<=.06&&d(a.lookAt,b.lookAt)/ref<=.05&&d(a.position,b.position)/ref<=.1;
}
export function continuousCamera(video:VideoConfig,scene:Scene,localFrame:number){const fps=video.fps,t=localFrame/fps,current=cameraAt(scene,t,fps,video),previous=video.scenes[video.scenes.indexOf(scene)-1];if(!current||!previous||scene.transition&&scene.transition.type!=='none')return profileCamera(scene,t,fps,spanOf(video,scene));
 const before=cameraAt(previous,Math.max(0,previous.end-previous.start-1/fps),fps,video);if(!before)return profileCamera(scene,t,fps,spanOf(video,scene));
 const start=cameraAt(scene,0,fps,video);if(!start||!cameraContinuable(before,start))return profileCamera(scene,t,fps,spanOf(video,scene));
 const span=Math.min(.45,(scene.end-scene.start)/2),x=Math.min(1,t/span),u=x*x*(3-2*x);const mix=(a:Vec,b:Vec):Vec=>a.map((v,i)=>v+(b[i]-v)*u) as Vec;
 return {position:mix(before.position,current.position),lookAt:mix(before.lookAt,current.lookAt)};
}

// Smooth only explicitly specified spatial properties of a continuous character.
// Keep action, mouth, clothing and intentional transitions unchanged.
// Cut on action: a hard `cut` keeps the new framing (no camera, position or size blend, see cameraContinuable) and only
// the continuous character's acting eases out of the gesture seen at the cut. 0.2 s measured: shorter windows jump
// 0.25–0.34 per frame between gestures (normal step 0.02–0.12), longer ones read as slow motion after a cut.
export const CUT_ACTION_SECONDS=.2;
// Long hand travel (walk/run/idle → point, 0.8–1.06 units) at 0.2 s still jumps 0.22–0.28 per frame: the window grows with the
// travel at CUT_HAND_SPEED units/s (travel ≤ 0.6, talk → explain or think → wave, keeps 0.2 s), up to CUT_ACTION_MAX_SECONDS.
export const CUT_ACTION_MAX_SECONDS=.35,CUT_HAND_SPEED=3;
// Window of one continuous character's cut on action, estimated here (not in the rig) from the two rigs the blend will mix
// (same props, outgoing vs incoming action) at the cut frame, so it stays fixed for the whole blend; only cartoon3d has a rig.
type Span=NonNullable<ReturnType<typeof characterSpan>>;
function cutSeconds(video:VideoConfig,state:ReturnType<typeof resolveFrame>,props:Record<string,unknown>,from:string,sp:Span){
 if(props.visualStyle!=='cartoon3d')return CUT_ACTION_SECONDS;
 const q={...props,actionFrom:undefined,actionBlend:undefined} as Parameters<typeof cartoonRig>[0],at=state.startFrame-sp.start;
 const clock=characterClock(at,video.fps,at,props as {startFrame?:number,animationSpeed?:number,animationOffset?:number},state.durationInFrames,sp.before);
 const a=cartoonRig({...q,action:from as typeof q.action},clock).arms,b=cartoonRig(q,clock).arms;
 const travel=Math.max(...a.map((c,i)=>Math.hypot(c.hand[0]-b[i].hand[0],c.hand[1]-b[i].hand[1],c.hand[2]-b[i].hand[2])));
 return Math.min(CUT_ACTION_MAX_SECONDS,Math.max(CUT_ACTION_SECONDS,travel/CUT_HAND_SPEED));
}
export function continuousEntities(video:VideoConfig,state:ReturnType<typeof resolveFrame>){
 const previous=video.scenes[video.scenes.indexOf(state.scene)-1],type=state.scene.transition?.type??'none',cut=type==='cut';
 if(!previous||state.startFrame===0||type!=='none'&&!cut)return state.entities;
 const half=(state.scene.end-state.scene.start)/2,t=state.localFrame/video.fps;
 if(Math.min(cut?CUT_ACTION_MAX_SECONDS:ENTRY_SECONDS,half)<=t)return state.entities;
 const before=resolveFrame(video,state.startFrame-1).entities;
 return state.entities.map(e=>{
  const sp=e.type==='character'&&characterSpan(video,state.scene,e.id);
  if(!sp||toFrame(e.start??0,video.fps)!==0)return e;
  const p=before.find(b=>b.id===e.id&&b.type==='character');if(!p)return e;
  const from=p.props.action??'idle',switching=typeof from==='string'&&!e.props.actionFrom&&from!==(e.props.action??'idle');
  if(cut&&!switching)return e;
  const span=Math.min(cut?cutSeconds(video,state,e.props,from as string,sp):ENTRY_SECONDS,half);
  if(span<=0||t>=span)return e;
  const x=t/span,u=x*x*(3-2*x);
  const props={...e.props};
  if(!cut)Object.assign(props,entryMix(p.props,props,u));
  // The action seen at the cut blends into the new one (run → walk keeps the gait phase and eases the stride) instead of popping.
  if(switching)Object.assign(props,{actionFrom:from,actionBlend:u});
  return {...e,props};
 });
}
