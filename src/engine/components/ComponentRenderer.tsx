import React,{useMemo,useEffect} from 'react';
import * as THREE from 'three';
import {createAdvancedGeometry,type Advanced} from './AdvancedGeometry';
const AdvancedMesh:React.FC<{geometry:Advanced}>=({geometry})=>{const geo=useMemo(()=>createAdvancedGeometry(geometry),[geometry]);useEffect(()=>()=>geo.dispose(),[geo]);return <primitive object={geo} attach="geometry"/>;};
import type {Component3D} from './ComponentSchema';
type Part=Component3D['parts'][number];
const Geometry:React.FC<{geometry:Part['geometry']}>=({geometry:g})=>{
 switch(g.type){
 case 'organic':case 'extrusion':case 'tube':case 'mesh':return <AdvancedMesh geometry={g}/>;
 case 'sphere':return <sphereGeometry args={[g.radius,32,24]}/>;
 case 'box':return <boxGeometry args={g.size}/>;
 case 'cylinder':return <cylinderGeometry args={[g.radiusTop,g.radiusBottom,g.height,32]}/>;
 case 'capsule':return <capsuleGeometry args={[g.radius,g.length,8,24]}/>;
 case 'torus':return <torusGeometry args={[g.radius,g.tube,16,48]}/>;
 }
};
export type RenderOverride={spin?:[number,number,number],color?:string,emissive?:string,emissiveIntensity?:number,opacity?:number,clip?:boolean};
const add=(a:[number,number,number],b?:[number,number,number]):[number,number,number]=>b?[a[0]+b[0],a[1]+b[1],a[2]+b[2]]:a;
/** overrides/clippingPlanes come from MechanismRig (deterministic per frame); without them it renders the plain component. */
export const ComponentRenderer:React.FC<{component:Component3D,overrides?:Record<string,RenderOverride>,clippingPlanes?:THREE.Plane[],onClipRender?:()=>void}>=({component,overrides,clippingPlanes,onClipRender})=>{
 const render=(p:Part):React.ReactElement=>{const o=overrides?.[p.id],opacity=o?.opacity??p.material.opacity,clip=o?.clip&&clippingPlanes?.length;
 return <group key={p.id} position={p.position} rotation={add(p.rotation,o?.spin)} scale={p.scale}>
 <mesh onBeforeRender={clip?onClipRender:undefined}><Geometry geometry={p.geometry}/><meshStandardMaterial {...p.material} color={o?.color??p.material.color} opacity={opacity} emissive={o?.emissive??'#000000'} emissiveIntensity={o?.emissiveIntensity??0} transparent={opacity<1} depthWrite={opacity===1} clippingPlanes={clip?clippingPlanes:null} side={clip?THREE.DoubleSide:THREE.FrontSide}/></mesh>
 {component.parts.filter(child=>child.parentId===p.id).map(render)}
 </group>;};
 return <group>{component.parts.filter(p=>!p.parentId).map(render)}</group>;
};
