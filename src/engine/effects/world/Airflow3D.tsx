import React,{useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame,useVideoConfig} from 'remotion';

/** cyclone: down along the walls, back up through the core (convection cavity, air fryer). loop: vertical convection loop. rise: hot air spiralling upward. */
export const AIRFLOW_MODES=['cyclone','loop','rise'] as const;
export type AirflowMode=typeof AIRFLOW_MODES[number];
type Vec=[number,number,number];
export type AirflowProps={mode?:AirflowMode,position?:Vec,radius?:number,height?:number,count?:number,speed?:number,color?:string,colorEnd?:string,size?:number,start?:number,end?:number,clockwise?:boolean};

/** Deterministic point on the closed path for phase u∈[0,1) and lane k (particle index offset). Pure; used by smoke tests. */
export function airflowPoint(mode:AirflowMode,u:number,lane:number,radius:number,height:number,cw:boolean):Vec{
 const turn=(cw?-1:1)*Math.PI*2,h=height/2,ph=lane*2.399963;
 if(mode==='loop'){const a=u*Math.PI*2;return [Math.cos(a)*radius,Math.sin(a)*h,(((lane*.618)%1)-.5)*radius*.8];}
 if(mode==='rise'){const a=u*turn*2+ph,r=radius*(.35+.65*(1-u));return [Math.cos(a)*r,-h+u*height,Math.sin(a)*r];}
 // cyclone: first half descends near the wall while swirling, second half climbs through the core.
 const down=u<.5,k=down?u*2:(u-.5)*2,a=u*turn*1.5+ph;
 const r=down?radius*(.95-.1*k):radius*(.25+.15*Math.sin(k*Math.PI));
 const y=down?h-k*height:-h+k*height;
 return [Math.cos(a)*r,y,Math.sin(a)*r];
}
const smooth=(x:number)=>{const k=Math.max(0,Math.min(1,x));return k*k*(3-2*k);};

export const Airflow3D:React.FC<AirflowProps>=({mode='cyclone',position=[0,0,0],radius=1,height=1.2,count=24,speed=.5,color='#7dd3fc',colorEnd='#fb923c',size=.08,start=0,end,clockwise=false})=>{
 const frame=useCurrentFrame(),{fps}=useVideoConfig(),t=frame/fps;
 const geo=useMemo(()=>new THREE.ConeGeometry(1,3,10).rotateX(Math.PI/2),[]);
 const c0=useMemo(()=>new THREE.Color(color),[color]),c1=useMemo(()=>new THREE.Color(colorEnd),[colorEnd]);
 if(t<start||(end!==undefined&&t>end))return null;
 const fade=smooth((t-start)/.4)*(end===undefined?1:smooth((end-t)/.4));
 const items=Array.from({length:count},(_,i)=>{
  const u=(((i/count+(t-start)*speed)%1)+1)%1,p=airflowPoint(mode,u,i,radius,height,clockwise),q=airflowPoint(mode,(u+.01)%1,i,radius,height,clockwise);
  const dir=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]);if(dir.lengthSq()<1e-10)dir.set(0,1,0);
  const quat=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),dir.normalize());
  // colour encodes temperature along the path: cool intake → hot return
  const heat=mode==='loop'?.5+.5*Math.sin(u*Math.PI*2):mode==='rise'?u:(u<.5?u*.6:.3+.7*(u-.5)*2);
  return {i,p,quat,col:c0.clone().lerp(c1,heat)};
 });
 return <group position={position}>{items.map(x=><mesh key={x.i} geometry={geo} position={x.p} quaternion={x.quat} scale={size*fade}>
  <meshStandardMaterial color={x.col} emissive={x.col} emissiveIntensity={.5}/></mesh>)}</group>;
};
