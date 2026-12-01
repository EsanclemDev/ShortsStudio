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
console.log('clean-2d-smoke OK');
