import assert from 'node:assert/strict';
import {characterSpan} from '../../src/engine/director/timeline/Continuity';
import {toFrame} from '../../src/engine/director/timeline/TimelineEngine';
import {cartoonRig,characterClock} from '../../src/engine/characters/CartoonCharacter3D';
/**
 * Gait carried across a continuous cut (Continuity.characterSpan → shotGait): the phase on screen at the last frame of a
 * shot must be the one the next shot opens with. The earlier shot's gait is read with the rig's own posture rule
 * (effectivePosture: a postureCycle ending in stand with a locomotion walks on screen), and the actor's size track does not
 * change the carried phase. Videos without postureCycle keep their camera frame for frame (golden below).
 */
type V=[number,number,number];
const fps=30,appearance={realism:'realistic' as const,age:'adult' as const};
const actor=(props:any,tracks:any[]=[])=>({id:'p',type:'character',start:0,props:{visualStyle:'cartoon3d',facing:1.2,size:3.4,position:[0,0,0],appearance,...props},tracks});
const video=(a:any,b:any):any=>({fps,width:1080,height:1920,scenes:[
 {id:'a',start:0,end:2.1,transition:{type:'cut'},camera:{mode:'static',position:[0,2.4,5],lookAt:[0,1.6,0]},entities:[a]},
 {id:'b',start:2.1,end:4,transition:{type:'cut'},camera:{mode:'static',position:[0,2.4,5],lookAt:[0,1.6,0]},entities:[b]}]});
// Rig at a global frame, with the clock EntityRenderer gives it (continuous Sequence from span.start, appear, shot, earlier shots).
const rigAt=(v:any,frame:number)=>{const s=v.scenes.find((s:any)=>frame<toFrame(s.end,fps)),sp=characterSpan(v,s,'p')!,start=toFrame(s.start,fps),appear=start-sp.start;
 const e=s.entities[0];return cartoonRig(e.props,characterClock(frame-sp.start,fps,appear,e.props,toFrame(s.end,fps)-start,sp.before));};
const legs=(r:ReturnType<typeof cartoonRig>)=>r.pose.legs.flatMap(l=>[l.knee,l.ankle] as V[]);
const jump=(v:any,f:number)=>Math.max(...legs(rigAt(v,f)).map((q,i)=>{const p=legs(rigAt(v,f-1))[i];return Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);}));
const cut=toFrame(2.1,fps),walk={action:'walk'},loco={locomotion:{gait:'walk',travel:'inPlace'}};
const step=(v:any)=>Math.max(...[cut-6,cut-3,cut+3,cut+6].map(f=>jump(v,f)));
const cases:[string,any][]=[
 ['locomotion → implicit walk',video(actor(loco),actor(walk))],
 ['postureCycle squat→stand + locomotion → implicit walk',video(actor({...loco,postureCycle:{from:'squat',to:'stand',period:2}}),actor(walk))],
 ['posture squat + postureCycle squat→stand + locomotion → implicit walk',video(actor({...loco,posture:'squat',postureCycle:{from:'squat',to:'stand',period:2}}),actor(walk))],
 ['walk + size track → implicit walk',video(actor(walk,[{property:'size',keyframes:[{time:0,value:3.4},{time:2.1,value:5}]}]),actor({...walk,size:5}))],
 ['locomotion + size track → implicit walk',video(actor(loco,[{property:'size',keyframes:[{time:0,value:3.4},{time:2.1,value:5}]}]),actor({...walk,size:5}))]];
for(const [name,v] of cases){
 const j=jump(v,cut),s=step(v),sp=characterSpan(v,v.scenes[1],'p')!;
 console.log(`${name}: carried ${JSON.stringify(sp.before.map(b=>b.gait??b.locomotion?.gait??'-'))}, leg jump at cut ${j.toFixed(3)} (stride step ≤ ${s.toFixed(3)})`);
 assert.ok(j<=1.5*s+1e-9,`${name}: the stride pops at the cut (${j.toFixed(3)} > 1.5 × ${s.toFixed(3)})`);
}
// A postureCycle whose effective posture is not stand shows no gait, so nothing is carried (the next walk starts its own phase).
{const v=video(actor({...loco,postureCycle:{from:'stand',to:'squat',period:2}}),actor(walk));
 assert.deepEqual(characterSpan(v,v.scenes[1],'p')!.before,[{frames:63,gait:undefined}]);
 assert.equal(rigAt(v,cut-1).loco,undefined,'the rig squats, no gait on screen');}
// Without postureCycle the carried gait is the previous rule (standing walk/run or locomotion, nothing in other postures).
for(const posture of [undefined,'stand','sit','squat'])for(const extra of [{action:'idle'},walk,{action:'run'},loco]){
 const v=video(actor({...extra,...(posture&&{posture})}),actor(walk)),b=characterSpan(v,v.scenes[1],'p')!.before[0],q=v.scenes[0].entities[0].props;
 const old=(q.posture??'stand')!=='stand'?{}:q.locomotion?{locomotion:q.locomotion}:q.action==='walk'||q.action==='run'?{gait:q.action}:{};
 assert.deepEqual(b,{frames:63,gait:undefined,...old},`${posture}/${q.action}: carried gait unchanged`);}
console.log('continuity-gait-carry-smoke OK');
