// Coordinates in the actual Character SVG viewBox (-120,-50,840,1100).
type Vec = [number,number,number];
export type OrganKey = 'brain'|'heart'|'lungs'|'stomach';
// Conservative, calibrated model-local bounding boxes (not runtime mesh measurements).
export const profiles: Record<OrganKey,{region:'head'|'torso';anchor:[number,number];fraction:[number,number];min:Vec;max:Vec}> = {
 brain:{region:'head',anchor:[.5,.40],fraction:[.80,.65],min:[-1.2,0,-1.2],max:[1.2,2.1,1.2]},
 heart:{region:'torso',anchor:[.55,.28],fraction:[.25,.25],min:[-.9,-.1,-.7],max:[.95,2.2,.7]},
 lungs:{region:'torso',anchor:[.5,.25],fraction:[.80,.42],min:[-1.3,-.1,-.6],max:[1.3,2.4,.6]},
 stomach:{region:'torso',anchor:[.65,.60],fraction:[.35,.28],min:[-1.4,0,-.65],max:[1.2,2.45,.65]},
};
export function placeOrgan(key:OrganKey,p:Vec,size:number,muscularity=0){
 const profile=profiles[key];
 const muscle=Math.max(0,Math.min(1,muscularity));
 // Central shirt area, excluding sleeves; conservative waist width.
 const region=profile.region==='head'?{x:140,y:75,w:320,h:290}:{x:200+24*muscle,y:340,w:200-48*muscle,h:220};
 const unit=size/1100;
 const [u,v]=profile.anchor;
 const dimensions=profile.max.map((n,i)=>n-profile.min[i]);
 const scale=Math.min(region.w*unit*profile.fraction[0]/dimensions[0],region.h*unit*profile.fraction[1]/dimensions[1]);
 const center=profile.max.map((n,i)=>(n+profile.min[i])/2);
 // Place the model behind the SVG plane; reveal via existing opacity tracks.
 const target:Vec=[p[0]+(region.x+u*region.w-300)*unit,p[1]+size*.5-.45+(500-region.y-v*region.h)*unit,p[2]-dimensions[2]*scale/2-.01];
 const position:Vec=[target[0]-center[0]*scale,target[1]-center[1]*scale,target[2]-center[2]*scale];
 // SceneRenderer uses vertical FOV 40 degrees, portrait 9:16.
 const tan=Math.tan(20*Math.PI/180);
 const distance=Math.max(.22,Math.max(dimensions[0]*scale/(2*tan*(9/16)*.72),dimensions[1]*scale/(2*tan*.65))+dimensions[2]*scale/2);
 return {target,position,scale,distance,dimensions:dimensions.map(n=>n*scale),region};
}
/** cartoon3d rig (CartoonCharacter3D: group scale size/3.4, head ellipsoid centred at local y 2.72, radii .57/.63/.49).
 * The SVG calibration above does not match this rig, so the brain is placed inside the 3D head instead. */
export function placeBrainCartoon3D(p:Vec,size:number){
 const k=size/3.4, profile=profiles.brain;
 const dimensions=profile.max.map((n,i)=>n-profile.min[i]);
 const scale=Math.min(.57*2*k*.78/dimensions[0],.63*2*k*.62/dimensions[1],.49*2*k*.85/dimensions[2]);
 const center=profile.max.map((n,i)=>(n+profile.min[i])/2);
 const target:Vec=[p[0],p[1]+(2.72+.1)*k,p[2]];
 const position:Vec=[target[0]-center[0]*scale,target[1]-center[1]*scale,target[2]-center[2]*scale];
 const tan=Math.tan(20*Math.PI/180);
 const distance=Math.max(.22,Math.max(dimensions[0]*scale/(2*tan*(9/16)*.72),dimensions[1]*scale/(2*tan*.65))+dimensions[2]*scale/2);
 return {target,position,scale,distance,dimensions:dimensions.map(n=>n*scale),region:{x:0,y:0,w:0,h:0}};
}
/** Torso organs on the cartoon3d rig. Rig-local centre x/y and max width/height inside the torso ellipsoids
 * (chest y 1.80 r .42, waist y 1.47 r .40, half-width .49, shirt front z .27); +x is the character's left when facing camera.
 * Mirrored in desktop/cartoon-organ-placement.cjs: keep both tables in sync.
 * Stacking (tools/ai/torso-organ-stack-smoke.ts): heart rests on the diaphragm's central tendon; stomach, kidneys and intestines sit under the dome, stomach left of and below the heart. */
export type TorsoOrganKey='heart'|'lungs'|'stomach'|'kidneys'|'intestines'|'diaphragm';
const torsoBounds:Record<TorsoOrganKey,[Vec,Vec]>={heart:[profiles.heart.min,profiles.heart.max],lungs:[profiles.lungs.min,profiles.lungs.max],stomach:[profiles.stomach.min,profiles.stomach.max],kidneys:[[-1.2,0,-.4],[1.2,2.05,.4]],intestines:[[-1.1,-.2,-.3],[1.1,2.25,.3]],diaphragm:[[-1.3,0,-.8],[1.3,.75,.8]]};
const torsoSlots:Record<TorsoOrganKey,[number,number,number,number]>={lungs:[0,1.84,.78,.6],heart:[.08,1.65,.28,.3],stomach:[.115,1.36,.34,.24],kidneys:[0,1.30,.6,.3],intestines:[0,1.14,.6,.30],diaphragm:[0,1.47,.7,.14]};
export function placeTorsoOrganCartoon3D(key:TorsoOrganKey,p:Vec,size:number){
 const k=size/3.4,[mn,mx]=torsoBounds[key],[x,y,w,h]=torsoSlots[key];
 const dimensions=mx.map((n,i)=>n-mn[i]),center=mx.map((n,i)=>(n+mn[i])/2);
 const scale=Math.min(w*k/dimensions[0],h*k/dimensions[1]);
 // Just in front of the shirt so the organ reads on the body (the shirt is opaque).
 const target:Vec=[p[0]+x*k,p[1]+y*k,p[2]+.29*k+dimensions[2]*scale/2];
 const position:Vec=[target[0]-center[0]*scale,target[1]-center[1]*scale,target[2]-center[2]*scale];
 const tan=Math.tan(20*Math.PI/180);
 const distance=Math.max(.22,Math.max(dimensions[0]*scale/(2*tan*(9/16)*.72),dimensions[1]*scale/(2*tan*.65))+dimensions[2]*scale/2);
 return {target,position,scale,distance,dimensions:dimensions.map(n=>n*scale),region:{x:0,y:0,w:0,h:0}};
}
