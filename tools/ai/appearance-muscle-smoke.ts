import assert from 'node:assert/strict';
import {bodyLook,isReddish} from '../../src/engine/characters/Appearance';
const a=bodyLook({age:'adult'}),b=bodyLook({age:'adult',muscularity:1});
assert.ok(a.head<=.7,'adult head must be smaller');
assert.ok(b.def[0]===1&&b.def[1]===1&&a.def[0]===0&&b.upperArm>1&&a.upperArm===1);
assert.ok(bodyLook({upperBodyMuscularity:1}).thigh===1);
assert.ok(isReddish('#DC2626')&&!isReddish('#2f6fb5')&&!isReddish(a.shirt));
assert.equal(bodyLook({outfitColor:'#DC2626'}).shirt,'#2f6fb5');
assert.ok(isReddish('#F22')&&!isReddish('#26F')&&!isReddish('#f2'));
for(const color of ['red','crimson','darkred','firebrick','maroon','tomato','indianred',' Tomato ']){
 assert.equal(isReddish(color),true);
 assert.equal(bodyLook({shirtColor:color}).shirt,'#2f6fb5');
}
assert.equal(isReddish('blue'),false);
console.log('appearance-muscle-smoke ok');
