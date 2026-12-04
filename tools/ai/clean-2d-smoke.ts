import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Character,pointWrist,POINT_TARGET} from '../../src/engine/characters/Character';
import {withHandProp,blendedPose,mixPose} from '../../src/engine/characters/Character3D';
import {squashStretch} from '../../src/engine/characters/SquashStretch';
import {getCharacterPose,bounce} from '../../src/engine/animations/characterAnimations';
import {HAND_SHAPES,POINT_THUMB,morphShape} from '../../src/engine/characters/Hand';
import {EntitySchema} from '../../src/engine/director/schemas/EntitySchema';
// Personaje 2D en línea limpia: sin textura de cera ni halo blanco, sombreado en 2 tonos y squash & stretch determinista.
const sticker=renderToStaticMarkup(React.createElement(Character,{}));
const clean=renderToStaticMarkup(React.createElement(Character,{appearance:{lineStyle:'clean'}}));
assert.ok(sticker.includes('url(#crayon)'),'sticker (por defecto) intacto');
assert.ok(!clean.includes('url(#crayon)')&&!clean.includes('stroke="#ffffff"'),'clean sin cera ni halo');
for(const id of ['shirt','shorts','head','hair','shoe-1','shoe1'])assert.ok(clean.includes(`clip-path="url(#${id})"`),id);
assert.ok(clean.includes('#2b1d5c'),'segundo tono');
// Bote de carrera: aplasta al tocar el suelo, estira en el aire, acotado y determinista.
const off=(t:number)=>bounce(getCharacterPose('run',t));
const ss=Array.from({length:120},(_,i)=>squashStretch(off,i/30));
const sy=ss.map(s=>s.sy);
assert.ok(Math.min(...sy)<.97&&Math.max(...sy)>1.02,`squash ${Math.min(...sy)} stretch ${Math.max(...sy)}`);
assert.ok(sy.every(v=>v>=.86&&v<=1.1));
assert.ok(ss.every(s=>Math.abs(s.sx*Math.sqrt(s.sy)-1)<1e-9));
assert.deepEqual(squashStretch(off,1.234),squashStretch(off,1.234));
const still=squashStretch(()=>0,2);assert.equal(still.sy,1);
assert.ok(EntitySchema.safeParse({id:'p',type:'character',props:{visualStyle:'cartoon2d',appearance:{lineStyle:'clean'}}}).success,'esquema admite lineStyle');
// Cara 2D derivada de la acción: sonrisa sólo en gestos alegres, no fija.
const mood=(a:Parameters<typeof getCharacterPose>[0])=>getCharacterPose(a,1.2).expression;
for(const a of ['celebrate','thumbsUp','wave','dance','flex'] as const)assert.equal(mood(a),'happy',a);
for(const a of ['idle','walk','run','talk','point','drink','climb'] as const)assert.equal(mood(a),'neutral',a);
assert.equal(mood('surprised'),'surprised');assert.equal(mood('exhausted'),'tired');
const talk=Array.from({length:30},(_,i)=>getCharacterPose('talk',i/30).mouthOpen??0);assert.ok(Math.max(...talk)-Math.min(...talk)>.5,'talk mueve la boca');
const svg=(p:object)=>renderToStaticMarkup(React.createElement(Character,{appearance:{lineStyle:'clean'},...p}));
const faces=['happy','neutral','surprised','tired','confused','effort'].map(e=>svg({expression:e,mouthOpen:0}));
assert.equal(new Set(faces).size,faces.length,'cada expresión dibuja una cara distinta');
assert.notEqual(svg({expression:'neutral',mouthOpen:0}),svg({expression:'neutral',mouthOpen:.8}),'la boca neutra habla');
const mid=svg({expression:'surprised',expressionFrom:'neutral',expressionBlend:.5});
assert.ok(mid.includes('opacity="0.5"')&&mid!==svg({expression:'surprised'}),'fundido de cara');
assert.equal(svg({expression:'surprised',expressionFrom:'neutral',expressionBlend:1}),svg({expression:'surprised'}),'fundido terminado = cara final');
// El esquema admite cara explícita en 2D (sólo expression/expressionFrom/expressionBlend; el resto de la actuación sigue exigiendo cartoon3d).
assert.ok(EntitySchema.safeParse({id:'p',type:'character',props:{visualStyle:'cartoon2d',expression:'confused',expressionFrom:'happy',expressionBlend:.4}}).success,'expression en 2D');
assert.ok(!EntitySchema.safeParse({id:'p',type:'character',props:{visualStyle:'cartoon2d',facing:1}}).success,'facing sigue exigiendo cartoon3d');
// Mano point: índice claramente más largo que los nudillos plegados y en el borde del puño (centrado se lee como el dedo corazón); pulgar recogido dentro de la silueta.
const pts=(d:string)=>[...d.matchAll(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)].map(m=>[+m[1],+m[2]]);
const pt=pts(HAND_SHAPES.point),xs=pt.map(p=>p[0]),ys=pt.map(p=>p[1]);
const [x0,x1,y0,y1]=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
const tip=pt.find(p=>p[1]===y0)!,knuckles=Math.min(...pt.filter(p=>p[0]>tip[0]+12).map(p=>p[1]));
assert.ok(knuckles-y0>=(y1-y0)*.4,`índice ${knuckles-y0} px sobre los nudillos (alto ${y1-y0})`);
assert.ok(tip[0]<x0+(x1-x0)*.4,`índice en el borde, no centrado (x ${tip[0]} en [${x0},${x1}])`);
assert.ok(pts(POINT_THUMB).every(([x,y])=>x>=x0&&x<=x1&&y>=knuckles&&y<=y1),'pulgar recogido bajo los nudillos');
const twoHands=svg({rightHand:'point',leftHand:'point'});
const clips=[...twoHands.matchAll(/<clipPath id="(hand[^"]*)"/g)].map(m=>m[1]);
assert.ok(clips.length===2&&new Set(clips).size===2,'mano clean con cel y clip único por mano');
assert.ok(renderToStaticMarkup(React.createElement(Character,{rightHand:'point'})).includes('url(#crayon)'),'point sticker conserva la cera');
// Luz del cel de las manos fija en pantalla (arriba-izquierda): la izquierda se dibuja espejada (scale(-1)), así que su desplazamiento local va en x opuesta.
const lights=(m:string)=>[...m.matchAll(/clip-path="url\(#hand[^"]*\)">(?:<path[^>]*><\/path>){2}<path[^>]*transform="translate\(([-\d.e]+) ([-\d.e]+)\)"/g)].map(x=>[+x[1],+x[2]]);
assert.deepEqual(lights(svg({})),[[8,-6],[-8,-6]],'luz de ambas manos desde el mismo lado del mundo');
// Índice point: con el antebrazo lejos del objetivo la muñeca gira como mucho 60°; con aim por defecto (0 = arriba) el índice sube.
const cta=getCharacterPose('point',1) as {rightArm:number;rightElbow:number};
const fa=(cta.rightArm+cta.rightElbow)*Math.PI/180,fwd=Math.atan2(-30*Math.cos(fa)-70*Math.sin(fa),-(-30*Math.sin(fa)+70*Math.cos(fa)))*180/Math.PI;
const r=pointWrist(1,cta.rightArm+cta.rightElbow,70);
assert.ok(Math.abs(fwd-r)<=60+1e-9&&Math.abs(r)>20,`índice ${r.toFixed(1)}° vs antebrazo ${fwd.toFixed(1)}°`);
assert.ok(Math.abs(pointWrist(-1,-(cta.rightArm+cta.rightElbow),70)+r)<1e-9,'simétrico en la mano izquierda');
assert.equal(pointWrist(1,cta.rightArm+cta.rightElbow,70,0,-30),-30,'antebrazo hacia cámara (escorzo total): índice directo al objetivo');
// G4: en el CTA el antebrazo gira hacia la franja de texto sobre la cabeza (POINT_TARGET) y el índice apunta a ella, sin tapar la cara.
const ctaSvg=svg({rightArm:cta.rightArm,rightElbow:cta.rightElbow,rightHand:'point'});
const rot=[...ctaSvg.matchAll(/translate\(65 80\)\s+rotate\(([-\d.e]+)\)[\s\S]*?rotate\(([-\d.e]+)\) scale\(1 1\)/g)][0];
const elbow=+rot[1],ri=+rot[2],R=(d:number)=>d*Math.PI/180,deg=(x:number,y:number)=>Math.atan2(x,-y)*180/Math.PI;
const E=[420+65*Math.cos(R(-85))-80*Math.sin(R(-85)),390+65*Math.sin(R(-85))+80*Math.cos(R(-85))],ft=R(-85+elbow);
const W=[E[0]-30*Math.cos(ft)-70*Math.sin(ft),E[1]-30*Math.sin(ft)+70*Math.cos(ft)];
const toBox=deg(POINT_TARGET[0]-W[0],POINT_TARGET[1]-W[1]);
assert.ok(Math.abs(ri-toBox)<1,`índice ${ri.toFixed(1)}° hacia la caja ${toBox.toFixed(1)}°`);
const foreDir=deg(W[0]-E[0],W[1]-E[1]),eBox=deg(POINT_TARGET[0]-E[0],POINT_TARGET[1]-E[1]);
assert.ok(Math.abs(foreDir-eBox)<45&&Math.abs(fwd-eBox)>100,`antebrazo ${foreDir.toFixed(1)}° hacia la caja ${eBox.toFixed(1)}° (pose ${fwd.toFixed(1)}°)`);
assert.ok(((W[0]-300)/160)**2+((W[1]-220)/145)**2>1.3,'la muñeca queda fuera de la cabeza');
assert.ok(lights(ctaSvg).every(([x,y],i)=>i===0||Math.abs(x*Math.cos(R(ri))-y*Math.sin(R(ri))+8)<1e-6),'la luz de la mano girada sigue arriba-izquierda');
// [B] Fundido de forma: UNA mano intermedia (no dos capas), continua y que acaba exactamente en la forma final.
const xy=(d:string)=>pts(d);
for(const [f,t] of [['fist','point'],['open','point'],['point','thumbsUp']] as const){
  const steps=Array.from({length:7},(_,i)=>xy(morphShape(f,t,i/6)));
  const jump=Math.max(...steps.slice(1).map((q,i)=>Math.max(...q.map((p,j)=>Math.hypot(p[0]-steps[i][j][0],p[1]-steps[i][j][1])))));
  assert.ok(jump<30,`${f}→${t}: salto ${jump.toFixed(1)} px por frame (fundido de 6 frames)`);
}
for(const style of [{},{appearance:{lineStyle:'clean' as const}}]){
  const m=renderToStaticMarkup(React.createElement(Character,{...style,rightHand:'point',rightHandFrom:'open',gestureBlend:.5}));
  assert.ok(m.includes(morphShape('open','point',.5)),'a mitad se dibuja la forma intermedia');
  assert.ok(!m.includes(HAND_SHAPES.open.trim().slice(0,20))&&!m.includes(HAND_SHAPES.point.trim().slice(0,20)),'sin capas de las formas de partida/llegada');
  assert.equal(renderToStaticMarkup(React.createElement(Character,{...style,rightHand:'point',rightHandFrom:'open',gestureBlend:1})),renderToStaticMarkup(React.createElement(Character,{...style,rightHand:'point'})),'fundido terminado = mano final');
}
const midClean=svg({rightHand:'point',rightHandFrom:'fist',gestureBlend:.5});
assert.equal([...midClean.matchAll(/<clipPath id="hand/g)].length,2,'clean: un cel por mano también a mitad del fundido');
console.log('clean-2d-smoke OK');
// Objetos de mano sólo en acciones que los usan (curl); nunca en estados genéricos como exhausted.
for(const a of ['exhausted','idle','talk','walk','run'] as const)assert.ok(!getCharacterPose(a,1.2).dumbbells,`${a} sin mancuernas`);
assert.ok(getCharacterPose('bicepsCurl',1.2).dumbbells,'bicepsCurl con mancuernas');
// handProp: por defecto la acción decide; 'none' quita y 'dumbbells' fuerza las mancuernas del personaje 2D.
{
  const curl=getCharacterPose('bicepsCurl',1.2),idle=getCharacterPose('idle',1.2);
  assert.equal(withHandProp(idle),idle,'sin handProp la pose es la misma');
  assert.ok(withHandProp(curl).dumbbells&&!withHandProp(curl,'none').dumbbells,'none quita las mancuernas en bicepsCurl');
  assert.ok(withHandProp(idle,'dumbbells').dumbbells,'dumbbells fuerza en idle');
  const svgOf=(p:object)=>renderToStaticMarkup(React.createElement(Character,p));
  assert.ok(svgOf(withHandProp(idle,'dumbbells')).length>svgOf(idle).length,'Character dibuja las mancuernas forzadas');
  // Fundidos: el objeto de mano sale/entra con el peso de la mezcla (opacidad y escala), como heldObject.
  for(const k of [0,.3,.5,.99]){
    for(const to of ['exhausted','flex','celebrate','walk','run','talk'] as const){
      const p=blendedPose(to,'bicepsCurl',k,1.2);
      assert.ok(p.dumbbells&&(k===0?p.dumbbellsWeight===undefined:Math.abs(p.dumbbellsWeight!-(1-k))<1e-9),`bicepsCurl→${to} k=${k} mancuernas al ${1-k}`);
    }
    const q=blendedPose('bicepsCurl','exhausted',k,1.2);
    assert.ok(k===0?!q.dumbbells:q.dumbbells&&Math.abs(q.dumbbellsWeight!-k)<1e-9,`exhausted→bicepsCurl k=${k} mancuernas al ${k}`);
    assert.ok(!withHandProp(blendedPose('bicepsCurl','idle',k,1.2),'none').dumbbells&&withHandProp(blendedPose('exhausted','bicepsCurl',k,1.2),'dumbbells').dumbbells,`handProp manda en el fundido k=${k}`);
    assert.equal(withHandProp(blendedPose('exhausted','bicepsCurl',k,1.2),'dumbbells').dumbbellsWeight,undefined,`handProp dumbbells enteras k=${k}`);
  }
  // Sin cambio de objeto (misma acción, restPhase) no aparece peso; el peso sobrevive a un segundo mixPose (restPhase en el empalme).
  assert.equal(mixPose(curl,getCharacterPose('bicepsCurl',0),.4).dumbbellsWeight,undefined,'curl con restPhase: mancuernas enteras');
  assert.ok(Math.abs(mixPose(blendedPose('exhausted','bicepsCurl',.3,1.2),blendedPose('exhausted','bicepsCurl',.3,0),.4).dumbbellsWeight!-.7)<1e-9,'restPhase conserva el peso');
  const half=svgOf({dumbbells:true,dumbbellsWeight:.5});
  assert.ok(half.includes('scale(0.8)')&&half.includes('opacity="0.5"'),'Character funde las mancuernas');
  assert.equal(svgOf({dumbbells:true,dumbbellsWeight:1}),svgOf({dumbbells:true}),'peso 1 = mancuernas enteras byte a byte');
}
const hp=(v:unknown)=>EntitySchema.safeParse({id:'p',type:'character',props:{visualStyle:'cartoon2d',handProp:v}}).success;
assert.ok(hp('dumbbells')&&hp('none')&&!hp('barbell'),'esquema handProp');
console.log('handProp OK');
