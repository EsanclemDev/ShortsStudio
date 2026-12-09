import {BackdropImage} from '../../environments/BackdropImage';
import {ShaderBackdrop} from '../../environments/ShaderBackdrop';
import React from 'react';
import {AbsoluteFill,Sequence,useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {CinematicWorld} from '../../environments/CinematicWorld';
import {ParallaxLayers} from '../../environments/ParallaxLayers';
import {ENVIRONMENT_PRESETS} from '../../environments/EnvironmentPresets';
import {CinematicLighting} from '../../lighting/CinematicLighting';
import {CinematicLights,CinematicFloor,VIGNETTE} from '../../lighting/CinematicLook';
import {ConfiguredCamera} from './ConfiguredCamera';
import {TransitionEngine} from '../../transitions/TransitionEngine';
import {resolveFrame} from '../timeline/TimelineEngine';
import {ENTITY_REGISTRY} from '../registry/EntityRegistry';
import {EntityRenderer} from './EntityRenderer';
import {OverlayRenderer} from './OverlayRenderer';
import {WetOrgans} from '../../anatomy/AnatomyMaterial';
import type {VideoConfig} from "../VideoTypes";
import {characterSpan,continuousCamera} from "../timeline/Continuity";
export const SceneRenderer:React.FC<{state:ReturnType<typeof resolveFrame>;video:VideoConfig}>=({state,video})=>{
 const {width,height,fps}=useVideoConfig();
 const cinematic=state.scene.look==='cinematic';
 return <TransitionEngine config={state.startFrame===0?undefined:state.scene.transition} startFrame={state.startFrame}><AbsoluteFill>
 <ThreeCanvas width={width} height={height} camera={{position:[0,2.8,8],fov:40,near:.1,far:100}}>
 <CinematicWorld preset={state.scene.environment} clean={state.scene.presentation==='clean'} accent={state.scene.accent}/>{state.scene.backdropImage&&<BackdropImage src={state.scene.backdropImage}/>}{state.scene.backdrop&&!state.scene.backdropImage&&<ShaderBackdrop kind={state.scene.backdrop} accent={state.scene.accent} base={ENVIRONMENT_PRESETS[state.scene.environment??'studio'].horizon}/>}{state.scene.parallax&&<ParallaxLayers seed={state.scene.id} accent={state.scene.accent} base={ENVIRONMENT_PRESETS[state.scene.environment??'studio'].horizon}/>}{cinematic?<><CinematicLights preset={state.scene.environment} accent={state.scene.accent}/>{!state.scene.backdropImage&&<CinematicFloor preset={state.scene.environment} accent={state.scene.accent}/>}</>:<CinematicLighting preset={state.scene.environment} accent={state.scene.accent}/>}
 <Sequence from={state.startFrame} durationInFrames={state.durationInFrames} layout="none"><ConfiguredCamera config={continuousCamera(video,state.scene,state.localFrame)} time={state.localFrame/fps} duration={state.durationInFrames/fps} cinematic={cinematic}/></Sequence>
 <WetOrgans.Provider value={cinematic}>{state.entities.filter(e=>ENTITY_REGISTRY[e.type].layer==='world').map(e=>{const span=e.type==='character'?characterSpan(video,state.scene,e.id):undefined;return <EntityRenderer key={span?`character:${e.id}:${span.start}`:`${state.scene.id}:${e.id}`} entity={e} fps={fps} sceneDuration={state.durationInFrames} offset={state.startFrame} continuousStart={span?.start} continuousEnd={span?.end} continuousBefore={span?.before}/>;})}</WetOrgans.Provider>
 </ThreeCanvas>{cinematic&&<AbsoluteFill style={{background:VIGNETTE,pointerEvents:'none'}}/>}<Sequence key={state.scene.id} from={state.startFrame} durationInFrames={state.durationInFrames} layout="none"><OverlayRenderer state={state} fps={fps}/></Sequence></AbsoluteFill></TransitionEngine>;
};
