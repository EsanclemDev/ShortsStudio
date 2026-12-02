import assert from 'node:assert/strict';
import {resolveFrame,entityEndFrame} from '../../src/engine/director/timeline/TimelineEngine';
import {validateVideo} from '../../src/engine/director/VideoValidator';
import {characterSpan} from '../../src/engine/director/timeline/Continuity';
import {compileJourney} from '../../src/engine/anatomy/AnatomicalJourney';
import type {SceneConfig} from '../../src/engine/director/VideoTypes';
/** Scene boundaries off the frame grid must not drop entities on the scene's last frame (float rounding of end-start). */
const text=(id:string)=>({id,type:'text',props:{text:id,color:'#FFFFFF',fontSize:50},layout:{top:200,left:80,right:80}});
const video=validateVideo({schemaVersion:1,id:'t',title:'t',fps:30,width:1080,height:1920,duration:6,scenes:[
 {id:'a',start:0,end:4.75,environment:'studio',entities:[text('a1')]},
 {id:'b',start:4.75,end:6,environment:'studio',entities:[{...text('b1'),end:1.25}]}]});
for(let f=0;f<180;f++){const s=resolveFrame(video,f);assert.equal(s.entities.length,1,`frame ${f} (${s.scene.id}) lost its entity`);}
// 9.4→11.75 is the historical case: 2.35*30 rounds to 70 although the scene spans 71 frames.
assert.equal(entityEndFrame(undefined,9.4,11.75,30),71);assert.equal(entityEndFrame(11.75-9.4,9.4,11.75,30),71);assert.equal(entityEndFrame(1,9.4,11.75,30),30);
// Journey keeps organ state tracks (color) while it owns opacity/transform.
const scene={id:'j',start:0,end:3.5,environment:'healthy',entities:[
 {id:'host',type:'character',props:{visualStyle:'cartoon3d',position:[0,0,0],size:3.2,billboard:false,opacity:1}},
 {id:'brain',type:'anatomy',props:{type:'brain',position:[0,0,0],scale:1,color:'#EF4444'},tracks:[{property:'color',keyframes:[{time:0,value:'#EF4444'},{time:3,value:'#60A5FA'}]}]}]} as unknown as SceneConfig;
const out=compileJourney(scene,'host',{brain:'brain'},[{time:0,target:'body'},{time:1.6,target:'brain'},{time:3.5,target:'brain'}]);
const props=out.entities.find(e=>e.id==='brain')!.tracks!.map(t=>t.property).sort();
assert.deepEqual(props,['color','opacity']);
// cartoon3d host: the brain sits inside the 3D head (head centre at 2.72*size/3.4), not in the chest.
const brain=out.entities.find(e=>e.id==='brain')!.props as {position:number[];scale:number};const k=3.2/3.4,centreY=brain.position[1]+1.05*brain.scale;
assert.ok(Math.abs(centreY-2.72*k)<.63*k*.5,'brain centre '+centreY+' outside the cartoon3d head');
assert.throws(()=>compileJourney({...scene,entities:[scene.entities[0],{...scene.entities[1],tracks:[{property:'opacity',keyframes:[{time:0,value:1}]}]}]} as SceneConfig,'host',{brain:'brain'},[{time:0,target:'body'},{time:1.6,target:'brain'}]));
// Continuous presenter across scenes whose boundaries round differently (8.78→263, 12.86→386, 4.08 s→122):
// the span must reach the scene's own last frame and chain into the next scene.
{const pres={id:'p',type:'character',props:{visualStyle:'cartoon3d',action:'talk'}};
 const v=validateVideo({schemaVersion:1,id:'c',title:'c',fps:30,width:1080,height:1920,duration:16,scenes:[
  {id:'a',environment:'studio',start:0,end:8.78,entities:[pres]},{id:'b',environment:'studio',start:8.78,end:12.86,entities:[pres]},{id:'c',environment:'studio',start:12.86,end:16,entities:[pres]}]});
 const span=characterSpan(v as any,v.scenes[1] as any,'p')!;
 assert.equal(span.end,480,'presenter span must chain to the video end');
 assert.deepEqual(span.before,[{frames:263,gait:undefined}],'previous shots of the span, in frames (gait phase carries across the cut)');
 assert.ok(resolveFrame(v as any,385).entities.some(e=>e.id==='p'),'presenter on the last frame of scene b');}
console.log('timeline-boundary-smoke OK');
