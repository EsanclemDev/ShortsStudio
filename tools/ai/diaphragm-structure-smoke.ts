import assert from 'node:assert/strict';
import {Color} from 'three';
import {DIAPHRAGM,buildDiaphragmDome} from '../../src/engine/anatomy/models/Diaphragm3D';
// Diafragma legible como músculo-membrana (iteración 48): tendón central claro, fibras radiales, dos cúpulas.
const muscle='#c2555a',geo=buildDiaphragmDome(muscle),p=geo.attributes.position,col=geo.attributes.color;
assert.ok(col&&col.count===p.count,'colores por vértice');
const lum=(i:number)=>.2126*col.getX(i)+.7152*col.getY(i)+.0722*col.getZ(i);
const m=new Color(muscle),mLum=.2126*m.r+.7152*m.g+.0722*m.b;
let maxY=0,apex=-1;const rimLums:number[]=[];
for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);maxY=Math.max(maxY,y);
 if(Math.hypot(x/1.3,z/.8)<1e-6)apex=i;if(y<1e-6)rimLums.push(lum(i));
 assert.ok(Math.abs(x)<=1.3+1e-6&&Math.abs(z)<=.8+1e-6&&y>=-1e-6,'dentro de los límites de colocación');}
assert.ok(maxY<=.75+1e-6,'altura en reposo ≤ .75');
// Centro tendinoso nacarado: el ápice es el color del tendón, mucho más claro que el músculo.
const t=new Color(DIAPHRAGM.tendon);assert.ok(apex>=0);assert.ok(Math.abs(col.getX(apex)-t.r)<1e-3&&lum(apex)>mLum*2,'tendón central claro');
// Periferia muscular con fibras radiales: el borde alterna bandas claras y oscuras, nunca el tendón.
const lo=Math.min(...rimLums),hi=Math.max(...rimLums);
assert.ok(hi<mLum*1.01&&lo<hi*.75,'fibras radiales con contraste en la periferia');
// Dos cúpulas con la silla del corazón en medio; la derecha (-x) más alta que la izquierda.
const topAt=(sx:number)=>{let best=0;for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i)-sx)<.12&&Math.abs(p.getZ(i))<.12)best=Math.max(best,p.getY(i));return best;};
assert.ok(topAt(0)<topAt(-.45)&&topAt(0)<topAt(.45),'depresión central entre cúpulas');
assert.ok(topAt(-.45)>topAt(.45),'cúpula derecha más alta');
assert.deepEqual(Array.from(buildDiaphragmDome(muscle).attributes.color.array),Array.from(col.array),'determinista');
console.log('diaphragm-structure-smoke OK');
