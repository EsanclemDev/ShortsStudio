import assert from 'node:assert/strict';
import {normalizeScriptShape} from '../../src/engine/ai/services/ScriptGenerator';
import {ScriptSchema} from '../../src/engine/ai/schemas/ScriptSchema';
const base={title:'t',description:'d',hashtags:[],claims:[],commentKeyword:'SI',blocks:[
 {role:'explanation',narration:'Gancho inicial.',visualIntent:'v'},{role:'explanation',narration:'Medio.',visualIntent:'v'},{role:'explanation',narration:'¿Tú qué haces?',visualIntent:'v'}]};
const n=normalizeScriptShape(base) as any;
assert.equal(n.blocks[0].role,'hook');assert.equal(n.blocks[2].role,'takeaway');assert.equal(n.commentKeyword,undefined);
assert.ok(ScriptSchema.safeParse(n).success);
const kept=normalizeScriptShape({...base,blocks:[...base.blocks.slice(0,2),{role:'takeaway',narration:'Comenta SI',visualIntent:'v'}]}) as any;
assert.equal(kept.commentKeyword,'SI');
console.log('script-shape-smoke ok');
