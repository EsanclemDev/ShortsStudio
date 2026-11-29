const test=require('node:test');const assert=require('node:assert/strict');const {interval,due,plateau,scheduler}=require('./live-analytics.cjs');
const now=Date.parse('2026-11-26T12:00:00Z');const ago=h=>new Date(now-h*3600000).toISOString();
test('age bands',()=>{for(const [h,m] of [[.5,5],[1,15],[3,15],[6,30],[24,60],[72,360],[168,1440]])assert.equal(interval(ago(h),now),m*60000);});
test('due and unknown',()=>{assert.equal(due({published:ago(.5),at:ago(.01)},now),false);assert.equal(due({published:ago(.5),at:ago(.1)},now),true);assert.equal(due(null,now),true);});
test('plateau requires actual samples',()=>{assert.equal(plateau({history:[{at:ago(1),views:100}]}),null);assert.equal(plateau({history:[{at:ago(2),views:100},{at:ago(1),views:102},{at:ago(0),views:104}]}).plateau,true);});
test('scheduler opt in and no duplicate',async()=>{let calls=0;const s=scheduler({sync:async()=>{calls++;},now:()=>now});assert.equal(calls,0);s.set(true);s.set(true);await new Promise(r=>setImmediate(r));s.stop();assert.equal(calls,1);assert.equal(s.status().enabled,false);});
