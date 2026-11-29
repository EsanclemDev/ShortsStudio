'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('./mechanism-assembly.cjs'),M=require('./mechanism-subject.cjs'),MD=require('./mechanism-direction.cjs');
const parts=[{name:'cavidad',role:'shell'},{name:'ventilador',role:'rotor'},{name:'resistencia',role:'heater'},{name:'cesta',role:'holder'},{name:'patatas',role:'food'}];

test('ensamblado por roles: carcasa seccionable, rotor con aspas, resistencia toro, soporte y alimento',()=>{
 const {component:c,mechanism:m}=A.assemble({name:'freidora de aire',parts},{id:'mech-x-assembly'});
 assert.equal(c.id,'mech-x-assembly');assert.equal(c.category,'object');assert.ok(c.parts.length<=64);
 const by=r=>c.parts.filter(p=>p.id.startsWith(r+'-'));
 assert.ok(by('shell').length>=2);assert.equal(by('rotor').length,1);assert.equal(by('heater')[0].geometry.type,'tube');
 assert.equal(by('food').length,8);assert.ok(by('holder').length>=8,'cesta perforada');assert.ok(A.foodContained(c));
 assert.ok(c.parts.filter(p=>p.parentId===by('rotor')[0].id).length>=2,'aspas hijas del rotor');
 assert.deepEqual(m.cutaway.shell,by('shell').map(p=>p.id));assert.equal(m.spin[0].partId,by('rotor')[0].id);
 assert.equal(m.heat[0].partId,by('heater')[0].id);assert.equal(m.colorShift.length,8);assert.ok(new Set(by('food').map(p=>p.rotation[1])).size===8,'variación sembrada');
 // Hint del motor sobre el mismo componente: las aspas (sin prefijo de rol) no giran por su cuenta.
 assert.deepEqual(M.mechanismHint(c).spin.map(s=>s.partId),[by('rotor')[0].id]);
});
test('ensamblado genérico: silueta prismática por nombre, roles ausentes no generan piezas y es determinista',()=>{
 const a=A.assemble({name:'Microondas',parts:[{name:'plato giratorio',role:'rotor'},{name:'magnetron',role:'heater'}]});
 assert.equal(a.component.parts.find(p=>p.id.startsWith('shell-')).geometry.type,'box');
 assert.ok(!a.component.parts.some(p=>p.id.startsWith('food-')||p.id.startsWith('holder-')));
 assert.deepEqual(a,A.assemble({name:'Microondas',parts:[{name:'plato giratorio',role:'rotor'},{name:'magnetron',role:'heater'}]}));
 const only=A.assemble({name:'objeto raro',parts:[]});assert.ok(only.component.parts.length>=1);assert.equal(only.mechanism.spin,undefined);
 assert.throws(()=>A.check({...only.component,parts:[{...only.component.parts[0],geometry:{type:'box',size:[0,1,1]}}]},{}),/geometría/);
 assert.throws(()=>A.check(only.component,{spin:[{partId:'nope'}]}),/referencia/);
});
test('el objeto ensamblado es protagonista válido para enforce y lleva su mecanismo a la escena',()=>{
 const {component,mechanism}=A.assemble({name:'freidora de aire',parts},{id:'mech-y-assembly'});
 const subj={componentId:component.id,version:1,name:'freidora de aire',parts:component.parts.map(p=>p.id),cutaway:true,mechanism};
 const p={video:{scenes:[{id:'a',start:0,end:2,entities:[{id:'air',type:'airflow',props:{}}]},{id:'b',start:2,end:4,entities:[{id:'t',type:'text',props:{text:'x'}}]}]}};
 const r=MD.enforce(p,{subjects:[subj]});assert.deepEqual(r.coverage.missing,[]);
 assert.deepEqual(p.video.scenes[0].entities.at(-1).props.mechanism,mechanism);assert.deepEqual(p.video.scenes[0].entities[0].props.position,[0,0,0]);
});
test('autoencuadre: torus y piezas hijas (aspas del rotor) quedan dentro de los límites',()=>{
 const framing=require('./construction-framing.cjs');
 const {component}=A.assemble({name:'freidora de aire',parts},{id:'mech-z-assembly'});
 const b=framing.bounds({component,animations:[]});
 for(const p of component.parts.filter(p=>!p.parentId))for(let i=0;i<3;i++){assert.ok(p.position[i]>=b.min[i]&&p.position[i]<=b.max[i]);}
 const blade=component.parts.find(p=>p.parentId),hub=component.parts.find(p=>p.id===blade.parentId);
 assert.ok(b.max[0]>=hub.position[0]+.5&&b.min[0]<=hub.position[0]-.5,'las aspas de 1.0 caben en x');
 const f=framing.frame({component,animations:[]});assert.ok(f.camera.position.every(Number.isFinite));
 assert.throws(()=>framing.bounds({component:{parts:[{id:'a',parentId:'nope',geometry:{type:'sphere',radius:1}}]},animations:[]}),/jerarquía/);
});

test('carcasa de electrodoméstico: chaflanes, tapa, asa, patas y panel que se corta con la carcasa; alimento contenido',()=>{
 const {component:c,mechanism:m}=A.assemble({name:'freidora de aire',parts:[...parts,{name:'panel',role:'control'}]});
 const ids=c.parts.map(p=>p.id);for(const w of ['chaflan','tapa','asa','pata'])assert.ok(ids.some(i=>i.startsWith('shell-')&&i.includes(w)),w);
 assert.ok(c.parts.filter(p=>p.id.startsWith('control-')).length>=3);for(const i of ids.filter(i=>i.startsWith('control-')))assert.ok(m.cutaway.shell.includes(i));
 assert.ok(c.parts.filter(p=>p.parentId).length>=5,'ventilador con aspas');
 const bad=structuredClone(c);bad.parts.find(p=>p.id.startsWith('food-')).position=[2,0,0];assert.throws(()=>A.check(bad,{}),/alimento/);
});
