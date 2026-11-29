const {test}=require('node:test'),assert=require('node:assert/strict'),{inspect}=require('./continuity.cjs');
test('detects single frame gap despite subtitles',()=>{const v={fps:30,scenes:[{id:'a',start:0,end:1,entities:[{type:'character',end:29/30},{type:'text'}]}]};assert.equal(inspect(v)[0].code,'VISUAL_CONTINUITY_GAP');});
test('contiguous world entities do not report a gap',()=>{assert.deepEqual(inspect({fps:30,scenes:[{id:'a',start:0,end:1,entities:[{type:'character',end:.5},{type:'anatomy',start:.5}]}]}),[]);});
