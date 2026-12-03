import React,{useEffect,useLayoutEffect,useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import {EffectComposer} from '@react-three/postprocessing';
import {ToneMappingEffect,ToneMappingMode} from 'postprocessing';
import {CinematicCamera} from '../../camera/CinematicCamera';
import {LensBlur} from '../../effects/lensblur';
import {POST_TONE_MAPPED,keepDisplayReferred} from '../../effects/postToneMapping';
import type {VideoConfig} from '../VideoTypes';
import {sampleInertial,sampleTrack} from '../timeline/KeyframeEngine';
type Camera=NonNullable<VideoConfig['scenes'][number]['camera']>;
type V=[number,number,number];
const Manual:React.FC<{position:V;target:V}>=({position,target})=>{
 const {camera,invalidate}=useThree();
 useLayoutEffect(()=>{camera.position.set(...position);camera.lookAt(...target);camera.updateMatrixWorld();invalidate();},[camera,invalidate,position,target]);
 return null;
};
/** Depth-of-field strength (blur radius at infinity, px at 1080x1920) for a subject `distance` away: wide and medium shots stay sharp,
 * close shots soften the background progressively (a push-in ramps it in, no pop). */
export const dofStrength=(distance:number)=>Math.min(12,Math.max(0,(7-distance)*3));
// Thin-lens DOF focused on the look target + the renderer's ACES tone mapping (EffectComposer turns the renderer's off). No grain, no darkening.
const LensPost:React.FC<{position:V;target:V}>=({position,target})=>{
 const fx=useMemo(()=>({lens:new LensBlur({maxCoC:14}),tone:new ToneMappingEffect({mode:ToneMappingMode.ACES_FILMIC})}),[]);
 useEffect(()=>()=>{fx.lens.dispose();fx.tone.dispose();},[fx]);
 // toneMapped=false materials (signals, glows) keep their authored colour through the post ACES.
 const {gl,scene}=useThree();
 useLayoutEffect(()=>{POST_TONE_MAPPED.add(gl);const prev=scene.onBeforeRender;scene.onBeforeRender=function(...a){prev.apply(this,a);keepDisplayReferred(scene);};return()=>{POST_TONE_MAPPED.delete(gl);scene.onBeforeRender=prev;};},[gl,scene]);
 const distance=Math.hypot(position[0]-target[0],position[1]-target[1],position[2]-target[2]);
 fx.lens.focus=Math.max(.3,distance);fx.lens.cInf=dofStrength(distance);
 return <EffectComposer multisampling={4}><primitive object={fx.lens.pre} dispose={null}/><primitive object={fx.lens.main} dispose={null}/><primitive object={fx.tone} dispose={null}/></EffectComposer>;
};
export const ConfiguredCamera:React.FC<{config?:Camera;time:number;duration:number;cinematic?:boolean}>=({config,time,duration,cinematic})=>{
 const position=config?.position??[0,2.8,8];
 const target=config?.lookAt??[0,1.7,0];
 if(config?.position||config?.lookAt||config?.tracks?.length){
 // cinematic look: the camera moves with inertia (lookAt a bit softer than position, like an operator following the subject)
 const sample=(key:string,fallback:V,sigma:number)=>{
 const track=config.tracks?.find(t=>t.property===key);
 return track?(cinematic?sampleInertial(track,time,sigma):sampleTrack(track,time)) as V:fallback;
 };
 const p=sample('position',position as V,.12),t=sample('lookAt',target as V,.16);
 return <><Manual position={p} target={t}/>{cinematic&&<LensPost position={p} target={t}/>}</>;
 }
 return <CinematicCamera mode={config?.mode} target={config?.target} duration={config?.duration??duration}/>;
};
