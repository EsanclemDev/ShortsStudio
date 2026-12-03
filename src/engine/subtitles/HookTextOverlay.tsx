import React from 'react';
import {AbsoluteFill,interpolate,useCurrentFrame,useVideoConfig} from 'remotion';

export type HookTextConfig={text:string;start:number;end:number;color?:string;loopIn?:number};

/** Large on-screen hook (readable on mute) in the top safe band (y 220–620 px). Fully opaque at its first frame; fades out only.
 * loopIn (s): with a looping video it fades back in from loopIn to the last frame, ending as in frame 0, so the loop cut matches. */
export const HookTextOverlay:React.FC<{config:HookTextConfig;accent?:string}>=({config,accent})=>{
 const frame=useCurrentFrame();const {fps,width,height,durationInFrames}=useVideoConfig();
 const landscape=width>height;
 const t=frame/fps;
 const last=(durationInFrames-1)/fps,p=config.loopIn!==undefined&&t>=config.loopIn&&last>config.loopIn?Math.min(1,(t-config.loopIn)/(last-config.loopIn)):-1,back=p*p*(3-2*p);   // same smoothstep as KeyframeEngine easeInOut: crossfades with the CTA
 if(p<0&&(t<config.start||t>=config.end))return null;
 const out=p<0?interpolate(t,[config.end-0.25,config.end],[1,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}):back;
 const pop=p<0?interpolate(t,[config.start,config.start+0.2],[1.08,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}):1+0.08*back;
 return <AbsoluteFill style={{pointerEvents:'none'}}>
  <div style={{position:'absolute',...(landscape?{top:90,left:240,right:240,minHeight:260}:{top:220,left:70,right:130,minHeight:400}),display:'flex',alignItems:'center',justifyContent:'center',opacity:out,transform:`scale(${pop})`}}>
   <div style={{fontFamily:'Arial Black, Arial, sans-serif',fontWeight:900,fontSize:config.text.length>26?84:100,lineHeight:1.08,textAlign:'center',color:config.color??'#ffffff',textTransform:'uppercase',WebkitTextStroke:'3px #000',textShadow:'0 6px 18px rgba(0,0,0,.85)',padding:'18px 28px',borderRadius:28,background:'rgba(4,10,20,.55)',borderBottom:`10px solid ${accent??'#facc15'}`}}>{config.text}</div>
  </div>
 </AbsoluteFill>;
};
