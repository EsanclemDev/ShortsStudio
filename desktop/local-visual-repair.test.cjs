'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {propose,sanitize}=require('./local-visual-repair.cjs');

const scene=(id,start,end,transition,extra={})=>({id,start,end,...(transition?{transition}:{}),entities:[{id:`${id}-e`,type:'character',start:0,end:end-start}],...extra});
const video=()=>({id:'v-test',scenes:[
  scene('s1',0,3,{type:'fade',duration:.4}),
  scene('s2',3,6,{type:'slide',direction:'left',duration:.5}),
  scene('s3',6,9,{type:'wipe',duration:.3}),
  scene('s4',9,12),
  scene('s5',12,15,{type:'cut'}),
]});

test('propose converts fade and wipe into explicit cut only',()=>{
  const r=propose(video());
  assert.deepEqual(r.patch.scenes.map(s=>[s.id,s.transition]),[['s1',{type:'cut'}],['s3',{type:'cut'}]]);
  assert.deepEqual(r.changes,[{scene:'s1',code:'VISIBLE_TRANSITION',before:'fade',after:'cut'},{scene:'s3',code:'VISIBLE_TRANSITION',before:'wipe',after:'cut'}]);
  assert.equal(r.patch.schemaVersion,1);assert.equal(r.patch.videoId,'v-test');assert.deepEqual(r.patch.assets,[]);
});

test('propose patch preserves scene id, times and content',()=>{
  const v=video();const r=propose(v);
  for(const p of r.patch.scenes){const o=v.scenes.find(s=>s.id===p.id);
    assert.equal(p.start,o.start);assert.equal(p.end,o.end);assert.deepEqual(p.entities,o.entities);}
});

test('propose does not mutate the source video',()=>{
  const v=video();const before=structuredClone(v);const r=propose(v);
  assert.deepEqual(v,before);
  r.patch.scenes[0].entities[0].id='changed';
  assert.equal(v.scenes[0].entities[0].id,'s1-e');
});

test('propose returns null when there is no fade or wipe',()=>{
  assert.equal(propose({id:'v',scenes:[scene('a',0,2,{type:'slide'}),scene('b',2,4),scene('c',4,6,{type:'cut'})]}),null);
  assert.equal(propose({id:'v',scenes:[]}),null);
  assert.equal(propose({id:'v'}),null);
  assert.equal(propose(undefined),null);
});

test('sanitize mutates in place, returns the same array and leaves other transitions',()=>{
  const v=video();const out=sanitize(v.scenes);
  assert.equal(out,v.scenes);
  assert.deepEqual(v.scenes.map(s=>s.transition?.type??null),['cut','slide','cut',null,'cut']);
  assert.deepEqual(v.scenes[1].transition,{type:'slide',direction:'left',duration:.5});
  assert.equal(v.scenes[3].transition,undefined);
  assert.deepEqual(v.scenes.map(s=>[s.id,s.start,s.end]),[['s1',0,3],['s2',3,6],['s3',6,9],['s4',9,12],['s5',12,15]]);
});

test('sanitize tolerates missing input',()=>{
  assert.equal(sanitize(undefined),undefined);
  assert.deepEqual(sanitize([]),[]);
});
