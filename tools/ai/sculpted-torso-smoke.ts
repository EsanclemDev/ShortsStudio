import assert from 'node:assert/strict';
import {TORSO_BASE,TORSO_PROFILE,torsoPoints,deltoidCap,UPPER_ARM_RADII} from '../../src/engine/characters/SculptedTorso';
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
// deltoides: casquete corto que fluye en el brazo (no hombrera): apenas más ancho que el brazo y estrechándose hacia el codo
const sh:[number,number,number]=[.5,1.9,0],el:[number,number,number]=[.6,1.35,.05],sc=.9,d=deltoidCap(sh,el,sc);
assert.ok(d.ra>UPPER_ARM_RADII[0]*sc&&d.ra<=UPPER_ARM_RADII[0]*sc*1.08,'deltoides ≤ 8 % más ancho que el brazo en el hombro');
assert.ok(d.rb<d.ra,'se estrecha hacia el codo');
const armAt=(t:number)=>(UPPER_ARM_RADII[0]+(UPPER_ARM_RADII[1]-UPPER_ARM_RADII[0])*t)*sc,len=Math.hypot(...el.map((v,i)=>v-sh[i]));
const reach=Math.hypot(...d.b.map((v,i)=>v-sh[i]))/len;
assert.ok(reach>.3&&reach<.6&&d.rb<armAt(reach)&&d.rb>armAt(reach)*.95,'termina a media altura justo dentro del brazo (sin anillo)');
assert.ok(d.a[1]>=sh[1],'nace en lo alto del hombro');
console.log('sculpted-torso-smoke OK');
