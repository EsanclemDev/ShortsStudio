import React from 'react';
import {AbsoluteFill,interpolate,useCurrentFrame,useVideoConfig} from 'remotion';

export type HookTextConfig={text:string;start:number;end:number;color?:string};

/** Large on-screen hook (readable on mute) in the top safe band (y 220–620 px). Fully opaque at its first frame; fades out only. */
export const HookTextOverlay:React.FC<{config:HookTextConfig;accent?:string}>=({config,accent})=>{
 const frame=useCurrentFrame();const {fps,width,height}=useVideoConfig();
 const landscape=width>height;
 const t=frame/fps;
 if(t<config.start||t>=config.end)return null;
 const out=interpolate(t,[config.end-0.25,config.end],[1,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 const pop=interpolate(t,[config.start,config.start+0.2],[1.08,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 return <AbsoluteFill style={{pointerEvents:'none'}}>
  <div style={{position:'absolute',...(landscape?{top:90,left:240,right:240,minHeight:260}:{top:220,left:70,right:130,minHeight:400}),display:'flex',alignItems:'center',justifyContent:'center',opacity:out,transform:`scale(${pop})`}}>
   <div style={{fontFamily:'Arial Black, Arial, sans-serif',fontWeight:900,fontSize:config.text.length>26?84:100,lineHeight:1.08,textAlign:'center',color:config.color??'#ffffff',textTransform:'uppercase',WebkitTextStroke:'3px #000',textShadow:'0 6px 18px rgba(0,0,0,.85)',padding:'18px 28px',borderRadius:28,background:'rgba(4,10,20,.55)',borderBottom:`10px solid ${accent??'#facc15'}`}}>{config.text}</div>
  </div>
 </AbsoluteFill>;
};
