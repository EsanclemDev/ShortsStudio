import {BACKDROPS,backdropColors} from '../../src/engine/environments/ShaderBackdrop';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Emote,EMOTES,emotePop} from '../../src/engine/characters/Emote';
import {parallaxSprites,PARALLAX_LAYERS,hashSeed} from '../../src/engine/environments/ParallaxLayers';
import {SceneSchema} from '../../src/engine/director/schemas/SceneSchema';
import assert from 'node:assert/strict';
import {cartoonRig,characterClock,prerolledMuscle} from '../../src/engine/characters/CartoonCharacter3D';
import {muscleSwell,muscleVisibility} from '../../src/engine/anatomy/MuscleRig';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
/** preroll (Hook V4.1): el primer fotograma ya muestra el toque, la flexión y el músculo hinchado; el reloj de reposo/bucle no cambia. */
const fps=30,props={visualStyle:'cartoon3d' as const,action:'idle' as const,bodyTouch:'thigh' as const};
const hip=(f:number,preroll?:number)=>cartoonRig(props,characterClock(f,fps,0,{preroll})).pose.legs[0].hip[1];
const settled=hip(3*fps),still=hip(0),pre=hip(0,1.5);
assert.ok(still-settled>0.03,`sin preroll el fotograma 0 está de pie (${still} vs ${settled})`);
assert.ok(Math.abs(pre-settled)<0.01,`con preroll el fotograma 0 ya está agachado (${pre} vs ${settled})`);
for(let f=1;f<2*fps;f++)assert.ok(Math.abs(hip(f,1.5)-hip(f-1,1.5))<0.02,`salto en el frame ${f}`);
assert.equal(characterClock(0,fps,0,{preroll:1.5}).t,0,'t (reposo y bucle) no se adelanta');
const spec={group:'quadriceps' as const,start:0,end:4,swell:.35};
const [s,t]=prerolledMuscle(spec,0,1.5);
assert.equal(muscleSwell(spec,0),0,'sin preroll el músculo empieza deshinchado');
assert.ok(Math.abs(muscleSwell(s,t)-.35)<1e-9&&muscleVisibility(s,t)===1,'con preroll ya está hinchado y visible');
assert.ok(muscleVisibility(...(prerolledMuscle(spec,4,1.5) as [typeof spec,number]))===0,'sigue acabando al final de su ventana');
const late={group:'calves' as const,start:2,end:4};assert.deepEqual(prerolledMuscle(late,0,1.5),[late,0],'los que empiezan después no cambian');
assert.throws(()=>entityProps.character.parse({...props,preroll:4}));assert.equal(entityProps.character.parse({...props,preroll:1.5}).preroll,1.5);
console.log('preroll-smoke OK');
// muñeco de palitos y onomatopeya de cómic: el esquema los acepta y rechaza textos largos
assert.equal(entityProps.character.parse({visualStyle:'cartoon2d',appearance:{bodyStyle:'stick'}}).appearance?.bodyStyle,'stick');
assert.equal(entityProps.sfxText.parse({text:'¡HIC!',angle:-12}).text,'¡HIC!');
assert.throws(()=>entityProps.sfxText.parse({text:'demasiado largo aquí'}));
// parallax: deterministas por semilla, lejos lento y cerca rápido (0,03 : 1 : 1,6), cerca por delante del personaje y lejos detrás
{
  const a=parallaxSprites(hashSeed('scene-1')),b=parallaxSprites(hashSeed('scene-1')),c=parallaxSprites(hashSeed('scene-2'));
  assert.deepEqual(a,b);assert.notDeepEqual(a,c);
  assert.deepEqual(PARALLAX_LAYERS.map(l=>l.speed),[0.03,1,1.6]);
  assert.ok(a.filter(s=>s.layer===0).every(s=>s.pos[2]<-9)&&a.filter(s=>s.layer===2).every(s=>s.pos[2]>1.9));
  assert.equal(SceneSchema.shape.parallax.parse(true),true);
  console.log('parallax-smoke OK');
}
// emotes: todos dibujan algo una vez aparecidos, nada antes; el esquema los acepta y rechaza los desconocidos
{
  for(const k of EMOTES){assert.ok(renderToStaticMarkup(React.createElement(Emote,{kind:k,age:1})).length>40,k);assert.equal(renderToStaticMarkup(React.createElement(Emote,{kind:k,age:0})),'',k);}
  assert.equal(emotePop(1),1);assert.ok(emotePop(0.16)>1,'rebote');
  assert.equal(entityProps.character.parse({visualStyle:'cartoon2d',emote:'sweat',emoteAt:1}).emote,'sweat');
  assert.throws(()=>entityProps.character.parse({emote:'banana'}));
  console.log('emote-smoke OK');
}
// backdrop: el esquema acepta los fondos de shader y rechaza los desconocidos; colores válidos
{
  assert.deepEqual([...BACKDROPS],['neuro','blobs','mesh']);
  assert.equal(SceneSchema.shape.backdrop.parse('neuro'),'neuro');
  assert.throws(()=>SceneSchema.shape.backdrop.parse('lava'));
  for(const c of backdropColors('#123456','#ff8800'))assert.ok([c.r,c.g,c.b].every(v=>v>=0&&v<=1));
  console.log('backdrop-smoke OK');
}
// escenario ilustrado: sólo rutas dentro de images/escenarios
{
  assert.equal(SceneSchema.shape.backdropImage.parse('images/escenarios/cocina.jpg'),'images/escenarios/cocina.jpg');
  for(const bad of ['../secreto.jpg','images/escenarios/../../x.jpg','https://x.com/a.jpg','images/escenarios/a.gif'])assert.throws(()=>SceneSchema.shape.backdropImage.parse(bad),bad);
  console.log('escenario-smoke OK');
}
