'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const MD=require('./mechanism-direction.cjs'),router=require('./visual-defect-router.cjs'),policy=require('./production-policy.cjs');

test('el estilo mechanism3d del canal sobrevive a styleFor y llega al director por visualNotes',()=>{
 assert.equal(policy.styleFor({style:'mechanism3d'}),'mechanism3d');
 assert.equal(policy.styleFor({style:'cartoon3d'}),'cartoon3d');
 // Formato exacto que construye el orquestador para director.generate y optimizeVisual.
 assert.ok(MD.isMechanism({visualNotes:'\nEstilo solicitado: mechanism3d'}));
 assert.ok(MD.isMechanism({visualNotes:'x\nEstilo obligatorio: mechanism3d'}));
 assert.ok(MD.isMechanism({style:'mechanism3d'}));
 assert.ok(!MD.isMechanism({visualNotes:'undefined\nEstilo solicitado: cartoon3d'}));
 assert.ok(!MD.isMechanism({}));
});

test('el prompt en modo mecanismo hace protagonista al objeto y no inventa capacidades',()=>{
 const g=MD.guidance([{componentId:'obj-a',name:'Objeto',parts:['carcasa','rotor'],cutaway:true}],[{id:'spin-part',description:'rotation of a part'},{id:'plain'}]);
 assert.match(g,/MODO MECANISMO/);assert.match(g,/protagonista/);assert.match(g,/secundario/);assert.match(g,/obj-a/);assert.match(g,/spin-part/);assert.doesNotMatch(g,/plain/);
 const none=MD.guidance([],[]);assert.match(none,/constructionRequests/);assert.match(none,/category:"object"/);
});

const scene=(id,entities)=>({id,start:0,end:2,entities});
const host={id:'host',type:'character',props:{action:'explain'}};
test('validador post-dirección: defecto si ningún plano contiene el objeto y no hay objeto aprobado',()=>{
 const p={video:{scenes:[scene('a',[host]),scene('b',[host])]}};
 const r=MD.enforce(p,{});assert.equal(r.ok,false);assert.equal(r.defect.code,'MECHANISM_SUBJECT_MISSING');
});
test('validador post-dirección: inserta el componente aprobado hasta la mayoría, priorizando escenas centrales',()=>{
 const p={video:{scenes:['a','b','c','d','e'].map(id=>scene(id,[structuredClone(host)]))}};
 const r=MD.enforce(p,{subjects:[{componentId:'obj-a'}]});assert.equal(r.ok,true);assert.equal(r.inserted.length,3);
 assert.ok(r.inserted.some(x=>x.startsWith('c/')));assert.equal(r.coverage.withSubject.length,3);
 assert.equal(p.video.scenes[2].entities.at(-1).props.componentId,'obj-a');
});
test('validador post-dirección: acepta constructionRequests de objeto y rechaza componentes de personaje',()=>{
 const p={constructionRequests:[{id:'obj-x',category:'object',intent:'x',motion:false},{id:'man',category:'character',intent:'y',motion:true}],video:{scenes:[scene('a',[{id:'o',type:'generated',props:{componentId:'obj-x',version:1}}]),scene('b',[{id:'m',type:'generated',props:{componentId:'man',version:1}}])]}};
 assert.equal(MD.enforce(p,{}).ok,true);assert.deepEqual(MD.coverage(p).withSubject,['a']);
});

test('generate: modo mecanismo añade la guía al sistema y reintenta con feedback si falta el objeto',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'shorts-mech-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const folder=path.join(root,'out','test');await fs.mkdir(folder,{recursive:true});
 const input={id:'test',duration:2,fps:30,width:1080,height:1920,voiceSrc:'v',captionsSrc:'c',lipsyncSrc:'l'};
 await fs.writeFile(path.join(folder,'director-input.json'),JSON.stringify(input));
 await fs.writeFile(path.join(folder,'manual-context.json'),JSON.stringify({input,schemas:{video:{},entityProps:{}},catalog:[]}));
 const p={schemaVersion:1,assets:[],video:{schemaVersion:1,id:'test',duration:2,fps:30,width:1080,height:1920,audio:{voice:{src:'v'}},subtitles:{src:'c'},lipsync:'l',scenes:[{id:'s',start:0,end:2,entities:[]}]}};
 const calls=[];await assert.rejects(require('./video-generator.cjs').generate({folder,guidance:{visualNotes:'\nEstilo solicitado: mechanism3d'},request:async(role,body)=>{calls.push(body);return {model:'mock',data:{choices:[{message:{content:JSON.stringify(p)}}]}};},assertCurrent:async()=>{},install:async()=>{}}),/objeto protagonista/);
 assert.equal(calls.length,2);assert.match(calls[0].messages[0].content,/MODO MECANISMO/);assert.match(calls[1].messages.at(-1).content,/objeto protagonista/);
});

test('router: en modo mecanismo, objeto/corte ausente se enruta a mecanismo; fuera de él no cambia',()=>{
 for(const problem of ['No se muestra el aparato en ningún momento','Falta el corte que enseña el interior del objeto','La resistencia no aparece','Solo aparece el presentador explicando, sin el objeto'])assert.equal(router.classify({problem},{mechanism:true}),'mechanism',problem);
 assert.notEqual(router.classify({problem:'No se muestra el aparato en ningún momento'}),'mechanism');
 assert.equal(router.classify({problem:'Personaje estático durante toda la escena'},{mechanism:true}),'motion');
 const video={scenes:[scene('a',[host])]},review={scenes:[{id:'a',score:50,issues:[{severity:'critical',problem:'No se muestra el objeto'}]}]};
 assert.equal(router.select(video,review,[],[],[],{mechanism:true}).kind,'mechanism');
});

