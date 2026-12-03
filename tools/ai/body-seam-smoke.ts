import assert from 'node:assert/strict';
import {CylinderGeometry,Euler,Matrix4,Quaternion,SphereGeometry,Vector3,type BufferGeometry} from 'three';
import {BALL_SEGMENTS,HEAD_DETAIL_SEGMENTS,TAPER_SEGMENTS} from '../../src/engine/characters/CartoonCharacter3D';
import {HEAD_ORIGIN,NECK,headRadius,neckHeadMotion,neckRadius,realisticNeckGeometry,skinNeckGeometry} from '../../src/engine/characters/RealisticHead';
import {headCenterY} from '../../src/engine/characters/BodyPosture';
// Costuras del personaje realista sin dientes de sierra (G9 primer plano): el borde del cilindro de cada taper coincide con el ecuador de su esfera de remate,
// y el pelo/cejas usan la densidad de la cabeza para que la línea de pelo no se vea facetada.
const rb=.092,ra=.125,h=.3;
const cyl=new CylinderGeometry(rb,ra,h,TAPER_SEGMENTS,1,true).attributes.position,sph=new SphereGeometry(1,BALL_SEGMENTS[0],BALL_SEGMENTS[1]).attributes.position;
const equator:number[][]=[];for(let i=0;i<sph.count;i++)if(Math.abs(sph.getY(i))<1e-6)equator.push([sph.getX(i)*rb,sph.getZ(i)*rb]);
assert.ok(equator.length>0,'la esfera de remate tiene anillo ecuatorial');
let rim=0;for(let i=0;i<cyl.count;i++){if(Math.abs(cyl.getY(i)-h/2)>1e-6)continue;rim++;const x=cyl.getX(i),z=cyl.getZ(i);
 const d=Math.min(...equator.map(([ex,ez])=>Math.hypot(ex-x,ez-z)));assert.ok(d<1e-5,`vértice del borde del taper fuera del ecuador de la esfera (${d.toFixed(5)})`);}
assert.ok(rim>=TAPER_SEGMENTS,"borde del taper comprobado");
// Flecha de faceta de un elipsoide de radio .55 (casquete de pelo): debe quedar por debajo de 1,5 milésimas para que el cruce con la cabeza sea liso.
const sag=(seg:number)=>.55*(1-Math.cos(Math.PI/seg));
assert.ok(sag(HEAD_DETAIL_SEGMENTS[0])<.0015&&sag(HEAD_DETAIL_SEGMENTS[1]*2)<.0015,'pelo realista con densidad de cabeza');
// G9 residual: cuello realista esculpido (una sola superficie de torno). Antes: cilindro + esfera de remate compartían vértices en el borde
// pero con normales distintas (la del cilindro inclinada por el estrechamiento), y esa ruptura de sombreado se leía como un anillo bajo la mandíbula.
type V3=[number,number,number];
const deg=(a:number[],b:number[])=>Math.acos(Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/Math.hypot(...a)/Math.hypot(...b))))*180/Math.PI;
const coincident=(meshes:{p:number[];n:number[]}[])=>{const m=new Map<string,number[][]>();let worst=0;
 for(const {p,n} of meshes){const k=p.map(v=>v.toFixed(5)).join();const l=m.get(k)??[];for(const o of l)worst=Math.max(worst,deg(o,n));l.push(n);m.set(k,l);}return worst;};
