'use strict';
// Mirror of src/engine/anatomy/AnatomicalPlacement.ts (placeTorsoOrganCartoon3D / placeBrainCartoon3D): keep both tables in sync.
const BOUNDS={brain:[[-1.2,0,-1.2],[1.2,2.1,1.2]],heart:[[-.9,-.1,-.7],[.95,2.2,.7]],lungs:[[-1.3,-.1,-.6],[1.3,2.4,.6]],stomach:[[-1.4,0,-.65],[1.2,2.45,.65]],kidneys:[[-1.2,0,-.4],[1.2,2.05,.4]],intestines:[[-1.1,-.2,-.3],[1.1,2.25,.3]],diaphragm:[[-1.3,0,-.8],[1.3,.75,.8]]};
// Rig-local (group scale size/3.4) centre x/y and max width/height inside the torso ellipsoids (chest y 1.80 r .42, waist y 1.47 r .40, half-width .49, front z .27). +x = the character's left when facing the camera.
const TORSO={lungs:[0,1.84,.78,.6],heart:[.08,1.65,.28,.3],stomach:[.115,1.36,.34,.24],kidneys:[0,1.30,.6,.3],intestines:[0,1.14,.6,.30],diaphragm:[0,1.47,.7,.14]};
const KEYS=[...Object.keys(TORSO),'brain'];
function place(key,p,size,facing=0){
 const k=size/3.4,[mn,mx]=BOUNDS[key],dim=mx.map((n,i)=>n-mn[i]),c=mx.map((n,i)=>(n+mn[i])/2);
 let scale,local;
 if(key==='brain'){scale=Math.min(.57*2*k*.78/dim[0],.63*2*k*.62/dim[1],.49*2*k*.85/dim[2]);local=[0,2.82*k,0];}
 else{const [x,y,w,h]=TORSO[key];scale=Math.min(w*k/dim[0],h*k/dim[1]);local=[x*k,y*k,.29*k+dim[2]*scale/2];}// just in front of the shirt so it reads on the body
 const cos=Math.cos(facing),sin=Math.sin(facing),off=[local[0]-c[0]*scale,local[1]-c[1]*scale,local[2]-c[2]*scale];
 return {position:[p[0]+off[0]*cos+off[2]*sin,p[1]+off[1],p[2]-off[0]*sin+off[2]*cos],scale,rotation:[0,facing,0]};
}
const r4=n=>Math.round(n*1e4)/1e4,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fixed=(e,prop)=>{const t=(e.tracks??[]).filter(t=>t.property===prop);return t.every(t=>t.keyframes.every(f=>same(f.value,t.keyframes[0].value)))?(t[0]?.keyframes[0]?.value??e.props[prop]):null;};
/** Re-places hand-placed torso organs / brain on the single cartoon3d presenter of each scene. Mutates video; returns changes. */
function repair(video){
 const changes=[];
 for(const s of video?.scenes??[]){
  const ents=s.entities??[],chars=ents.filter(e=>e.type==='character');
  if(chars.length!==1||chars[0].props?.visualStyle!=='cartoon3d'||s.anatomicalJourney)continue;
  const ch=chars[0],p=fixed(ch,'position')??[0,0,0];
  if(!Array.isArray(p)||(ch.tracks??[]).some(t=>/^(rotation|facing|size)/.test(t.property)))continue;
  for(const e of ents){
   if(e.type!=='anatomy'||!KEYS.includes(e.props?.type)||(e.tracks??[]).some(t=>/^(position|rotation)/.test(t.property)))continue;
   const pl=place(e.props.type,p,Number(ch.props.size??4),Number(ch.props.facing??0)),scale=r4(pl.scale),position=pl.position.map(r4),old=Number(e.props.scale??1);
   if(same(position,e.props.position)&&scale===old)continue;
   for(const t of e.tracks??[])if(t.property==='scale')for(const f of t.keyframes)f.value=typeof f.value==='number'?r4(f.value*scale/old):f.value;
   changes.push({scene:s.id,entity:e.id,from:{position:e.props.position,scale:old},to:{position,scale}});
   e.props.position=position;e.props.scale=scale;e.props.rotation=pl.rotation;
  }
 }
 return changes;
}
// Drop of the dome under the heart apex at full inspiration, in diaphragm-local units (Diaphragm3D activity + "breathing" pose; measured in tools/ai/heart-breath-follow-smoke.ts).
const DIAPHRAGM_BREATH_DROP=.396;
/** Heart resting on a breathing diaphragm descends with its central tendon: sets heart breathDrop (heart-local units, same phase). Mutates entities. */
function followBreath(entities){
 const d=entities.find(e=>e.type==='anatomy'&&e.props?.type==='diaphragm'&&e.props.animation==='breathing'),h=entities.find(e=>e.type==='anatomy'&&e.props?.type==='heart');
 if(d&&h)h.props.breathDrop=r4(DIAPHRAGM_BREATH_DROP*(d.props.scale??1)/(h.props.scale??1));
 return entities;
}
module.exports={place,repair,followBreath,KEYS,BOUNDS,DIAPHRAGM_BREATH_DROP};
