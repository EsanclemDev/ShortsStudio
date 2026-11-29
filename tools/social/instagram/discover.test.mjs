import {test} from 'node:test';import assert from 'node:assert/strict';import {probe} from './discover.mjs';
test('permission error',async()=>assert.equal((await probe('test','1/insights',async()=>({ok:false,status:400,json:async()=>({error:{code:200}})}))).status,'permission'));
test('preserves structured values',async()=>assert.deepEqual((await probe('test','1/insights',async()=>({ok:true,json:async()=>({data:[{values:[{value:[1,2]}]}]})}))).data,[{values:[{value:[1,2]}]}]));