const verts=(g:BufferGeometry,dy=0)=>{const p=g.attributes.position,n=g.attributes.normal,out:{p:number[];n:number[]}[]=[];for(let i=0;i<p.count;i++)out.push({p:[p.getX(i),p.getY(i)+dy,p.getZ(i)],n:[n.getX(i),n.getY(i),n.getZ(i)]});return out;};
const L=Math.hypot(.22,.035);
const oldNeck=[...verts(new SphereGeometry(NECK.ra,BALL_SEGMENTS[0],BALL_SEGMENTS[1])),...verts(new CylinderGeometry(.092,NECK.ra,L,TAPER_SEGMENTS,1,true),L/2),...verts(new SphereGeometry(.092,BALL_SEGMENTS[0],BALL_SEGMENTS[1]),L)];
const neck=realisticNeckGeometry(L),before=coincident(oldNeck),after=coincident(verts(neck));
assert.ok(before>5,'el taper antiguo tenía la ruptura medida ('+before.toFixed(1)+'°)');
assert.ok(after<1,`cuello esculpido: normales de vértices coincidentes a ${after.toFixed(2)}° (< 1°)`);
// A lo largo del meridiano la normal gira de forma gradual (sin escalón de sombreado): < 10° entre anillos consecutivos.
const np=neck.attributes.normal,rings=neck.attributes.position.count/33;let step=0;
for(let j=1;j<rings;j++)step=Math.max(step,deg([np.getX(j-1),np.getY(j-1),np.getZ(j-1)],[np.getX(j),np.getY(j),np.getZ(j)]));
assert.ok(step<10,`giro de normal entre anillos del cuello ${step.toFixed(1)}° (< 10°)`);
assert.ok(neckRadius(L*NECK.waistAt,L)<NECK.ra&&neckRadius(L*NECK.waistAt,L)<NECK.rb,'cintura del cuello más estrecha que trapecio y base de la cabeza');
assert.equal(realisticNeckGeometry(L),neck,'geometría del cuello memoizada');
console.log(`cuello: normales coincidentes ${before.toFixed(1)}° → ${after.toFixed(2)}°, giro máximo entre anillos ${step.toFixed(1)}°`);
// G9 contrapicado: unión cuello–mandíbula. Se mide, en cada meridiano del torno, el ángulo entre la normal del cuello y la de la cabeza donde el cuello
// entra en la cabeza (0° = tangente, 90° = esquina). Antes (cuello rígido, sin faldón): ~74° en reposo. Ahora el cuello se ensancha en filete bajo la mandíbula
// y su parte alta hereda la rotación de la cabeza (skin lineal), así que el ángulo no cambia al girar/inclinar y el cuello nunca vuelve a asomar fuera.
for(const age of [.82,.68,.66]){
 const hs=age*.47,nk=.16,HP:V3=[0,headCenterY(hs)+nk,0],top=new Vector3(0,2.10+nk,NECK.topZ),base=new Vector3(...NECK.base),Ln=top.clone().sub(base).length();
 const q=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),top.clone().sub(base).normalize()),rest=realisticNeckGeometry(Ln),rows=rest.attributes.position.count/33;
 const fHead=(p:Vector3,rot:V3)=>{const v=p.clone().sub(new Vector3(...HP)).applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(...rot)).invert()).divideScalar(hs).sub(new Vector3(...HEAD_ORIGIN)),l=v.length();return (l-headRadius([v.x/l,v.y/l,v.z/l]))*hs;};
 const grad=(p:Vector3,rot:V3)=>{const e=1e-5,g=new Vector3();for(const k of ['x','y','z'] as const){const a=p.clone(),b=p.clone();a[k]+=e;b[k]-=e;g[k]=(fHead(a,rot)-fHead(b,rot))/(2*e);}return g.normalize();};
 const junction=(g:BufferGeometry,rot:V3)=>{const P=g.attributes.position,Nn=g.attributes.normal;let crease=0,rim=0;
  const W=(i:number)=>new Vector3().fromBufferAttribute(P,i).applyQuaternion(q).add(base),WN=(i:number)=>new Vector3().fromBufferAttribute(Nn,i).applyQuaternion(q).normalize();
  for(let c=0;c<32;c++){let inside=false;for(let r=1;r<rows;r++){const i=c*rows+r,a=W(i-1),b=W(i),fa=fHead(a,rot),fb=fHead(b,rot);
   if(!inside&&fa>0&&fb<=0){inside=true;const t=fa/(fa-fb);crease=Math.max(crease,WN(i-1).lerp(WN(i),t).normalize().angleTo(grad(a.clone().lerp(b,t),rot))*180/Math.PI);}
   else if(inside&&fb>0)rim=Math.max(rim,fb);}}return {crease,rim};};
 const out=rest.clone(),still=junction(rest,[0,0,0]);
 for(const rot of [[-.2,0,0],[.2,0,0],[0,0,.15],[-.15,0,-.1]] as V3[]){
  const rigid=junction(rest,rot),skin=junction(skinNeckGeometry(rest,out,Ln,neckHeadMotion(NECK.base,q,HP,rot)),rot);
  assert.ok(skin.crease<35,`unión cuello–mandíbula ${skin.crease.toFixed(1)}° (< 35°, antes ~74°) con cabeza ${rot}`);
  assert.ok(Math.abs(skin.crease-still.crease)<1,`la unión no cambia al mover la cabeza: ${still.crease.toFixed(1)}° → ${skin.crease.toFixed(1)}°`);
  assert.ok(skin.rim<1e-4,`el cuello no asoma fuera de la cabeza tras entrar (${skin.rim.toFixed(4)})`);
  if(age===.68)console.log(`cuello–mandíbula cabeza ${rot}: rígido ${rigid.crease.toFixed(1)}° → skin ${skin.crease.toFixed(1)}°`);}
 // Peso de skin nulo en la base: el trapecio no se mueve con la cabeza.
 const P=out.attributes.position,R=rest.attributes.position;for(let i=0;i<P.count;i++)if(R.getY(i)<=.35*Ln)assert.ok(Math.abs(P.getX(i)-R.getX(i))+Math.abs(P.getY(i)-R.getY(i))+Math.abs(P.getZ(i)-R.getZ(i))<1e-9,'base del cuello fija');
}
console.log('body-seam-smoke OK');
