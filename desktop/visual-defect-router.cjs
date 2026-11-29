'use strict';
// Route from the CURRENT accepted review, never from a rejected candidate's feedback.
const {isDeepStrictEqual:same}=require('node:util');
const crypto=require('node:crypto');
const canonical=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function classify(issue={},opts={}){
 const p=canonical(issue.problem??issue.message),suggestion=canonical(issue.suggestion),text=p+' '+suggestion;
 // Explicit evaluator category is useful, but a clear problem takes precedence over its suggestion.
 if(issue.code==='STYLE_2D')return 'composition';
 const subject=/personaje|persona|actor|presentador|humanoide|figura|cuerpo|atleta|monigote|character|postura/.test(p);
 // Subject cropped by the frame: only the camera can fix it ("encuadre" alone is not a crop).
 if(/^SPATIAL_/.test(issue.code??'')||/recortad|fuera de (?:plano|cuadro|camara)|demasiado (?:pequen|alejad|cerca)|angulo de camara|plano demasiado|ocult[oa] por la camara|amputa|secciona la parte|corta(?:ndo)? (?:la parte superior|la cabeza|los pies)|corte superior|parte superior de la cabeza|cortad[oa] por la barbilla/.test(p))return 'camera';
 // Objective frame defects: dark/black/empty frames and legibility of on-screen text.
 if(/pantalla negra|(?:fotograma|frame|toma)\b.{0,60}(?:oscur|negr|vacio|blanco|corrupt)|(?:oscur|negr)\w*.{0,20}(?:fotograma|frame)|texto|subtitul|legib|palabra por palabra|tipograf/.test(p))return 'composition';
 // Missing 3D environment / abstract staging is a scene-level problem, even if it is also "static".
 if(/composicion abstracta|entorno 3d|entorno coherente|sin entorno|fondo vacio/.test(p))return 'scene';
 if(/anatom|muscul|cuadriceps|glute|tendon|nervio|organo|tejido|fibras|arteria|vena|muscle|nerve/.test(p)&&/resalt|brillo|claridad|detalle|generico|disting|identific|no se (?:ve|aprecia|muestra)|falta|ausen|incorrect|ilustr/.test(p))return 'anatomy';
 // Mechanism videos (channel style mechanism3d): a missing object/part/cutaway is built, not decorated with loose arrows.
 if(opts.mechanism&&(issue.code==='MECHANISM_SUBJECT_MISSING'||require('./mechanism-direction.cjs').missingSubject(issue.problem??issue.message)))return 'mechanism';
 if(issue.requirement==='procedural-action'||subject&&/estatic|inmovil/.test(p)||/no (?:se )?(?:realiza|mueve|flexiona|extiende|estira|cruza|levanta|sienta|ejecuta|anima|camina|corre)|sin (?:realizar|movimiento|flexion|animacion)|(?:accion|movimiento|postura|animacion) (?:incorrect|ausen|falt|no |solicit)|no (?:esta|aparece) (?:sentad|cruzand|agachad|arrodill)|en lugar de (?:estar )?(?:sentad|cruzand|agachad|arrodill|tumbad|de pie|caminand|estir)|en lugar de mostrar.{0,50}(?:estirand|flexionand|sentand|cruzand|levantand|caminand|corriend|agachand)|ausencia (?:total )?de movimiento|sin cambios? (?:significativos? )?(?:en|de) (?:la )?postura|no muestra (?:la |el )?(?:accion|gesto|movimiento)|idle|no motion|static character/.test(p))return 'motion';
 // Gait technique (walk/jog/run cycle, foot strike, stride, arm swing): native locomotion of the articulated character.
 if(/no se (?:muestra|ve) (?:avanzando|corriendo|caminando|trotando)|no (?:esta )?(?:corriendo|caminando|trotando)|braceo|zancada|pisada|pies? (?:que )?golpe|(?:camara lenta|plano detalle).{0,30}(?:brazos|pies|piernas)|not (?:running|walking|jogging)|arm swing|foot ?strike|overstrid/.test(p))return 'motion';
 if(/oclu|superpuest|opac|tapa|bloquea|ilegible|recuadro|ruido visual|desorden|transicion|sobredimension|gigante|(?:sobre|encima de) la (?:cabeza|cara)/.test(p))return 'composition';
 if(['motion','anatomy','camera','composition','scene'].includes(issue.repairType))return issue.repairType;
 if(/primer plano|angulo|encuadre|zoom/.test(text)&&issue.category==='composition')return 'camera';
 return 'scene';
}
function actor(e,catalog=[]){if(e.type==='character')return true;if(e.type!=='generated')return false;const c=catalog.find(c=>c.id===e.props?.componentId&&c.version===e.props?.version);return (c?.category??c?.component?.category)==='character';}
function moving(e,catalog=[]){return actor(e,catalog)||e.type==='generated'&&!!e.props?.animationId||(e.tracks??[]).some(t=>['position','rotation','facing','action','handTarget','animationSpeed','animationOffset','workout'].includes(t.property?.replace(/^props\./,''))&&t.keyframes?.length>1);}
// Evaluators also emit major/moderate/minor; unknown severities must not silently drop an issue.
const priority={critical:5,high:4,major:4,medium:3,moderate:3,warning:2,low:1,minor:1,info:0};
function select(video,review,defects=[],prior=[],catalog=[],opts={}){
 const rows=[];for(const s of review.scenes??[])for(const i of s.issues??[])rows.push({...i,scene:s.id});
 // Avoid counting a derived VISUAL_CRITICAL twice.
 for(const d of defects)if(d.code!=='VISUAL_CRITICAL')rows.push(d);
 const entries=rows.filter(i=>video.scenes.some(s=>s.id===i.scene)&&priority[i.severity??'critical']>0).map(i=>{const kind=classify(i,opts),key=crypto.createHash('sha256').update(i.scene+'\0'+kind+'\0'+canonical(i.problem??i.message)).digest('hex').slice(0,16);const attempts=prior.filter(r=>r.route?.key===key&&r.accepted===false&&r.classification!=='infrastructure').length;return {kind,key,issue:i,scene:i.scene,attempts};});
 entries.sort((a,b)=>(priority[b.issue.severity??'critical']??0)-(priority[a.issue.severity??'critical']??0)||a.attempts-b.attempts||(review.scenes.find(s=>s.id===a.scene)?.score??100)-(review.scenes.find(s=>s.id===b.scene)?.score??100));
 const r=entries[0];if(!r)return null;
 // Never repeat a rejected route as-is: after each rejection of the same key escalate to the next repair kind.
 const ladder={camera:['composition','scene'],composition:['scene','camera'],motion:['scene'],anatomy:['scene','composition'],scene:['composition'],mechanism:['scene']};const lag=r.kind==='camera'?1:2;if(r.attempts>=lag){const next=ladder[r.kind]?.[r.attempts-lag];if(next){r.escalatedFrom=r.kind;r.kind=next;}}
 const s=video.scenes.find(s=>s.id===r.scene);const actors=s.entities.filter(e=>actor(e,catalog));const named=actors.find(e=>e.id===r.issue.entity);r.target=r.kind==='motion'?(named?.id??(actors.length===1?actors[0].id:null)):null;const prev=prior.filter(x=>x.route?.key===r.key&&x.accepted===false&&x.classification!=='infrastructure').at(-1);if(prev)r.feedback=String(prev.reason??'').slice(0,500)+' '+(prev.candidateIssues??[]).filter(i=>i.scene===r.scene).map(i=>i.problem).join('; ').slice(0,600);return r;
}
function lock(original,kind,target,catalog=[]){
 // Even generic corrections cannot erase a known actor's existing action by accident.
 // For a motion repair only the explicitly selected actor may be replaced.
 return (original.entities??[]).filter(e=>e.id!==target&&(kind==='camera'||moving(e,catalog))).map(e=>structuredClone(e));
}
function protect(original,scenes,route,catalog=[]){
 if(!route)return;
 const locked=lock(original,route.kind,route.kind==='motion'?route.target:null,catalog);
 if(route.kind==='camera'||route.kind==='anatomy'||locked.length){if(scenes.length!==1||scenes[0].id!==original.id||scenes[0].start!==original.start||scenes[0].end!==original.end)throw Error('Regresión protegida: no se puede dividir ni cambiar el intervalo de una actuación protegida');}
 const s=scenes.find(s=>s.id===original.id);if(!s)return;
 for(const e of locked){const next=s.entities.find(x=>x.id===e.id);let unchanged=same(e,next);if(!unchanged&&route.issue?.code==='STYLE_2D'&&next&&e.type==='character'){const expected=structuredClone(e);expected.props.visualStyle='cartoon3d';unchanged=same(expected,next);}if(!unchanged)throw Error('Regresión protegida: entidad/animación '+e.id+' modificada o eliminada durante reparación '+route.kind);}
 if(route.kind==='camera'){
  const omit=x=>{const {camera,transition,...rest}=x;return rest;};if(!same(omit(original),omit(s))||!same(original.transition,s.transition)&&!(s.transition?.type==='cut'&&(!original.transition||['none','fade','wipe'].includes(original.transition.type))))throw Error('Reparación de cámara: solo puede cambiar la cámara o activar un corte visible');
 }
 if(route.kind==='motion'&&route.target){const e=s.entities.find(e=>e.id===route.target);const nativeActing=require('./posture-intent.cjs').articulated(original.entities.find(x=>x.id===route.target),e);if(!e||!nativeActing&&(e.type!=='generated'||!e.props?.animationId))throw Error('Movimiento requerido: falta componente articulado animado '+route.target);}
}
// Deterministically restore protected entities that a candidate modified or removed, instead of discarding the
// whole candidate. Only for single-scene candidates on the original interval; returns the restored entity IDs.
function restore(original,scenes,route,catalog=[]){
 if(!route||route.issue?.code==='STYLE_2D'||scenes.length!==1||scenes[0].id!==original.id||scenes[0].start!==original.start||scenes[0].end!==original.end)return [];
 const s=scenes[0],restored=[];
 for(const e of lock(original,route.kind,route.kind==='motion'?route.target:null,catalog)){const i=s.entities.findIndex(x=>x.id===e.id);if(i>=0&&same(s.entities[i],e))continue;if(i>=0)s.entities[i]=structuredClone(e);else s.entities.push(structuredClone(e));restored.push(e.id);}
 if(route.kind==='camera'){for(const k of ['transition'])if(!same(original[k],s[k])&&!(k==='transition'&&s.transition?.type==='cut'))s[k]=structuredClone(original[k]);}
 return restored;
}
function stylePatch(video,original){const s=structuredClone(original);for(const e of s.entities)if(e.type==='character')e.props.visualStyle='cartoon3d';return {schemaVersion:1,videoId:video.id,scenes:[s],assets:[]};}
function chooseMotionTarget(raw,original,catalog=[]){const actors=original.entities.filter(e=>actor(e,catalog));const requested=require('./construction-service.cjs').requests(raw);const operations=(raw.plan?.operations??[]).filter(o=>o.sceneId===original.id&&requested.some(r=>r.id===o.constructionId&&r.category==='character'&&r.motion===true)&&((actors.some(e=>e.id===o.entityId)&&['replace-component','create-animation'].includes(o.type))||(!actors.length&&o.type==='add-entity'&&!original.entities.some(e=>e.id===o.entityId))));const ids=[...new Set(operations.map(o=>o.entityId))];if(ids.length!==1)throw Error('Reparación de movimiento: selecciona un único sujeto real mediante una operación y una solicitud character animada');return ids[0];}
function cameraPatch(video,original,route,catalog=[]){const director=require('./camera-director.cjs'),s=structuredClone(original);{const r=director.layoutScene(s,{aspect:(video.width??1080)/(video.height??1920),catalog,assets:video.assets??[]});if(r)return {schemaVersion:1,videoId:video.id,scenes:[r.scene],assets:[]};}const eligible=s.entities.filter(e=>['generated','character','primitive','anatomy','object','micro','liquid','osmosis'].includes(e.type));const subjects=eligible.filter(e=>actor(e,catalog));const focus=subjects.length?subjects:eligible.filter(e=>e.id===route.issue.entity).length?eligible.filter(e=>e.id===route.issue.entity):eligible;if(!focus.length)throw Error('No hay sujeto geométrico para autoencuadrar');const angles=['three-quarter','side','front','high'];const shot=/detalle|primer plano|pequen|alejad/.test(canonical(route.issue.problem??route.issue.message))?'medium':'wide';s.camera=director.fit(focus.flatMap(e=>director.world(e,[],catalog)),(video.width??1080)/(video.height??1920),angles[route.attempts%angles.length],shot,{safe:true,zone:director.SAFE});if(!s.transition||['none','fade','wipe'].includes(s.transition.type))s.transition={type:'cut'};return {schemaVersion:1,videoId:video.id,scenes:[s],assets:[]};}
async function motionPatch(video,original,route,service,catalog=[]){
 const old=original.entities.find(e=>e.id===route.target);if(!old||!service)throw Error('Movimiento: requiere un sujeto identificado y Construction Service');
 const id='motion-'+crypto.randomUUID(),p=old.props??{},next=structuredClone(original),index=next.entities.findIndex(e=>e.id===old.id);
 const intent=['Humanoide de cuerpo completo. Corrige la actuación observada: '+String(route.issue.problem??route.issue.message??''),'Acción requerida: '+String(route.issue.suggestion??''),'Conserva identidad, apoyos, fases y movimiento visible durante el intervalo de la entidad. No sustituyas por una pose estática.',`Duración de actuación: ${(old.end??original.end-original.start)-(old.start??0)} segundos.`, 'Apariencia original: '+JSON.stringify(p.appearance??{}),route.feedback?'No repitas el defecto del candidato anterior: '+route.feedback:''].filter(Boolean).join('\n').slice(0,1800);
 const entity={id:old.id,type:'generated',props:{componentId:id,version:1,position:p.position??[0,0,0],scale:old.type==='generated'?(p.scale??1):1,...(p.rotation?{rotation:p.rotation}:Number.isFinite(p.facing)?{rotation:[0,p.facing,0]}:{})},...(old.start!==undefined?{start:old.start}:{}),...(old.end!==undefined?{end:old.end}:{}),...(old.group!==undefined?{group:old.group}:{})};next.entities[index]=entity;
 const built=await service.resolve({scenes:[next],assets:[],constructionRequests:[{id,category:'character',intent,motion:true}]},{catalog,reserve:4});
 const raw=built.raw;const subjects=raw.scenes[0].entities.filter(e=>e.id===old.id||actor(e,catalog));const camera=require('./camera-director.cjs');try{raw.scenes[0].camera=camera.fit(subjects.flatMap(e=>camera.world(e,raw.assets,catalog)),(video.width??1080)/(video.height??1920),route.attempts%2?'side':'three-quarter','medium');if(!raw.scenes[0].transition||raw.scenes[0].transition.type==='none')raw.scenes[0].transition={type:'cut'};}catch(e){/* Keep original camera; final visual QA must verify it. */}
 protect(original,raw.scenes,route,catalog);return {patch:{schemaVersion:1,videoId:video.id,scenes:raw.scenes,assets:raw.assets},plan:{action:'construction-motion',constructionService:built.resolved,route}};
}
// Mechanism repair: reuse the approved subject if one exists; otherwise ask the Construction Service for the object
// (category object, cutaway when the issue is about the interior). Never adds loose arrows without the object.
async function mechanismPatch(video,original,route,service,catalog=[],subjects=[]){
 const MD=require('./mechanism-direction.cjs'),next=structuredClone(original);next.entities=next.entities??[];
 const opts={subjects,catalog,raw:video};
 const unanchoredIds=MD.unanchored({entities:[]},next,opts);if(unanchoredIds.length)next.entities=next.entities.filter(e=>!unanchoredIds.includes(e.id));
 const present=next.entities.some(e=>MD.isSubject(e,opts));const s0=subjects[0];
 const text=String(route.issue?.problem??route.issue?.message??'')+' '+String(route.issue?.suggestion??'');
 const slot=base=>{let id=base,n=1;while(next.entities.some(e=>e.id===id))id=base+'-'+(++n);return id;};
 if(!present&&s0){next.entities.push(MD.subjectEntity(s0,slot('mechanism-subject')));MD.anchorEffects(next,opts);return {patch:{schemaVersion:1,videoId:video.id,scenes:[next],assets:[]},plan:{action:'mechanism-subject',componentId:s0.componentId,removed:unanchoredIds,route}};}
 if(!service)throw Error('Mecanismo: falta el objeto protagonista y no hay Construction Service');
 const id='mechanism-'+crypto.randomUUID().slice(0,8);const cut=/corte|seccion|interior|dentro|cutaway/i.test(text)||s0?.cutaway===true;
 const intent=['Objeto cotidiano protagonista de la escena, construido por piezas nombradas'+(s0?.name?' ('+String(s0.name).slice(0,80)+')':'')+'.','Corrige: '+text.slice(0,600),cut?'Vista en corte: carcasa abierta o semitransparente que deja ver las piezas internas.':'',s0?.parts?.length?'Piezas: '+s0.parts.slice(0,16).join(', ')+'.':'','Las piezas que la narración describe en movimiento deben moverse de forma visible.'].filter(Boolean).join('\n');
 next.entities.push({id:slot('mechanism-subject'),type:'generated',props:{componentId:id,version:1,position:[0,0,0],scale:1}});
 const built=await service.resolve({scenes:[next],assets:[],constructionRequests:[{id,category:'object',intent,motion:true}]},{catalog,reserve:4});
 return {patch:{schemaVersion:1,videoId:video.id,scenes:built.raw.scenes,assets:built.raw.assets},plan:{action:'construction-mechanism',constructionService:built.resolved,removed:unanchoredIds,route}};
}
function findings(review){return (review.scenes??[]).flatMap(s=>(s.issues??[]).map(i=>({...i,scene:s.id,kind:classify(i)})));}
// changed: optional ids of scenes whose composition differs; findings in byte-identical scenes cannot be caused by the patch (evaluator variance), so they are not attributed to it. The full gate still judges every scene.
function regressions(before,after,route,changed){const a=findings(before),b=findings(after).filter(x=>!Array.isArray(changed)||changed.includes(x.scene));const sameKind=(x,y)=>x.scene===y.scene&&x.kind===y.kind;const newMotion=b.filter(x=>x.kind==='motion'&&priority[x.severity]>=3&&!a.some(y=>sameKind(x,y)&&priority[y.severity]>=3));const critical=a.filter(y=>y.severity==='critical');const newCritical=b.filter(x=>{if(x.severity!=='critical')return false;const j=critical.findIndex(y=>sameKind(x,y)&&(!x.entity||!y.entity||x.entity===y.entity)&&(x.kind!=='scene'||canonical(x.problem)===canonical(y.problem)));if(j<0)return true;critical.splice(j,1);return false;});const unresolved=route?.kind==='motion'&&b.some(x=>x.scene===route.scene&&x.kind==='motion'&&priority[x.severity]>=3);const selected=x=>x.scene===route?.scene&&x.kind===route?.kind&&(!route.issue?.entity||!x.entity||x.entity===route.issue.entity);const original=a.filter(selected),remaining=b.filter(selected);const oldCategory=before.scenes?.find(s=>s.id===route?.scene)?.categories?.find(c=>c.id===route?.issue?.category)?.score;const newCategory=after.scenes?.find(s=>s.id===route?.scene)?.categories?.find(c=>c.id===route?.issue?.category)?.score;const targetNotImproved=!!(route&&route.kind!=='motion'&&original.length&&remaining.length>=original.length&&!(Number.isFinite(oldCategory)&&Number.isFinite(newCategory)&&newCategory>=oldCategory+2));return {newMotion,newCritical,unresolved:!!unresolved,targetNotImproved,pass:!newMotion.length&&!newCritical.length&&!unresolved&&!targetNotImproved};}
module.exports={mechanismPatch,classify,select,actor,moving,lock,protect,restore,stylePatch,chooseMotionTarget,cameraPatch,motionPatch,regressions};
