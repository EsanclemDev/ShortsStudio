'use strict';
// Autoencuadre seguro (fit/safeFit + zoneFor + textBandFor + frameSize) en 16:9 frente a 9:16: el sujeto cabe entero
// en la zona segura durante todo el movimiento, no queda diminuto y la banda de texto superior no lo tapa.
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('./camera-director.cjs');
const tan=Math.tan(Math.PI/9),sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),unit=a=>a.map(x=>x/Math.hypot(...a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const proj=(c,q,aspect)=>{const f=unit(sub(c.lookAt,c.position)),r=unit(cross(f,[0,1,0])),u=cross(r,f),w=sub(q,c.position),z=dot(w,f);assert.ok(z>.2,'punto delante de la cámara');return [dot(w,r)/(z*tan*aspect),dot(w,u)/(z*tan)];};
const box=(min,max)=>[min[0],max[0]].flatMap(x=>[min[1],max[1]].flatMap(y=>[min[2],max[2]].map(z=>[x,y,z])));
// Cámaras de todo el movimiento: claves y 9 fotogramas intermedios (posición y lookAt comparten easing).
const frames=c=>{if(!c.tracks)return [c];const tr=p=>c.tracks.find(t=>t.property===p).keyframes;const [p0,p1]=tr('position').map(k=>k.value),[l0,l1]=tr('lookAt').map(k=>k.value);return Array.from({length:11},(_,i)=>({position:lerp(p0,p1,i/10),lookAt:lerp(l0,l1,i/10)}));};
const subjects={
 humanoide:box([-.25,0,-.15],[.25,1.8,.15]),
 ancho:box([-1.6,0,-.5],[1.6,.6,.5]),
};
const title={id:'t',type:'text',start:0,end:4,props:{text:'Por qué te duele la espalda al despertar',fontSize:72}};
const ASPECTS={'16:9':16/9,'9:16':9/16};
// Ocupación = lado dominante del sujeto sobre el lado útil de la zona segura (como coverage() del director).
function measure(pts,aspect,shot,{motion=null,text=false}={}){
 const [w,h]=C.frameSize(aspect),top=text?C.textBandFor({entities:[title]},aspect):0,zone={...C.zoneFor(C.SAFE,aspect),top:Math.max(C.SAFE.top,top)};
 const cam=C.fit(pts,aspect,'front',shot,{safe:true,zone,motion,duration:motion?4:undefined});
 let occ=Infinity;
 for(const c of frames(cam)){const q=pts.map(p=>proj(c,p,aspect)),x0=Math.min(...q.map(p=>p[0])),x1=Math.max(...q.map(p=>p[0])),y0=Math.min(...q.map(p=>p[1])),y1=Math.max(...q.map(p=>p[1]));
  assert.ok(x0>=-1&&x1<=1&&y0>=-1&&y1<=1,'dentro del cuadro');
  assert.ok(x0>=-1+2*zone.left-.005&&x1<=1-2*zone.right+.005,'márgenes laterales seguros: '+x0+'..'+x1);
  assert.ok(y0>=-1+2*zone.bottom-.005,'sobre la banda de subtítulos: '+y0);
  assert.ok(y1<=1-2*zone.top+.005,'bajo la banda superior (UI/título): '+y1+' vs '+(1-2*zone.top));
  occ=Math.min(occ,Math.max((x1-x0)/(2-2*zone.left-2*zone.right),(y1-y0)/(2-2*zone.top-2*zone.bottom)));}
 return {occ,zone,w,h,cam};
}

test('zoneFor/frameSize: apaisado simétrico y lienzo 1920×1080; vertical intacto',()=>{
 assert.deepEqual(C.frameSize(16/9),[1920,1080]);assert.deepEqual(C.frameSize(9/16),[1080,1920]);
 assert.equal(C.zoneFor(C.SAFE,16/9).right,C.SAFE.left,'sin columna de botones en 16:9');
 assert.deepEqual(C.zoneFor(C.SAFE,9/16),C.SAFE,'9:16 conserva la columna de botones');
 const b169=C.textBandFor({entities:[title]},16/9),b916=C.textBandFor({entities:[title]},9/16);
 assert.ok(b169>0&&b169<.4&&b916>0&&b916<.3,'banda de título razonable: 16:9 '+b169+' / 9:16 '+b916);
});

for(const [name,pts] of Object.entries(subjects))for(const shot of ['medium','detail'])for(const motion of [null,'pushIn','pullOut'])for(const text of [false,true])
 test(`${name} ${shot}${motion?' '+motion:''}${text?' + título':''}: cabe y no queda diminuto en 16:9 y 9:16`,()=>{
  const r={};for(const [k,a] of Object.entries(ASPECTS))r[k]=measure(pts,a,shot,{motion,text});
  // El extremo apretado llena el plano (cover .82 medium / .92 detail); el extremo abierto de un movimiento ≥ .5.
  const floor=motion?.5:.8;
  for(const [k,m] of Object.entries(r))assert.ok(m.occ>=floor-.01,`${k}: ocupación ${m.occ.toFixed(3)} < ${floor}`);
  // 16:9 nunca debe ser mucho peor que la referencia vertical para el mismo sujeto.
  assert.ok(r['16:9'].occ>=r['9:16'].occ-.05,'16:9 '+r['16:9'].occ+' vs 9:16 '+r['9:16'].occ);
 });

// FOV vertical fijo (40°): un sujeto alto y estrecho se limita por altura en ambos aspectos, así que sin título la distancia
// coincide; con título el apaisado se aleja más porque la banda ocupa más alto relativo (la ocupación sigue cumpliendo).
test('humanoide pushIn: sin título 16:9 y 9:16 se encuadran a la misma distancia',()=>{
 const d=(a,text)=>{const c=frames(measure(subjects.humanoide,a,'medium',{motion:'pushIn',text}).cam).at(-1);return Math.hypot(...sub(c.position,c.lookAt));};
 assert.ok(Math.abs(d(16/9,false)-d(9/16,false))<.02,'16:9 '+d(16/9,false)+' vs 9:16 '+d(9/16,false));
 assert.ok(d(16/9,true)>d(16/9,false),'el título reduce la altura útil en apaisado');
});
