import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {gripFor,handShape,HAND_TO_FOREARM} from '../../src/engine/characters/RealisticHand';
type V3=[number,number,number];
const elbow:V3=[.5,1.6,0],wrist:V3=[.55,1.0,.05];
const L=new Vector3(...wrist).distanceTo(new Vector3(...elbow));
for(const sign of [-1,1]){
 const h=handShape(elbow,wrist,sign);
 // palma + 4 dedos × 2 falanges + pulgar × 2
 assert.equal(h.bones.length,10);
 // todo el volumen cerca de la muñeca: nada más lejos que la mano entera
 for(const b of h.bones)for(const p of [b.a,b.b])assert.ok(new Vector3(...p).distanceTo(new Vector3(...wrist))<=L*HAND_TO_FOREARM*1.01,'dedo dentro del alcance de la mano');
 // los dedos siguen el antebrazo (más allá de la muñeca)
 const dir=new Vector3(...wrist).sub(new Vector3(...elbow)).normalize();
 const tip=new Vector3(...h.bones[3].b).sub(new Vector3(...wrist));
 assert.ok(tip.dot(dir)>.6*L*HAND_TO_FOREARM,'dedo corazón hacia delante del antebrazo');
 // pulgar en el lado medial (hacia el centro del cuerpo) con el brazo colgando
 const down=handShape([sign*.5,1.6,0],[sign*.5,1.0,0],sign);
 assert.ok(down.bones[9].b[0]*sign<sign*sign*.5,'pulgar hacia la línea media');
 // falanges finitas y con grosor
 for(const b of h.bones){assert.ok(b.r>0);assert.ok([...b.a,...b.b].every(Number.isFinite));}
}
// determinista
assert.deepEqual(handShape(elbow,wrist,1).bones,handShape(elbow,wrist,1).bones);
// agarres por acción
const reach=(g:Parameters<typeof handShape>[3],i:number)=>{const h=handShape(elbow,wrist,1,g);return new Vector3(...h.bones[i].b).sub(new Vector3(...wrist)).dot(new Vector3(...wrist).sub(new Vector3(...elbow)).normalize());};
assert.ok(reach('fist',3)<reach('relaxed',3)*.6,'puño: el dedo corazón se recoge');
assert.ok(reach('open',3)>reach('relaxed',3),'mano abierta: dedos más extendidos');
assert.ok(reach('point',1)>reach('relaxed',1)&&reach('point',3)<reach('relaxed',3)*.6,'señalar: índice extendido, resto en puño');
for(const g of ['relaxed','open','fist','point'] as const){const h=handShape(elbow,wrist,-1,g);assert.equal(h.bones.length,10);for(const b of h.bones)for(const p of [b.a,b.b])assert.ok(new Vector3(...p).distanceTo(new Vector3(...wrist))<=L*HAND_TO_FOREARM*1.01,g+': dentro del alcance');}
assert.equal(gripFor('point',true),'point');assert.equal(gripFor('point',false),'relaxed');
assert.equal(gripFor('run',false),'fist');assert.equal(gripFor('explain',true),'open');assert.equal(gripFor('idle',true),'relaxed');
console.log('realistic-hand-smoke OK');
