'use strict';
// Métricas deterministas de encuadre (sin IA): proyectan los bounds del sujeto principal con la misma cámara que el render
// (ConfiguredCamera + Continuity + KeyframeEngine, FOV vertical 40°) y los comparan con las bandas de texto y subtítulos.
// Son diagnósticas y para el reparador: no intervienen en la puerta de calidad.
const {componentWorldPoints,withCornerSession}=require('./mechanism-staging.cjs');
const cameraDirector=require('./camera-director.cjs');

const TAN=Math.tan(Math.PI/9),NEAR=.1;
const SAMPLES=[0,.25,.5,.75,1];
// Bandas reservadas (fracción del alto desde arriba/abajo); coinciden con SAFE de camera-director y mechanism-staging.
const SUBTITLE_BAND=.20;
// Objetivos de staging por tipo de plano (fracción del alto del cuadro ocupada por el sujeto).
const TARGETS={general:[.45,.65],detail:[.55,.80]};
const CROP_EPS=.01;
// Radio de la esfera atmosférica de CinematicWorld (mesh scale=60): una cámara fuera de ella ve sólo el color de fondo (oscuro).
const WORLD_RADIUS=60,WORLD_SAFE=.85;

const isVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const sub=(a,b)=>a.length===3?[a[0]-b[0],a[1]-b[1],a[2]-b[2]]:a.map((x,i)=>x-b[i]),dot=(a,b)=>a.length===3?0+a[0]*b[0]+a[1]*b[1]+a[2]*b[2]:a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
const r3=x=>Math.round(x*1e3)/1e3;

// --- cámara (réplica de KeyframeEngine.sampleTrack, Continuity.cameraAt/continuousCamera) ---
function ease(p,e){switch(e){case 'easeIn':return p*p;case 'easeOut':return 1-(1-p)**2;case 'easeInOut':return p*p*(3-2*p);default:return p;}}
function sampleTrack(track,t){const k=track.keyframes??[];if(!k.length)return undefined;if(t<=k[0].time)return k[0].value;
 for(let i=1;i<k.length;i++){const a=k[i-1],b=k[i];if(t===b.time)return b.value;if(t>b.time)continue;if(b.easing==='step')return a.value;const p=ease((t-a.time)/(b.time-a.time),b.easing);
  return Array.isArray(a.value)?a.value.map((v,j)=>v+(b.value[j]-v)*p):typeof a.value==='number'?a.value+(b.value-a.value)*p:a.value;}
 return k[k.length-1].value;}
function cameraAt(scene,t){const c=scene?.camera;if(!c||!(c.position||c.lookAt||c.tracks?.length))return undefined;
 const get=(prop,fb)=>{const tr=c.tracks?.find(x=>x.property===prop);return tr?sampleTrack(tr,t):fb;};
 return {position:get('position',c.position??[0,2.8,8]),lookAt:get('lookAt',c.lookAt??[0,1.7,0])};}
function cameraContinuable(a,b){const d=(p,q)=>Math.hypot(...sub(p,q));const da=d(a.position,a.lookAt),db=d(b.position,b.lookAt),ref=Math.max(1e-6,Math.min(da,db));
 return Math.abs(da-db)/ref<=.06&&d(a.lookAt,b.lookAt)/ref<=.05&&d(a.position,b.position)/ref<=.1;}
/** Cámara efectiva del render en el segundo local `t` (incluye la mezcla de continuidad con la escena anterior). */
function renderCamera(video,scene,t){const fps=video.fps??30,current=cameraAt(scene,t);if(!current)return undefined;const scenes=video.scenes??[],prev=scenes[scenes.indexOf(scene)-1];
 if(!prev||scene.transition&&scene.transition.type!=='none')return {...current,blended:false};
 const before=cameraAt(prev,Math.max(0,prev.end-prev.start-1/fps)),start=cameraAt(scene,0);if(!before||!start||!cameraContinuable(before,start))return {...current,blended:false};
 const same=Math.hypot(...sub(before.position,start.position))<1e-6&&Math.hypot(...sub(before.lookAt,start.lookAt))<1e-6;
 const span=Math.min(.45,(scene.end-scene.start)/2),x=Math.min(1,t/span),u=x*x*(3-2*x),mix=(a,b)=>a.map((v,i)=>v+(b[i]-v)*u);
 return {position:mix(before.position,current.position),lookAt:mix(before.lookAt,current.lookAt),blended:u<1&&!same};}

