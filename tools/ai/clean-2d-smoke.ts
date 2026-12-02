import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Character} from '../../src/engine/characters/Character';
import {squashStretch} from '../../src/engine/characters/SquashStretch';
import {getCharacterPose,bounce} from '../../src/engine/animations/characterAnimations';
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
console.log('clean-2d-smoke OK');
