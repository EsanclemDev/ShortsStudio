'use strict';
// Conservative swept bounds for flat components emitted by construction-compiler.
// A bounding sphere per primitive covers every rotation; position/scale interpolation
// stays between keyframe extrema (all compiler easings are linear).
// Child parts (parentId) are bounded around their root ancestor: any parent rotation keeps the child within
// |local offset| of its parent, so the sphere grows by the chain offsets (conservative, static parents).
const ORIGIN=[0,0,0];
function primitiveRadius(g){
 if(g.type==='sphere')return g.radius;if(g.type==='box')return Math.hypot(...g.size)/2;
 if(g.type==='cylinder')return Math.hypot(Math.max(g.radiusTop,g.radiusBottom),g.height/2);
 if(g.type==='torus')return g.radius+g.tube;if(g.type==='capsule')return g.length/2+g.radius;
 if(g.type==='tube')return Math.max(...g.points.map(p=>Math.hypot(...p)))+g.radius;
 if(g.type==='mesh')return Math.max(...g.vertices.map(p=>Math.hypot(...p)));
 return NaN;
}
function bounds(asset){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 const tracks=asset.animations[0]?.tracks??[],byId=new Map(asset.component.parts.map(p=>[p.id,p]));
 for(const p of asset.component.parts){
  let root=p,reach=0,depth=0;
  while(root.parentId){const parent=byId.get(root.parentId);if(!parent||++depth>8)throw Error('Autoencuadre: jerarquía no soportada');if(tracks.some(t=>t.partId===parent.id))throw Error('Autoencuadre: jerarquía animada no soportada');reach+=Math.hypot(...(root.position??ORIGIN))*Math.max(...(parent.scale??[1,1,1]).map(Math.abs));root=parent;}
  const values=(part,prop,fallback)=>[part[prop]??fallback,...tracks.filter(t=>t.partId===part.id&&t.property===prop).flatMap(t=>t.keyframes.map(k=>k.value))];
  const r=primitiveRadius(p.geometry)*Math.max(...values(p,'scale',[1,1,1]).flat().map(Math.abs))+reach;
  if(!Number.isFinite(r))throw Error('Autoencuadre: geometría no soportada');
  for(const pos of values(root,'position',ORIGIN))for(let i=0;i<3;i++){min[i]=Math.min(min[i],pos[i]-r);max[i]=Math.max(max[i],pos[i]+r);}
 }
 if(!min.every(Number.isFinite))throw Error('Autoencuadre: modelo vacío');return {min,max};
}
function frame(asset){const {min,max}=bounds(asset),center=min.map((v,i)=>(v+max[i])/2),radius=Math.hypot(...max.map((v,i)=>(v-min[i])/2));
 // SceneRenderer uses vertical FOV 40°, aspect 1080/1920, far 100.
 const half=Math.atan(Math.tan(20*Math.PI/180)*1080/1920),distance=Math.max(3,radius/Math.sin(half*.90));
 // Normalize unusually large models instead of exceeding the camera far plane.
 const scale=Math.min(1,20/distance);const target=center.map(v=>v*scale),d=distance*scale,dir=[3,.95,6],norm=Math.hypot(...dir);
 return {scale,camera:{mode:'static',position:target.map((v,i)=>v+d*dir[i]/norm),lookAt:target},bounds:{min,max}};
}
module.exports={bounds,frame};
