import {LAYER,layerOrder} from './RenderLayers';
import React from 'react';
import {AdditiveBlending,Quaternion,Vector3} from 'three';
import type {V3} from './ArticulatedPose';
import type {LocomotionSpec} from './Locomotion';
import {IMPACT_COLOR,alongPath,PAIN_COLOR,dist3,impactWaveState,painAmplitude,painAnchors,skeletonBones,type EffectRig,type ImpactWaveSpec,type PainHighlightSpec} from './BodyEffects';

/** Unlit, untonemapped colour: the hex stays saturated on screen (a lit or tone-mapped red drifts toward pink). */
const flat=(color:string,opacity:number,additive=false)=><meshBasicMaterial color={color} toneMapped={false} transparent opacity={opacity} depthWrite={false} depthTest={false} blending={additive?AdditiveBlending:undefined}/>;
const orient=(a:V3,b:V3)=>{const d=new Vector3(...b).sub(new Vector3(...a)),l=d.length();return {mid:a.map((v,i)=>(v+b[i])/2) as V3,len:l,q:new Quaternion().setFromUnitVectors(new Vector3(0,1,0),l>1e-6?d.normalize():new Vector3(0,1,0))};};

const BONE='#F3EBDA';
/** Schematic x-ray skeleton (drawn on top of the translucent body). */
export const XraySkeleton:React.FC<{rig:EffectRig,opacity:number}>=({rig,opacity})=>{
 const bones=skeletonBones(rig);
 const m=(alpha=1)=><meshStandardMaterial color={BONE} emissive={BONE} emissiveIntensity={.35} roughness={.55} transparent opacity={alpha*opacity} depthWrite={false} depthTest={false}/>;
 return <group renderOrder={5}>{bones.map((b,i)=>{
  if(b.kind==='joint')return <mesh key={i} position={b.a} renderOrder={layerOrder(LAYER.skeleton,i)}><sphereGeometry args={[b.r,16,12]}/>{m(.95)}</mesh>;
  if(b.kind==='rib')return <mesh key={i} position={b.a} rotation={[Math.PI/2,0,0]} scale={[1,.62,1]} renderOrder={layerOrder(LAYER.skeleton,i)}><torusGeometry args={[b.r,.018,8,40]}/>{m(.7)}</mesh>;
  if(b.kind==='pelvis')return <mesh key={i} position={b.b} scale={[.15,.12,.09]} renderOrder={layerOrder(LAYER.skeleton,i)}><sphereGeometry args={[1,18,14]}/>{m(.9)}</mesh>;
  const o=orient(b.a,b.b);
  if(b.kind==='vertebra')return <mesh key={i} position={o.mid} quaternion={o.q} renderOrder={layerOrder(LAYER.skeleton,i)}><cylinderGeometry args={[b.r,b.r,Math.max(.01,o.len),14]}/>{m(1)}</mesh>;
  return <mesh key={i} position={o.mid} quaternion={o.q} renderOrder={layerOrder(LAYER.skeleton,i)}><capsuleGeometry args={[b.r,Math.max(.001,o.len),6,12]}/>{m(1)}</mesh>;
 })}</group>;
};
/** Impact wave: lit chain trail, a bright travelling front with two echoes and an expanding ground ring at the contact. */
export const ImpactWave3D:React.FC<{spec:ImpactWaveSpec,locomotion?:LocomotionSpec,rig:EffectRig,t:number,opacity:number}>=({spec,locomotion,rig,t,opacity})=>{
 const s=impactWaveState(spec,locomotion,rig,t);if(!s)return null;
 const color=spec.color??IMPACT_COLOR,k=s.strength*opacity;
 const L=s.path.slice(1).map((p,i)=>dist3(s.path[i],p)),total=L.reduce((a,b)=>a+b,0);
 let acc=0;
 return <group renderOrder={8}>
  {s.path.slice(1).map((b,i)=>{const a=s.path[i],o=orient(a,b),u0=acc/total;acc+=L[i];const lit=s.progress>=u0?1:0;
   return lit?<mesh key={i} position={o.mid} quaternion={o.q} renderOrder={8}><cylinderGeometry args={[.035,.035,o.len,10]}/>{flat(color,.85*k)}</mesh>:null;})}
  {[0,.07,.14].map((lag,i)=>{const p=Math.max(0,s.progress-lag);const at=alongPath(s.path,p);
   const r=(.13-.03*i)*(1+.4*(1-p));
   return <group key={i} position={at}>
    <mesh renderOrder={9}><sphereGeometry args={[r*.55,18,14]}/>{flat('#FFF7E0',k*(1-.3*i))}</mesh>
    <mesh renderOrder={9}><sphereGeometry args={[r,18,14]}/>{flat(color,.75*k*(1-.3*i))}</mesh>
    <mesh renderOrder={9}><sphereGeometry args={[r*1.9,18,14]}/>{flat(color,.35*k*(1-.3*i),true)}</mesh>
   </group>;})}
  {s.ring<1&&<mesh position={[s.path[0][0],.012,s.path[0][2]]} rotation={[-Math.PI/2,0,0]} renderOrder={8}><ringGeometry args={[.10+.45*s.ring,.16+.5*s.ring,40]}/>{flat(color,.9*k*(1-s.ring))}</mesh>}
 </group>;
};
/** Pain highlight: saturated red core, dark rim for contrast and additive halo, pulsing with the amplitude. */
export const PainHighlight3D:React.FC<{spec:PainHighlightSpec,locomotion?:LocomotionSpec,impact?:ImpactWaveSpec,rig:EffectRig,t:number,opacity:number}>=({spec,locomotion,impact,rig,t,opacity})=>{
 const a=painAmplitude(spec,locomotion,t,impact);if(a<=0)return null;
 const color=spec.color??PAIN_COLOR,size=spec.size??1;
 return <group renderOrder={10}>{painAnchors(spec,rig).map(({point,sign,radius})=>{const r=radius*size*(.85+.35*a);
  return <group key={sign} position={point}>
   <mesh renderOrder={10}><sphereGeometry args={[r*(1.9+.6*a),22,16]}/>{flat(color,.14*opacity*a,true)}</mesh>
   <mesh renderOrder={10}><sphereGeometry args={[r*(1.45+.4*a),22,16]}/>{flat(color,.26*opacity*a,true)}</mesh>
   <mesh renderOrder={11}><sphereGeometry args={[r*1.1,22,16]}/>{flat('#7F1D1D',.8*opacity*Math.min(1,.4+a))}</mesh>
   <mesh renderOrder={12}><sphereGeometry args={[r,22,16]}/>{flat(color,opacity*Math.min(1,.5+a))}</mesh>
  </group>;})}</group>;
};
