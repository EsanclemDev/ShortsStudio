import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {ACTION_BLEND_SECONDS,actionBlend,resolveProps} from '../../src/engine/director/timeline/PropertyResolver';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
import {handShape} from '../../src/engine/characters/RealisticHand';
import {cartoonRig} from '../../src/engine/characters/CartoonCharacter3D';
import {faceAct,type Mood} from '../../src/engine/characters/RealisticFace';
import type {EntityConfig} from '../../src/engine/director/VideoTypes';

// Pista de acción con cambio en step: point → talk a 1,98 s.
const track={property:'action',keyframes:[{time:0,value:'point'},{time:1.98,value:'talk',easing:'step'}]};
const entity={id:'p',type:'character',props:{visualStyle:'cartoon3d',action:'point'},tracks:[track]} as unknown as EntityConfig;
// Antes del cambio y pasado el fundido: sin acción previa.
assert.deepEqual(actionBlend(track,1),{});
assert.deepEqual(actionBlend(track,1.98+ACTION_BLEND_SECONDS+.01),{});
// Justo en el cambio: acción nueva, progreso 0 desde la anterior; a mitad, progreso intermedio y monótono.
const at=(t:number)=>resolveProps(entity,t) as {action:string;actionFrom?:string;actionBlend?:number};
assert.equal(at(1.98).action,'talk');assert.equal(at(1.98).actionFrom,'point');assert.equal(at(1.98).actionBlend,0);
let prev=-1;for(let t=1.98;t<1.98+ACTION_BLEND_SECONDS;t+=1/30){const b=at(t).actionBlend!;assert.ok(b>=prev&&b<=1,'progreso monótono en 0..1');prev=b;}
assert.ok(Math.abs(at(1.98+ACTION_BLEND_SECONDS/2).actionBlend!-.5)<1e-9,'mitad del fundido = 0,5 (smoothstep)');
assert.equal(at(3).actionFrom,undefined);
// Repetir el mismo valor no crea fundido; las props resueltas siguen pasando el esquema estricto.
assert.deepEqual(actionBlend({keyframes:[{time:0,value:'talk'},{time:1,value:'talk'}]},1.1),{});
for(const t of [0,1.98,2.1,3])assert.ok(entityProps.character.safeParse(at(t)).success,'props válidas a '+t+' s');
// Otras entidades no reciben campos de fundido.
assert.deepEqual(Object.keys(resolveProps({...entity,type:'text'} as unknown as EntityConfig,2)).sort(),['action','visualStyle']);

// Mano: el agarre interpola sin saltos entre señalar y mano abierta.
const elbow:[number,number,number]=[.5,1.6,0],wrist:[number,number,number]=[.55,1,.05];
const tip=(k:number)=>new Vector3(...handShape(elbow,wrist,1,'open','point',k).bones[3].b);
assert.deepEqual(handShape(elbow,wrist,1,'open','point',0).bones,handShape(elbow,wrist,1,'point').bones,'k=0 es el agarre de origen');
assert.deepEqual(handShape(elbow,wrist,1,'open','point',1).bones,handShape(elbow,wrist,1,'open').bones,'k=1 es el agarre de destino');
const L=tip(1).distanceTo(tip(0));
for(let k=0;k<1;k+=.1)assert.ok(tip(k+.1).distanceTo(tip(k))<L*.35,'el dedo corazón avanza poco a poco');
// Piernas y tronco: walk → idle se funde (realista) sin saltos; el cartoon por defecto no cambia.
const clock={t:.3,ts:.3,sceneT:.3},real={realism:'realistic'} as const;
const rig=(k?:number,appearance?:typeof real)=>cartoonRig({action:'idle',actionFrom:k===undefined?undefined:'walk',actionBlend:k,appearance},clock);
const walkRig=cartoonRig({action:'walk',appearance:real},clock),idleRig=rig(undefined,real);
// La marcha realista es el ciclo de Locomotion (piernas por IK, legSwing=0): la zancada se mide entre tobillos.
const stride=(r:typeof walkRig)=>r.pose.legs[1].ankle[2]-r.pose.legs[0].ankle[2]+r.legSwing;
assert.ok(Math.abs(stride(walkRig))>.1,'a 0,3 s la zancada está abierta');
assert.deepEqual(rig(0,real).pose.legs,walkRig.pose.legs,'k=0 son las piernas de la acción anterior');
assert.equal(rig(0,real).legSwing,walkRig.legSwing);assert.equal(stride(rig(0,real)),stride(walkRig));
assert.deepEqual(rig(1,real).pose.legs,idleRig.pose.legs,'k=1 son las de la nueva');
let last=stride(walkRig);for(let k=.1;k<=1.001;k+=.1){const r=rig(k,real);assert.ok(Math.abs(stride(r)-last)<=Math.abs(stride(walkRig))*.11,'la zancada se cierra poco a poco');last=stride(r);}
assert.deepEqual(rig(.5).pose,rig(undefined).pose,'cartoon sin cambios');assert.equal(rig(.5).legSwing,0);
// Expresión: una pista expression en step funde la cara en ACTION_BLEND_SECONDS (props válidas) sin saltos.
const etrack={property:'expression',keyframes:[{time:0,value:'focused'},{time:2,value:'surprised',easing:'step'}]};
const face=(t:number)=>{const p=resolveProps({id:'p',type:'character',props:{visualStyle:'cartoon3d',action:'idle',expression:'focused'},tracks:[etrack]} as unknown as EntityConfig,t) as {expression:Mood;expressionFrom?:Mood;expressionBlend?:number};
 assert.ok(entityProps.character.safeParse(p).success,'props de expresión válidas a '+t+' s');return {p,f:faceAct({mood:p.expression,moodFrom:p.expressionFrom,moodBlend:p.expressionBlend,t:0})};};
assert.equal(face(2).p.expressionFrom,'focused');assert.equal(face(2).p.expressionBlend,0);assert.equal(face(3).p.expressionFrom,undefined);
assert.deepEqual(face(2).f,face(1).f,'k=0 es la cara anterior');assert.deepEqual(face(3).f,faceAct({mood:'surprised',t:0}),'pasado el fundido, la nueva');
const span=Math.abs(face(3).f.brow[0]-face(1).f.brow[0]);let pb=face(1).f.brow[0];
for(let t=2;t<2.4;t+=1/30){const b=face(t).f.brow[0];assert.ok(Math.abs(b-pb)<=span*.25,'la ceja sube poco a poco');pb=b;}
assert.ok(entityProps.character.safeParse({visualStyle:'cartoon2d',expressionFrom:'happy'}).success,'expressionFrom también en 2D (fundido de cara)');
console.log('action-blend-smoke OK');
