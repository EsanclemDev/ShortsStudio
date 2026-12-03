import assert from 'node:assert/strict';
import {footShadow,FOOT_SHADOW_FADE,SOLE_DROP} from '../../src/engine/characters/RealisticShoe';
// Sombra de contacto por pie: plena con la suela en el suelo, se desvanece al levantarlo y sigue al pie en XZ.
const hip:[number,number,number]=[.2,1.1,0],floor=SOLE_DROP;// suelo de un cuerpo realista de pie, en coordenadas de la pierna
const flat=footShadow(hip,[.2,.281,.02],[.2,.211,.12],0,floor);
assert.ok(flat.opacity>.95,'pie apoyado: sombra plena '+flat.opacity);
assert.ok(Math.abs(flat.x-.2)<1e-9&&Math.abs(flat.z-.12)<1e-9,'centrada bajo la zapatilla');
assert.ok(Math.abs(Math.abs(flat.yaw)-Math.PI/2)<1e-6,'eje largo a lo largo del pie');
const up=footShadow(hip,[.2,.431,.02],[.2,.361,.12],0,floor);
assert.ok(up.opacity<flat.opacity&&up.opacity>0&&up.scale>flat.scale,'pie levantado: más tenue y difusa');
assert.equal(footShadow(hip,[.2,.281+FOOT_SHADOW_FADE+.1,.02],[.2,.211+FOOT_SHADOW_FADE+.1,.12],0,floor).opacity,0,'pie alto: sin sombra');
const swung=footShadow(hip,[.2,.281,.02],[.2,.211,.12],.3,floor);
assert.ok(swung.z<flat.z-.2,'la sombra sigue al pie de la pierna balanceada (rotación x de three)');
assert.deepEqual(footShadow(hip,[.2,.281,.02],[.2,.211,.12],.3,floor),swung,'determinista');
console.log('foot-shadow-smoke OK');
