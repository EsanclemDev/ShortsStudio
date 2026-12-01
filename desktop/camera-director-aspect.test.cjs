'use strict';
// Autoencuadre dependiente del aspecto real de la composición (width/height): 16:9 encuadra entero y centrado; 9:16 no cambia.
const {test}=require('node:test'),assert=require('node:assert/strict');
const spatial=require('./spatial.cjs'),C=require('./camera-director.cjs');
const tan=Math.tan(Math.PI/9),sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),unit=a=>a.map(x=>x/Math.hypot(...a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proj=(c,q,aspect)=>{const f=unit(sub(c.lookAt,c.position)),r=unit(cross(f,[0,1,0])),u=cross(r,f),w=sub(q,c.position),z=dot(w,f);return [dot(w,r)/(z*tan*aspect),dot(w,u)/(z*tan)];};
const keys=c=>{const at=(p,i)=>c.tracks?.find(t=>t.property===p)?.keyframes.at(i).value??c[p];return [0,-1].map(i=>({position:at('position',i),lookAt:at('lookAt',i)}));};
const presenter={id:'actor',type:'character',start:0,end:6,props:{visualStyle:'cartoon3d',action:'dance',size:3.4,position:[0,0,0],opacity:1}};
const badCam={mode:'static',position:[0,.8,3.2],lookAt:[0,.6,0]};
const video=(W,H,entities)=>({id:'v',width:W,height:H,fps:30,duration:6,scenes:[{id:'s',start:0,end:6,environment:'studio',camera:{...badCam},transition:{type:'cut'},entities:structuredClone(entities)}]});
const title={id:'t',type:'text',start:0,end:6,props:{text:'Sentadilla: lo que trabaja de verdad',fontSize:72}};
const squatter={id:'a',type:'character',start:0,end:6,props:{visualStyle:'cartoon3d',posture:'squat',size:3.4,position:[0,0,0]}};
const close=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<1e-6);

test('16:9: un presentador de pie cabe entero, centrado y con márgenes a una distancia razonable',()=>{
 const v=video(1920,1080,[presenter]),ch=C.frameActors(v,{aspect:16/9}),cam=v.scenes[0].camera,pts=spatial.actorWorld(presenter,'body',true);
 assert.equal(ch[0]?.shot,'full','acción de cuerpo entero');
 for(const c of keys(cam)){const q=pts.map(p=>proj(c,p,16/9)),x0=Math.min(...q.map(p=>p[0])),x1=Math.max(...q.map(p=>p[0])),y0=Math.min(...q.map(p=>p[1])),y1=Math.max(...q.map(p=>p[1]));
  assert.ok(x0>=-1+2*C.SAFE.left-.01&&x1<=1-2*C.SAFE.left+.01,'sin corte lateral: '+x0+'..'+x1);
  assert.ok(y0>=-1+2*C.SAFE.bottom-.01,'pies sobre la banda inferior: '+y0);
  assert.ok(y1<=1-2*C.SAFE.top+.01,'aire sobre la cabeza: '+y1);
  assert.ok(Math.abs((x0+x1)/2)<.02,'centrado en horizontal (sin la columna de botones de vertical): '+(x0+x1)/2);
  assert.ok(y1-y0>.6*2*(1-C.SAFE.top-C.SAFE.bottom),'el sujeto llena la altura útil');
  const d=Math.hypot(...sub(c.position,c.lookAt));assert.ok(d>3&&d<12,'distancia razonable: '+d);}
});

test('16:9: un título superior se mide con el lienzo real y el ejercicio no se aleja de forma absurda',()=>{
 const s=video(1920,1080,[squatter,title]).scenes[0],v=video(1080,1920,[squatter,title]).scenes[0];
 const band=C.textBand(s,1080,1920);assert.ok(band>.2&&band<.35,'banda del título en 1920×1080: '+band);
 assert.ok(band>C.textBand(s,1920,1080),'en horizontal el título ocupa más alto relativo, pero no la mitad del cuadro');
 const r=C.frameExercise(s,{aspect:16/9}),rv=C.frameExercise(v,{aspect:9/16}),dist=c=>Math.hypot(...sub(c.position,c.lookAt));
 assert.ok(r&&rv,'ambos aspectos encuadran el ejercicio');
 assert.ok(dist(r.camera)<1.3*dist(rv.camera),'16:9 no se aleja más que vertical: '+dist(r.camera)+' vs '+dist(rv.camera));
});

test('9:16: el autoencuadre no cambia (cámaras fijadas)',()=>{
 const v=video(1080,1920,[presenter]);C.frameActors(v,{aspect:1080/1920});const [a,b]=keys(v.scenes[0].camera);
 assert.ok(close(a.position,[0.09495739231838723,2.2735494010942583,7.92914332226636])&&close(a.lookAt,[0.09495739231838723,1.3274883698957956,0.045301395612504534]));
 assert.ok(close(b.position,[0.08125081073181456,2.207404706283033,6.813376798084056])&&close(b.lookAt,[0.08125081073181456,1.3942739456949391,0.0372871265166073]));
 const e=C.frameExercise(video(1080,1920,[squatter,title]).scenes[0],{aspect:9/16}),[c,d]=keys(e.camera);
 assert.ok(close(c.position,[10.463673807990405,2.877414684112165,-0.03653649809719073])&&close(c.lookAt,[0.012211298049686558,1.6232391829192787,-0.03653649809719073]));
 assert.ok(close(d.position,[9.080514595356822,2.716911993453879,-0.01943189591311356]));
 assert.equal(C.textBand({entities:[title]},1920),C.textBand({entities:[title]},1920,1080),'ancho por defecto 1080');
});