// --- proyección ---
function basis(cam){const f=unit(sub(cam.lookAt,cam.position)),r=unit(cross(f,[0,1,0])),u=cross(r,f);return {f,r,u};}
/** Rectángulo NDC sin recortar de los puntos (null si alguno queda detrás del plano cercano). */
function projectRect(points,cam,aspect){const {f,r,u}=basis(cam);let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,behind=0;
 const P=cam.position,P0=P[0],P1=P[1],P2=P[2],f0=f[0],f1=f[1],f2=f[2],r0=r[0],r1=r[1],r2=r[2],u0=u[0],u1=u[1],u2=u[2],n=points.length;
 // misma aritmética que sub/dot (con el 0+ inicial), sin arrays temporales
 for(let i=0;i<n;i++){const p=points[i],a=p[0]-P0,b=p[1]-P1,c=p[2]-P2,z=0+a*f0+b*f1+c*f2;if(z<=NEAR){behind++;continue;}const x=(0+a*r0+b*r1+c*r2)/(z*TAN*aspect),y=(0+a*u0+b*u1+c*u2)/(z*TAN);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 return {x0,x1,y0,y1,behind,total:n};}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
/** Fracciones de pantalla (0 = arriba/izquierda) del sujeto: ocupación, recorte y rectángulo visible. */
function frameOf(points,cam,aspect){const n=projectRect(points,cam,aspect);
 if(n.behind===n.total||!Number.isFinite(n.x0))return {visible:false,outOfFrame:true,cropped:true,heightFrac:0,widthFrac:0,visibleFrac:0,behind:n.behind>0};
 const cx0=clamp(n.x0,-1,1),cx1=clamp(n.x1,-1,1),cy0=clamp(n.y0,-1,1),cy1=clamp(n.y1,-1,1);
 const fullArea=(n.x1-n.x0)*(n.y1-n.y0)||1e-9,visArea=Math.max(0,cx1-cx0)*Math.max(0,cy1-cy0);
 const outOfFrame=visArea<=0,edges={top:n.y1>1+CROP_EPS,bottom:n.y0<-1-CROP_EPS,left:n.x0<-1-CROP_EPS,right:n.x1>1+CROP_EPS};
 return {visible:!outOfFrame,outOfFrame,cropped:n.behind>0||Object.values(edges).some(Boolean),edges:Object.keys(edges).filter(k=>edges[k]),behind:n.behind>0,
  heightFrac:r3(Math.max(0,cy1-cy0)/2),widthFrac:r3(Math.max(0,cx1-cx0)/2),fullHeightFrac:r3((n.y1-n.y0)/2),visibleFrac:r3(visArea/fullArea),
  rect:{top:r3((1-cy1)/2),bottom:r3((1-cy0)/2),left:r3((cx0+1)/2),right:r3((cx1+1)/2)}};}

// --- bandas de texto ---
/** Rectángulos de los textos de pantalla en fracciones (estimación de líneas igual que camera-director.textBand). */
function textRects(scene,{width=1080,height=1920}={}){return (scene.entities??[]).filter(e=>e.type==='text'&&(e.props?.opacity??1)>=.15).map(e=>{
 const fs=e.props?.fontSize??72,l=e.layout??{},left=l.left??90,right=l.right??90,w=Math.max(1,width-left-right);
 const lines=String(e.props?.text??'').split('\n').reduce((n,s)=>n+Math.max(1,Math.ceil(s.length*fs*.62/w)),0),h=lines*fs*1.2;
 const top=Number.isFinite(l.top)?l.top:Number.isFinite(l.bottom)?height-l.bottom-h:160;
 return {id:e.id,top:r3(top/height),bottom:r3((top+h)/height),left:r3(left/width),right:r3((width-right)/width)};});}
function overlap(a,b){const w=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left)),h=Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));const area=(a.right-a.left)*(a.bottom-a.top)||1e-9;return r3(w*h/area);}

