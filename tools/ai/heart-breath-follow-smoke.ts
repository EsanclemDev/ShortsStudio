import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {breathPhase,getOrganPose} from '../../src/engine/anatomy/AnatomyAnimations';
import {buildDiaphragmDome} from '../../src/engine/anatomy/models/Diaphragm3D';
import {HEART_VENTRICLE} from '../../src/engine/anatomy/models/Heart3D';
import {DoubleSide,Group,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
// Corazón apoyado en un diafragma que respira: baja con el centro tendinoso (breathDrop, misma fase) y el hueco ápice–cúpula no se abre.
const {place,followBreath}=createRequire(import.meta.url)('../../desktop/cartoon-organ-placement.cjs');
const organ=(type:string,animation:string)=>({type:'anatomy',props:{type,animation,...place(type,[0,0,0],3.4)}});
const ents=followBreath([organ('heart','heartbeat'),organ('diaphragm','breathing')]),[H,D]=ents.map((e:any)=>e.props);
assert.ok(H.breathDrop>0,'el corazón recibe breathDrop con el diafragma respirando');
assert.equal(followBreath([organ('heart','heartbeat'),organ('diaphragm','float')])[0].props.breathDrop,undefined,'sin breathing no se mueve');
// Jerarquía de AnatomyOrgan: posición (+offset) · escala · pivote y=1 · escala de pose · pivote −1 · modelo.
const pivot=(pose:{scaleX:number,scaleY:number,scaleZ:number},inner:Group)=>{const a=new Group(),s=new Group(),b=new Group();a.position.y=1;b.position.y=-1;s.scale.set(pose.scaleX,pose.scaleY,pose.scaleZ);a.add(s);s.add(b);b.add(inner);return a;};
const geo=buildDiaphragmDome('#c2555a'),mat=new MeshBasicMaterial({side:DoubleSide});
const {position:[vx,vy],rotationZ:r,scale:[ax,ay]}=HEART_VENTRICLE,len=Math.hypot(Math.sin(r)*ax,Math.cos(r)*ay),ux=-Math.sin(r)*ax/len,uy=-Math.cos(r)*ay/len;
const apexLocal=new Vector3(vx+Math.cos(r)*ax*ux-Math.sin(r)*ay*uy,vy+Math.sin(r)*ax*ux+Math.cos(r)*ay*uy,0);
const gapAt=(t:number,drop:number,k=1)=>{   // k: grupo escalado ×k alrededor de un centro común (wowPulse, aside)
 const dp=getOrganPose('breathing',t),model=new Group();model.scale.set(1,1-.4*dp.activity,1);model.position.y=-.12*dp.activity;   // Diaphragm3D con activity
 const mesh=new Mesh(geo,mat);model.add(mesh);const droot=new Group();droot.position.fromArray(D.position.map((v:number)=>v*k));droot.scale.setScalar(D.scale*k);droot.add(pivot(dp,model));droot.updateMatrixWorld(true);
 const hp=getOrganPose('heartbeat',t),apex=new Group();apex.position.copy(apexLocal);const hroot=new Group();
 hroot.position.set(H.position[0]*k,H.position[1]*k-drop*H.scale*k*breathPhase(t),H.position[2]*k);hroot.scale.setScalar(H.scale*k);hroot.add(pivot(hp,apex));hroot.updateMatrixWorld(true);
 const p=apex.getWorldPosition(new Vector3()),hit=new Raycaster(new Vector3(p.x,10,p.z),new Vector3(0,-1,0)).intersectObject(mesh)[0];
 assert.ok(hit,`t=${t}: el ápice queda sobre la cúpula`);return p.y-hit.point.y;
};
const cycle=(drop:number,k=1)=>Array.from({length:41},(_,i)=>gapAt(i/10,drop,k));   // un ciclo de 4 s, cada 0,1 s
const before=cycle(0),after=cycle(H.breathDrop),wow=cycle(H.breathDrop,1.3),max=(a:number[])=>Math.max(...a.map(Math.abs));
assert.ok(max(after)<.02,`hueco ápice–cúpula ${max(after).toFixed(4)} ≥ 0,02 a lo largo del ciclo`);
assert.ok(max(wow)<.02*1.3,`con el pulso wow (×1,3) el hueco ${max(wow).toFixed(4)} crece más que la escala`);
console.log('heart-breath-follow-smoke OK',JSON.stringify({breathDrop:H.breathDrop,maxGapBefore:+max(before).toFixed(4),maxGapAfter:+max(after).toFixed(4),maxGapWow:+max(wow).toFixed(4)}));
