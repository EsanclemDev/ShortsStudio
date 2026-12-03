'use strict';
// Reparador general de staging guiado por scene-metrics: ajusta la distancia y la altura de la cámara de cada escena para que
// el sujeto principal ocupe la banda objetivo del alto del cuadro (general 45–65 %, detalle 55–80 %) sin entrar en las bandas
// de título ni de subtítulos, y encadena las cámaras continuables para que la escena arranque sin «pop».
const metrics=require('./scene-metrics.cjs');
const {withCornerSession}=require('./mechanism-staging.cjs');

const isVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k);
const r4=v=>v.map(x=>Math.round(x*1e4)/1e4);
const MARGIN=.012;

function cameraKeys(cam){const list=[];if(isVec(cam.position))list.push({get:()=>cam.position,set:v=>{cam.position=v;}});if(isVec(cam.lookAt))list.push({get:()=>cam.lookAt,set:v=>{cam.lookAt=v;},look:true});
 for(const t of cam.tracks??[])for(const k of t.keyframes??[])if(isVec(k.value))list.push({get:()=>k.value,set:v=>{k.value=v;},look:t.property==='lookAt'});return list;}
/** Transforma la cámara: escala la distancia de cada posición a la mira por `f` y traslada todo el rig por `shift` (mundo). */
function transformed(cam,f,shift=[0,0,0]){const c=structuredClone(cam),look=isVec(c.lookAt)?c.lookAt:[0,1.7,0],move=v=>r4(add(add(look,mul(sub(v,look),f)),shift));
 for(const t of c.tracks??[])for(const k of t.keyframes??[])if(isVec(k.value))k.value=t.property==='position'?move(k.value):r4(add(k.value,shift));
 if(isVec(c.position))c.position=move(c.position);c.lookAt=r4(add(look,shift));return c;}

function evaluate(video,scene,cam,opts){const saved=scene.camera;scene.camera=cam;try{return metrics.measureScene(video,scene,opts);}finally{scene.camera=saved;}}
const span=(m,lo,hi)=>{const vis=m.samples.filter(s=>s.visible);return vis.length?[Math.min(...vis.map(s=>s.rect[lo])),Math.max(...vis.map(s=>s.rect[hi]))]:null;};
/** Bisección de un desplazamiento escalar a lo largo de `axis` para centrar el sujeto (sobre todas las muestras) en `[a,b]`. */
function bisect(video,scene,base,f,opts,shift,axis,keys,[a,b],reach){let lo=-reach,hi=reach,best=shift;
 for(let n=0;n<32;n++){const x=(lo+hi)/2,sh=add(shift,mul(axis,x)),m=evaluate(video,scene,transformed(base,f,sh),opts);if(!m.evaluated)return null;const r=span(m,...keys);
  if(!r){if(x>0)hi=x;else lo=x;continue;}best=sh;const mid=(r[0]+r[1])/2,want=(a+b)/2;if(Math.abs(mid-want)<1e-3)break;
  // desplazar el rig en +axis mueve el sujeto en pantalla en sentido contrario (vertical: hacia abajo crece rect.top)
  if((mid<want)===(keys[0]==='top'))lo=x;else hi=x;}
 return best;}
/** Centra el sujeto entre la banda de título y la de subtítulos (vertical) y en el ancho del cuadro (horizontal). */
function centered(video,scene,base,f,opts,band,{horizontal=true}={}){const pos=base.position??[0,2.8,8],look=base.lookAt??[0,1.7,0],reach=Math.hypot(...sub(pos,look))*f*.6;
 const v=sub(pos,look),h=Math.hypot(v[0],v[2])||1,right=[v[2]/h,0,-v[0]/h];let shift=[0,0,0];
 for(let round=0;round<3;round++){const y=bisect(video,scene,base,f,opts,shift,[0,1,0],['top','bottom'],band,reach);if(!y)return null;shift=y;
  if(!horizontal)continue;const x=bisect(video,scene,base,f,opts,shift,right,['left','right'],[0,1],reach);if(!x)return null;shift=x;}
 const m=evaluate(video,scene,transformed(base,f,shift),opts),r=span(m,'top','bottom');if(!r)return null;return {shift,m,top:r[0],bottom:r[1]};}

/**
 * Ajusta escenas con sujeto medible. `shots` = {sceneId: 'general'|'detail'}; `only` limita a esos ids de escena.
 * Devuelve el registro de cambios (antes/después de la ocupación mediana).
 */
