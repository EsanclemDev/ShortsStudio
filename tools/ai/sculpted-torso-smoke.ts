import assert from 'node:assert/strict';
import {TORSO_BASE,TORSO_PROFILE,torsoPoints} from '../../src/engine/characters/SculptedTorso';
// perfil de abajo arriba (normales hacia fuera en LatheGeometry) y cerrado en el cuello
for(let i=1;i<TORSO_PROFILE.length;i++)assert.ok(TORSO_PROFILE[i][1]>TORSO_PROFILE[i-1][1],'alturas crecientes');
assert.equal(TORSO_PROFILE.at(-1)![0],0,'cerrado arriba');
const r=(y:number)=>TORSO_PROFILE.reduce((b,p)=>Math.abs(p[1]-y)<Math.abs(b[1]-y)?p:b)[0];
// forma en V: hombros más anchos que la cintura, cintura no más ancha que la cadera + 5 %
assert.ok(r(.78)>r(.22)*1.3,'hombros anchos frente a la cintura');
assert.ok(r(.22)<=r(0)*1.05);
// del tronco a la pelvis (1,08–1,38) y al cuello (2,06): sin huecos
assert.ok(TORSO_BASE<1.38&&TORSO_BASE+TORSO_PROFILE.at(-1)![1]>2.06);
// trapecio: del hombro (.86) al cuello el perfil sube estrechándose (pendiente, no meseta horizontal)
const top=TORSO_PROFILE.filter(p=>p[1]>=.86&&p[0]>0);
for(let i=1;i<top.length;i++)assert.ok(top[i][0]<top[i-1][0],'trapecio se estrecha hacia el cuello');
const rise=(top.at(-1)![1]-top[0][1])/(top[0][0]-top.at(-1)![0]);
assert.ok(rise>.2&&rise<.6,`pendiente del trapecio plausible (${rise.toFixed(2)})`);
// misma referencia por anchura: la geometría no se reconstruye cada frame
assert.equal(torsoPoints(.5),torsoPoints(.5));
assert.equal(torsoPoints(.5)[6].x,.5*TORSO_PROFILE[6][0]);
console.log('sculpted-torso-smoke OK');
