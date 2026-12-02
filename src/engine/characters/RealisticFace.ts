// Facial acting for the realistic character: subtle expressions, directed gaze and micro-movements.
// Pure and deterministic (seeded by time only): same frame, same face.
export type Mood='neutral'|'happy'|'laugh'|'surprised'|'focused'|'confused';
export type FaceAct={
 open:number,            // eye opening 0..1 after blink and upper lid
 lower:number,           // lower-lid raise (cheek squint) 0..1
 gaze:[number,number],   // iris offset in head units (x right, y up)
 brow:[number,number],   // brow raise per side (-1 low .. 1 high), [left,right]
 smile:number,           // mouth-corner lift -1..1
 head:[number,number,number] // extra head rotation (nod, turn, tilt)
};
const hash=(n:number)=>{const s=Math.sin(n*12.9898+78.233)*43758.5453;return s-Math.floor(s);};
const smooth=(x:number)=>{const k=Math.max(0,Math.min(1,x));return k*k*(3-2*k);};
const MOODS:Record<Mood,{lid:number,lower:number,brow:[number,number],smile:number,wide:number}>={
 neutral:{lid:.18,lower:0,brow:[0,0],smile:0,wide:0},
 happy:{lid:.12,lower:.25,brow:[.18,.18],smile:.7,wide:0},
 laugh:{lid:.45,lower:.65,brow:[.3,.3],smile:1,wide:0},
 surprised:{lid:0,lower:0,brow:[.9,.9],smile:0,wide:.25},
 focused:{lid:.38,lower:.15,brow:[-.5,-.5],smile:-.05,wide:0},
 confused:{lid:.22,lower:.1,brow:[-.3,.65],smile:-.2,wide:0},
};
// Irregular blinks (every 2.2–4.6 s, 0.16 s long): returns 0 (closed) .. 1 (open).
export function blinkAt(t:number){
 let start=.8+hash(1)*1.6,k=1;
 while(start+.16<t&&k<400){start+=2.2+hash(k+1)*2.4;k++;}
 const x=(t-start)/.16;return x<0||x>1?1:Math.abs(x*2-1);
}
// Speech accents: soft pulses roughly every half second while talking (brow lifts and small nods).
export function accentAt(t:number){const i=Math.floor(t/.52),x=t/.52-i;return hash(i+40)>.45?Math.sin(Math.PI*x)**2*(.5+.5*hash(i+90)):0;}
// moodFrom/moodBlend: while the expression changes, every facial parameter interpolates from the previous mood (k=0) to `mood` (k=1).
// rest (0..1): time-driven acting (blinks, saccades, head drift, accents) returns to its state at t=0 (loop closure).
export function faceAct(args:{mood:Mood,t:number,talking?:boolean,gazeBias?:[number,number],asleep?:boolean,moodFrom?:Mood,moodBlend?:number,rest?:number}):FaceAct{
 const r=Math.max(0,Math.min(1,args.rest??0));if(r>0){const f=faceAct({...args,rest:0}),z=faceAct({...args,t:0,rest:0}),l=(a:number,b:number)=>a+(b-a)*r;
  return {...f,open:l(f.open,z.open),gaze:[l(f.gaze[0],z.gaze[0]),l(f.gaze[1],z.gaze[1])],brow:[l(f.brow[0],z.brow[0]),l(f.brow[1],z.brow[1])],head:[l(f.head[0],z.head[0]),l(f.head[1],z.head[1]),l(f.head[2],z.head[2])]};}
 const {mood,t,talking=false,gazeBias=[0,0],asleep=false,moodFrom,moodBlend=1}=args;
 const to=MOODS[mood]??MOODS.neutral,from=moodFrom?MOODS[moodFrom]??to:to,mk=Math.max(0,Math.min(1,moodBlend)),mix=(a:number,b:number)=>a+(b-a)*mk;
 const m={lid:mix(from.lid,to.lid),lower:mix(from.lower,to.lower),brow:[mix(from.brow[0],to.brow[0]),mix(from.brow[1],to.brow[1])] as [number,number],smile:mix(from.smile,to.smile),wide:mix(from.wide,to.wide)};
 const blink=asleep?0:blinkAt(t);
 const open=Math.max(.08,blink*(1-m.lid)*(1+m.wide));
 // Saccades: fixation points held 1.1–2.0 s, 70 ms jumps, biased toward where the action looks.
 let s0=0,k=0;while(k<400){const d=1.1+hash(k+200)*.9;if(s0+d>t)break;s0+=d;k++;}
 const fix=(i:number):[number,number]=>[(hash(i+300)-.5)*.7,(hash(i+500)-.5)*.5];
 const a=fix(k-1),b=fix(k),w=smooth((t-s0)/.07);
 const sx=a[0]+(b[0]-a[0])*w,sy=a[1]+(b[1]-a[1])*w;
 const gaze:[number,number]=[(gazeBias[0]+sx*.35)*.016,(gazeBias[1]+sy*.35)*.01];
 const acc=talking?accentAt(t):0;
 const brow:[number,number]=[m.brow[0]+acc*.35,m.brow[1]+acc*.35];
 // Breathing-scale head drift plus speech nods.
 const head:[number,number,number]=[Math.sin(t*.9)*.012+acc*.045,Math.sin(t*.55+1)*.018+gazeBias[0]*.04,Math.sin(t*.7+2)*.01];
 return {open,lower:m.lower,gaze,brow,smile:m.smile,head};
}
