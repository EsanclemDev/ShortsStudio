const test=require('node:test');
const assert=require('node:assert/strict');
const a=require('./engine-capabilities.cjs');
test('editorialVideo is exported and preserves short tracks',()=>{
 const v={scenes:[{entities:[{type:'character',tracks:[{property:'opacity',keyframes:[{time:0,value:1},{time:1,value:0}]}]}]}]};
 assert.deepEqual(a.editorialVideo(v),v);
});
test('editorialVideo samples dense tracks without changing the original',()=>{
 const keyframes=Array.from({length:30},(_,i)=>({time:i,value:i}));
 const v={scenes:[{camera:{tracks:[{property:'position',keyframes}]},entities:[{type:'generated',props:{component:{large:true},animation:{large:true},componentId:'asset'}}]}]};
 const old=structuredClone(v), out=a.editorialVideo(v);
 const k=out.scenes[0].camera.tracks[0].keyframes;
 assert.equal(k.length,12);assert.deepEqual(k[0],keyframes[0]);assert.deepEqual(k.at(-1),keyframes.at(-1));assert.deepEqual(v,old);
 assert.deepEqual(out.scenes[0].entities[0].props,{componentId:'asset'});
});
test('new articulated character registry remains available',()=>{
 assert.ok(a.registry().capabilities.some(x=>x.id==='articulated-character'&&x.rules.includes('selfTickle')));
 for(const name of ['registry','readRegistry','compactCatalog','compactVideo','scopeFor','optimizerContext','pack']) assert.equal(typeof a[name],'function');
});
