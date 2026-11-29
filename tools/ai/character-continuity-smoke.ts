import assert from 'node:assert/strict';
import {cartoonRig,characterClock,postureWeight} from '../../src/engine/characters/CartoonCharacter3D';
import {upperToLocal,type Posture} from '../../src/engine/characters/BodyPosture';
type V=[number,number,number];
const dist=(a:V,b:V)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
/**
 * Frame-to-frame continuity of the whole cartoon rig (legs, trunk, arms, bounce, knee caps) through posture
 * transitions, contacts and muscle highlights. A one-frame pop of a hand or the trunk is a visible jump.
 */
type Case={name:string,props:Parameters<typeof cartoonRig>[0]};
const cases:Case[]=[];
const transitions:[Posture,Posture][]=[['stand','sit'],['sit','stand'],['stand','sitCrossLegs'],['sitCrossLegs','stand'],['sit','sitCrossLegs'],['stand','squat'],['squat','stand'],['stand','kneel'],['kneel','stand']];
for(const [from,to] of transitions){
 cases.push({name:`${from}→${to}`,props:{action:'idle',posture:to,postureFrom:from}});
 cases.push({name:`${from}→${to} talk`,props:{action:'talk',posture:to,postureFrom:from}});
 cases.push({name:`${from}→${to} + leg muscles`,props:{action:'idle',posture:to,postureFrom:from,muscles:[{group:'quadriceps',start:.5,end:2}]}});
}
for(const touch of ['knee','thigh','shin','chest'] as const){
 cases.push({name:`stand touch ${touch}`,props:{action:'idle',posture:'stand',bodyTouch:touch}});
 cases.push({name:`sit→stand touch ${touch}`,props:{action:'idle',posture:'stand',postureFrom:'sit',bodyTouch:touch}});
 cases.push({name:`stand→sitCrossLegs touch ${touch}`,props:{action:'idle',posture:'sitCrossLegs',postureFrom:'stand',bodyTouch:touch}});
}
const fps=30;
type Sample={hands:V[],elbows:V[],shoulders:V[],legs:V[],bounce:number,knee:number[],lean:number};
function sample(p:Case['props'],frame:number):Sample{
 const rig=cartoonRig(p,characterClock(frame,fps,0,{}));
 const up=(q:V)=>upperToLocal(q,rig.upper);
 return {hands:rig.arms.map(a=>up(a.hand as V)),elbows:rig.arms.map(a=>up(a.elbow as V)),shoulders:rig.arms.map(a=>up(a.shoulder as V)),legs:rig.pose.legs.flatMap(l=>[l.knee,l.ankle,l.toe] as V[]),bounce:rig.bounce,knee:rig.kneeCap,lean:rig.upper.lean};
}
const pts=(x:Sample)=>({hand:x.hands,elbow:x.elbows,shoulder:x.shoulders,leg:x.legs});
const acc=(a:V,b:V,c:V)=>Math.hypot(c[0]-2*b[0]+a[0],c[1]-2*b[1]+a[1],c[2]-2*b[2]+a[2]);
for(const c of cases){
 const S=Array.from({length:fps*3.5+1},(_,f)=>sample(c.props,f));
 const speed={hand:0,elbow:0,shoulder:0,leg:0},pop={hand:0,elbow:0,shoulder:0,leg:0},where={hand:0,elbow:0,shoulder:0,leg:0};let bounce=0,knee=0,lean=0;
 for(let f=1;f<S.length;f++){const A=pts(S[f-1]),B=pts(S[f]);
  for(const k of Object.keys(speed) as (keyof typeof speed)[])speed[k]=Math.max(speed[k],...B[k].map((q,i)=>dist(q,A[k][i])));
  if(f+1<S.length){const C=pts(S[f+1]);for(const k of Object.keys(pop) as (keyof typeof pop)[]){const v=Math.max(...B[k].map((q,i)=>acc(A[k][i],q,C[k][i])));if(v>pop[k]){pop[k]=v;where[k]=f;}}}
  bounce=Math.max(bounce,Math.abs(S[f].bounce-S[f-1].bounce));knee=Math.max(knee,...S[f].knee.map((k,i)=>Math.abs(k-S[f-1].knee[i])));lean=Math.max(lean,Math.abs(S[f].lean-S[f-1].lean));}
 // A pop is a one-frame change of velocity (second difference of position). Smooth gestures stay well below 0.06
 // character units/frame² at 30 fps; the historical arm pops were 0.3–0.9 in a single frame.
 for(const k of Object.keys(pop) as (keyof typeof pop)[]){
  // Elbows get extra margin: near full extension the two-bone IK has a high (but continuous) gain.
  assert.ok(pop[k]<(k==='elbow'?.15:.06),`${c.name}: ${k} pops ${pop[k].toFixed(3)} at frame ${where[k]}`);
  assert.ok(speed[k]<.2,`${c.name}: ${k} moves ${speed[k].toFixed(3)} in one frame`);}
 assert.ok(bounce<.006,`${c.name}: bounce jumps ${bounce.toFixed(4)}`);
 assert.ok(knee<.6,`${c.name}: knee cap pops ${knee.toFixed(3)}`);
 assert.ok(lean<.12,`${c.name}: lean jumps ${lean.toFixed(3)}`);
}
// Posture weights are continuous and reach their end values.
const seated=(p:string)=>['sit','sitCrossLegs','kneel'].includes(p);
assert.equal(postureWeight(seated,'sit','stand',0),0);assert.equal(postureWeight(seated,'sit','stand',1),1);assert.equal(postureWeight(seated,'stand','sit',0),1);assert.equal(postureWeight(seated,'stand','sit',1),0);
assert.equal(postureWeight(seated,'sitCrossLegs','sit',.5),1);assert.equal(postureWeight(seated,'sit',undefined,0),1);
for(let k=0;k<1;k+=.01)assert.ok(Math.abs(postureWeight(seated,'sit','stand',k+.01)-postureWeight(seated,'sit','stand',k))<.05);
// Straight standing legs show no knee cap; a seated leg shows it fully.
assert.deepEqual(cartoonRig({posture:'stand'},characterClock(0,fps,0,{})).kneeCap,[0,0]);
assert.deepEqual(cartoonRig({posture:'sit'},characterClock(0,fps,0,{})).kneeCap,[1,1]);
// Determinism.
assert.deepEqual(cartoonRig(cases[0].props,characterClock(17,fps,0,{})),cartoonRig(cases[0].props,characterClock(17,fps,0,{})));
console.log(`character continuity smoke OK (${cases.length} cases)`);

