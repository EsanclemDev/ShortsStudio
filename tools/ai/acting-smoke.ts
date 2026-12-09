import assert from 'node:assert/strict';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
import {cartoonRig} from '../../src/engine/characters/CartoonCharacter3D';
import {actingAt,boil,glide,holdCreep,impactKick,phaseOf,seedOf,smootherstep,backOut,type ActingKey} from '../../src/engine/animations/acting';

const keys:ActingKey<'neutral'|'surprised'|'happy'>[]=[{at:0,emotion:'neutral'},{at:1,emotion:'surprised',take:1.5},{at:2.5,emotion:'happy'}];
const fps=30;
const states=Array.from({length:4*fps},(_,f)=>actingAt(f/fps,keys));

// Determinismo: misma entrada, misma salida.
assert.deepEqual(actingAt(1.03,keys),actingAt(1.03,keys));
// Antes de la primera transición no hay actuación.
assert.equal(states[0].emotion,'neutral');assert.equal(states[0].takeScale,1);assert.equal(states[0].squint,0);
// La cara nunca cambia sin entrecerrar: en el frame del cambio squint es alto.
for(let f=1;f<states.length;f++)if(states[f].emotion!==states[f-1].emotion)assert.ok(states[f].squint>.4||states[f-1].squint>.4,`cambio seco de cara en el frame ${f}`);
// Hay anticipación (aplasta <1) y toma (estira >1) alrededor de la clave de 1 s, y vuelve a 1.
const around=states.slice(Math.round(.8*fps),Math.round(1.6*fps)).map(s=>s.takeScale);
assert.ok(Math.min(...around)<.97,'falta anticipación');assert.ok(Math.max(...around)>1.05,'falta toma');
assert.ok(Math.abs(actingAt(2.3,keys).takeScale-1)<1e-9,'no se asienta');
assert.equal(actingAt(3.9,keys).emotion,'happy');assert.ok(actingAt(3.9,keys).mix>.99);
// Sin saltos grandes de escala entre frames consecutivos (nada "salta").
for(let f=1;f<states.length;f++)assert.ok(Math.abs(states[f].takeScale-states[f-1].takeScale)<.08,`salto de escala en ${f}`);
assert.throws(()=>actingAt(0,[]));

// Boil: constante dentro de un paso, cambia entre pasos, acotado, independiente por semilla.
const a=seedOf('ojo-izq'),b=seedOf('ojo-der');
assert.equal(boil(0,a),boil(1/30,a));
let changes=0;for(let f=0;f<48;f++){const v=boil(f/24,a,2);assert.ok(Math.abs(v)<=2);if(f&&v!==boil((f-1)/24,a,2))changes++;}
assert.ok(changes>=20&&changes<=24,`boil a 12/s en 24 fps debe cambiar cada 2 frames (${changes})`);
assert.notEqual(boil(.5,a),boil(.5,b));

// Cámara: la deriva siempre crece; el glide va de 0 a 1 con extremos planos; el kick decae a 0.
assert.ok(holdCreep(10)>holdCreep(9)&&holdCreep(0)===1);
assert.ok(holdCreep(30,.0025,[{frame:10}])>holdCreep(30));
assert.equal(glide(0,0,24),0);assert.equal(glide(24,0,24),1);assert.ok(glide(1,0,24)<.01);
assert.equal(smootherstep(.5),.5);assert.ok(backOut(.7)>1);
assert.equal(impactKick(5,10),0);assert.equal(impactKick(17,10),0);assert.ok(Math.abs(impactKick(10,10,3))===3);
assert.ok(Math.abs(impactKick(15,10,3))<Math.abs(impactKick(10,10,3)));
// Anti-twinning: fases distintas y estables.
assert.equal(phaseOf('brazo-izq'),phaseOf('brazo-izq'));assert.notEqual(phaseOf('brazo-izq'),phaseOf('brazo-der'));

// Esquema: expressionKeys sólo en cartoon3d, estrictas, crecientes y acotadas.
const ok={visualStyle:'cartoon3d',expression:'neutral',expressionKeys:[{at:1,expression:'surprised',take:1.4},{at:2.5,expression:'happy'}]};
assert.ok(entityProps.character.safeParse(ok).success);
assert.ok(!entityProps.character.safeParse({expressionKeys:[{at:1,expression:'happy'}]}).success,'requiere cartoon3d');
assert.ok(!entityProps.character.safeParse({visualStyle:'cartoon3d',expressionKeys:[{at:2,expression:'happy'},{at:1,expression:'neutral'}]}).success,'orden creciente');
assert.ok(!entityProps.character.safeParse({visualStyle:'cartoon3d',expressionKeys:[{at:1,expression:'happy',foo:1}]}).success);
assert.ok(!entityProps.character.safeParse({visualStyle:'cartoon3d',expressionKeys:[]}).success);

// Rig: sin claves no hay actuación (comportamiento previo intacto); con claves la cara cambia actuada.
const rigAt=(p:object,t:number)=>cartoonRig(entityProps.character.parse(p),{t,ts:t,sceneT:t});
assert.equal(rigAt({visualStyle:'cartoon3d',expression:'neutral'},1).acting,undefined);
assert.equal(rigAt(ok,.5).mood,'neutral');assert.equal(rigAt(ok,1.5).mood,'surprised');assert.equal(rigAt(ok,3.5).mood,'happy');
let prevMood=rigAt(ok,0).mood;
for(let f=1;f<4*fps;f++){const r=rigAt(ok,f/fps);if(r.mood!==prevMood)assert.ok((r.acting?.squint??0)>.4,`cambio sin entrecerrar en ${f}`);prevMood=r.mood;}
// El sobresalto sigue mandando sobre la cara.
assert.equal(rigAt({...ok,startleAt:.5},.55).mood,'surprised');
console.log('acting-smoke OK');