test('mechanismPatch: inserta el objeto aprobado y retira flechas sin anclaje; sin objeto pide construcción',async()=>{
 const original=scene('a',[host,{id:'arrow-1',type:'arrow',props:{}}]);const route={issue:{problem:'No se muestra el corte interior del aparato'},attempts:0};
 const a=await router.mechanismPatch({id:'v',scenes:[original]},original,route,null,[],[{componentId:'obj-a'}]);
 assert.equal(a.plan.action,'mechanism-subject');assert.deepEqual(a.plan.removed,['arrow-1']);assert.ok(a.patch.scenes[0].entities.some(e=>e.props?.componentId==='obj-a'));
 let req;const service={resolve:async raw=>{req=raw.constructionRequests[0];return {raw:{scenes:raw.scenes,assets:[{component:{id:req.id}}]},resolved:[req.id]};}};
 const b=await router.mechanismPatch({id:'v',scenes:[original]},original,route,service,[],[]);
 assert.equal(req.category,'object');assert.match(req.intent,/corte/);assert.equal(b.plan.action,'construction-mechanism');
 assert.ok(!b.patch.scenes[0].entities.some(e=>e.type==='arrow'));
 await assert.rejects(router.mechanismPatch({id:'v'},scene('a',[host]),route,null,[],[]),/Construction Service/);
});

test('anclaje: flechas o partículas nuevas sólo son válidas si el objeto está en la escena',()=>{
 const before=scene('a',[host]);
 assert.deepEqual(MD.unanchored(before,scene('a',[host,{id:'f',type:'arrow',props:{}}])),['f']);
 // Un object sólo ancla si corresponde al sujeto extraído; cualquier otro object no es el protagonista.
 assert.deepEqual(MD.unanchored(before,scene('a',[host,{id:'o',type:'object',props:{type:'waterBottle'}},{id:'f',type:'particles',props:{}}]),{names:['botella de agua']}),[]);
 assert.deepEqual(MD.unanchored(before,scene('a',[host,{id:'o',type:'object',props:{type:'banana'}},{id:'f',type:'particles',props:{}}]),{names:['freidora de aire']}),['f']);
});

const fx=(id,type,props={})=>({id,type,props});
test('enforce: un object cualquiera no cuenta como protagonista; sin sujeto aprobado → MECHANISM_SUBJECT_MISSING',()=>{
 const p={video:{scenes:[scene('a',[fx('o','object',{type:'banana'})]),scene('b',[fx('air','airflow')])]}};
 const r=MD.enforce(p,{names:['freidora de aire']});assert.equal(r.ok,false);assert.equal(r.defect.code,'MECHANISM_SUBJECT_MISSING');
 assert.equal(MD.isSubject(fx('o','object',{type:'apple'}),{names:['manzana']}),true);
 // Con protagonista aprobado sólo cuenta su componentId: otro generated de objeto no lo sustituye.
 assert.equal(MD.isSubject(fx('g','generated',{componentId:'otro',version:1}),{subjects:[{componentId:'obj-a',name:'x'}],raw:{constructionRequests:[{id:'otro',category:'object'}]}}),false);
});
test('enforce: inserta el objeto en escenas con efectos y en el cierre, con mecanismo, y ancla los efectos a él',()=>{
 const mech={cutaway:{axis:'z',side:'positive',depth:.5,shell:['shell-body']},spin:[{partId:'rotor-fan',axis:'y',rps:3}]};
 const scenes=[scene('hook',[fx('o','object',{type:'banana'})]),scene('air',[fx('air','airflow',{position:[0,4,0]})]),scene('glow',[fx('g','glow',{position:[3,0,0]}),fx('arr','arrow',{from:[0,.5,0],to:[0,-6,0]})]),scene('plain',[host]),scene('steam',[fx('p','particles',{position:[0,-.3,0]})]),scene('end',[fx('t','text',{text:'¿?'})])];
 const p={video:{scenes}};const r=MD.enforce(p,{subjects:[{componentId:'obj-a',name:'freidora de aire',mechanism:mech}]});
 assert.equal(r.ok,true);for(const id of ['air','glow','steam','end'])assert.ok(r.inserted.some(x=>x.startsWith(id+'/')),id);
 const e=scenes[1].entities.find(e=>e.props.componentId==='obj-a');assert.deepEqual(e.props.mechanism,mech);assert.notEqual(e.props.mechanism,mech);
 assert.ok(Math.hypot(...scenes[1].entities[0].props.position)<=1.3+1e-6);assert.ok(Math.hypot(...scenes[2].entities[1].props.to)<=1.3+1e-6);
 assert.deepEqual(scenes[4].entities[0].props.position,[0,-.3,0]);assert.ok(r.anchored.includes('air/air'));
 assert.ok(scenes.at(-1).entities.some(e=>e.props.componentId==='obj-a'),'el cierre muestra el objeto');
 assert.ok(r.coverage.withSubject.length>=Math.ceil(scenes.length/2));
});
