import React,{useMemo} from 'react';
import {AdditiveBlending,BufferGeometry,Color,DoubleSide,Float32BufferAttribute,type Side} from 'three';
import {AnatomyMaterial} from '../AnatomyMaterial';
import {compressionAt,fascicleAt,fascicleLayout,hash01,nerveLength,nerveRadius0,nerveRadiusAt,pulsesAt,xOf,type NerveConfig} from '../PeripheralNerve';

/**
 * Peripheral nerve in section/longitudinal view, built only from procedural geometry:
 * epineurium (cut open toward the camera), fascicles = perineurium sheath + endoneurium core, axons on the cut face,
 * accompanying artery and vein, surrounding muscle/fat, an animated compressor and travelling impulses.
 */
type Ring=(u:number)=>{y:number,z:number,r:number};
/** Tube with variable centre and radius along local X; optional angular opening (cutaway). */
function variableTube(L:number,ring:Ring,segments=72,radial=28,thetaStart=0,thetaLength=Math.PI*2){
 const pos:number[]=[],nor:number[]=[],idx:number[]=[];
 for(let i=0;i<=segments;i++){const u=i/segments,{y,z,r}=ring(u),x=(u-.5)*L;
  for(let j=0;j<=radial;j++){const a=thetaStart+j/radial*thetaLength,c=Math.cos(a),s=Math.sin(a);pos.push(x,y+r*c,z+r*s);nor.push(0,c,s);}}
 for(let i=0;i<segments;i++)for(let j=0;j<radial;j++){const a=i*(radial+1)+j,b=a+radial+1;idx.push(a,b,a+1,b,b+1,a+1);}
 const g=new BufferGeometry();g.setIndex(idx);g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setAttribute('normal',new Float32BufferAttribute(nor,3));return g;
}
export const NERVE_COLORS={epineurium:'#efcf8f',epineuriumInner:'#d9a75f',perineurium:'#e0a060',endoneurium:'#fff3dc',axon:'#d79a55',artery:'#c62f35',vein:'#3a5aa8',muscle:'#a23c3c',fat:'#f1cf6e',fascia:'#4a1b20',warning:'#ff7a35',signal:'#7fe9ff',blocked:'#5d6b78'};
const COMPRESSOR_COLORS={disc:'#d5dfeb',bone:'#eee3cb',band:'#d6c09a',muscle:'#b8473f'} as const;
/** The nerve is drawn vertically for 9:16 (proximal on top, distal toward the bottom/foot); views tilt it toward the camera. */
const VIEW_ROTATION={longitudinal:[0,0,0],oblique:[.55,-.45,0],cross:[1.22,0,0]} as const;