// --- sujeto ---
function subjectPoints(e,video,catalog,time=null){try{if(e.type==='generated'){const p=componentWorldPoints(e,video,catalog,{time});if(p)return p;}return cameraDirector.world(e,video.assets??[],catalog);}catch{return null;}}
/** Sujeto principal: el presentador si existe; si no, la entidad 3D medible de mayor tamaño. */
function pickSubject(scene,video,catalog,preferId){const ents=(scene.entities??[]).filter(e=>e.type!=='text');
 const cand=ents.map(e=>({e,pts:subjectPoints(e,video,catalog)})).filter(x=>x.pts?.length);
 if(preferId){const m=cand.find(x=>x.e.id===preferId);if(m)return m;}
 const ch=cand.find(x=>x.e.type==='character');if(ch)return ch;
 const size=pts=>{const b=[0,1,2].map(i=>Math.max(...pts.map(p=>p[i]))-Math.min(...pts.map(p=>p[i])));return Math.max(...b);};
 return cand.filter(x=>x.e.type==='generated').sort((a,b)=>size(b.pts)-size(a.pts))[0]??null;}

// Presentador: los subtítulos sólo son defecto si tapan la cara; piernas bajo la franja es un plano medio válido (spatial.actorFraming).
function faceRect(e,t,cam,aspect){if(e.type!=='character')return null;try{const f=frameOf(require('./spatial.cjs').actorAt(e,t-(e.start??0)).head,cam,aspect);return f.visible?f.rect:null;}catch{return null;}}
/** Métricas de una escena en las muestras SAMPLES (0, 25, 50, 75, 100 % de su duración). */
function measureScene(video,scene,opts={}){return withCornerSession(()=>measureSceneOnce(video,scene,opts));}
// `pick`: sujeto ya elegido (pickSubject) para llamadas repetidas en las que sólo cambia la cámara.
function measureSceneOnce(video,scene,{catalog=[],subjectId=null,shots=null,width=video.width??1080,height=video.height??1920,pick:given}={}){
 const aspect=width/height,dur=Math.max(0,(scene.end??0)-(scene.start??0)),fps=video.fps??30;
 const pick=given!==undefined?given:pickSubject(scene,video,catalog,subjectId),texts=textRects(scene,{width,height});
 const top=texts.filter(t=>t.top<.5),titleBand=top.length?r3(Math.max(...top.map(t=>t.bottom))):0;
 const subBand=video.subtitles?.position==='top'?{top:0,bottom:r3(Math.min(.35,((video.subtitles.top??220)+300)/height))}:{top:1-SUBTITLE_BAND,bottom:1};
 const base={scene:scene.id,subject:pick?.e.id??null,subjectType:pick?.e.type??null,titleBand,subtitleBand:subBand};
 if(!pick)return {...base,evaluated:false,reason:'sin sujeto 3D medible'};
 if(!cameraAt(scene,0))return {...base,evaluated:false,reason:'cámara procedural sin posición explícita'};
 const samples=SAMPLES.map(s=>{const t=Math.min(s*dur,Math.max(0,dur-1/fps)),cam=renderCamera(video,scene,t),pts=subjectPoints(pick.e,video,catalog,t-(pick.e.start??0))??pick.pts,fr=frameOf(pts,cam,aspect);
  const sub={left:0,right:1,top:subBand.top,bottom:subBand.bottom};
  return {at:s,t:r3(t),blended:cam.blended,outsideWorld:Math.hypot(...cam.position)>WORLD_RADIUS*WORLD_SAFE,...fr,
   titleOverlap:fr.visible?Math.max(0,...texts.map(x=>overlap(fr.rect,x))):0,
   titleBandIntrusion:fr.visible&&titleBand?r3(Math.max(0,titleBand-fr.rect.top)):0,
   subtitleOverlap:fr.visible?overlap(faceRect(pick.e,t,cam,aspect)??fr.rect,sub):0};});
 const vis=samples.filter(x=>x.visible),med=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:0;};
 // Tipo de plano: explícito (shots) o inferido: detalle si el sujeto se recorta en ≥ la mitad de las muestras o se ve < 90 %.
 const inferred=vis.length&&(med(vis.map(x=>x.visibleFrac))<.9||samples.filter(x=>x.cropped).length*2>=samples.length)?'detail':'general';
 const shot=TARGETS[shots?.[scene.id]]?shots[scene.id]:inferred,[lo,hi]=TARGETS[shot];
 const heights=samples.map(x=>x.heightFrac),occ=med(heights);
 // «pop»: salto de encuadre en el arranque (mezcla de continuidad corta) medido como cambio de ocupación en el primer 0,45 s.
 let pop=null;{const c0=renderCamera(video,scene,0),c1=renderCamera(video,scene,Math.min(.5,dur/2));if(c0.blended){const p0=subjectPoints(pick.e,video,catalog,0)??pick.pts,a=frameOf(p0,c0,aspect),b=frameOf(p0,c1,aspect);pop=r3(Math.abs(a.heightFrac-b.heightFrac));}}
 return {...base,evaluated:true,shot,shotSource:TARGETS[shots?.[scene.id]]?'explicit':'inferred',target:[lo,hi],occupancy:{median:r3(occ),min:r3(Math.min(...heights)),max:r3(Math.max(...heights))},
  withinTarget:occ>=lo&&occ<=hi,cropped:samples.filter(x=>x.cropped).length,outsideWorld:samples.filter(x=>x.outsideWorld).length,outOfFrame:samples.filter(x=>x.outOfFrame).length,
  titleOverlap:r3(Math.max(...samples.map(x=>x.titleOverlap))),titleBandIntrusion:r3(Math.max(...samples.map(x=>x.titleBandIntrusion))),
  subtitleOverlap:r3(Math.max(...samples.map(x=>x.subtitleOverlap))),startPop:pop,samples};}

