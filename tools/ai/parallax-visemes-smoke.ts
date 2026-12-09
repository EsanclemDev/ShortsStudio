import assert from 'node:assert/strict';
import {PARALLAX_PRESET,parallaxBleed,parallaxCameraAt,parallaxTransform} from '../../src/engine/effects/Parallax';
import {VISEME_OPEN,lipSyncFromVisemes,visemeTrack,wordsToAlignment} from '../../src/engine/audio/Visemes';
import {LipSyncSchema} from '../../src/engine/director/Multimedia';

// Parallax: lo lejano casi no se mueve, el primer plano va más rápido que la cámara, sin depender de nada más que el frame.
const cam={x:100,y:-20,zoom:1.2};
assert.equal(parallaxTransform(cam,PARALLAX_PRESET.ground).x,-100);
assert.ok(Math.abs(parallaxTransform(cam,PARALLAX_PRESET.sky).x)<4);
assert.ok(Math.abs(parallaxTransform(cam,PARALLAX_PRESET.foreground).x)>100);
assert.ok(parallaxTransform(cam,PARALLAX_PRESET.sky).scale<parallaxTransform(cam,PARALLAX_PRESET.foreground).scale);
assert.deepEqual(parallaxTransform({x:0,y:0},.6),{x:-0,y:-0,scale:1});
const keys=[{frame:0,x:0,y:0},{frame:30,x:300,y:0,zoom:1.1}];
assert.equal(parallaxCameraAt(0,keys).x,0);assert.equal(parallaxCameraAt(30,keys).x,300);assert.equal(parallaxCameraAt(15,keys).x,150);
assert.ok(parallaxCameraAt(1,keys).x<3,'arranque suave');
const path=Array.from({length:31},(_,f)=>parallaxCameraAt(f,keys));
assert.ok(parallaxBleed(path,1.6,{width:1080,height:1920}).x>=480);
assert.equal(parallaxBleed(path,0,{width:1080,height:1920}).x,0);

// Visemas: "Mamá, ¿hola?": m cierra, a abre del todo, o redondea; pausa larga cierra; un visema de 1 frame se absorbe.
const words=[{word:'Mamá,',start:0,end:.5},{word:'¿hola?',start:1.0,end:1.5}];
const seq=visemeTrack(wordsToAlignment(words),{fps:30});
assert.equal(seq[0],1,'empieza con la m cerrada');
assert.ok(seq.slice(0,15).includes(4),'la a abre');
assert.ok(seq.slice(17,27).every(v=>v===1),'la pausa de 0,5 s cierra la boca');
assert.ok(seq.slice(30).includes(5),'la o redondea');
for(let k=1;k<seq.length-1;k++)if(seq[k]!==1&&seq[k-1]!==1&&seq[k+1]!==1)assert.ok(seq[k]===seq[k-1]||seq[k]===seq[k+1],`visema de 1 frame en ${k}`);
assert.deepEqual(visemeTrack(wordsToAlignment(words),{fps:30}),seq,'determinista');
const lip=lipSyncFromVisemes(seq,30);
assert.ok(LipSyncSchema.safeParse(lip).success);
assert.equal(lip.frames[0],VISEME_OPEN[1]);
assert.throws(()=>visemeTrack({characters:['a'],character_start_times_seconds:[0],character_end_times_seconds:[]}));
console.log('parallax-visemes-smoke OK');
