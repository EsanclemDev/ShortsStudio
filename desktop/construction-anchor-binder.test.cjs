'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {bind}=require('./construction-anchor-binder.cjs'),{compile}=require('./construction-compiler.cjs'),{enforce}=require('./construction-lab-auto.cjs');
const folder='../tools/manual/fixtures/lab-anchor-regression/';const plan=require(folder+'plan.json');const candidate=i=>require(folder+'candidate-'+i+'.json');
test('real candidate 1: missing anatomical midpoint is not invented',()=>assert.throws(()=>bind(candidate(1),plan),/spine-mid no declarado/));
for(const i of [2,3])test('real candidate '+i+' binds and compiles without dropping requirements',()=>{const before=JSON.stringify(candidate(i));const b=bind(candidate(i),plan);assert.equal(b.plan.required.length,plan.required.length);assert.equal(b.plan.required.at(-1).points.at(-1),'hip');assert.ok(b.changes.some(x=>x.aligned));const a=compile(enforce(b.spec,b.plan));assert.equal(a.component.parts.length,17);assert.equal(a.animations[0].tracks.length,31);assert.equal(JSON.stringify(candidate(i)),before);});
test('binder refuses invented IK targets',()=>{const s=structuredClone(candidate(2));s.constraints=s.constraints.filter(c=>c.type!=='ik2');assert.throws(()=>bind(s,plan),/Falta restricción IK/);});
test('fixed support can be bound from explicit IK target',()=>{const s=structuredClone(candidate(2));s.constraints=s.constraints.filter(c=>c.type!=='fixed');const b=bind(s,plan);assert.equal(b.spec.constraints.filter(c=>c.type==='fixed').length,2);assert.ok(compile(enforce(b.spec,b.plan)).animations.length);});
test('target change still rejected',()=>{const p=structuredClone(plan);p.required[0].target=[0,0,0];const b=bind(candidate(2),p);assert.throws(()=>enforce(b.spec,b.plan),/Objetivo obligatorio alterado/);});
