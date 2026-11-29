'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {generate}=require('./construction-lab-ai.cjs'),recipes=require('./construction-recipes.cjs'),knowledge=require('./construction-knowledge.cjs');
const response=spec=>({model:'mock',data:{choices:[{finish_reason:'stop',message:{content:JSON.stringify(spec)}}]}});
test('both validated recipes exposed to autonomous context',()=>{const k=knowledge.context();assert.deepEqual(k.validatedRecipes.seated,recipes.seated());assert.deepEqual(k.validatedRecipes.nerve,recipes.nerve());});
test('lab calls composition pool and compiles response',async()=>{let calls=0;const r=await generate('postura sentada',async(role,body)=>{calls++;assert.equal(role,'composition');assert.ok(body.messages[1].content.includes('validatedRecipes'));return response(recipes.seated());});assert.equal(calls,1);assert.equal(r.parts,22);assert.equal(r.model,'mock');});
test('invalid spec triggers one corrective request',async()=>{let calls=0;const r=await generate('nervio',async(role,body)=>{if(++calls===1)return response({});assert.match(body.messages.at(-1).content,/Corrige/);return response(recipes.nerve());});assert.equal(r.attempts,2);});
test('invalid output limited to two calls',async()=>{let calls=0;await assert.rejects(generate('test',async()=>{calls++;return response({});}),/Construction Lab IA/);assert.equal(calls,2);});
test('provider error propagates without extra calls',async()=>{let calls=0;await assert.rejects(generate('test',async()=>{calls++;throw Error('HTTP 503');}),/503/);assert.equal(calls,1);});
