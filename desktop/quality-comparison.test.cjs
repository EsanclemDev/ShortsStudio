const {test}=require('node:test');const assert=require('node:assert/strict');const {decision}=require('./quality-comparison.cjs');
const base={score:72,model:'gemini',coverage:100,engineAwareness:'v1',categories:[{id:'hook',score:72}]};
test('only comparable improvements are accepted',()=>{assert.equal(decision(base,{...base,score:73}).accept,true);for(const candidate of [{...base,score:72},{...base,score:71},{...base,score:80,model:'other'},{...base,score:80,coverage:90},{...base,score:null}])assert.equal(decision(base,candidate).accept,false);});