export const PeripheralNerve3D:React.FC<{config:NerveConfig;time:number;opacity?:number;color?:string}>=({config,time,opacity=1,color})=>{
 const L=nerveLength(config),R=nerveRadius0(config),a=compressionAt(config,time),aq=Math.round(a*200)/200;
 const layout=useMemo(()=>fascicleLayout(config.fascicles),[config.fascicles]);
 const cut=config.cutaway!==false,tissue=config.tissue??'mixed',vessels=config.vessels!==false;
 const at=config.compression?.at??.5,kind=config.compression?.kind??'disc';
 const geo=useMemo(()=>{
  const epi=variableTube(L,u=>({y:0,z:0,r:nerveRadiusAt(config,u,aq)}),90,36,cut?Math.PI/2+.95:0,cut?Math.PI*2-1.9:Math.PI*2);
  const fasc=layout.map(f=>({sheath:variableTube(L*.985,u=>fascicleAt(config,f,u,aq),90,20),core:variableTube(L*.99,u=>{const p=fascicleAt(config,f,u,aq);return {...p,r:p.r*.8};},90,16)}));
  return {epi,fasc};
 // Geometry is a pure function of the shape parameters and the quantised compression amount.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[L,R,aq,cut,layout,config.compression?.at,config.compression?.width]);
 const alpha=(k:number)=>Math.min(1,k*opacity);
 // Plain emissive (black, 1) = the old material; coat .5: myelin sheath wetter than dry tissue but duller than an organ.
 const std=(c:string,k=1,extra:{side?:Side,emissive?:string,emissiveIntensity?:number}={})=><AnatomyMaterial color={c} roughness={.5} metalness={.02} emissive="#000000" emissiveIntensity={1} coat={.5} opacity={alpha(k)} {...extra}/>;
 const xc=xOf(config,at),rNow=nerveRadiusAt(config,at,a),ramp=config.compression?Math.min(1,a/Math.max(.01,config.compression.amount??.7)):0;
 // Compressor touches the nerve top at the narrowed radius; before contact it hovers slightly above.
 const gap=.16*(1-ramp);
 const tissueItems=useMemo(()=>{
  const items:React.ReactNode[]=[];
  if(tissue==='muscle'||tissue==='mixed')for(const side of [-1,1])for(let k=0;k<4;k++){const y=side*(R+.42+k*.13),z=-.62-k*.05-(k%2)*.06,r=.15+.02*(k%2);
   items.push(<mesh key={`m${side}${k}`} position={[0,y,z]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[r,r,L*1.08,20]}/>{std(k%2?'#8f3434':NERVE_COLORS.muscle,.92)}</mesh>);}
  if(tissue==='fat'||tissue==='mixed')for(let i=0;i<(tissue==='fat'?26:14);i++){const x=(hash01(i,1)-.5)*L*1.02,side=hash01(i,2)>.5?1:-1,y=side*(R+.12+hash01(i,3)*.3),z=-.18-hash01(i,4)*.38,r=.08+hash01(i,5)*.08;
   items.push(<mesh key={`f${i}`} position={[x,y,z]} scale={[1.25,1,1]}><sphereGeometry args={[r,14,10]}/>{std(NERVE_COLORS.fat,.95)}</mesh>);}
  if(tissue!=='none')items.push(<mesh key="fascia" position={[0,0,-1.05]}><planeGeometry args={[L*1.12,2.9]}/>{std(NERVE_COLORS.fascia,.96)}</mesh>);
  return items;
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[tissue,L,R,opacity]);
 // Impulses travel on the fascicles facing the cutaway (front half), so the train reads as a few clear sparks.
 const pulses=layout.flatMap((f,lane)=>f.z<-.05?[]:pulsesAt(config,time,lane).map((p,j)=>{const q=fascicleAt(config,f,p.u,a);return {x:xOf(config,p.u),y:q.y,z:q.z,r:q.r,intensity:p.intensity,key:`${lane}:${j}`};}));
 const vesselGeo=useMemo(()=>({artery:variableTube(L*1.04,u=>({y:-R-.12+Math.sin(u*9)*.025,z:-.22,r:.075}),60,14),vein:variableTube(L*1.04,u=>({y:R+.13+Math.sin(u*7+1)*.02,z:-.3,r:.095}),60,14)}),[L,R]);
 const signal=config.signal?.color??NERVE_COLORS.signal;
 const view=VIEW_ROTATION[config.view??'oblique'];
 const capX=-L/2;
 return <group rotation={view as unknown as [number,number,number]}><group rotation={[0,0,-Math.PI/2]}>
  {tissueItems}
  {vessels&&<>
   <mesh geometry={vesselGeo.artery}>{std(NERVE_COLORS.artery)}</mesh>
   <mesh geometry={vesselGeo.vein}>{std(NERVE_COLORS.vein)}</mesh>
   {[.2,.68].map(u=><mesh key={u} position={[xOf(config,u),-R*.55,-.2]} rotation={[.5,0,0]}><cylinderGeometry args={[.025,.025,.32,8]}/>{std(NERVE_COLORS.artery)}</mesh>)}
  </>}
  {/* Epineurium: outer surface + darker inner face visible through the cutaway. */}
  <mesh geometry={geo.epi}>{std(color??NERVE_COLORS.epineurium,cut?1:.55,{side:DoubleSide})}</mesh>
  {geo.fasc.map((f,i)=><group key={i}>
   <mesh geometry={f.sheath}>{std(NERVE_COLORS.perineurium,.5)}</mesh>
   <mesh geometry={f.core}>{std(NERVE_COLORS.endoneurium,1,{emissive:'#fff1d0',emissiveIntensity:.08})}</mesh>
  </group>)}
  {/* Cut face at the proximal end: section with epineurium, perineurium rings and axons. */}
  <group position={[capX-.002,0,0]} rotation={[0,-Math.PI/2,0]}>
   <mesh><circleGeometry args={[R,40]}/>{std('#e6bf7c',1,{side:DoubleSide})}</mesh>
   {layout.map((f,i)=>{const q=fascicleAt(config,f,0,a);return <group key={i} position={[q.z,q.y,.004]}>
    <mesh><circleGeometry args={[q.r,28]}/>{std(NERVE_COLORS.endoneurium,1,{side:DoubleSide})}</mesh>
    <mesh position={[0,0,.002]}><ringGeometry args={[q.r*.86,q.r*1.06,28]}/>{std(NERVE_COLORS.perineurium,1,{side:DoubleSide})}</mesh>
    {Array.from({length:7},(_,k)=>{const ang=k/7*Math.PI*2+i,rr=k===0?0:q.r*.5;return <mesh key={k} position={[Math.cos(ang)*rr,Math.sin(ang)*rr,.004]}><circleGeometry args={[q.r*.16,12]}/>{std(NERVE_COLORS.axon,1,{side:DoubleSide})}</mesh>;})}
   </group>;})}
  </group>
  {/* Compressor */}
  {config.compression&&<group position={[xc,rNow+gap,0]}>
   {kind==='disc'&&<group><mesh position={[0,.3,0]} scale={[.55,.3,.62]}><sphereGeometry args={[1,32,20]}/>{std(COMPRESSOR_COLORS.disc)}</mesh><mesh position={[0,.26,.08]} scale={[.26,.16,.3]}><sphereGeometry args={[1,24,16]}/>{std('#9fb6d4')}</mesh></group>}
   {kind==='bone'&&<mesh position={[0,.22,0]} rotation={[Math.PI/2,0,0]}><capsuleGeometry args={[.22,.9,8,20]}/>{std(COMPRESSOR_COLORS.bone)}</mesh>}
   {kind==='band'&&<mesh position={[0,.06,0]}><boxGeometry args={[Math.max(.2,(config.compression.width??.5)*.8),.12,1.1]}/>{std(COMPRESSOR_COLORS.band)}</mesh>}
   {kind==='muscle'&&<mesh position={[0,.24,0]} rotation={[Math.PI/2,0,0]} scale={[1,1,.8]}><capsuleGeometry args={[.24,.8,8,20]}/>{std(COMPRESSOR_COLORS.muscle)}</mesh>}
  </group>}
  {/* Irritation halo at the compressed segment. */}
  {a>.02&&<mesh position={[xc,0,0]} scale={[Math.max(.2,(config.compression?.width??.5)*.55),R*1.5,R*1.5]}><sphereGeometry args={[1,24,16]}/><meshBasicMaterial color={NERVE_COLORS.warning} transparent opacity={.22*a*opacity} depthWrite={false} blending={AdditiveBlending} toneMapped={false}/></mesh>}
  {/* Impulses: bright and full-size where conduction is normal, smaller and grey past the compression (conduction block). */}
  {pulses.map(p=>{const k=.5+.5*p.intensity,c=new Color(NERVE_COLORS.blocked).lerp(new Color(signal),p.intensity);return <group key={p.key} position={[p.x,p.y,p.z]}>
   <mesh scale={[p.r*2.4*k,p.r*.78*k,p.r*.78*k]}><sphereGeometry args={[1,16,12]}/><meshBasicMaterial color={c} transparent opacity={Math.min(1,.35+p.intensity)*opacity} toneMapped={false}/></mesh>
   <mesh scale={[p.r*3.8*k,p.r*1.25*k,p.r*1.25*k]}><sphereGeometry args={[1,16,12]}/><meshBasicMaterial color={c} transparent opacity={.3*p.intensity*opacity} depthWrite={false} blending={AdditiveBlending} toneMapped={false}/></mesh>
  </group>;})}
 </group></group>;
};
