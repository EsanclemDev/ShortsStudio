'use strict';
// La ocupación que calcula el autoencuadre de ejercicios debe coincidir con la ocupación real del personaje
// (bounds del rig proyectados con la cámara final, FOV vertical 40°). Medida de referencia en render: sentadilla
// size 3.1 → 48 % del alto del cuadro (frame 270, benchmark de anatomía), frente al 54 % que predice el modelo.
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('./camera-director.cjs');
const TAN=Math.tan(Math.PI/9),ASPECT=1080/1920;
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function heightFrac(pos,look,pts){const f=unit(sub(look,pos)),r=unit(cross(f,[0,1,0])),u=cross(r,f);const ys=pts.map(p=>{const v=sub(p,pos);return dot(v,u)/(dot(v,f)*TAN);});return (Math.max(...ys)-Math.min(...ys))/2;}
for(const exercise of ['squat','deadlift','hinge','calfStretch'])for(const size of [2.4,3.1,4]){
 test(`ocupación real ≈ calculada: ${exercise} size ${size}`,()=>{
  const e={id:'h',type:'character',props:{visualStyle:'cartoon3d',position:[0,0,0],size,workout:{exercise}}};
  const r=C.frameExercise({id:'s',start:0,end:5,entities:[e]});assert.ok(r,'sin encuadre');
  const k0=r.camera.tracks.find(t=>t.property==='position').keyframes[0].value,l0=(r.camera.tracks.find(t=>t.property==='lookAt')?.keyframes[0].value)??r.camera.lookAt;
  const real=heightFrac(k0,l0,C.world(e,[],undefined)),model=heightFrac(k0,l0,C.exercisePoints(e,C.exerciseOf(e)));
  assert.ok(real>=.3,`personaje demasiado pequeño en cuadro: ${real.toFixed(2)}`);
  assert.ok(Math.abs(real-model)/model<.35,`modelo ${model.toFixed(2)} vs real ${real.toFixed(2)}`);
 });
}
