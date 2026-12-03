import assert from 'node:assert/strict';
import {HEAD_ORIGIN,JAW,SKULL,headRadius,realisticHeadGeometry} from '../../src/engine/characters/RealisticHead';
// G9: la cabeza realista es una sola superficie suave (sin pliegue cráneo-mandíbula a la altura de la boca) y los labios quedan apoyados en ella.
type V3=[number,number,number];
const inside=(p:V3,radius:(d:V3)=>number)=>{const v=p.map((x,i)=>x-HEAD_ORIGIN[i]) as V3,l=Math.hypot(...v);return l<radius(v.map(x=>x/l) as V3);};
const front=(y:number,radius:(d:V3)=>number)=>{let a=0,b=1;for(let i=0;i<50;i++){const m=(a+b)/2;inside([0,y,m],radius)?a=m:b=m;}return a;};
const ell=(e:{center:V3;radii:V3})=>(d:V3)=>{const q=HEAD_ORIGIN.map((o,i)=>(o-e.center[i])/e.radii[i]),dd=d.map((x,i)=>x/e.radii[i]);const A=dd.reduce((s,x)=>s+x*x,0),B=2*q.reduce((s,x,i)=>s+x*dd[i],0),C=q.reduce((s,x)=>s+x*x,0)-1;return (-B+Math.sqrt(B*B-4*A*C))/(2*A);};
const hard=(d:V3)=>Math.max(ell(SKULL)(d),ell(JAW)(d));
// Curvatura del perfil frontal entre nariz y barbilla: el pliegue de la unión dura es un pico; la unión suave no lo tiene.
const kink=(radius:(d:V3)=>number)=>{const h=.01;let worst=0;for(let y=-.40;y<=-.12;y+=h){const z=[y-h,y,y+h].map(v=>front(v,radius));worst=Math.max(worst,Math.abs(z[0]-2*z[1]+z[2])/(h*h));}return worst;};
const kSoft=kink(headRadius),kHard=kink(hard);
assert.ok(kSoft<kHard*.35,`pliegue suavizado: curvatura ${kSoft.toFixed(1)} frente a ${kHard.toFixed(1)} de la unión dura`);
// La unión suave apenas engorda la cabeza (≤ 0,03 u en el perfil).
for(let y=-.55;y<=.6;y+=.05){const d=front(y,headRadius)-front(y,hard);assert.ok(d>=-1e-6&&d<=.03,'sin abultar la cabeza: '+d.toFixed(3)+' a y='+y.toFixed(2));}
// Labios (grupo en z .505, y −.30): asoman entre 0 y 0,03 u por delante de la piel, nunca flotando ni enterrados.
const skinAtMouth=front(-.30,headRadius),lipFront=.505+.006+.026;
assert.ok(lipFront-skinAtMouth>0&&lipFront-skinAtMouth<.035,'labio apoyado en la cara: '+(lipFront-skinAtMouth).toFixed(3));
// Malla soldada: sin costura de UV ni vértices duplicados (normales continuas).
const g=realisticHeadGeometry(),p=g.attributes.position,seen=new Set<string>();
for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(5)).join();assert.ok(!seen.has(k),'vértice duplicado (costura)');seen.add(k);}
assert.ok(g.index&&g.attributes.normal,'indexada con normales');
assert.equal(realisticHeadGeometry(),g,'geometría compartida (una sola por proceso)');
console.log(`realistic-head-smoke OK (curvatura ${kSoft.toFixed(1)} vs ${kHard.toFixed(1)}, labio +${(lipFront-skinAtMouth).toFixed(3)})`);
