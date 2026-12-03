import assert from 'node:assert/strict';
import {profileCamera,profileLead} from '../../src/engine/camera/ProfileFraming';
import {cameraAt} from '../../src/engine/director/timeline/Continuity';
import {bodyLook} from '../../src/engine/characters/Appearance';
/** Profile face closeups get looking room: the face (front of the head, where nose and mouth are) moves from the frame edge toward the centre. */
type V=[number,number,number];
const appearance={realism:'realistic' as const,age:'adult' as const};
const scene=(facing:number,position:V,lookAt:V,extra:any={}):any=>({id:'s',start:0,end:2,camera:{mode:'static',position,lookAt},
 entities:[{id:'p',type:'character',start:0,props:{visualStyle:'cartoon3d',action:'laugh',facing,size:3.4,position:[0,0,0],appearance},tracks:[],...extra}]});
// Horizontal screen position (−1 left … 1 right, 9:16, vertical FOV 40°) of the face front of the actor at the origin.
const faceX=(c:{position:V;lookAt:V},facing:number)=>{
 const r=.55*bodyLook(appearance).head,face:V=[Math.sin(facing)*r,c.lookAt[1],Math.cos(facing)*r];
 const fw=[c.lookAt[0]-c.position[0],0,c.lookAt[2]-c.position[2]],n=Math.hypot(fw[0],fw[2]),right=[-fw[2]/n,fw[0]/n],d=[face[0]-c.position[0],face[2]-c.position[2]];
 const x=d[0]*right[0]+d[1]*right[1],z=(d[0]*fw[0]+d[1]*fw[2])/n;return x/z/(Math.tan(20*Math.PI/180)*9/16);
};
for(const [f,pos,look] of [[1.2,[0,2.45,1.45],[0,2.42,0]],[-1.4,[.2,2.2,1.2],[0,2.45,0]],[1.2,[0,2.15,1.3],[0,2.42,0]]] as [number,V,V][]){
 const s=scene(f,pos,look),before=faceX({position:pos,lookAt:look},f),after=faceX(cameraAt(s,0)!,f);
 assert.ok(Math.abs(after)<Math.abs(before)-.25,`facing ${f}: face ${before.toFixed(2)} → ${after.toFixed(2)} must move toward the centre`);
 assert.ok(Math.abs(after)<.55,`facing ${f}: face must sit inside the central band (${after.toFixed(2)})`);
 const c=profileCamera(s)!;   // truck only: same distance and angle
 assert.deepEqual(c.position!.map((v,i)=>+(v-c.lookAt![i]).toFixed(9)),pos.map((v,i)=>+(v-look[i]).toFixed(9)));
 console.log(`facing ${f}: face x ${before.toFixed(2)} → ${after.toFixed(2)}`);
}
// unchanged: frontal, 3/4, wide shot, animated facing, two actors
assert.equal(profileLead(scene(0,[0,2.45,1.45],[0,2.42,0])),null);
assert.equal(profileLead(scene(.6,[0,2.45,1.45],[0,2.42,0])),null);
assert.equal(profileLead(scene(1.2,[1,2.5,6],[0,2,0])),null);
assert.equal(profileLead(scene(1.2,[0,2.45,1.45],[0,2.42,0],{tracks:[{property:'facing',keyframes:[{time:0,value:1.2}]}]})),null);
const two=scene(1.2,[0,2.45,1.45],[0,2.42,0]);two.entities.push({...two.entities[0],id:'q'});assert.equal(profileLead(two),null);
const s0=scene(0,[0,2.45,1.45],[0,2.42,0]);assert.equal(profileCamera(s0),s0.camera);
console.log('profile-framing-smoke OK');
