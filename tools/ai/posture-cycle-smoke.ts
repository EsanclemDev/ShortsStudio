import assert from 'node:assert/strict';
import {cartoonRig,characterClock} from '../../src/engine/characters/CartoonCharacter3D';
/** postureCycle: repeticiones de pie ↔ sentadilla. Empieza en «from», llega a «to» a mitad de periodo y nunca salta entre fotogramas. */
const fps=30,period=2,props={action:'talk' as const,postureCycle:{from:'stand' as const,to:'squat' as const,period}};
const hip=(f:number)=>{const r=cartoonRig(props,characterClock(f,fps,0,{}));return r.pose.legs[0].hip[1];};
const stand=hip(0),deep=hip(period*fps/2),back=hip(period*fps);
assert.ok(deep<stand-0.05,`a mitad de periodo debe estar agachado (${stand}→${deep})`);
assert.ok(Math.abs(back-stand)<0.02,'al acabar el periodo vuelve a estar de pie');
for(let f=1;f<period*fps*2;f++)assert.ok(Math.abs(hip(f)-hip(f-1))<0.08,`salto en el frame ${f}`);
console.log('posture-cycle-smoke OK');
