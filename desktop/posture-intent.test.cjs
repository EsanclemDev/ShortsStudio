'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const intent=require('./posture-intent.cjs'),router=require('./visual-defect-router.cjs');
const scene=(props={visualStyle:'cartoon3d',action:'explain',position:[0,0,0],size:3.2})=>({id:'s1',start:0,end:4,camera:{mode:'static'},entities:[{id:'host',type:'character',props},{id:'label',type:'text',props:{text:'x'}}]});
const video=s=>({id:'v',width:1080,height:1920,fps:30,duration:4,scenes:[s]});
const motionRoute=problem=>{const issue={severity:'critical',category:'narrative',problem,scene:'s1'};return {kind:router.classify(issue),key:'k1',issue,scene:'s1',target:'host',attempts:0};};

test('infers seated crossed legs, thigh contact and puzzled face from a grounded review defect',()=>{
 assert.deepEqual(intent.infer('El personaje no está sentado ni cruza las piernas, y tampoco se toca el muslo con expresión de extrañeza'),{posture:'sitCrossLegs',postureFrom:'sit',bodyTouch:'thigh',expression:'confused'});
 assert.equal(intent.infer('Está sentado con las piernas cruzadas').postureFrom,undefined);
});
test('infers generic postures and transitions in Spanish and English',()=>{
 assert.equal(intent.infer('No realiza la sentadilla').posture,'squat');
 assert.deepEqual(intent.infer('Debería sentarse en una silla'),{posture:'sit',postureFrom:'stand'});
 assert.deepEqual(intent.infer('La persona se levanta de la silla'),{posture:'stand',postureFrom:'sit'});
 assert.equal(intent.infer('Should kneel on the floor').posture,'kneel');
 assert.equal(intent.infer('se lleva la mano a la rodilla de la pierna derecha').bodyTouch,'knee');
 assert.equal(intent.infer('rubs his stomach').bodyTouch,'stomach');
 assert.equal(intent.infer('La composición es abstracta'),null);
});
test('native posture repair keeps the actor, style and other entities and passes motion protection',()=>{
 const original=scene(),route=motionRoute('El personaje no está sentado ni cruza las piernas, y tampoco se toca el muslo');
 assert.equal(route.kind,'motion');
 const built=intent.patch(video(original),original,route);
 assert.ok(built);
 assert.equal(built.plan.action,'native-posture');
 const host=built.patch.scenes[0].entities.find(e=>e.id==='host');
 assert.equal(host.type,'character');
 assert.equal(host.props.visualStyle,'cartoon3d');
 assert.equal(host.props.posture,'sitCrossLegs');
 assert.equal(host.props.postureFrom,'sit');
 assert.equal(host.props.bodyTouch,'thigh');
 assert.deepEqual(host.props.position,[0,0,0]);
 assert.deepEqual(built.patch.scenes[0].entities[1],original.entities[1]);
 assert.equal(built.patch.scenes[0].start,0);assert.equal(built.patch.scenes[0].end,4);
 assert.doesNotThrow(()=>router.protect(original,built.patch.scenes,route));
});
test('motion protection still rejects a static or non-articulated replacement',()=>{
 const original=scene(),route=motionRoute('El personaje permanece estático');
 const onlyFace=structuredClone(original);onlyFace.entities[0].props.expression='confused';
 assert.throws(()=>router.protect(original,[onlyFace],route),/Movimiento requerido/);
 const staticPosture=structuredClone(original);staticPosture.entities[0].props.posture='sit';
 assert.throws(()=>router.protect(original,[staticPosture],route),/Movimiento requerido/);
 const flat=structuredClone(original);Object.assign(flat.entities[0].props,{visualStyle:'cartoon2d',posture:'sit',postureFrom:'stand'});
 assert.throws(()=>router.protect(original,[flat],route),/Movimiento requerido/);
});
test('a rejected native posture attempt escalates to the construction route instead of repeating',()=>{
 const original=scene(),route=motionRoute('No está sentado');
 assert.ok(intent.patch(video(original),original,route));
 assert.equal(intent.patch(video(original),original,route,[{route:{key:'k1'},plan:{action:'native-posture'},accepted:false}]),null);
});
test('no native proposal without a posture/touch need or for a generated actor',()=>{
 const original=scene();
 assert.equal(intent.patch(video(original),original,motionRoute('El personaje permanece estático')),null);
 const gen={...original,entities:[{id:'host',type:'generated',props:{componentId:'a',version:1}}]};
 assert.equal(intent.patch(video(gen),gen,motionRoute('No está sentado')),null);
});

