import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {keywordIndex} from '../../src/engine/subtitles/SubtitleEngine';
import {VideoSchema} from '../../src/engine/director/schemas/VideoSchema';
import {resolveFrame} from '../../src/engine/director/timeline/TimelineEngine';
const require=createRequire(import.meta.url);
const direction=require('../../desktop/retention-direction.cjs');
const gen=require('../../desktop/video-generator.cjs');

// keywordIndex: explicit keyword > digit > longest word (>=5 letters, accents ignored).
assert.equal(keywordIndex(['el','corazón','late'],['CORAZON']),1);
assert.equal(keywordIndex(['late','100','veces']),1);
assert.equal(keywordIndex(['la','sangre','fluye']),1);
assert.equal(keywordIndex(['y','tú','no']),-1);

// A template video: static actor on a plain stage, subject entering late.
const raw={video:{schemaVersion:1,id:'t',title:'Tema de prueba',fps:30,width:1080,height:1920,duration:8,subtitles:{src:'c.json'},scenes:[
 {id:'s1',start:0,end:6,environment:'studio',camera:{position:[0,2.8,8],lookAt:[0,1.7,0]},entities:[
  {id:'actor',type:'character',props:{visualStyle:'cartoon3d',position:[0,0,0]}},
  {id:'organ',type:'anatomy',start:1.5,props:{type:'heart',position:[1,2,0]}}]},
 {id:'s2',start:6,end:8,environment:'studio',entities:[{id:'actor',type:'character',props:{visualStyle:'cartoon3d'}}]}]}};
gen.retentionCaptions(raw);
const changes=direction.direct(raw);
const codes=new Set(changes.map((c:any)=>c.code));
for(const c of ['THEME_ACCENT','FIRST_FRAME_CAMERA_MOVING','FIRST_FRAME_SUBJECT','FIRST_FRAME_ACTION','ANTI_STATIC'])assert.ok(codes.has(c),c);
const video=VideoSchema.parse(raw.video);
assert.equal(video.subtitles?.position,'top');
assert.ok(video.scenes.every(s=>s.accent===video.scenes[0].accent),'one accent per video');
assert.equal(direction.accentFor('Tema de prueba'),direction.accentFor('Tema de prueba'));
// Camera moving at frame 0 and settled on the director framing.
const pos=video.scenes[0].camera!.tracks![0].keyframes;
assert.notDeepEqual(pos[0].value,pos[1].value);
assert.deepEqual(pos[1].value,[0,2.8,8]);
// Frame 0 shows the subject; the actor changes gesture within ~2 s.
const ent=(f:number,id:string)=>(resolveFrame(video,f).entities as any[]).find(e=>e.id===id);
assert.ok(ent(0,"organ"),"subject visible at frame 0");
const act=(f:number)=>(ent(f,"actor").props??ent(f,"actor").resolved)?.action;
assert.notEqual(act(0),'idle');
assert.notEqual(act(0),act(65));
// Idempotent.
assert.equal(direction.direct(raw).length,0);
console.log('retention-direction smoke OK');