/** Métricas de todo el vídeo, con cobertura del protagonista y avisos agregados. */
function measureVideo(input,opts={}){const video=input?.video??input,scenes=video?.scenes??[];
 const per=scenes.map(s=>measureScene(video,s,opts)),ids=per.filter(x=>x.subject).map(x=>x.subject);
 const counts=ids.reduce((m,id)=>m.set(id,(m.get(id)??0)+1),new Map()),protagonist=[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0]??null;
 const shown=per.filter(x=>x.evaluated&&x.subject===protagonist&&x.outOfFrame<SAMPLES.length).map(x=>x.scene);
 const warnings=[];for(const m of per){if(!m.evaluated)continue;
  if(!m.withinTarget&&!(m.subjectType==='character'&&m.occupancy.median>m.target[1]))warnings.push({scene:m.scene,code:m.occupancy.median<m.target[0]?'SUBJECT_SMALL':'SUBJECT_LARGE',value:m.occupancy.median,target:m.target});
  if(m.outsideWorld)warnings.push({scene:m.scene,code:'CAMERA_OUTSIDE_WORLD',value:m.outsideWorld});
  if(m.outOfFrame)warnings.push({scene:m.scene,code:'SUBJECT_OUT_OF_FRAME',value:m.outOfFrame});
  if(m.shot==='general'&&m.cropped)warnings.push({scene:m.scene,code:'SUBJECT_CROPPED',value:m.cropped});
  if(m.titleBandIntrusion>.005)warnings.push({scene:m.scene,code:'TITLE_OVERLAP',value:m.titleBandIntrusion});
  if(m.subtitleOverlap>.05)warnings.push({scene:m.scene,code:'SUBTITLE_OVERLAP',value:m.subtitleOverlap});
  if(m.startPop!=null&&m.startPop>.03)warnings.push({scene:m.scene,code:'START_POP',value:m.startPop});}
 return {version:1,samples:SAMPLES,targets:TARGETS,protagonist,coverage:{scenes:shown,fraction:scenes.length?r3(shown.length/scenes.length):0,
  notEvaluated:per.filter(x=>!x.evaluated).map(x=>({scene:x.scene,reason:x.reason}))},scenes:per,warnings};}

module.exports={measureVideo,measureScene,pickSubject,renderCamera,cameraAt,frameOf,projectRect,textRects,cameraContinuable,TARGETS,SAMPLES,SUBTITLE_BAND,WORLD_RADIUS,WORLD_SAFE};
