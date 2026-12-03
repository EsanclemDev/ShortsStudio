import assert from 'node:assert/strict';
import {bodyLook,isReddish} from '../../src/engine/characters/Appearance';
import {muscleSwell} from '../../src/engine/anatomy/MuscleRig';
import {muscleMatrix} from '../../src/engine/anatomy/RigMuscle3D';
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
// swell (pump): rises from 0, holds at spec.swell, is 0 outside the interval and widens the belly without lengthening it
{
 const spec={swell:.4,start:0,end:4};
 assert.equal(muscleSwell(spec,0),0);assert.equal(muscleSwell(spec,2),.4);assert.equal(muscleSwell(spec,5),0);assert.equal(muscleSwell({start:0,end:4},2),0);
 assert.ok(muscleSwell(spec,.5)>0&&muscleSwell(spec,.5)<.4);
 const f={origin:[0,0,0],insertion:[0,1,0],normal:[0,0,1],width:.2,thickness:.2,ratio:0,belly:.5,tendon:.1} as any;
 const a=muscleMatrix(f).elements,b=muscleMatrix(f,[0,0,0],0,.4).elements;
 assert.ok(Math.abs(Math.hypot(b[0],b[1],b[2])/Math.hypot(a[0],a[1],a[2])-1.4)<1e-9);assert.ok(Math.abs(Math.hypot(b[4],b[5],b[6])-Math.hypot(a[4],a[5],a[6]))<1e-9);
 console.log('muscle swell ok');}
