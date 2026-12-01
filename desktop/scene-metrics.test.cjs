'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {measureVideo,measureScene,renderCamera}=require('./scene-metrics.cjs');
const {fitOccupancy,chainCameras}=require('./subject-occupancy.cjs');
const {localBox}=require('./mechanism-staging.cjs');

const TAN=Math.tan(Math.PI/9);
// Cubo de 2 × 2 × 2 centrado en (0, 1, 0), sin assets: un componente generado con una única pieza box.
const cube=(extra={})=>({id:'objeto',type:'generated',props:{componentId:'cubo',position:[0,1,0],component:{id:'cubo',version:1,parts:[{id:'shell-caja',geometry:{type:'box',size:[2,2,2]},position:[0,0,0],rotation:[0,0,0],scale:[1,1,1],material:{color:'#cccccc'}}]},...extra}});
const scene=(id,camera,entities=[cube()],extra={})=>({id,start:0,end:4,camera,entities,...extra});
const video=scenes=>{let t=0;for(const s of scenes){const d=s.end-s.start;s.start=t;s.end=t+d;t+=d;}return {fps:30,width:1080,height:1920,duration:t,scenes};};

test('ocupación de un cubo frontal coincide con la proyección analítica (FOV 40°)',()=>{
 const d=8,s=scene('a',{position:[0,1,d],lookAt:[0,1,0]}),m=measureScene(video([s]),s);
 assert.equal(m.evaluated,true);
 // la cara frontal (z=+1) es la más próxima: alto = 2/(2·(d−1)·tan20°)
 const expected=2/(2*(d-1)*TAN);
 assert.ok(Math.abs(m.occupancy.median-expected)<.002,`${m.occupancy.median} ≠ ${expected}`);
 assert.equal(m.cropped,0);assert.equal(m.outOfFrame,0);assert.equal(m.shot,'general');
});

test('sujeto fuera de cuadro y recortado',()=>{
 const away=scene('fuera',{position:[0,1,8],lookAt:[0,1,16]});
 assert.equal(measureScene(video([away]),away).outOfFrame,5);
 const close=scene('cerca',{position:[0,1,2.2],lookAt:[0,1,0]}),m=measureScene(video([close]),close);
 assert.equal(m.cropped,5);assert.ok(m.samples[0].edges.includes('top')&&m.samples[0].edges.includes('left'));
 assert.equal(m.shot,'detail');
});

test('solape con título y con la banda de subtítulos',()=>{
 const title={id:'titulo',type:'text',layout:{top:100,left:80,right:80},props:{text:'Título',fontSize:60}};
 // mira por debajo del cubo: el sujeto sube y entra en la banda del título
 const up=scene('arriba',{position:[0,-1.6,6],lookAt:[0,-1.6,0]},[cube(),title]),m=measureScene(video([up]),up);
 assert.ok(m.titleBand>.08&&m.titleBand<.1);assert.ok(m.titleBandIntrusion>0);
 const down=scene('abajo',{position:[0,3.6,6],lookAt:[0,3.6,0]}),n=measureScene(video([down]),down);
 assert.ok(n.subtitleOverlap>.05);
 const w=measureVideo(video([up,down])).warnings.map(x=>x.scene+':'+x.code);
 assert.ok(w.includes('arriba:TITLE_OVERLAP')&&w.includes('abajo:SUBTITLE_OVERLAP'));
});

test('cobertura del protagonista y «no evaluado»',()=>{
 const a=scene('a',{position:[0,1,8],lookAt:[0,1,0]}),b=scene('b',{position:[0,1,8],lookAt:[0,1,16]}),c=scene('c',undefined),d=scene('d',{position:[0,1,8],lookAt:[0,1,0]},[]);
 const r=measureVideo(video([a,b,c,d]));
 assert.equal(r.protagonist,'objeto');assert.deepEqual(r.coverage.scenes,['a']);
 assert.deepEqual(r.coverage.notEvaluated.map(x=>x.scene),['c','d']);
 assert.match(r.scenes[2].reason,/cámara procedural/);assert.match(r.scenes[3].reason,/sin sujeto/);
});

test('bounds ajustados: un toro tumbado no se infla como esfera',()=>{
 const b=localBox({id:'t',geometry:{type:'torus',radius:1,tube:.1},position:[0,0,0],rotation:[Math.PI/2,0,0]},new Map());
 assert.ok(b.max[1]-b.min[1]<.25,'alto del toro tumbado ≈ 2·tube');
 assert.ok(Math.abs(b.max[0]-1.1)<.01);
});

test('fitOccupancy lleva un plano general pequeño a 45–65 % sin invadir bandas',()=>{
 const title={id:'titulo',type:'text',layout:{top:124,left:76,right:108},props:{text:'Un título corto',fontSize:60}};
 const s=scene('g',{position:[0,1,24],lookAt:[0,1,0],tracks:[{property:'position',keyframes:[{time:0,value:[0,1,24]},{time:4,value:[0,1.2,22],easing:'easeInOut'}]}]},[cube(),title]);
 const v=video([s]);assert.ok(measureScene(v,s).occupancy.median<.2);
 const changes=fitOccupancy(v,{shots:{g:'general'}});assert.equal(changes.length,1);
 const m=measureScene(v,s);
 assert.ok(m.occupancy.median>=.45&&m.occupancy.median<=.65,String(m.occupancy.median));
 assert.equal(m.titleBandIntrusion,0);assert.equal(m.subtitleOverlap,0);assert.equal(m.cropped,0);
 assert.deepEqual(fitOccupancy(v,{shots:{g:'general'}}),[],'idempotente');
});

test('chainCameras elimina el «pop» de la mezcla de continuidad',()=>{
 const a=scene('a',{position:[0,1,8],lookAt:[0,1,0]}),b=scene('b',{position:[.3,1,8.2],lookAt:[0,1.02,0]});
 const v=video([a,b]);assert.equal(renderCamera(v,b,0).blended,true);
 assert.deepEqual(chainCameras(v).map(x=>x.scene),['b']);
 const c0=renderCamera(v,b,0),end=renderCamera(v,a,a.end-a.start-1/30);
 assert.equal(c0.blended,false,'arranca ya en el encuadre final de la escena anterior');
 assert.ok(Math.hypot(...c0.position.map((x,i)=>x-end.position[i]))<1e-3);
 const last=renderCamera(v,b,4);assert.ok(Math.hypot(last.position[0]-.3,last.position[2]-8.2)<1e-3,'termina en su propio encuadre');
 assert.equal(measureScene(v,b).startPop,null);
});

test('presentador: subtítulos sobre las piernas no son aviso; sobre la cara sí',()=>{
 const actor={id:'presentador',type:'character',props:{visualStyle:'cartoon3d',position:[0,0,0],size:3.1,posture:'stand'}};
 const medium=scene('medio',{position:[0,2.25,6.5],lookAt:[0,1.85,0]},[actor]),low=scene('bajo',{position:[0,4.6,6.5],lookAt:[0,4.6,0]},[structuredClone(actor)]);
 const w=measureVideo(video([medium,low])).warnings.map(x=>x.scene+':'+x.code);
 assert.ok(!w.includes('medio:SUBTITLE_OVERLAP')&&!w.includes('medio:SUBJECT_LARGE'),w.join());
 assert.ok(w.includes('bajo:SUBTITLE_OVERLAP'),w.join());
});
