'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const M=require('./mechanism-subject.cjs');
const input={blocks:[{text:'El aire caliente sube desde la resistencia y el ventilador lo hace girar alrededor de la cesta.'},{text:'Las patatas pasan de pálidas a doradas.'}]};
const component={id:'x',version:1,parts:[{id:'shell-body'},{id:'shell-lid'},{id:'rotor-fan'},{id:'heater-coil'},{id:'food-pieces'}]};
const fakeService=(approve)=>({calls:0,async resolve(raw){this.calls++;const r=raw.constructionRequests[0];assert.equal(r.category,'object');assert.equal(raw.scenes[0].entities[0].props.componentId,r.id);
 if(!approve(r))throw Object.assign(Error('Construction service: recurso no aprobado '+r.id),{code:'CONSTRUCTION_NOT_APPROVED'});
 return {raw:{assets:[{component:{...component,id:'ss-'+r.id,name:r.id},animations:[]}]},resolved:[{requested:r.id,id:'ss-'+r.id,score:91}]};}});

test('subjectName extrae el objeto del título de forma genérica',()=>{
 assert.equal(M.subjectName('¿Cómo funciona una freidora de aire?'),'freidora de aire');
 assert.equal(M.subjectName('Así es como funciona el microondas por dentro'),'microondas');
 assert.equal(M.subjectName('Qué pasa dentro de una cafetera italiana'),'cafetera italiana');
});
test('partsFrom detecta piezas internas con rol mecánico en orden de aparición',()=>{
 const p=M.partsFrom(input.blocks.map(b=>b.text).join(' '));
 assert.deepEqual(p.map(x=>x.role),['heater','rotor','holder','food']);
});
test('extract sin IA añade carcasa; con IA mock usa su respuesta y descarta roles inválidos',async()=>{
 const a=await M.extract({topic:'Cómo funciona una freidora de aire',directorInput:input});
 assert.equal(a[0].name,'freidora de aire');assert.equal(a[0].parts[0].role,'shell');
 const b=await M.extract({topic:'x',directorInput:input,ask:async()=>({subjects:[{name:'Tostadora',parts:[{name:'resistencia',role:'heater'},{name:'?',role:'magic'}]}]})});
 assert.deepEqual(b[0].parts.map(p=>p.role),['shell','heater']);
 const c=await M.extract({topic:'Cómo funciona una tostadora',directorInput:input,ask:async()=>{throw Error('red')}});
 assert.equal(c[0].name,'tostadora');
});
test('requestsFor produce constructionRequests válidas para el servicio constructivo',()=>{
 const [r]=M.requestsFor([{name:'Freidora de aire',parts:[{name:'carcasa',role:'shell'},{name:'ventilador',role:'rotor'}]}]);
 assert.match(r.id,/^[a-z][a-z0-9-]{0,63}$/);assert.equal(r.category,'object');assert.equal(r.motion,false);assert.ok(r.intent.length<=2000);
 assert.match(r.intent,/shell-/);assert.match(r.intent,/rotor-/);
});
test('mechanismHint mapea ids reales por prefijo de rol',()=>{
 const h=M.mechanismHint(component);
 assert.deepEqual(h.cutaway.shell,['shell-body','shell-lid']);assert.equal(h.spin[0].partId,'rotor-fan');assert.equal(h.heat[0].partId,'heater-coil');
});
test('build integra sólo lo aprobado y no registra rechazados',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'ss-mech-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const ok=fakeService(()=>true);const r=await M.build({root,topic:'Cómo funciona una freidora de aire',directorInput:input,service:ok});
 assert.equal(ok.calls,1);assert.equal(r.subjects.length,1);const s=r.subjects[0];
 assert.equal(s.cutaway,true);assert.ok(s.parts.includes('rotor-fan'));assert.equal(s.componentId,'ss-'+r.requests[0].id);
 await fs.access(path.join(root,'assets','components',s.componentId,'1','component.json'));
 // Rechazo: 1 reintento con el error como feedback y, si vuelve a fallar, ensamblado determinista por roles.
 const no=fakeService(()=>false);const q=await M.build({root,topic:'Cómo funciona un microondas',directorInput:input,service:no});
 assert.equal(no.calls,2);assert.equal(q.rejected.length,2);assert.equal(q.subjects.length,1);assert.equal(q.subjects[0].source,'assembly');
 await assert.rejects(fs.access(path.join(root,'assets','components','ss-'+q.requests[0].id)));
 await fs.access(path.join(root,'assets','components',q.subjects[0].componentId,'1','component.json'));
 const none=await M.build({root,topic:'Cómo funciona un microondas',directorInput:input,service:fakeService(()=>false),fallback:false});assert.equal(none.subjects.length,0);
});
test('build: el reintento lleva el error del servicio y no se reintenta sin presupuesto',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'ss-mech-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const intents=[];const svc={async resolve(raw){intents.push(raw.constructionRequests[0].intent);throw Error('Construction: poses[2].angles.rotor-fan — azimut fuera de rango');}};
 await M.build({root,topic:'Cómo funciona una freidora de aire',directorInput:input,service:svc,registerAssets:false});
 assert.equal(intents.length,2);assert.doesNotMatch(intents[0],/INTENTO ANTERIOR/);assert.match(intents[1],/INTENTO ANTERIOR RECHAZADO[^]*azimut/);assert.ok(intents[1].length<=2000);
 let calls=0;const broke={async resolve(){calls++;throw Object.assign(Error('presupuesto insuficiente'),{code:'AI_BUDGET'});}};
 const r=await M.build({root,topic:'Cómo funciona una freidora de aire',directorInput:input,service:broke,registerAssets:false});
 assert.equal(calls,1);assert.equal(r.subjects[0].source,'assembly');
});
test('partsFrom deduplica sinónimos del mismo rol y limita piezas',()=>{
 const p=M.partsFrom('Las patatas y la comida: los alimentos, cada alimento, se doran. La resistencia, la cavidad, el ventilador y la cesta; otra resistencia; resistencias.');
 assert.deepEqual(p.filter(x=>x.role==='food').length,1);assert.equal(p.filter(x=>x.name.startsWith('resistencia')).length,1);
 assert.deepEqual(p.map(x=>x.role).sort(),['food','heater','holder','rotor','shell']);
 assert.ok(M.partsFrom('motor eje rotor turbina tambor helice placa quemador bobina cesta bandeja termostato sensor comida pan').length<=6);
 const [r]=M.requestsFor([{name:'x',parts:p}]);assert.match(r.intent,/mechanism.spin/);
});
test('prepare sólo actúa en mechanism3d y persiste el resultado en la carpeta',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'ss-mech-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const pid='00000000-0000-4000-8000-000000000000',dir=path.join(root,'out','desktop-'+pid+'-v1');await fs.mkdir(dir,{recursive:true});
 await fs.writeFile(path.join(dir,'director-input.json'),JSON.stringify(input));
 assert.equal(await M.prepare({root,projectId:pid,style:'cartoon3d',topic:'x',service:fakeService(()=>true)}),null);
 const svc=fakeService(()=>true);const r=await M.prepare({root,projectId:pid,style:'mechanism3d',topic:'Cómo funciona una freidora de aire',service:svc});
 assert.equal(r.subjects.length,1);const again=await M.prepare({root,projectId:pid,style:'mechanism3d',topic:'x',service:svc});
 assert.equal(svc.calls,1);assert.equal(again.subjects[0].componentId,r.subjects[0].componentId);
 for(const f of ['director-input.json','visual-request.json']){const j=JSON.parse(await fs.readFile(path.join(dir,f),'utf8'));assert.equal(j.mechanismSubjects[0].componentId,r.subjects[0].componentId);assert.equal(j.mechanismSubjects[0].cutaway,true);assert.equal(j.mechanismSubjects[0].asset,undefined);}
 assert.ok(JSON.parse(await fs.readFile(path.join(dir,'director-input.json'),'utf8')).blocks.length);
});
test('el orquestador llama a mechanism-subject sólo para mechanism3d antes del director',async()=>{
 const s=await fs.readFile(path.join(__dirname,'orchestrator.cjs'),'utf8');
 assert.match(s,/job\.config\.style!=='mechanism3d'\)return null/);
 assert.match(s,/MECHANISM_SUBJECT_MISSING[^]*accepted:false,classification:'validation'/);
 assert.ok(s.indexOf('await prepareMechanism(id)')<s.indexOf('director.generate(id,{...g,...(mechanismSubjects'));
});