test('initial generation: script visual intent is staged on the matching scene by time overlap',()=>{
 const word=(t,i)=>({text:t,startMs:i*400,endMs:i*400+300});
 const narr=['Te pasa que la pierna se duerme','Un nervio queda comprimido entre tejidos y deja de enviar señales','Cambia de postura y vuelve la sensibilidad'];
 const captions=narr.join(' ').split(' ').map(word);
 const blocks=[{role:'hook',narration:narr[0],visualIntent:'Una persona sentada cruza las piernas con expresión de extrañeza mientras se toca el muslo.'},{role:'explanation',narration:narr[1],visualIntent:'Primer plano del nervio comprimido.'},{role:'takeaway',narration:narr[2],visualIntent:'La persona se levanta y sonríe.'}];
 const t=intent.blockTimes(blocks,captions);
 assert.equal(t.length,3);assert.ok(t[0].end<=t[1].start&&t[1].end<=t[2].start);
 const actor=(props={})=>({id:'host',type:'character',props:{visualStyle:'cartoon3d',action:'explain',size:3,...props}});
 const video={scenes:[{id:'a',start:0,end:t[0].end+.1,entities:[actor()]},{id:'b',start:t[0].end+.1,end:t[1].end+.1,entities:[{id:'nerve',type:'anatomy',props:{}}]},{id:'c',start:t[1].end+.1,end:t[2].end+1,entities:[actor()]}]};
 const changes=intent.alignIntents(video,{blocks,captions});
 const a=video.scenes[0].entities[0].props,c=video.scenes[2].entities[0].props;
 assert.deepEqual([a.posture,a.postureFrom,a.bodyTouch,a.expression],['sitCrossLegs','sit','thigh','confused']);
 // Getting up continues from the posture the same actor had in its previous scene.
 assert.deepEqual([c.posture,c.postureFrom],[undefined,undefined]);
 assert.equal(changes.length,1);
});
test('continuous actor never pops between postures across adjacent scenes',()=>{
 const blocks=[{role:'hook',narration:'a',visualIntent:'Una persona sentada en una silla.'},{role:'takeaway',narration:'b',visualIntent:'La persona se levanta y sonríe.'}];
 const captions=[{text:'a',startMs:0,endMs:1900},{text:'b',startMs:2000,endMs:3900}];
 const actor=()=>({id:'host',type:'character',props:{visualStyle:'cartoon3d',action:'talk'}});
 const video={scenes:[{id:'a',start:0,end:2,entities:[actor()]},{id:'b',start:2,end:4,entities:[actor()]}]};
 intent.alignIntents(video,{blocks,captions});
 assert.equal(video.scenes[0].entities[0].props.posture,'sit');
 assert.deepEqual([video.scenes[1].entities[0].props.posture,video.scenes[1].entities[0].props.postureFrom],[undefined,'sit']);
});
test('initial generation never overrides creative choices or multi-actor staging',()=>{
 const captions=[{text:'a',startMs:0,endMs:900},{text:'b',startMs:1000,endMs:1900}];
 const blocks=[{role:'hook',narration:'a b',visualIntent:'Se sienta en una silla y se toca la rodilla con sorpresa'}];
 const mk=props=>({scenes:[{id:'s',start:0,end:2,entities:[{id:'h',type:'character',props:{visualStyle:'cartoon3d',...props}}]}]});
 const chosen=mk({posture:'squat',expression:'happy',action:'reach',handTarget:[1,2,0]});
 assert.deepEqual(intent.alignIntents(chosen,{blocks,captions}),[]);
 assert.deepEqual(chosen.scenes[0].entities[0].props,{visualStyle:'cartoon3d',posture:'squat',expression:'happy',action:'reach',handTarget:[1,2,0]});
 const flat=mk({visualStyle:'cartoon2d'});assert.deepEqual(intent.alignIntents(flat,{blocks,captions}),[]);
 const two=mk({});two.scenes[0].entities.push({id:'g',type:'character',props:{visualStyle:'cartoon3d'}});assert.deepEqual(intent.alignIntents(two,{blocks,captions}),[]);
 const free=mk({});intent.alignIntents(free,{blocks,captions});
 assert.deepEqual(free.scenes[0].entities[0].props,{visualStyle:'cartoon3d',posture:'sit',postureFrom:'stand',bodyTouch:'knee',expression:'surprised'});
});

