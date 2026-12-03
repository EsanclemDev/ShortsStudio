import assert from 'node:assert/strict';
import {placeTorsoOrganCartoon3D,type TorsoOrganKey} from '../../src/engine/anatomy/AnatomicalPlacement';
import {buildDiaphragmDome} from '../../src/engine/anatomy/models/Diaphragm3D';
import {HEART_VENTRICLE} from '../../src/engine/anatomy/models/Heart3D';
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
// Apilado de órganos del torso (cartoon3d): corazón apoyado en el centro tendinoso del diafragma, estómago bajo la cúpula
// izquierda (a la izquierda y por debajo del corazón) y ningún par de órganos más solapado que con la tabla anterior.
const keys:TorsoOrganKey[]=['lungs','heart','stomach','kidneys','intestines','diaphragm'];
const box=(k:TorsoOrganKey)=>{const p=placeTorsoOrganCartoon3D(k,[0,0,0],3.4),h=p.dimensions.map(n=>n/2);return {lo:p.target.map((n,i)=>n-h[i]),hi:p.target.map((n,i)=>n+h[i]),p};};
const B=Object.fromEntries(keys.map(k=>[k,box(k)])) as Record<TorsoOrganKey,ReturnType<typeof box>>;
// Cúpula en reposo con la geometría real del modelo, en coordenadas del rig.
const d=B.diaphragm.p,pos=buildDiaphragmDome('#c2555a').attributes.position;
const domeMaxOver=(k:TorsoOrganKey)=>{let m=-Infinity;for(let i=0;i<pos.count;i++){const x=d.position[0]+pos.getX(i)*d.scale,z=d.position[2]+pos.getZ(i)*d.scale;
 if(x>=B[k].lo[0]&&x<=B[k].hi[0]&&z>=B[k].lo[2]&&z<=B[k].hi[2])m=Math.max(m,d.position[1]+pos.getY(i)*d.scale);}return m;};
// Profundidad de solape en el plano frontal (lo que habría que mover para separarlos); z siempre se solapa (todos van delante de la camiseta).
const depth=(a:TorsoOrganKey,b:TorsoOrganKey)=>Math.max(0,Math.min(...[0,1].map(q=>Math.min(B[a].hi[q],B[b].hi[q])-Math.max(B[a].lo[q],B[b].lo[q]))));
// Ápice del corazón = punto más bajo del ventrículo (elipsoide girado en z); la cúpula se mide justo debajo con un rayo.
const {position:[vx,vy],rotationZ:r,scale:[ax,ay]}=HEART_VENTRICLE,len=Math.hypot(Math.sin(r)*ax,Math.cos(r)*ay),ux=-Math.sin(r)*ax/len,uy=-Math.cos(r)*ay/len;
const apexLocal=[vx+Math.cos(r)*ax*ux-Math.sin(r)*ay*uy,vy+Math.sin(r)*ax*ux+Math.cos(r)*ay*uy,0],h=B.heart.p;
const apex=apexLocal.map((n,i)=>h.position[i]+n*h.scale);
const dome=new Mesh(buildDiaphragmDome('#c2555a'),new MeshBasicMaterial({side:DoubleSide}));dome.position.set(d.position[0],d.position[1],d.position[2]);dome.scale.setScalar(d.scale);dome.updateMatrixWorld();
const hit=new Raycaster(new Vector3(apex[0],10,apex[2]),new Vector3(0,-1,0)).intersectObject(dome)[0];
assert.ok(hit,'el ápice del corazón queda sobre la cúpula');
const gap=apex[1]-hit.point.y;
assert.ok(gap>=-.01&&gap<=.01,`corazón apoyado en el centro tendinoso: hueco ${gap.toFixed(3)}`);
// Sin hundirse: ningún punto del ventrículo queda más de 0,01 por debajo de la cúpula.
let sink=-Infinity;const down=new Vector3(0,-1,0);
for(let a=0;a<48;a++)for(let b=24;b<48;b++){const th=a/48*2*Math.PI,ph=b/48*Math.PI,ex=ax*Math.sin(ph)*Math.cos(th),ey=ay*Math.cos(ph),ez=HEART_VENTRICLE.scale[2]*Math.sin(ph)*Math.sin(th);
 const q=[vx+Math.cos(r)*ex-Math.sin(r)*ey,vy+Math.sin(r)*ex+Math.cos(r)*ey,ez].map((n,i)=>h.position[i]+n*h.scale),o=new Raycaster(new Vector3(q[0],10,q[2]),down).intersectObject(dome)[0];
 if(o)sink=Math.max(sink,o.point.y-q[1]);}
assert.ok(sink<=.01,`el corazón se hunde ${sink.toFixed(3)} en la cúpula`);
assert.ok(B.stomach.hi[1]<=domeMaxOver('stomach')+.005,`estómago bajo la cúpula: sobresale ${(B.stomach.hi[1]-domeMaxOver('stomach')).toFixed(3)}`);
assert.ok(B.stomach.p.target[0]>B.heart.p.target[0]&&B.stomach.hi[1]<=B.heart.lo[1],'estómago a la izquierda y por debajo del corazón');
// Techo por par = solape de la tabla anterior (iteración 50). Corazón–diafragma se mide con el hueco, no con cajas (la cúpula no es plana).
const ceiling:Record<string,number>={'lungs-heart':.241,'lungs-stomach':.12,'lungs-kidneys':.03,'lungs-intestines':0,'lungs-diaphragm':0,'heart-stomach':0,'heart-kidneys':0,'heart-intestines':0,
 'stomach-kidneys':.19,'stomach-intestines':.06,'stomach-diaphragm':.14,'kidneys-intestines':.17,'kidneys-diaphragm':.14,'intestines-diaphragm':.04};
for(const [pair,max] of Object.entries(ceiling)){const [a,b]=pair.split('-') as TorsoOrganKey[],v=depth(a,b);assert.ok(v<=max+1e-3,`${pair}: solape ${v.toFixed(3)} > ${max}`);}
console.log('torso-organ-stack-smoke OK',JSON.stringify({gap:+gap.toFixed(4),sink:+sink.toFixed(4),overlaps:Object.fromEntries(Object.keys(ceiling).map(p=>[p,+depth(...p.split('-') as [TorsoOrganKey,TorsoOrganKey]).toFixed(3)]))}));
