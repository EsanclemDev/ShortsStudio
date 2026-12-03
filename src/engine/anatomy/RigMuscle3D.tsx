import React from 'react';
import {BackSide,BufferGeometry,Color,Float32BufferAttribute,Matrix4,Vector3} from 'three';
import type {V3} from '../characters/ArticulatedPose';
import {LAYER,layerOrder} from '../characters/RenderLayers';
import {bulge,type MuscleFrame} from './MuscleRig';
import {AnatomyMaterial} from './AnatomyMaterial';

/**
 * Fusiform muscle mesh in unit space: axis +Y from 0 (origin) to 1 (insertion), radius 1 at the belly.
 * Vertex colours bake longitudinal fibre striations and pale tendon ends, so the shape reads as muscle
 * without any texture. Geometries are cached per (belly, tendon) profile; they are pure functions of it.
 */
const cache=new Map<string,BufferGeometry>();
const TENDON_R=.2;
export function fusiformRadius(v:number,belly:number,tendon:number){
 const t0=tendon,t1=1-tendon;if(v<=t0||v>=t1)return TENDON_R*(v<=t0?Math.max(.55,v/Math.max(1e-6,t0)):Math.max(.55,(1-v)/Math.max(1e-6,1-t1)));
 const b=Math.min(t1-.05,Math.max(t0+.05,belly));
 const s=v<b?Math.sin((v-t0)/(b-t0)*Math.PI/2):Math.cos((v-b)/(t1-b)*Math.PI/2);
 // Low exponent → full, rounded belly that reads as a mass rather than a thin spindle.
 return TENDON_R+(1-TENDON_R)*Math.pow(Math.max(0,s),.45);
}
function fusiform(belly:number,tendon:number){
 const key=`${belly.toFixed(3)}:${tendon.toFixed(3)}`;const hit=cache.get(key);if(hit)return hit;
 const rings=28,seg=22,pos:number[]=[],nor:number[]=[],col:number[]=[],idx:number[]=[];
 const muscle=new Color('#ffffff'),fibre=new Color('#d9b0b0'),tendonC=new Color('#f6ead8');
 for(let i=0;i<=rings;i++){const v=i/rings,r=fusiformRadius(v,belly,tendon),dr=(fusiformRadius(Math.min(1,v+.01),belly,tendon)-fusiformRadius(Math.max(0,v-.01),belly,tendon))/.02;
  const isTendon=v<tendon||v>1-tendon;
  for(let j=0;j<=seg;j++){const a=j/seg*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
   pos.push(r*c,v,r*s);const n=new Vector3(c,-dr*.15,s).normalize();nor.push(n.x,n.y,n.z);
   const stripe=.5+.5*Math.cos(a*9);const k=isTendon?tendonC:muscle.clone().lerp(fibre,stripe*.55);col.push(k.r,k.g,k.b);}
 }
 for(let i=0;i<rings;i++)for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+seg+1;idx.push(a,b,a+1,b,b+1,a+1);}
 const g=new BufferGeometry();g.setIndex(idx);g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setAttribute('normal',new Float32BufferAttribute(nor,3));g.setAttribute('color',new Float32BufferAttribute(col,3));
 cache.set(key,g);return g;
}
/** World matrix mapping the unit fusiform onto the muscle frame (relative to `base`). */
export function muscleMatrix(f:MuscleFrame,base:V3=[0,0,0],grow=0,swell=0){
 const o=new Vector3(...f.origin).sub(new Vector3(...base)),i=new Vector3(...f.insertion).sub(new Vector3(...base));
 const axis=i.clone().sub(o),length=Math.max(1e-4,axis.length());axis.normalize();
 const n=new Vector3(...f.normal);n.sub(axis.clone().multiplyScalar(n.dot(axis))).normalize();
 const x=new Vector3().crossVectors(axis,n).normalize(),k=bulge(f.ratio);
 const w=(f.width*k*(1+swell)/2)+grow,t=(f.thickness*k*(1+swell)/2)+grow;   // swell: transient belly volume (pump), length unchanged
 const start=o.clone().sub(axis.clone().multiplyScalar(grow*.6));
 return new Matrix4().makeBasis(x.multiplyScalar(w),axis.clone().multiplyScalar(length+grow*1.2),n.multiplyScalar(t)).setPosition(start);
}
export const RigMuscle3D:React.FC<{frame:MuscleFrame;base?:V3;color:string;activation:number;swell?:number;visibility:number;xray?:boolean;order?:number}>=({frame,base,color,activation,swell=0,visibility,xray,order=0})=>{
 const geometry=fusiform(frame.belly,frame.tendon);
 const m=muscleMatrix(frame,base,0,swell),outline=muscleMatrix(frame,base,.022,swell);
 if(visibility<=0)return null;
 const tint=new Color(color),dark=tint.clone().multiplyScalar(.28);
 const transparent=visibility<1;
 // X-ray muscles draw after the translucent skin, outline before body, with a stable per-muscle sequence.
 const outlineOrder=xray?layerOrder(LAYER.muscleOutline,order):0,bodyOrder=xray?layerOrder(LAYER.muscle,order):0;
 return <group>
  <mesh geometry={geometry} matrix={outline} matrixAutoUpdate={false} renderOrder={outlineOrder}>
   <meshBasicMaterial color={xray?'#ffffff':dark} side={BackSide} transparent opacity={(xray?.55:.9)*visibility} depthWrite={false}/>
  </mesh>
  <mesh geometry={geometry} matrix={m} matrixAutoUpdate={false} renderOrder={bodyOrder}>
   <AnatomyMaterial key={transparent?"t":"o"} color={tint} vertexColors roughness={.42} metalness={.02} emissiveIntensity={(xray?.4:.18)+1.15*activation} opacity={visibility}/>
  </mesh>
 </group>;
};