test('infers gait cycles and technique variants without AI',()=>{
 assert.equal(intent.infer('El personaje no corre').locomotion.gait,'run');
 assert.equal(intent.infer('Debería caminar por la calle').locomotion.gait,'walk');
 assert.equal(intent.infer('Una persona trota con los hombros tensos').locomotion.armSwing,'tense');
 const over=intent.infer('Zancada demasiado larga: el talón aterriza por delante de la cadera').locomotion;
 assert.equal(over.overstride,true);assert.equal(over.footStrike,'heel');assert.equal(over.hipLine,true);
 assert.equal(intent.infer('Pisada con el antepié').locomotion.footStrike,'forefoot');
 assert.equal(intent.infer('Faltan los pies golpeando el suelo').locomotion.contact,true);
 assert.equal(intent.infer('Cámara lenta de los brazos durante el braceo').locomotion.slow,true);
 assert.equal(intent.infer('Corre con el tronco inclinado 12 grados').locomotion.trunkLean,12);
 assert.equal(intent.infer('El corredor se detiene y se agarra la rodilla').locomotion,undefined);
 assert.equal(intent.infer('Sentado tras correr').locomotion,undefined);
});
test('motion route turns a missing gait into a native locomotion patch',()=>{
 const s=scene({visualStyle:'cartoon3d',action:'explain',bodyTouch:'neck',position:[0,0,0],size:3.2});
 for(const problem of ['El personaje no está corriendo','Falta el braceo coordinado','Falta la cámara lenta de los brazos al correr'])assert.equal(router.classify({problem}),'motion',problem);
 const out=intent.patch(video(s),s,motionRoute('Falta la cámara lenta de los brazos y el braceo al correr'));
 const p=out.patch.scenes[0].entities[0].props;
 assert.equal(out.plan.action,'native-posture');
 assert.deepEqual(p.locomotion,{gait:'run',armSwing:'relaxed',slowMotion:[{start:1.2,end:3.2,timeScale:.3}]});
 assert.equal(p.bodyTouch,undefined);assert.equal(p.facing,1.5708);
 assert.ok(intent.articulated(s.entities[0],out.patch.scenes[0].entities[0]));
 // Refining an existing gait keeps its parameters and adds the requested guides.
 const r=scene({visualStyle:'cartoon3d',locomotion:{gait:'jog',cadence:165},facing:1.2});
 const q=intent.patch(video(r),r,motionRoute('No se aprecia la zancada: faltan las líneas de guía desde la cadera')).patch.scenes[0].entities[0].props;
 assert.deepEqual(q.locomotion,{gait:'jog',cadence:165,guides:{hipLine:true,contact:true}});assert.equal(q.facing,1.2);
});
test('initial staging gives a gait to scenes whose intent or narration asks for it, without overriding authored acting',()=>{
 const captions=Array.from({length:12},(_,i)=>({text:'w',startMs:i*500,endMs:i*500+450}));
 const mk=(props,intent,narration)=>({video:{scenes:[{id:'s1',start:0,end:6,entities:[{id:'h',type:'character',props:{visualStyle:'cartoon3d',...props}}]}]},input:{blocks:[{visualIntent:intent,narration}],captions}});
 let c=mk({action:'explain',posture:'stand'},'Plano general del parque','Mantén el tronco firme mientras corres por el parque');intent.alignIntents(c.video,c.input);
 assert.equal(c.video.scenes[0].entities[0].props.locomotion.gait,'run');assert.equal(c.video.scenes[0].entities[0].props.posture,undefined);
 c=mk({action:'exhausted'},'Un corredor se detiene y se agarra las rodillas','Te duele al correr');intent.alignIntents(c.video,c.input);
 const p=c.video.scenes[0].entities[0].props;assert.equal(p.locomotion.end,1.6);assert.equal(p.bodyTouch,'knee');
 c=mk({action:'point'},'Señala hacia abajo','Compártelo con quien corre');intent.alignIntents(c.video,c.input);assert.equal(c.video.scenes[0].entities[0].props.locomotion,undefined);
 c=mk({action:'explain',posture:'sit'},'Plano medio','Después de correr');intent.alignIntents(c.video,c.input);assert.equal(c.video.scenes[0].entities[0].props.locomotion,undefined);
});
