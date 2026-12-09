import React from 'react';
import {interpolate,spring,useCurrentFrame,useVideoConfig} from 'remotion';

/** Editorial screen-layer chips (deterministic: every motion derives from useCurrentFrame, local to the entity start). */
export const FIGURE_TONES=['good','bad','neutral'] as const;
export type FigureTone=typeof FIGURE_TONES[number];
const TONE:Record<FigureTone,string>={good:'#22c55e',bad:'#ef4444',neutral:'#facc15'};
const FONT='Arial Black, Arial, sans-serif';

const usePop=()=>{const frame=useCurrentFrame();const {fps}=useVideoConfig();const k=spring({frame,fps,config:{damping:11,stiffness:180,mass:.6}});return {frame,fps,scale:interpolate(k,[0,1],[.55,1]),opacity:interpolate(frame,[0,3],[.35,1],{extrapolateRight:'clamp'})};};

/** Big protagonist figure: value + unit, optional delta badge ("−11 kg") and short label. Pops in. */
// shortcut: ancho estimado (cifra 0,72 em, unidad 0,82 em a 0,42× + gap, relleno y borde 106 px) para caber en 860 px (el slot más estrecho: left 160 en 1080 y margen); si cambia la fuente, recalibrar.
export const figureFontSize=(value:string,unit?:string,room=860)=>{
 const base=value.length>4?150:190, w=(n:number)=>value.length*.72*n+(unit?unit.length*.82*.42*n+14:0)+106;
 return Math.min(base,Math.floor(base*room/w(base)));
};
export const FigureCallout:React.FC<{value:string;unit?:string;label?:string;tone?:FigureTone;delta?:string;color?:string}>=({value,unit,label,tone='neutral',delta,color})=>{
 const {frame,fps,scale,opacity}=usePop();
 const c=color??TONE[tone];
 const deltaIn=interpolate(frame,[.18*fps,.32*fps],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 const big=figureFontSize(value,unit);
 return <div style={{display:'flex',flexDirection:'column',alignItems:'center',margin:'0 auto',transform:`scale(${scale})`,opacity}}>
  <div style={{display:'flex',alignItems:'baseline',gap:14,padding:'10px 40px 18px',borderRadius:36,background:'rgba(4,10,20,.78)',border:`6px solid ${c}`,boxShadow:`0 0 40px ${c}66, 0 10px 30px rgba(0,0,0,.6)`}}>
   <span style={{fontFamily:FONT,fontWeight:900,fontSize:big,lineHeight:1,color:'#fff',WebkitTextStroke:'2px #000'}}>{value}</span>
   {unit&&<span style={{fontFamily:FONT,fontWeight:900,fontSize:big*.42,color:c,textTransform:'uppercase'}}>{unit}</span>}
  </div>
  {delta&&<div style={{marginTop:-14,padding:'6px 26px',borderRadius:999,background:c,color:'#05070c',fontFamily:FONT,fontWeight:900,fontSize:54,opacity:deltaIn,transform:`translateY(${(1-deltaIn)*20}px)`}}>{delta}</div>}
  {label&&<div style={{marginTop:12,fontFamily:'Arial, sans-serif',fontWeight:800,fontSize:40,color:'#e2e8f0',textTransform:'uppercase',letterSpacing:2,textShadow:'0 3px 8px #000'}}>{label}</div>}
 </div>;
};

/** Small study chip ("12 semanas · 26 personas") near the top; slides down. */
export const StudyChip:React.FC<{text:string;color?:string}>=({text,color='#38bdf8'})=>{
 const frame=useCurrentFrame();
 const t=interpolate(frame,[0,8],[0,1],{extrapolateRight:'clamp'});
 return <div style={{margin:'0 auto',display:'flex',alignItems:'center',gap:14,padding:'12px 28px',borderRadius:999,background:'rgba(4,10,20,.82)',border:`3px solid ${color}`,opacity:.4+.6*t,transform:`translateY(${(1-t)*-24}px)`}}>
  <span style={{width:18,height:18,borderRadius:9,background:color,boxShadow:`0 0 12px ${color}`}}/>
  <span style={{fontFamily:'Arial, sans-serif',fontWeight:800,fontSize:38,color:'#f8fafc',letterSpacing:1}}>{text}</span>
 </div>;
};

/** Rubber-stamp style closing word: tilted, double border, slams in from a larger scale. */
export const Stamp:React.FC<{text:string;color?:string;angle?:number}>=({text,color='#ef4444',angle=-12})=>{
 const frame=useCurrentFrame();const {fps}=useVideoConfig();
 const k=spring({frame,fps,config:{damping:14,stiffness:260,mass:.7}});
 const scale=interpolate(k,[0,1],[1.9,1]);
 return <div style={{margin:'0 auto',transform:`rotate(${angle}deg) scale(${scale})`,opacity:interpolate(frame,[0,2],[.5,1],{extrapolateRight:'clamp'}),padding:8,border:`8px solid ${color}`,borderRadius:22}}>
  <div style={{padding:'12px 40px',border:`4px solid ${color}`,borderRadius:14,fontFamily:FONT,fontWeight:900,fontSize:Math.min(110,Math.floor(760/Math.max(1,text.length))),whiteSpace:'nowrap',color,textTransform:'uppercase',letterSpacing:6,background:'rgba(255,255,255,.08)',textShadow:'0 2px 0 rgba(0,0,0,.35)'}}>{text}</div>
 </div>;
};

/** Onomatopeya de cómic («¡HIC!», «¡ZAS!»): salta de 1,35× a 1× en ~4 frames con tinta gruesa y se desvanece en los últimos 4 frames de la entidad. */
export const SfxText:React.FC<{text:string;color?:string;angle?:number;durationInFrames?:number}>=({text,color='#facc15',angle=-12,durationInFrames=14})=>{
 const frame=useCurrentFrame();const {fps}=useVideoConfig();
 const scale=interpolate(spring({frame,fps,config:{damping:12,stiffness:320,mass:.6}}),[0,1],[1.35,1]);
 const opacity=interpolate(frame,[durationInFrames-4,durationInFrames],[1,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 return <div style={{textAlign:'center',transform:`rotate(${angle}deg) scale(${scale})`,opacity,fontFamily:FONT,fontWeight:900,fontSize:150,lineHeight:1,color,WebkitTextStroke:'14px #111',paintOrder:'stroke fill',letterSpacing:4,whiteSpace:'nowrap'}}>{text}</div>;
};

export type SeriesHeaderConfig={name:string;episode?:number;topic?:string;color?:string};
/** Thin editorial header pinned to the top (y 60–140 px), always visible, no motion besides a 6-frame fade-in. */
export const SeriesHeader:React.FC<{config:SeriesHeaderConfig;accent?:string}>=({config,accent})=>{
 const frame=useCurrentFrame();const c=config.color??accent??'#facc15';
 const parts=[config.name.toUpperCase(),config.episode!==undefined?`Nº ${config.episode}`:undefined,config.topic?.toUpperCase()].filter(Boolean);
 return <div style={{position:'absolute',top:64,left:70,right:70,display:'flex',alignItems:'center',gap:18,opacity:interpolate(frame,[0,6],[.6,1],{extrapolateRight:'clamp'}),pointerEvents:'none'}}>
  <div style={{height:4,width:60,background:c}}/>
  <div style={{fontFamily:'Arial, sans-serif',fontWeight:800,fontSize:30,letterSpacing:4,color:'#f8fafc',textShadow:'0 2px 6px #000',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{parts.join('  ·  ')}</div>
  <div style={{height:2,flex:1,background:`${c}88`}}/>
 </div>;
};
