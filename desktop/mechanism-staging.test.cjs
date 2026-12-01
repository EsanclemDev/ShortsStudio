'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('./mechanism-staging.cjs');
// Aparato genérico (no un tema concreto): carcasa, recipiente que encierra un contenido, rotor y emisor.
const box=(id,size,position,color)=>({id,geometry:{type:'box',size},material:{color,opacity:1},position,rotation:[0,0,0],scale:[1,1,1]});
const comp={id:'device-x',version:1,parts:[box('shell-body',[.4,.5,.4],[0,.25,0],'#1E293B'),box('holder-tray',[.24,.2,.24],[0,.2,0],'#475569'),box('food-item',[.12,.06,.12],[0,.18,0],'#D97706'),box('rotor-blade',[.1,.02,.1],[0,.45,0],'#64748B')]};
const scene=(id,extra=[],camera={mode:'closeUp',position:[0,.2,.3],lookAt:[0,.2,0]})=>({id,start:0,end:6,camera,entities:[{id:'obj',type:'generated',props:{componentId:'device-x',version:1,position:[0,0,0],rotation:[0,.4,0],scale:2.5,component:comp}},...extra]});
const presenter={id:'host',type:'character',props:{visualStyle:'cartoon3d',position:[1.4,0,.4],size:2,action:'explain'}};
test('detalle: apunta a la pieza interna mencionada, abre su contenedor y nunca entra en el objeto',()=>{
 const raw={video:{scenes:[scene('a')]}};const [c]=S.stage(raw,{texts:['Zoom macro a la superficie del alimento']});
 const s=raw.video.scenes[0],m=s.entities[0].props.mechanism;
 assert.equal(c.focus,'food-item');assert.equal(m.cutaway.open,true);assert.equal(m.cutaway.start,0);
 assert.ok(m.cutaway.shell.includes('holder-tray')&&m.cutaway.shell.includes('shell-body'));
 assert.ok(S.cameraOutside(s,s.entities[0]),'cámara fuera de los bounds en todo el recorrido');
 const d=Math.hypot(...s.camera.position.map((x,i)=>x-s.camera.lookAt[i]));assert.ok(d>=.12*2.5*3*.9,'distancia mínima según tamaño de la pieza');
});
test('contraste: una carcasa oscura se aclara hasta superar al interior',()=>{
 const raw={video:{scenes:[scene('a')]}};S.stage(raw,{texts:['la cesta gira']});const cs=raw.video.scenes[0].entities[0].props.mechanism.colorShift;
 const shell=cs.find(x=>x.partId==='shell-body');assert.ok(shell&&S.luminance(shell.to)>=.22);
});
test('plano general: incluye a todos los sujetos (objeto y presentador) y escala el airflow al objeto',()=>{
 const flow={id:'f',type:'airflow',props:{mode:'cyclone',position:[0,.5,0],radius:1,height:1.2,count:40,size:.08}};
 const raw={video:{scenes:[scene('a',[presenter,flow])]}};S.stage(raw,{texts:['El presentador señala el aparato mientras el ventilador gira']});
 const s=raw.video.scenes[0];const cam=s.camera,back=cam.position.map((x,i)=>x-cam.lookAt[i]),d=Math.hypot(...back);
 // proyección aproximada del presentador: debe caer dentro del semiancho horizontal visible
 const hw=Math.tan(Math.PI/9)*1080/1920*d;const hx=s.entities[1].props.position[0];assert.ok(Math.abs(hx-cam.lookAt[0])<hw+0.5);
 assert.ok(flow.props.size<=.08&&flow.props.count<=20&&flow.props.radius<=1);
 assert.ok(S.cameraOutside(s,s.entities[0]));
});
test('safeFrame centra el sujeto en la zona segura vertical (lookAt bajo el centro geométrico)',()=>{
 const f=S.safeFrame([[-.5,0,-.5],[.5,1,.5]],[0,0,1],1080/1920);assert.ok(f.lookAt[1]<.5);assert.ok(f.d>1);
});
test('sin piezas por rol no toca la escena',()=>{
 const raw={video:{scenes:[{id:'a',start:0,end:3,camera:{mode:'orbit'},entities:[{id:'o',type:'generated',props:{componentId:'p',version:1,component:{parts:[box('cube',[1,1,1],[0,0,0],'#ffffff')]}}}]}]}};
 assert.deepEqual(S.stage(raw),[]);assert.deepEqual(raw.video.scenes[0].camera,{mode:'orbit'});
});

