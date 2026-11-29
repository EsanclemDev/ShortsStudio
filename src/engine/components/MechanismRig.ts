import {z} from 'zod';
import type {Component3D} from './ComponentSchema';
import {componentBounds} from './SpatialBounds';

/**
 * Mechanism layer for generated components (any everyday device: fryer, microwave, fan, kettle...).
 * All times are seconds from the entity start (same clock as the component animation). Pure and deterministic.
 */
const partId=z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const t0=z.number().min(0).max(120);
const window={start:t0.optional(),end:z.number().positive().max(120).optional()};
const ordered=(x:{start?:number,end?:number})=>x.end===undefined||x.end>(x.start??0);
export const AXES=['x','y','z'] as const;
export const MechanismSchema=z.strictObject({
 /** Section view: a clipping plane sweeps along `axis` removing the `side` half of the shell parts while the internals stay whole. */
 cutaway:z.strictObject({axis:z.enum(AXES).default('z'),side:z.enum(['positive','negative']).default('positive'),depth:z.number().min(.1).max(1).default(.5),shell:z.array(partId).min(1).max(32),shellOpacity:z.number().min(0).max(1).default(1),open:z.boolean().optional(),...window}).refine(ordered,{message:'cutaway.end must be after start'}).optional(),
 /** Continuous rotation (fan, turntable, motor shaft). rps = turns per second. */
 spin:z.array(z.strictObject({partId,axis:z.enum(AXES).default('y'),rps:z.number().min(-12).max(12),rampUp:z.number().min(0).max(5).default(.4),...window}).refine(ordered,{message:'spin.end must be after start'})).max(8).optional(),
 /** Heating element glow: emissive ramps in and pulses. */
 heat:z.array(z.strictObject({partId,color:color.default('#ff5a1f'),intensity:z.number().min(0).max(4).default(1.6),pulseHz:z.number().min(0).max(4).default(.8),rampUp:z.number().min(0).max(5).default(.6),...window}).refine(ordered,{message:'heat.end must be after start'})).max(8).optional(),
 /** Progressive material change (food raw→golden, ice→water, metal cold→hot). */
 colorShift:z.array(z.strictObject({partId,from:color,to:color,start:t0,end:z.number().positive().max(120)}).refine(ordered,{message:'colorShift.end must be after start'})).max(8).optional(),
});
export type Mechanism=z.output<typeof MechanismSchema>;
export type PartOverride={spin?:[number,number,number],color?:string,emissive?:string,emissiveIntensity?:number,opacity?:number,clip?:boolean};
export type MechanismState={overrides:Record<string,PartOverride>,cut?:{normal:[number,number,number],constant:number,progress:number}};

const clamp01=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(x:number)=>{const k=clamp01(x);return k*k*(3-2*k);};
const active=(t:number,w:{start?:number,end?:number})=>t>=(w.start??0)&&(w.end===undefined||t<=w.end);
const hex=(c:string)=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
export const mixColor=(a:string,b:string,k:number)=>{const A=hex(a),B=hex(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*clamp01(k)).toString(16).padStart(2,'0')).join('');};
const axisIndex={x:0,y:1,z:2} as const;

export function validateMechanism(raw:unknown,component:Component3D):Mechanism{
 const m=MechanismSchema.parse(raw),ids=new Set(component.parts.map(p=>p.id));
 const refs=[...(m.cutaway?.shell??[]),...(m.spin??[]).map(x=>x.partId),...(m.heat??[]).map(x=>x.partId),...(m.colorShift??[]).map(x=>x.partId)];
 for(const r of refs)if(!ids.has(r))throw new Error('Mechanism references unknown part: '+r);
 return m;
}

/** Deterministic state of the mechanism at time t (seconds). Clip planes are in component local space. */
export function mechanismState(component:Component3D,m:Mechanism,t:number):MechanismState{
 const overrides:Record<string,PartOverride>={};const o=(id:string)=>overrides[id]??=({});
 for(const s of m.spin??[]){if(t<(s.start??0))continue;const local=Math.min(t,s.end??t)-(s.start??0);
  // integrated angle with a smooth ramp-up: angle = rps*2π*(local - ramp/2) once spun up
  const r=s.rampUp,turns=r>0&&local<r?s.rps*local*local/(2*r):s.rps*(local-r/2);
  const v:[number,number,number]=[0,0,0];v[axisIndex[s.axis]]=turns*Math.PI*2;o(s.partId).spin=v;}
 for(const h of m.heat??[]){if(!active(t,h))continue;const local=t-(h.start??0),ramp=h.rampUp>0?smooth(local/h.rampUp):1;
  const pulse=h.pulseHz>0?.78+.22*Math.sin(local*h.pulseHz*Math.PI*2):1;Object.assign(o(h.partId),{emissive:h.color,emissiveIntensity:h.intensity*ramp*pulse});}
 for(const c of m.colorShift??[])o(c.partId).color=mixColor(c.from,c.to,smooth((t-c.start)/(c.end-c.start)));
 const state:MechanismState={overrides};
 if(m.cutaway){const c=m.cutaway,b=componentBounds(component),i=axisIndex[c.axis];
  const s=c.start??0,e=c.end??s+1.2,progress=c.open?1:smooth((t-s)/(e-s));
  const lo=b.min[i],hi=b.max[i],sign=c.side==='positive'?1:-1,edge=sign>0?hi:lo;
  const cutAt=edge-sign*(hi-lo)*c.depth*progress;
  // three keeps fragments with dot(n,p)+constant >= 0. Positive side removes coordinates > cutAt.
  const normal:[number,number,number]=[0,0,0];normal[i]=-sign;
  state.cut={normal,constant:sign*cutAt+(progress<=0?1e-3*(hi-lo):0),progress};
  for(const id of c.shell)Object.assign(o(id),{clip:progress>0,opacity:1-(1-c.shellOpacity)*progress});}
 return state;
}

export const MECHANISM_CAPABILITY='generated.props.mechanism (aparatos y objetos cotidianos, cualquier componente generated): cutaway{axis:x|y|z,side:positive|negative,depth:0.1-1,shell:[partIds de la carcasa],shellOpacity,open (true = abierto desde el primer fotograma),start,end} abre una vista en corte progresiva que deja ver las piezas internas; spin[{partId,axis,rps,rampUp,start,end}] rotación continua (ventilador, plato, motor); heat[{partId,color,intensity,pulseHz,rampUp,start,end}] brillo de resistencia; colorShift[{partId,from,to,start,end}] cambio progresivo de color (alimento pálido→dorado). Tiempos en segundos desde el inicio de la entidad. Combínalo con airflow para el flujo de aire/calor.';
