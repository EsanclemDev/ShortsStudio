const test=require('node:test');const assert=require('node:assert');
const {locomotionTravel,inspect}=require('./spatial.cjs');
test('locomotionTravel: inPlace no desplaza y forward avanza a speedU (jog ≈1.905 u/s)',()=>{
 assert.equal(locomotionTravel({gait:'jog'},3),0);
 assert.ok(Math.abs(locomotionTravel({gait:'jog',travel:'forward'},2)-2*1.9048)<1e-3);
 const slow=locomotionTravel({gait:'jog',travel:'forward',slowMotion:[{start:0,end:2,timeScale:.5}]},2);
 assert.ok(Math.abs(slow-1.9048)<1e-3);
});
test('inspect: cámara de seguimiento que acompaña a un corredor con travel forward no da recorte; cámara fija sí',()=>{
 const runner={id:'r',type:'character',start:0,end:8,props:{visualStyle:'cartoon3d',facing:Math.PI/2,position:[0,0,0],size:3.2,locomotion:{gait:'jog',travel:'forward'}}};
 const v=k=>({width:1920,height:1080,scenes:[{id:'s',start:0,end:8,environment:'healthy',camera:{mode:'static',position:[0,1.5,8],lookAt:[0,1.3,0],...(k?{tracks:[{property:'position',keyframes:[{time:0,value:[0,1.5,8]},{time:8,value:[14.3,1.5,8]}]},{property:'lookAt',keyframes:[{time:0,value:[0,1.3,0]},{time:8,value:[14.3,1.3,0]}]}]}:{})},entities:[runner]}]});
 assert.equal(inspect(v(true)).critical,0);
 assert.ok(inspect(v(false)).critical>0);
});
