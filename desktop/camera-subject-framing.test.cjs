'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const spatial=require('./spatial.cjs'),camera=require('./camera-director.cjs');
const aspect=1080/1920,tan=Math.tan(Math.PI/9);
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),unit=a=>a.map(x=>x/Math.hypot(...a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function project(q,position,lookAt){const f=unit(sub(lookAt,position)),r=unit(cross(f,[0,1,0])),u=cross(r,f),w=sub(q,position),z=dot(w,f);return [dot(w,r)/(z*tan*aspect),dot(w,u)/(z*tan),z];}
const lerp=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k);
function cameraAt(c,t){const key=k=>{const tr=c.tracks?.find(x=>x.property===k);if(!tr)return c[k];const [a,b]=tr.keyframes;const p=Math.max(0,Math.min(1,(t-a.time)/(b.time-a.time))),s=p*p*(3-2*p);return lerp(a.value,b.value,s);};return {position:key('position'),lookAt:key('lookAt')};}
// Reduced fixture: an articulated presenter at the origin and a low, close camera (the AI assumed a 1.7 m human).
const actor=(props={},extra={})=>({id:'actor',type:'character',start:0,end:6,props:{visualStyle:'cartoon3d',action:'flex',size:3,position:[0,0,0],opacity:1,...props},...extra});
const scene=(cam,entities=[actor()])=>({id:'s',start:0,end:6,environment:'gym',camera:cam,transition:{type:'cut'},entities});
const video=s=>({id:'v',width:1080,height:1920,fps:30,duration:6,scenes:[s]});
const closeLow={mode:'static',position:[0,.8,3.2],lookAt:[0,.6,0]};

test('actor bounds scale with size, posture and arm reach',()=>{
 const stand=spatial.actorShape({visualStyle:'cartoon3d'},3.4),top=Math.max(...stand.head.map(p=>p[1]));
 assert.ok(top>3.35&&top<3.5,'cabeza a ≈ size·0.99');
 const half=spatial.actorShape({visualStyle:'cartoon3d'},1.7);assert.ok(Math.abs(Math.max(...half.head.map(p=>p[1]))-top/2)<1e-9);
 const sit=spatial.actorShape({visualStyle:'cartoon3d',posture:'sit'},3.4),sitTop=Math.max(...sit.head.map(p=>p[1]));assert.ok(sitTop<top-.3,'sentado baja la cabeza');
 const sitting=spatial.actorShape({visualStyle:'cartoon3d',posture:'sit',postureFrom:'stand'},3.4);assert.equal(Math.max(...sitting.head.map(p=>p[1])),top,'la transición usa la unión de posturas');
 const squat=spatial.actorShape({visualStyle:'cartoon3d',posture:'squat'},3.4);assert.ok(Math.max(...squat.head.map(p=>p[2]))>Math.max(...stand.head.map(p=>p[2]))+.4,'la sentadilla inclina el tronco');
 const point=spatial.actorShape({visualStyle:'cartoon3d',action:'point'},3.4);assert.ok(Math.max(...point.body.map(p=>p[0]))>Math.max(...stand.body.map(p=>p[0]))+.3);
 const flat=spatial.actorShape({},3);assert.ok(Math.abs(Math.max(...flat.head.map(p=>p[1]))-(.94*3-.45))<1e-9,'2D: figura dibujada, no el plano');
});

test('actor world bounds follow facing and position tracks',()=>{
 const moving=actor({},{tracks:[{property:'position',keyframes:[{time:0,value:[-1,0,0]},{time:4,value:[2,0,0]}]}]});
 const pts=camera.world(moving,[],[]),xs=pts.map(p=>p[0]);assert.ok(Math.min(...xs)<-1.5&&Math.max(...xs)>2.5);
 const turned=camera.world(actor({facing:Math.PI/2}),[],[]),still=camera.world(actor(),[],[]);
 const span=(p,i)=>Math.max(...p.map(x=>x[i]))-Math.min(...p.map(x=>x[i]));assert.ok(span(turned,2)>span(still,2)+.3,'girado intercambia ancho y fondo');
});

test('detector: close low camera crops the head (critical) and is gated through inspect',()=>{
 const s=scene(closeLow),found=spatial.actorFraming(s,aspect);
 assert.equal(found.length,1);assert.equal(found[0].code,'SPATIAL_SUBJECT_CROP');assert.equal(found[0].severity,'critical');assert.ok(found[0].metrics.headTop>1.5);
 const r=spatial.inspect(video(s));assert.equal(r.critical,1);assert.ok(r.issues.some(i=>i.code==='SPATIAL_SUBJECT_CROP'&&i.scene==='s'));
});

test('detector samples camera tracks: a push-in that ends cropping the head is caught',()=>{
 const s=scene({position:[0,1.7,9],lookAt:[0,1.4,0],tracks:[{property:'position',keyframes:[{time:0,value:[0,1.7,9]},{time:5,value:[0,1.2,2.6],easing:'easeInOut'}]}]});
 assert.equal(spatial.actorFraming(s,aspect).filter(f=>f.severity==='critical').length,1);
});

test('detector avoids false positives: organ shots, interior journeys and well framed actors',()=>{
 // Camera aimed at an organ placed on the actor: the partial actor is intentional.
 const organ={id:'organ',type:'anatomy',props:{type:'heart',position:[0,1.9,.2],scale:.5}};
 assert.equal(spatial.actorFraming(scene({position:[0,2,2.2],lookAt:[0,1.9,.2]},[actor(),organ]),aspect).length,0);
 // Camera aimed at a separate structure: the actor is not the subject.
 const side={id:'model',type:'generated',props:{componentId:'x',version:1,position:[3,1,0]}};
 assert.equal(spatial.actorFraming(scene({position:[3,1.2,3],lookAt:[3,1,0]},[actor(),side]),aspect).length,0);
 // Anatomical journeys own their camera.
 assert.equal(spatial.actorFraming({...scene(closeLow),anatomicalJourney:{steps:[]}},aspect).length,0);
 // A properly framed full body is clean.
 const ok=scene({position:[0,1.6,8.5],lookAt:[0,1.45,0]});assert.deepEqual(spatial.actorFraming(ok,aspect),[]);
 assert.equal(spatial.inspect(video(ok)).critical,0);
});

test('detector: lone tiny actor is advisory (warning), never a gate defect',()=>{
 const r=spatial.inspect(video(scene({position:[0,1.5,30],lookAt:[0,1.5,0]})));
 assert.equal(r.critical,0);assert.ok(r.warnings.some(w=>w.code==='SPATIAL_SUBJECT_SMALL'));
});

test('safe dynamic fit keeps every bound inside the safe frame at every instant',()=>{
 for(const [props,angle] of [[{},'front'],[{posture:'sit',postureFrom:'stand'},'three-quarter'],[{posture:'squat',action:'point'},'side'],[{action:'celebrate'},'high']]){
  const e=actor(props),pts=camera.world(e,[],[]);
  for(const motion of ['pushIn','pullOut']){const c=camera.fit(pts,aspect,angle,'medium',{motion,duration:6});
   assert.equal(c.tracks.length,2);assert.deepEqual(c.position,c.tracks[0].keyframes[0].value);
   for(let i=0;i<=30;i++){const t=6*i/30,{position,lookAt}=cameraAt(c,t);
    for(const q of pts){const [x,y,z]=project(q,position,lookAt);assert.ok(z>.2);assert.ok(y<=1-2*camera.SAFE.top+1e-6&&y>=-1+2*camera.SAFE.bottom-1e-6,'vertical '+y+' '+motion+' '+angle);assert.ok(x<=1-2*camera.SAFE.right+1e-6&&x>=-1+2*camera.SAFE.left-1e-6,'horizontal '+x);}}
   const s=scene(c,[e]);assert.equal(spatial.actorFraming(s,aspect).filter(f=>f.severity!=='medium').length,0);}
 }
 const odd=camera.fit(camera.world(actor(),[],[]),aspect,'front','medium',{motion:'pushIn',duration:5.566666666666666});
 assert.ok(odd.tracks.every(t=>t.keyframes.at(-1).time<=5.566666666666666),'el último keyframe nunca excede la escena (VideoValidator)');
 const a=camera.fit(camera.world(actor(),[],[]),aspect,'front','medium',{motion:'pushIn',duration:6});
 assert.ok(Math.hypot(...sub(a.tracks[0].keyframes[1].value,a.lookAt))<Math.hypot(...sub(a.position,a.lookAt)),'push-in acerca la cámara');
});

test('default fit stays static and unchanged without options',()=>{
 const pts=camera.world(actor(),[],[]),c=camera.fit(pts,aspect,'front','wide');
 assert.equal(c.mode,'static');assert.equal(c.tracks,undefined);
 assert.deepEqual(c.lookAt,pts.reduce((n,p)=>n,[0,1,2].map(i=>(Math.min(...pts.map(p=>p[i]))+Math.max(...pts.map(p=>p[i])))/2)));
});

test('initial framing repairs only failing actor scenes and keeps the AI angle',()=>{
 const bad=scene(closeLow),good={...scene({position:[0,1.6,8.5],lookAt:[0,1.45,0]}),id:'g'},mirrored={...scene({position:[-1.4,.9,2.4],lookAt:[0,.8,0]}),id:'m'};
 const raw={video:{scenes:[bad,good,mirrored]}},goodBefore=structuredClone(good.camera);
 const changes=camera.frameActors(raw,{aspect});
 assert.deepEqual(changes.filter(c=>!c.warning).map(c=>c.scene).sort(),['m','s']);
 assert.deepEqual(raw.video.scenes[1].camera,goodBefore,'una escena correcta no se toca');
 const fixed=raw.video.scenes[0].camera;assert.equal(fixed.tracks.length,2,'añade dinámica');
 assert.deepEqual(spatial.actorFraming(raw.video.scenes[0],aspect).filter(f=>f.severity!=='medium'),[]);
 const m=raw.video.scenes[2].camera;assert.ok(m.position[0]<m.lookAt[0],'conserva el lado elegido por la IA');
 // apply() only frames actors on request, keeping its historical behaviour by default.
 const legacy={video:{scenes:[scene(closeLow)]}};camera.apply(legacy);assert.deepEqual(legacy.video.scenes[0].camera,closeLow);
 const opted={video:{scenes:[scene(closeLow)]}};camera.apply(opted,{actors:true});assert.notDeepEqual(opted.video.scenes[0].camera,closeLow);
});

test('realistic standing actor is taller (legs ×1.45) and gestures stay in frame',()=>{
 const base=spatial.actorShape({visualStyle:'cartoon3d'},3.4),tall=spatial.actorShape({visualStyle:'cartoon3d',appearance:{realism:'realistic'}},3.4),top=s=>Math.max(...s.head.map(p=>p[1]));
 const trunkTop=s=>Math.max(...s.body.slice(8,16).map(p=>p[1]));assert.ok(Math.abs(trunkTop(tall)-trunkTop(base)-(.3375-.121))<1e-9,'tronco 0,2165 más alto a size 3,4 (piernas ×1,45, suela en el suelo)');
 assert.ok(top(tall)<top(base),'la cabeza realista es más pequeña que la cartoon');
 assert.equal(Math.min(...tall.body.map(p=>p[1])),Math.min(...base.body.map(p=>p[1])),'los pies siguen en el suelo');
 assert.deepEqual(spatial.actorShape({visualStyle:'cartoon3d',posture:'sit',appearance:{realism:'realistic'}},3.4).body.slice(8),spatial.actorShape({visualStyle:'cartoon3d',posture:'sit'},3.4).body.slice(8),'sentado: cuerpo sin cambios (sólo la cabeza, más pequeña)');
 // Plano cerrado con la mano que señala fuera por la derecha (point → talk): la regla mueve la cámara lo mínimo.
 const presenter=actor({action:'point',size:3.4,appearance:{realism:'realistic'}},{tracks:[{property:'action',keyframes:[{time:0,value:'point'},{time:2,value:'talk',easing:'step'}]}]});
 const tight={mode:'static',position:[.63,2.84,5.3],lookAt:[0,2.74,0],tracks:[{property:'position',keyframes:[{time:0,value:[.63,2.84,5.3]},{time:4,value:[.4,2.79,4.6],easing:'easeInOut'}]}]};
 const s=scene(tight,[presenter]),r=camera.keepGestures(s);
 assert.equal(r.code,'GESTURE_FRAMED');assert.ok(r.dolly<1.3&&Math.abs(r.truck)<=.6,'movimiento acotado');
 assert.equal(camera.keepGestures(s),null,'idempotente: ya encuadrado');
 assert.equal(s.camera.tracks[0].keyframes.length,2,'conserva el acercamiento');
 // Plano general: nada que corregir; plano detalle (closeUp): no se toca.
 assert.equal(camera.keepGestures(scene({mode:'static',position:[0,2,9],lookAt:[0,1.8,0]},[presenter])),null);
 assert.equal(camera.keepGestures(scene({...tight,mode:'closeUp'},[presenter])),null);
 // Pista de lookAt constante (= lookAt estático) no bloquea la regla y se desplaza con la cámara; una pista que varía sí la bloquea.
 const constLook=scene({...tight,tracks:[...tight.tracks,{property:'lookAt',keyframes:[{time:0,value:[0,2.74,0]}]}]},[presenter]),r2=camera.keepGestures(constLook);
 assert.equal(r2.code,'GESTURE_FRAMED');assert.deepEqual(constLook.camera.tracks[1].keyframes[0].value,constLook.camera.lookAt);
 assert.equal(camera.keepGestures(scene({...tight,tracks:[...tight.tracks,{property:'lookAt',keyframes:[{time:0,value:[0,2.74,0]},{time:3,value:[0,2,0]}]}]},[presenter])),null);
});
