const test=require('node:test'),assert=require('node:assert/strict');
const {repair}=require('./production-repair.cjs');
const schemas={entityProps:{character:{properties:{opacity:{type:'number'}}},generated:{properties:{scale:{type:'number'}}}}};
const e=(type,property,value)=>({id:type,type,props:{},tracks:[{property,keyframes:[{time:0,value}]}]});
const wrap=(...entities)=>({video:{scenes:[{id:'scene',start:0,end:4,entities}]}});
test('prefix and missing values repaired',()=>{const a=e('character','props.opacity',0),b=e('generated','props.scale',0.4);repair(wrap(a,b),schemas);assert.equal(a.tracks[0].property,'opacity');assert.equal(a.props.opacity,0);assert.equal(b.tracks[0].property,'scale');assert.equal(b.props.scale,0.4);});
test('existing values preserved and repair idempotent',()=>{const a=e('character','props.opacity',0);a.props.opacity=.7;const p=wrap(a);repair(p,schemas);assert.equal(a.props.opacity,.7);assert.deepEqual(repair(p,schemas),[]);});
test('unknown and unsafe paths not normalized',()=>{const a=e('generated','props.opacity',1),b=e('character','props.constructor',1);repair(wrap(a,b),schemas);assert.equal(a.tracks[0].property,'props.opacity');assert.equal(b.tracks[0].property,'props.constructor');});
