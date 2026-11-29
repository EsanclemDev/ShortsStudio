'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const router=require('./visual-defect-router.cjs');
const host={id:'host',type:'character',props:{visualStyle:'cartoon3d',action:'explain',position:[0,0,0],size:3},tracks:[{property:'position',keyframes:[{time:0,value:[0,0,0]},{time:3,value:[.5,0,0]}]}]};
const organ={id:'organ',type:'anatomy',props:{organ:'brain',position:[0,3,0]}};
const original={id:'s1',start:0,end:4,camera:{position:[0,2,8],lookAt:[0,1.5,0]},entities:[host,organ]};
const route={kind:'composition',issue:{problem:'El cerebro tapa la cara'},scene:'s1'};

test('a mixed candidate keeps its legitimate change and gets protected actors restored',()=>{
 const cand=structuredClone(original);
 cand.entities[0].tracks=[];cand.entities[0].props.action='idle';// illegal: actor acting erased
 cand.entities[1].props.position=[1.6,3.4,-1];// legitimate: move the occluding organ
 const restored=router.restore(original,[cand],route);
 assert.deepEqual(restored,['host']);
 assert.deepEqual(cand.entities[0],host);
 assert.deepEqual(cand.entities[1].props.position,[1.6,3.4,-1]);
 assert.doesNotThrow(()=>router.protect(original,[cand],route));
});
test('a protected actor removed by the candidate is re-added',()=>{
 const cand={...structuredClone(original),entities:[{...organ,props:{...organ.props,position:[2,3,0]}}]};
 assert.deepEqual(router.restore(original,[cand],route),['host']);
 assert.ok(cand.entities.some(e=>e.id==='host'));
 assert.doesNotThrow(()=>router.protect(original,[cand],route));
});
test('a candidate whose only change was destructive becomes identical (caller rejects it)',()=>{
 const cand=structuredClone(original);cand.entities[0].tracks=[];
 router.restore(original,[cand],route);
 assert.deepEqual(cand,original);
});
test('restore never applies to timeline rewrites, style fixes or motion targets',()=>{
 const split=[{...structuredClone(original),end:2},{...structuredClone(original),id:'s1b',start:2}];
 assert.deepEqual(router.restore(original,split,route),[]);
 assert.deepEqual(router.restore(original,[structuredClone(original)],{...route,issue:{code:'STYLE_2D'}}),[]);
 const cand=structuredClone(original);cand.entities[0].props.posture='sit';cand.entities[0].props.postureFrom='stand';
 assert.deepEqual(router.restore(original,[cand],{kind:'motion',target:'host',issue:{problem:'no está sentado'}}),[]);
 assert.equal(cand.entities[0].props.posture,'sit');
});
