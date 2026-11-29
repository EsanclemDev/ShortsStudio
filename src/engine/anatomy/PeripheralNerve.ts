/**
 * Parametric peripheral nerve (sciatic, median, ulnar, peroneal… differ only by parameters).
 * Pure model: the nerve runs along local X from proximal (u=0, x=-length/2) to distal (u=1, x=+length/2).
 * It contains fascicles (endoneurium inside a perineurium sheath) wrapped by the epineurium, accompanied by
 * an artery and a vein, inside surrounding tissue. A compressor narrows the nerve at `compression.at`; nerve
 * impulses travel in `signal.direction` and are attenuated by the compression.
 * Same parameters + same time → same geometry and pulses (no randomness, no wall clock).
 */
export const NERVE_VIEWS=['longitudinal','oblique','cross'] as const;
export const NERVE_TISSUES=['muscle','fat','mixed','none'] as const;
export const NERVE_COMPRESSORS=['disc','bone','band','muscle'] as const;
export type NerveView=typeof NERVE_VIEWS[number];
export type NerveTissue=typeof NERVE_TISSUES[number];
export type NerveCompressor=typeof NERVE_COMPRESSORS[number];
export type NerveCompression={at?:number,amount?:number,width?:number,kind?:NerveCompressor,start?:number,end?:number,ramp?:number};
export type NerveSignal={direction?:'distal'|'proximal',speed?:number,count?:number,color?:string,start?:number,end?:number};
export type NerveConfig={view?:NerveView,length?:number,radius?:number,fascicles?:number,tissue?:NerveTissue,vessels?:boolean,cutaway?:boolean,compression?:NerveCompression,signal?:NerveSignal};

export const NERVE_DEFAULTS={length:3,radius:.34,fascicles:7,width:.5,ramp:1,speed:2.6,count:3,block:.85,narrowing:.62};
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(x:number)=>{const e=clamp(x);return e*e*(3-2*e);};
export const nerveLength=(c:NerveConfig)=>c.length??NERVE_DEFAULTS.length;
export const nerveRadius0=(c:NerveConfig)=>c.radius??NERVE_DEFAULTS.radius;
export const xOf=(c:NerveConfig,u:number)=>(u-.5)*nerveLength(c);

/** Compression amount (0..1) at time t: ramps in after start, releases after end. */
export function compressionAt(c:NerveConfig,t:number){
 const k=c.compression;if(!k)return 0;const amount=clamp(k.amount??.7),start=k.start??0,ramp=Math.max(.05,k.ramp??NERVE_DEFAULTS.ramp);
 const on=smooth((t-start)/ramp),off=k.end===undefined?1:1-smooth((t-k.end)/ramp);
 return amount*on*off;
}
/** Gaussian bump (0..1) of the compression zone along u. */
export function compressionBump(c:NerveConfig,u:number){
 const k=c.compression;if(!k)return 0;const w=Math.max(.04,(k.width??NERVE_DEFAULTS.width)/nerveLength(c)/2);
 return Math.exp(-(((u-(k.at??.5))/w)**2));
}
/** Nerve radius at u for compression amount a (0..1): narrows by up to 62 % under full compression. */
export function nerveRadiusAt(c:NerveConfig,u:number,a:number){
 return nerveRadius0(c)*(1-NERVE_DEFAULTS.narrowing*clamp(a)*compressionBump(c,u));
}
export type Fascicle={y:number,z:number,r:number};
/** Deterministic fascicle layout in the cross-section (relative to the nerve axis, unit radius 1). */
export function fascicleLayout(n=NERVE_DEFAULTS.fascicles):Fascicle[]{
 const count=Math.max(1,Math.min(12,Math.round(n)));
 if(count===1)return [{y:0,z:0,r:.62}];
 const ring=count<=4?count:count-1,ringR=count<=4?.42:.56,center=count>4;
 const r=Math.min(center?.27:.36,ringR*Math.sin(Math.PI/ring)*.86);
 const out:Fascicle[]=center?[{y:0,z:0,r:Math.min(.3,r*1.1)}]:[];
 for(let i=0;i<ring;i++){const a=Math.PI/2+i*2*Math.PI/ring+(ring%2?0:Math.PI/ring);out.push({y:Math.sin(a)*ringR,z:Math.cos(a)*ringR,r});}
 return out;
}
/** Fascicle centre and radius at u (world units): it follows the narrowing and is flattened by the compressor. */
export function fascicleAt(c:NerveConfig,f:Fascicle,u:number,a:number){
 const R0=nerveRadius0(c),k=nerveRadiusAt(c,u,a)/R0;
 return {y:f.y*R0*k,z:f.z*R0*Math.pow(k,.6),r:f.r*R0*Math.pow(k,.85)};
}
/** Pulses on a fascicle at time t: positions u in travel order and their intensity 0..1. */
export function pulsesAt(c:NerveConfig,t:number,lane=0){
 const s=c.signal;if(!s)return [] as {u:number,intensity:number}[];
 const start=s.start??0,end=s.end??Infinity;if(t<start||t>end)return [];
 const count=Math.max(1,Math.min(8,Math.round(s.count??NERVE_DEFAULTS.count))),L=nerveLength(c),speed=s.speed??NERVE_DEFAULTS.speed;
 const travel=(t-start)*speed/(L*1.15),a=compressionAt(c,t);const out:{u:number,intensity:number}[]=[];
 for(let j=0;j<count;j++){
  // Lanes are phase-shifted so different fascicles do not fire in lock-step.
  const p=((travel+j/count+lane*.137)%1+1)%1,prog=p*1.15-.075;if(prog<0||prog>1)continue;
  const u=s.direction==='proximal'?1-prog:prog;
  out.push({u,intensity:pulseIntensity(c,u,a)*clamp((t-start)/.25)});
 }
 return out;
}
/** Conduction through the compressed segment: dims inside the bump and stays attenuated past it (conduction block). */
export function pulseIntensity(c:NerveConfig,u:number,a:number){
 const k=c.compression;if(!k||a<=0)return 1;
 const at=k.at??.5,dir=c.signal?.direction==='proximal'?-1:1,bump=compressionBump(c,u);
 const past=dir>0?u>at:u<at;const passed=past?1-bump:0;
 return clamp(1-.55*a*bump-NERVE_DEFAULTS.block*a*passed);
}
/** Deterministic hash in [0,1) for tissue placement (stable across renders, no Math.random). */
export const hash01=(i:number,s=1)=>{const x=Math.sin(i*127.1+s*311.7)*43758.5453;return x-Math.floor(x);};
