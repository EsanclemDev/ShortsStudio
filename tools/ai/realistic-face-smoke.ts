import assert from 'node:assert/strict';
import {accentAt,blinkAt,faceAct} from '../../src/engine/characters/RealisticFace';
// Actuación facial del personaje realista: determinista, parpadeo irregular, expresiones distintas, mirada dirigida y acotada.
const a=faceAct({mood:'happy',t:3.3,talking:true}),b=faceAct({mood:'happy',t:3.3,talking:true});assert.deepEqual(a,b,'determinista');
const closes:number[]=[];for(let f=1;f<30*20;f++){const t=f/30;if(blinkAt(t)<.5&&blinkAt(t-1/30)>=.5)closes.push(t);}
assert.ok(closes.length>=4&&closes.length<=9,'4-9 parpadeos en 20 s: '+closes.length);
const gaps=closes.slice(1).map((t,i)=>t-closes[i]);assert.ok(Math.max(...gaps)-Math.min(...gaps)>.3,'intervalos irregulares');
const at=(mood:any)=>faceAct({mood,t:1.5});
assert.ok(at('surprised').open>at('neutral').open&&at('neutral').open>at('focused').open,'apertura: sorpresa > neutro > concentrado');
assert.ok(at('surprised').brow[0]>.5&&at('focused').brow[0]<0,'cejas arriba al sorprenderse, abajo al concentrarse');
const c=at('confused');assert.ok(c.brow[1]-c.brow[0]>.5,'confusión asimétrica');
assert.ok(at('happy').smile>.5&&at('happy').lower>0,'sonrisa con párpado inferior');
assert.ok(faceAct({mood:'neutral',t:1.5,asleep:true}).open<=.08,'dormido: ojos cerrados');
for(let f=0;f<600;f++){const g=faceAct({mood:'neutral',t:f/30,gazeBias:[.8,.1]}).gaze;assert.ok(g[0]>0&&Math.abs(g[0])<=.02&&Math.abs(g[1])<=.012,'mirada sesgada y acotada');}
let talk=0,quiet=0;for(let f=0;f<300;f++){talk+=accentAt(f/30);quiet+=faceAct({mood:'neutral',t:f/30}).brow[0];}assert.ok(talk>10&&quiet===0,'acentos sólo al hablar');
console.log('realistic-face-smoke OK');
