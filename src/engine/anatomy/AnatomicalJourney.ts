// Compile a front-facing anatomical journey into existing scene tracks.
import type {SceneConfig,Track} from '../director/VideoTypes';
type Vec=[number,number,number];
export const anatomicalAnchors={brain:[0,.80,0],heart:[.025,.59,0],lungs:[0,.60,0],stomach:[.045,.51,0],muscle:[-.13,.53,0]} as const;
import {placeOrgan,placeBrainCartoon3D,placeTorsoOrganCartoon3D} from './AnatomicalPlacement';
export type JourneyTarget=keyof typeof anatomicalAnchors;
export type JourneyStep={time:number;target:JourneyTarget|'body';distance?:number;opacity?:number};
/** Organ properties the journey animates itself; other organ tracks (e.g. color, intensity) are kept so the organ can show a state change during the dive. */
const journeyOwned=['opacity','position','scale','rotation'];
export function compileJourney(scene:SceneConfig,hostId:string,organs:Partial<Record<JourneyTarget,string>>,steps:JourneyStep[]):SceneConfig{
 const out=structuredClone(scene),host=out.entities.find(e=>e.id===hostId);
 if(!host||host.type!=='character'||host.start||host.end!==undefined||host.tracks?.length||host.props.billboard!==false||!['idle','talk'].includes(String(host.props.action??'idle')))throw Error('Journey requires a full-scene stationary front-facing host (billboard:false)');
 const duration=scene.end-scene.start;
 if(steps.length<2||steps[0].time!==0||steps.some((s,i)=>!Number.isFinite(s.time)||s.time<0||s.time>duration||i>0&&s.time<=steps[i-1].time||s.distance!==undefined&&(!Number.isFinite(s.distance)||s.distance<=.2)||s.opacity!==undefined&&(!Number.isFinite(s.opacity)||s.opacity<0||s.opacity>1)))throw Error('Invalid journey timeline');
 const p=(host.props.position??[0,0,0]) as Vec,size=Number(host.props.size??4);
 const center:Vec=[p[0],p[1]+size*.5-.45,p[2]];
 const targets=new Map<JourneyTarget,Vec>();
 const distances=new Map<JourneyTarget,number>();
 const appearance=host.props.appearance as {upperBodyMuscularity?:number;muscularity?:number}|undefined;
 const seen=new Set<string>();
 for(const [key,id] of Object.entries(organs) as [JourneyTarget,string][]){
  const e=out.entities.find(x=>x.id===id);
  if(!e||seen.has(id)||e.type!=='anatomy'||e.props.type!==key||e.start||e.end!==undefined||e.tracks?.some(t=>journeyOwned.includes(t.property.split('.')[0])))throw Error('Journey requires a matching built-in organ without transform/opacity tracks: '+key);
  seen.add(id);
  if(key==='muscle')throw Error('Muscle journey is not supported yet');
  const placement=host.props.visualStyle==='cartoon3d'?(key==='brain'?placeBrainCartoon3D(p,size):placeTorsoOrganCartoon3D(key,p,size)):placeOrgan(key,p,size,appearance?.upperBodyMuscularity??appearance?.muscularity??0);
  targets.set(key,placement.target);distances.set(key,placement.distance);
  e.props.position=placement.position;
  e.props.scale=placement.scale;e.props.rotation=[0,0,0];e.props.opacity=0;
  e.tracks=[...(e.tracks??[]),{property:'opacity',keyframes:steps.map(s=>({time:s.time,value:s.target===key?1:0,easing:'easeInOut'}))}];
 }
 const focus=(s:JourneyStep):Vec=>{if(s.target==='body')return center;const t=targets.get(s.target);if(!t)throw Error('Missing target '+s.target);return t;};
 const track=(property:string,values:(s:JourneyStep)=>Vec|number):Track=>({property,keyframes:steps.map(s=>({time:s.time,value:values(s),easing:'easeInOut'}))});
 const position=(s:JourneyStep):Vec=>{const t=focus(s);return [t[0],t[1],t[2]+(s.distance??(s.target==='body'?size*1.76:distances.get(s.target)!))];};
 // Interpolate reciprocal camera distance: apparent magnification changes
 // progressively rather than accelerating sharply near a small organ.
 const cameraKeys:Track['keyframes']=[{time:steps[0].time,value:position(steps[0])}];
 const focusKeys:Track['keyframes']=[{time:steps[0].time,value:focus(steps[0])}];
 for(let i=1;i<steps.length;i++){
  const a=steps[i-1],b=steps[i],fa=focus(a),fb=focus(b),pa=position(a),pb=position(b);
  if(a.target==='body'&&b.target!=='body'&&b.time-a.time<1.5-1e-6)throw Error('Anatomical approach requires at least 1.5 seconds');
  const da=pa[2]-fa[2],db=pb[2]-fb[2];
  const count=Math.max(1,Math.ceil((b.time-a.time)*60));
  for(let j=1;j<=count;j++){
   const u=j/count,r=.12,q=u<r?u*u/(2*r*(1-r)):u>1-r?1-(1-u)**2/(2*r*(1-r)):(u-r/2)/(1-r),time=j===count?b.time:a.time+(b.time-a.time)*u;
   const f=fa.map((v,k)=>v+(fb[k]-v)*q) as Vec;
   const d=1/((1-q)/da+q/db);
   cameraKeys.push({time,value:j===count?pb:[f[0],f[1],f[2]+d]});
   focusKeys.push({time,value:j===count?fb:f});
  }
 }
 out.camera={position:position(steps[0]),lookAt:focus(steps[0]),tracks:[{property:'position',keyframes:cameraKeys},{property:'lookAt',keyframes:focusKeys}]};
 host.props.opacity=steps[0].opacity??(steps[0].target==='body'?1:.08);host.tracks=[track('opacity',s=>s.opacity??(s.target==='body'?1:0))];
 return out;
}
