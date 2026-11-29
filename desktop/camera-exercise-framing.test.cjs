'use strict';
const test=require('node:test'),assert=require('node:assert');
const cd=require('./camera-director.cjs');
const scene=(id,props,start=0)=>({id,start,end:start+3,camera:{mode:'static',position:[5.2,2.9,6.4],lookAt:[0,1.4,0]},entities:[{id:'p',type:'character',start:0,end:3,props:{visualStyle:'cartoon3d',position:[0,0,0],size:3.4,facing:.75,...props}}]});
const dir=c=>{const d=c.position.map((x,i)=>x-c.lookAt[i]);const n=Math.hypot(...d);return d.map(x=>x/n);};
test('ejercicios: perfil para cadena posterior, 3/4 para press, altura cadera/pecho y ocupación ≥55 %',()=>{
 const raw={video:{scenes:[scene('a',{posture:'hamstringStretch'}),scene('b',{workout:{exercise:'deadlift',reps:2}},3),scene('c',{workout:{exercise:'benchPress',reps:2}},6),scene('d',{posture:'stand'},9)]}};
 const ch=cd.frameActors(raw).filter(c=>c.code==='EXERCISE_FRAMING');
 assert.deepStrictEqual(ch.map(c=>[c.scene,c.view]),[['a','side'],['b','side'],['c','three-quarter']]);
 for(const c of ch)assert.ok(c.occupancy>=.55);
 const fw=[Math.sin(.75),0,Math.cos(.75)];
 for(const s of raw.video.scenes.slice(0,2)){const u=dir(s.camera);assert.ok(Math.abs(u[0]*fw[0]+u[2]*fw[2])<.05,'perfil');assert.ok(u[1]<.2,'cámara no elevada');}
 const u=dir(raw.video.scenes[2].camera);assert.ok(u[0]*fw[0]+u[2]*fw[2]>.3);
});
test('ejercicios: respeta la franja superior de texto y los pies quedan en cuadro',()=>{
 const s=scene('a',{workout:{exercise:'overheadPress'}});s.entities.push({id:'hook',type:'text',start:0,end:3,props:{text:'Press militar sin dolor de hombro',fontSize:80}});
 const r=cd.frameExercise(s,{band:.2});assert.ok(r);const pts=cd.exercisePoints(s.entities[0],'overheadPress');assert.ok(pts.some(p=>p[1]===0));
 assert.ok(r.occ>=.55);
});
test('ejercicios: tracks que recortan en hinge se corrigen; sin cartoon3d no es ejercicio',()=>{
 const s=scene('a',{posture:'hinge'});s.camera.tracks=[{property:'position',keyframes:[{time:0,value:[1,1,1]}]}];const before=JSON.stringify(s.camera);const ch=cd.frameActors({video:{scenes:[s]}}).filter(c=>c.code==='EXERCISE_FRAMING');assert.notStrictEqual(JSON.stringify(s.camera),before);assert.strictEqual(ch.length,1);
 assert.strictEqual(cd.exerciseOf({type:'character',props:{posture:'hinge'}}),null);
});
test('ejercicios: tracks que recortan al sujeto se sustituyen por el plano de ejercicio',()=>{
 const s=scene('a',{posture:'hamstringStretch',facing:0},0);s.end=5;s.entities[0].end=5;
 s.camera={mode:'slowZoom',position:[3.74,3.73,5.72],lookAt:[0,2.58,0],tracks:[{property:'position',keyframes:[{time:0,value:[3.74,3.73,5.72]},{time:5,value:[2.97,3.42,4.56]}]},{property:'lookAt',keyframes:[{time:0,value:[0,2.58,0]},{time:5,value:[0,2.5,0]}]}]};
 assert.strictEqual(cd.exerciseCameraOk(s),false);
 const ch=cd.frameExercises({video:{scenes:[s]}});assert.strictEqual(ch.length,1);assert.ok(ch[0].occupancy>=.55&&ch[0].occupancy<=.95);
});
test('ejercicios: tracks válidos se respetan',()=>{
 const s=scene('a',{workout:{exercise:'deadlift',reps:2}});const r=cd.frameExercise(s);assert.ok(r);
 const cam=r.camera.tracks?.length?r.camera:{...r.camera,tracks:[{property:'position',keyframes:[{time:0,value:r.camera.position},{time:3,value:r.camera.position}]},{property:'lookAt',keyframes:[{time:0,value:r.camera.lookAt},{time:3,value:r.camera.lookAt}]}]};
 s.camera=JSON.parse(JSON.stringify(cam));const before=JSON.stringify(s.camera);
 assert.strictEqual(cd.exerciseCameraOk(s),true);cd.frameActors({video:{scenes:[s]}});assert.strictEqual(JSON.stringify(s.camera),before);
});
