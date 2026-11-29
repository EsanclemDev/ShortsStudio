'use strict';
// Recursos estáticos (motion:false) y ángulos acumulados: el objeto no exige animación propia y el azimut es periódico.
const test=require('node:test'),assert=require('node:assert/strict');
const {resolve}=require('./construction-angles.cjs'),{compile}=require('./construction-compiler.cjs'),knowledge=require('./construction-knowledge.cjs');
const {optionalMotion}=require('./construction-lab-auto.cjs');
const leg=()=>structuredClone(knowledge.context().angleRig.example);
const first=s=>s.rig.links[0].to;

test('azimut acumulado (720°, -540°) se normaliza a la misma dirección en vez de rechazarse',()=>{
 const a=leg(),b=leg(),k=first(a);
 b.poses[1].angles[k]=[(a.poses[1].angles[k]?.[0]??a.rig.links[0].angles[0])+720,a.poses[1].angles[k]?.[1]??a.rig.links[0].angles[1]];
 b.rig.links[0].angles=[a.rig.links[0].angles[0]-720,a.rig.links[0].angles[1]];
 const ra=resolve(a),rb=resolve(b);
 for(const [i,p] of ra.poses.entries())for(const [n,v] of Object.entries(p.points))v.forEach((x,j)=>assert.ok(Math.abs(x-rb.poses[i].points[n][j])<1e-6,n));
 assert.equal(b.rig.links[0].angles[0],a.rig.links[0].angles[0]-720,'no muta la receta de entrada');
 const bad=leg();bad.poses[1].angles[k]=[0,120];assert.throws(()=>compile(bad),/elevación fuera de rango ±90/);
});
test('motion:false descarta poses opcionales que no compilan; motion:true conserva el error',()=>{
 const s=leg();for(const p of s.poses)delete p.angles;// poses idénticas = sin movimiento
 assert.throws(()=>compile(s),/sin movimiento/);
 const warnings=[];const out=optionalMotion(s,false,warnings);
 assert.equal(out.poses,undefined);assert.equal(compile(out).animations.length,0);assert.match(warnings[0].message,/motion:false/);
 assert.ok(s.poses,'no muta la entrada');
 assert.equal(optionalMotion(s,true),s);
 const ok=leg();assert.equal(optionalMotion(ok,false),ok,'poses válidas se mantienen');
});
