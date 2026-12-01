'use strict';
// La tabla de colocación de órganos existe en TS (render) y en CJS (reparador): deben coincidir.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {place,BOUNDS}=require('./cartoon-organ-placement.cjs');
const ts=fs.readFileSync(path.join(__dirname,'../src/engine/anatomy/AnatomicalPlacement.ts'),'utf8');
const table=name=>{const m=ts.match(new RegExp('const '+name+'[^=]*=\{([^;]*)\};'));return m[1];};
test('torsoSlots TS == TORSO CJS',()=>{
  const slots=Function('return {'+table('torsoSlots')+'}')();
  const cjs=fs.readFileSync(path.join(__dirname,'cartoon-organ-placement.cjs'),'utf8').match(/const TORSO=(\{[^;]*\});/)[1];
  assert.deepEqual(slots,Function('return '+cjs)());
});
test('torsoBounds literales TS == BOUNDS CJS',()=>{
  for(const [,k,v] of table('torsoBounds').matchAll(/(\w+):(\[\[[-\d.,]*\],\[[-\d.,]*\]\])/g)) assert.deepEqual(Function('return '+v)(),BOUNDS[k],k);
});
test('diafragma bajo los pulmones y por delante de la camiseta',()=>{
  const d=place('diaphragm',[0,0,0],3.4),l=place('lungs',[0,0,0],3.4);
  const top=(k,p)=>p.position[1]+BOUNDS[k][1][1]*p.scale,bottom=(k,p)=>p.position[1]+BOUNDS[k][0][1]*p.scale;
  assert.ok(top('diaphragm',d)<=bottom('lungs',l)+0.12,'la cúpula no invade los pulmones');
  assert.ok(d.position[2]>0.29);
});
