const test=require('node:test'),assert=require('node:assert');
const {repair,place}=require('./cartoon-organ-placement.cjs');
const LUNGS=[[-1.3,-.1,-.6],[1.3,2.4,.6]];
const scene=()=>({video:{scenes:[{id:'s1',start:0,end:4,entities:[
 {id:'host',type:'character',props:{visualStyle:'cartoon3d',size:3.4,position:[0,0,0]},tracks:[{property:'position',keyframes:[{time:0,value:[0,0,0]},{time:4,value:[0,0,0]}]}]},
 {id:'lungs',type:'anatomy',props:{type:'lungs',position:[0,1.45,.25],scale:.35},tracks:[{property:'scale',keyframes:[{time:0,value:.35},{time:2,value:.42}]}]}]}]}});
test('hand-placed lungs land inside the cartoon3d chest',()=>{
 const v=scene().video;assert.equal(repair(v).length,1);
 const e=v.scenes[0].entities[1],{position:p,scale:s}=e.props,k=1;
 const xMin=p[0]+LUNGS[0][0]*s,xMax=p[0]+LUNGS[1][0]*s,yMin=p[1]+LUNGS[0][1]*s,yMax=p[1]+LUNGS[1][1]*s;
 assert.ok(xMin>=-.49*k&&xMax<=.49*k,'inside torso width');
 assert.ok(yMin>=1.07*k&&yMax<=2.22*k,'between waist and shoulders');
 assert.ok(Math.abs(e.tracks[0].keyframes[1].value/s-.42/.35)<1e-3,'scale track kept proportional');
});
test('repair is idempotent',()=>{
 const v=scene().video;repair(v);const once=JSON.stringify(v);
 assert.equal(repair(v).length,0);assert.equal(JSON.stringify(v),once);
});
test('skips scenes with two characters or non cartoon3d',()=>{
 const v=scene().video;v.scenes[0].entities[0].props.visualStyle='2d';assert.equal(repair(v).length,0);
});
test('heart sits on the character left, brain in the head',()=>{
 assert.ok(place('heart',[0,0,0],3.4).position[0]>0);
 assert.ok(place('brain',[0,0,0],3.4).position[1]>2.1);
});
test('estómago bajo la cúpula del diafragma e intestinos sobre el suelo pélvico',()=>{
 const {BOUNDS}=require('./cartoon-organ-placement.cjs'),box=k=>{const p=place(k,[0,0,0],3.4);return [0,1].map(i=>[0,1].map(j=>p.position[i]+BOUNDS[k][j][i]*p.scale));};
 const [[dx0,dx1],[,dy1]]=box('diaphragm'),[[sx0,sx1],[,sy1]]=box('stomach'),[,[iy0]]=box('intestines'),[,[hy0]]=box('heart');
 assert.ok(sx0>=dx0&&sx1<=dx1,`estómago dentro del ancho de la cúpula: ${sx1.toFixed(3)} > ${dx1.toFixed(3)}`);
 assert.ok(sy1<=Math.min(dy1,hy0),'estómago sin asomar por encima de la cúpula ni del corazón');
 // HIP_Y 1,08 (BodyPosture.ts): el suelo pélvico queda ~0,1 por debajo de la cadera; más abajo los intestinos caen sobre la entrepierna del pantalón
 assert.ok(iy0>=1.08-.1,`intestinos bajo la cadera: ${iy0.toFixed(3)}`);
});