// Sesión de esquinas: el ajuste sólo cambia cámaras, así que la geometría de cada componente se valida una vez y no en cada medición.
function fitOccupancy(input,opts){return withCornerSession(()=>fitOccupancyOnce(input,opts));}
function fitOccupancyOnce(input,{catalog=[],shots={},only=null,isOutside=null,subjects={}}={}){const video=input?.video??input,changes=[];
 for(const scene of video.scenes??[]){if(only&&!only.includes(scene.id))continue;if(!scene.camera)continue;
  // Escena con presentador: el sujeto medido es el objeto (subjects[sceneId]); sólo se centra en vertical y el presentador debe seguir entero en cuadro.
  const subjectId=subjects[scene.id]??null,actors=subjectId?(scene.entities??[]).filter(e=>e.type==='character'):[];
  const before=metrics.measureScene(video,scene,{catalog,shots,subjectId});if(!before.evaluated||before.subjectType!=='generated')continue;
  // no toca planos que ya cumplen (idempotente): ocupación en objetivo, sin invadir bandas y, en general, sin recorte
  if(before.withinTarget&&before.titleBandIntrusion<=.005&&before.subtitleOverlap<=.05&&(before.shot==='detail'||!before.cropped))continue;
  const shot=shots[scene.id]??before.shot,[tlo,thi]=metrics.TARGETS[shot],band=[before.titleBand+MARGIN,1-metrics.SUBTITLE_BAND-MARGIN];
  const room=band[1]-band[0],goal=Math.min(shot==='detail'?.65:.55,room-.005);if(goal<tlo-.05)continue;
  // El sujeto no depende de la cámara y las entidades no cambian durante el ajuste: se elige una vez por escena y sujeto.
  const opts={catalog,subjectId,pick:metrics.pickSubject(scene,video,catalog,subjectId)};let pick=null;
  const actorOpts=actors.map(a=>({catalog,subjectId:a.id,pick:metrics.pickSubject(scene,video,catalog,a.id)}));
  const actorsOk=cam=>actorOpts.every(o=>{const m=evaluate(video,scene,cam,o);return !m.evaluated||m.samples.every(x=>x.visible&&!x.cropped&&x.rect.left>=.01&&x.rect.right<=.99);});
  for(let f=3;f>=.3;f*=.97){const r=centered(video,scene,scene.camera,f,opts,band,{horizontal:!actors.length});if(!r)continue;const {m}=r;
   const vis=m.samples.filter(s=>s.visible);const fitsV=r.top>=band[0]-1e-3&&r.bottom<=band[1]+1e-3;
   const fitsH=shot==='detail'||vis.every(s=>s.rect.left>=.015&&s.rect.right<=.985&&!s.cropped);
   const cam=transformed(scene.camera,f,r.shift);if(cameraKeys(cam).some(k=>!k.look&&Math.hypot(...k.get())>metrics.WORLD_RADIUS*metrics.WORLD_SAFE))continue;if(isOutside&&!isOutside(scene,cam))break;
   if(!fitsV||!fitsH||m.occupancy.median>goal+1e-3||actors.length&&!actorsOk(cam))break;pick={f,shift:r.shift,m,cam};}
  if(!pick)continue;
  const same=Math.abs(pick.f-1)<.02&&Math.hypot(...pick.shift)<1e-3;if(same)continue;
  scene.camera=pick.cam;changes.push({scene:scene.id,shot,from:before.occupancy.median,to:pick.m.occupancy.median,distance:+pick.f.toFixed(3),shift:r4(pick.shift),
   titleBandIntrusion:pick.m.titleBandIntrusion,subtitleOverlap:pick.m.subtitleOverlap});}
 return changes;}

/**
 * Continuidad sin «pop»: si una escena es continuación de la anterior (mismo encuadre aprox., sin transición), la cámara arranca
 * exactamente donde terminó la anterior y llega a su propio encuadre con un movimiento motivado (dolly/tilt suave), en lugar de la
 * mezcla corta de 0,45 s del render.
 */
function chainCameras(input,{only=null}={}){const video=input?.video??input,scenes=video.scenes??[],fps=video.fps??30,changes=[];
 for(let i=1;i<scenes.length;i++){const s=scenes[i],p=scenes[i-1];if(only&&!only.includes(s.id))continue;if(s.transition&&s.transition.type!=='none')continue;
  const before=metrics.renderCamera(video,p,Math.max(0,p.end-p.start-1/fps)),start=metrics.cameraAt(s,0);if(!before||!start)continue;
  if(!metrics.cameraContinuable(before,start))continue;const d=(a,b)=>Math.hypot(...sub(a,b));if(d(before.position,start.position)<1e-3&&d(before.lookAt,start.lookAt)<1e-3)continue;
  const dur=Math.max(.1,s.end-s.start),c=s.camera;let pos=(c.tracks??[]).find(t=>t.property==='position');
  if(!pos){pos={property:'position',keyframes:[{time:0,value:c.position},{time:dur,value:c.position}]};c.tracks=[...(c.tracks??[]),pos];}
  pos.keyframes[0].value=r4(before.position);c.position=r4(before.position);if(pos.keyframes[1]&&!pos.keyframes[1].easing)pos.keyframes[1].easing='easeInOut';
  if(d(before.lookAt,start.lookAt)>=1e-3){let look=(c.tracks??[]).find(t=>t.property==='lookAt');const own=start.lookAt;
   if(!look){look={property:'lookAt',keyframes:[{time:0,value:r4(before.lookAt)},{time:Math.round(Math.min(dur/2,1.5)*1e3)/1e3,value:r4(own),easing:'easeInOut'}]};c.tracks.push(look);}else look.keyframes[0].value=r4(before.lookAt);}
  changes.push({scene:s.id,code:'CAMERA_CHAINED'});}
 return changes;}

module.exports={fitOccupancy,chainCameras};
