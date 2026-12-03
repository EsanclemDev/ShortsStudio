import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {ACTION_BLEND_SECONDS,actionBlend,resolveProps} from '../../src/engine/director/timeline/PropertyResolver';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
import {handShape} from '../../src/engine/characters/RealisticHand';
import {armK,cartoonRig} from '../../src/engine/characters/CartoonCharacter3D';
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
// Piernas y tronco: walk → idle se funde sin saltos (realista y cartoon).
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
// Cartoon (piernas pendulares, legSwing): también se funde dentro de la ventana; fuera de ella, idéntico.
{const cw=cartoonRig({action:'walk'},clock);assert.ok(Math.abs(cw.legSwing)>.05);assert.equal(rig(0).legSwing,cw.legSwing,'cartoon k=0 = marcha');
 assert.ok(Math.abs(rig(.5).legSwing-cw.legSwing/2)<1e-12,'cartoon: el péndulo se cierra a medias');assert.deepEqual(rig(1),rig(undefined),'cartoon k=1 = idle');}
// Expresión: una pista expression en step funde la cara en ACTION_BLEND_SECONDS (props válidas) sin saltos.
const etrack={property:'expression',keyframes:[{time:0,value:'focused'},{time:2,value:'surprised',easing:'step'}]};
const face=(t:number)=>{const p=resolveProps({id:'p',type:'character',props:{visualStyle:'cartoon3d',action:'idle',expression:'focused'},tracks:[etrack]} as unknown as EntityConfig,t) as {expression:Mood;expressionFrom?:Mood;expressionBlend?:number};
 assert.ok(entityProps.character.safeParse(p).success,'props de expresión válidas a '+t+' s');return {p,f:faceAct({mood:p.expression,moodFrom:p.expressionFrom,moodBlend:p.expressionBlend,t:0})};};
assert.equal(face(2).p.expressionFrom,'focused');assert.equal(face(2).p.expressionBlend,0);assert.equal(face(3).p.expressionFrom,undefined);
assert.deepEqual(face(2).f,face(1).f,'k=0 es la cara anterior');assert.deepEqual(face(3).f,faceAct({mood:'surprised',t:0}),'pasado el fundido, la nueva');
const span=Math.abs(face(3).f.brow[0]-face(1).f.brow[0]);let pb=face(1).f.brow[0];
for(let t=2;t<2.4;t+=1/30){const b=face(t).f.brow[0];assert.ok(Math.abs(b-pb)<=span*.25,'la ceja sube poco a poco');pb=b;}
assert.ok(entityProps.character.safeParse({visualStyle:'cartoon2d',expressionFrom:'happy'}).success,'expressionFrom también en 2D (fundido de cara)');
// restPhase (bucle G3): el micro-movimiento de reposo vuelve a su fase de t=0 sin tocar la acción; a 0 no cambia nada.
{const clk=(t:number)=>({t,ts:t,sceneT:t}),base={action:'surprised',expression:'surprised',appearance:{realism:'realistic'}} as never;
 const r0=cartoonRig(base,clk(0)),rEnd=cartoonRig({...(base as object),restPhase:1} as never,clk(21.1)),rMid=cartoonRig({...(base as object),restPhase:.5} as never,clk(21.1)),rFree=cartoonRig(base,clk(21.1));
 assert.ok(Math.abs(rFree.bounce)>.005&&Math.abs(rFree.headRotation[2])>.01,'sin restPhase el reposo oscila');
 assert.ok(rEnd.bounce==r0.bounce&&rEnd.breath==r0.breath&&rEnd.headRotation.every((x,i)=>x==r0.headRotation[i]),"reposo en su fase de t=0");
 assert.ok(Math.abs(rMid.bounce-rFree.bounce/2)<1e-12,'mezcla continua');
 const wrist=(r:typeof r0)=>JSON.stringify(r.arms,(_,v)=>typeof v==='number'?+v.toFixed(9):v);assert.equal(wrist(rEnd),wrist(r0),'brazos en su fase de t=0 (objetivo IK, sin estirar)');
 assert.deepEqual(cartoonRig({...(base as object),restPhase:0} as never,clk(21.1)),rFree,'restPhase 0 = animación de siempre');
 const fz=faceAct({mood:'surprised',t:0}),fr=faceAct({mood:'surprised',t:21.1,rest:1});assert.ok([...fr.head,...fr.gaze,fr.open].every((x,i)=>Math.abs(x-[...fz.head,...fz.gaze,fz.open][i])<1e-12),'cara en su fase de t=0');
 assert.ok(entityProps.character.safeParse({visualStyle:'cartoon3d',restPhase:1}).success&&!entityProps.character.safeParse({visualStyle:'cartoon3d',restPhase:2}).success);}
// Gesto de gran recorrido (pista de acción en step, ventana ACTION_BLEND_SECONDS): los brazos re-temporizan el fundido
// (armK: velocidad trapezoidal, pico ≈ 1,27 × la media en vez de 1,5) y el codo gira alrededor de la línea del brazo por
// un único camino, sin cruzarla. Antes (HEAD): mano 0,15–0,19 por frame y codo hasta 0,45 (idle → point) o 0,21 (run → point).
{assert.equal(armK(0),0);assert.ok(Math.abs(armK(1)-1)<1e-12&&Math.abs(armK(.5)-.5)<1e-12,'armK: 0 → 0, ½ → ½, 1 → 1');
 let pk=0,pv=0;for(let x=0;x<=1.0001;x+=1/120){const k=armK(x*x*(3-2*x));assert.ok(k>=pk-1e-12&&k<=1+1e-12,'armK monótona');pv=Math.max(pv,(k-pk)*120);pk=k;}
 assert.ok(pv<1.3,`armK: pico de velocidad ${pv.toFixed(3)} ≥ 1,3 × la media`);
 type V=[number,number,number];const dist=(a:V,b:V)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),sw=2,fps=30;
 for(const realistic of [true,false])for(const [A,B] of [['walk','point'],['run','point'],['walk','explain'],['talk','point'],['idle','point']] as const){
  const e={id:'p',type:'character',props:{visualStyle:'cartoon3d',action:A,...(realistic&&{appearance:{realism:'realistic'}})},tracks:[{property:'action',keyframes:[{time:0,value:A},{time:sw,value:B,easing:'step'}]}]} as unknown as EntityConfig;
  const arms=(f:number)=>{const t=f/fps;return cartoonRig(resolveProps(e,t) as Parameters<typeof cartoonRig>[0],{t,ts:t,sceneT:t}).arms;};
  let hand=0,elbow=0;for(let f=sw*fps;f<=(sw+ACTION_BLEND_SECONDS)*fps+1;f++){const a=arms(f-1),b=arms(f);
   b.forEach((c,i)=>{hand=Math.max(hand,dist(a[i].hand,c.hand));elbow=Math.max(elbow,dist(a[i].elbow,c.elbow));
    assert.ok(Math.abs(dist(c.shoulder,c.elbow)-.46)<1e-6&&Math.abs(dist(c.elbow,c.hand)-.43)<1e-6,'longitudes del brazo en el fundido');});}
  const label=`${realistic?'realista':'cartoon'} ${A} → ${B}`;console.log(`  fundido ${label}: salto máx mano ${hand.toFixed(3)}, codo ${elbow.toFixed(3)}`);
  assert.ok(hand<=.17,`${label}: tirón de mano ${hand.toFixed(3)}`);assert.ok(elbow<=.16,`${label}: giro de codo ${elbow.toFixed(3)}`);}}
console.log('action-blend-smoke OK');