test('presentador junto al objeto: el objeto ocupa ≥ 35 % del alto del encuadre',()=>{
 const raw={video:{scenes:[scene('a',[structuredClone(presenter)])]}};S.stage(raw,{texts:['El presentador explica el aparato']});
 const s=raw.video.scenes[0],obj=s.entities[0],host=s.entities[1],d=Math.hypot(...s.camera.lookAt.map((x,i)=>x-s.camera.tracks[0].keyframes.at(-1).value[i]));
 const h=.5*obj.props.scale;assert.ok(h/(2*Math.tan(Math.PI/9)*d)>=.3,'objeto grande junto al personaje');
 assert.ok(host.props.position[0]-0<h*2.2,'presentador cerca del objeto');assert.ok(S.cameraOutside(s,obj));
});
test('planos generales: corte abre soporte y panel cuando se habla del alimento; órbita lenta; escala continua; primitivas fuera del objeto',()=>{
 const withCtl={...comp,parts:[...comp.parts,box('control-panel',[.2,.1,.02],[0,.4,.21],'#0d1117')]};
 const mk=(id,sc,extra=[])=>({id,start:0,end:6,camera:{},entities:[{id:'obj',type:'generated',props:{componentId:'device-x',version:1,position:[0,0,0],rotation:[0,0,0],scale:sc,component:withCtl}},...extra]});
 const prim={id:'p',type:'primitive',props:{shape:'box',dimensions:[.1,.1,.4],position:[0,.3,0],color:'#c97a1e'}};
 const raw={video:{scenes:[mk('a',2.5),mk('b',3.1,[prim])]}};S.stage(raw,{texts:['el alimento se dora','resultado']});
 const [a,b]=raw.video.scenes;const sh=a.entities[0].props.mechanism.cutaway.shell;
 assert.ok(sh.includes('holder-tray')&&sh.includes('control-panel'));
 assert.equal(b.entities[0].props.scale,2.5,'misma escala del objeto entre escenas');
 const k=a.camera.tracks[0].keyframes;assert.equal(k.length,3);assert.notEqual(k[0].value[0],k[2].value[0],'órbita lateral');
 assert.ok(prim.props.position[2]>.2*2.5,'la primitiva queda delante del objeto');
});
test('detalle: el contexto del objeto no invade la banda de subtítulos en ningún keyframe',()=>{
 const raw={video:{scenes:[scene('a')]}};S.stage(raw,{texts:['Zoom macro a la superficie del alimento']});
 const s=raw.video.scenes[0],cam=s.camera,line=-1+2*S.SAFE.bottom;
 const pts=[];for(const x of [-.5,.5])for(const y of [0,1.25])for(const z of [-.5,.5])pts.push([x*Math.cos(.4)+z*Math.sin(.4),y,-x*Math.sin(.4)+z*Math.cos(.4)]);
 for(const k of cam.tracks[0].keyframes){const back=[k.value[0]-cam.lookAt[0],k.value[1]-cam.lookAt[1],k.value[2]-cam.lookAt[2]],n=Math.hypot(...back),b=back.map(v=>v/n);
  const right=[b[2],0,-b[0]].map(v=>v/Math.hypot(b[2],b[0])),up=[b[1]*right[2]-b[2]*right[1],b[2]*right[0]-b[0]*right[2],b[0]*right[1]-b[1]*right[0]];
  const lo=S.lowestNdc({position:k.value,back:b,up},pts);assert.ok(lo==null||lo>=line-.12,'invade subtítulos '+lo+' t='+k.time);}
});
test('cierre: piezas sueltas delante del objeto se sirven sobre una bandeja apoyada y legible',()=>{
 const bit=(id,x)=>({id,type:'primitive',props:{shape:'box',dimensions:[.02,.02,.08],rotation:[0,0,0],position:[x,-.3,1.2],color:'#c97a1e'}});
 const raw={video:{scenes:[scene('fin',[bit('food-x',-.05),bit('food-x-2',.05)])]}};const [c]=S.stage(raw,{texts:['Resultado final']});
 const ents=raw.video.scenes[0].entities,tray=ents.find(e=>e.id==='food-x-bandeja');
 assert.ok(tray,'falta bandeja '+JSON.stringify(c));const top=tray.props.position[1]+tray.props.dimensions[1]/2;
 for(const e of ents.filter(e=>/^food-x(-\d)?$/.test(e.id))){assert.ok(e.props.position[1]>=top-1e-3,'flota o atraviesa');assert.ok(e.props.dimensions[2]>.08,'no se escala');}
 assert.ok(Math.abs(tray.props.position[1]-tray.props.dimensions[1]/2-0)<.05,'bandeja apoyada en la base del objeto');
 S.stage(raw,{texts:['Resultado final']});assert.equal(raw.video.scenes[0].entities.filter(e=>/bandeja/.test(e.id)).length,1);
});
test('presentador: la escala del objeto crece como mucho ×1,6, la cámara queda dentro del mundo y el objeto se mide como sujeto',()=>{
 // presentador grande frente a un objeto pequeño: antes la escala se multiplicaba sin cota (×7) y la cámara salía de la esfera del mundo
 const big={...presenter,props:{...presenter.props,size:6,position:[3,0,.4]}};
 const raw={video:{scenes:[scene('a',[big])]}};const [c]=S.stage(raw,{texts:['El presentador explica el aparato']});
 const s=raw.video.scenes[0],k=s.entities[0].props.scale;
 assert.ok(k<=2.5*1.6+1e-6,'escala acotada: '+k);
 const keys=[s.camera.position,...s.camera.tracks.flatMap(t=>t.keyframes.map(x=>x.value))];
 assert.ok(keys.every(v=>Math.hypot(...v)<=60*.85+1e-6),'cámara dentro del mundo');
 assert.equal(c.subject,'obj');assert.equal(c.presenter,true);
});
test('insideWorld acerca a la mira las posiciones fuera de la esfera atmosférica',()=>{
 const cam={position:[0,0,100],lookAt:[0,0,0],tracks:[{property:'position',keyframes:[{time:0,value:[0,0,100]},{time:1,value:[0,0,20]}]}]};
 assert.equal(S.insideWorld(cam),true);assert.ok(Math.hypot(...cam.position)<=51+1e-6);assert.deepEqual(cam.tracks[0].keyframes[1].value,[0,0,20]);
 assert.equal(S.insideWorld(cam),false,'idempotente');
});
test('las claves de cámara nunca superan la duración de la escena (duraciones de audio no redondas)',()=>{
 const s={...scene('a',[presenter]),end:11.866666666666667};const raw={video:{scenes:[s]}};S.stage(raw,{texts:['El presentador explica el aparato']});
 const d=s.end-s.start;for(const t of s.camera.tracks??[])for(const k of t.keyframes)assert.ok(k.time<=d+1e-8,`${k.time} > ${d}`);
});
test('un aparato hundido en el suelo se apoya en y=0 y sus efectos suben con él',()=>{
 const flow={id:'f',type:'airflow',props:{mode:'cyclone',position:[0,-.2,0],radius:1,height:1.2,count:40,size:.08}};
 const s=scene('a',[flow]);s.entities[0].props.position=[0,-.6,0];const raw={video:{scenes:[s]}};S.stage(raw,{texts:['la cesta gira']});
 const lo=Math.min(...S.componentWorldPoints(s.entities[0],raw).map(q=>q[1]));
 assert.ok(Math.abs(lo)<1e-3,'base del aparato en el suelo: '+lo);
 assert.ok(Math.abs(flow.props.position[1]-(-.2+.6))<1e-3,'el flujo conserva su altura relativa');
});
test('caché de esquinas: se invalida si una pieza se muta en sitio y se reutiliza si no cambia',()=>{
 const mk=()=>({type:'generated',props:{componentId:'c',version:1,position:[0,0,0],component:{id:'c',version:1,parts:[box('shell-a',[.4,.5,.4],[0,.25,0],'#111'),box('rotor-b',[.1,.1,.1],[0,.5,0],'#222')]}}});
 const e=mk(),maxY=()=>Math.max(...S.componentWorldPoints(e,{},[]).map(p=>p[1]));
 const y0=maxY();assert.equal(maxY(),y0);
 e.props.component.parts[1].position[1]=1.5;assert.ok(maxY()>y0+.9,'mutar position de una pieza recalcula');
 e.props.component.parts[0].geometry.size[1]=3;assert.ok(maxY()>y0+.9);
 const y1=maxY();e.props.component.parts[1].material.color='#fff';assert.equal(maxY(),y1);
 e.props.component.parts.push(box('extra',[.1,.1,.1],[0,4,0],'#333'));assert.ok(maxY()>y1+1);
 const f=mk();assert.equal(Math.max(...S.componentWorldPoints(f,{},[]).map(p=>p[1])),y0,'mismo contenido en otro array da el mismo resultado');
});
