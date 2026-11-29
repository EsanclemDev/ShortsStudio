'use strict';
// Dirección en modo mecanismo (estilo de canal 'mechanism3d'): el objeto cotidiano es el protagonista.
// Genérico para cualquier objeto: no contiene temas, IDs de producción ni geometría concreta.
const STYLE='mechanism3d';
const canonical=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function styleOf(guidance={}){
 if(typeof guidance?.style==='string'&&guidance.style)return guidance.style;
 const notes=String(guidance?.visualNotes??'');const m=notes.match(/Estilo (?:solicitado|obligatorio):\s*([\w-]+)/i);
 if(m&&m[1]!=='undefined'&&m[1]!=='auto')return m[1];
 return /\bmechanism3d\b/i.test(notes)?STYLE:null;
}
const isMechanism=guidance=>styleOf(guidance)===STYLE;
function subjectsOf(input={},guidance={}){
 const list=[...(Array.isArray(guidance?.mechanismSubjects)?guidance.mechanismSubjects:[]),...(Array.isArray(input?.mechanismSubjects)?input.mechanismSubjects:[])];
 const seen=new Set();return list.filter(s=>s&&typeof s.componentId==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(s.componentId)&&!seen.has(s.componentId)&&seen.add(s.componentId));
}
// Capacidades de mecanismo realmente presentes en el catálogo (no se inventan props en el prompt).
const CAP=/cutaway|corte|section|rotat|spin|emissive|emisiv|heat|calor|airflow|flow|flujo|colorshift|color ?shift/i;
function capabilities(catalog=[]){return (Array.isArray(catalog)?catalog:[]).filter(c=>CAP.test(JSON.stringify(c).slice(0,4000))).map(c=>c.id??c.name).filter(Boolean).slice(0,24);}
function guidance(subjects=[],catalog=[]){
 const caps=capabilities(catalog);
 const subj=subjects.length?'Objetos protagonistas YA CONSTRUIDOS y aprobados (úsalos tal cual con una entidad {type:"generated",props:{componentId,version:1,...}}; no los rediseñes): '+JSON.stringify(subjects.map(s=>({componentId:s.componentId,version:s.version??1,name:s.name,parts:(s.parts??[]).slice(0,16),cutaway:s.cutaway===true}))).slice(0,1500)+'.'
  :'No hay objeto protagonista construido: declara en constructionRequests el objeto del tema con category:"object" (piezas internas nombradas con prefijo de rol shell-/rotor-/heater-/holder-/food-, vista en corte si la narración explica el interior; motion:false: las piezas giratorias quedan en reposo y el motor las anima con generated.props.mechanism.spin/heat/colorShift) y referéncialo con entidades generated.';
 return ['MODO MECANISMO (estilo del canal: mechanism3d). El vídeo explica cómo funciona un objeto cotidiano.',
  '- El OBJETO es el protagonista: debe aparecer, grande y centrado, en la mayoría de escenas (al menos en todas las de explicación).',
  '- El presentador es opcional y secundario: pequeño y a un lado, o sólo en el hook y el cierre. Nunca una escena sólo con el presentador explicando.',
  '- Cada bloque de narración se traduce en una ACCIÓN VISIBLE sobre el objeto: corte/sección que revela el interior, pieza que gira, calor (brillo/emisión), flujo (partículas o flechas que recorren el objeto) o cambio de color.',
  '- Flechas, partículas y etiquetas sólo como anclaje sobre el objeto presente en la misma escena; nunca flotando sin objeto.',
  caps.length?'- Capacidades de mecanismo disponibles en el catálogo: '+caps.join(', ')+'. Usa sólo las props que figuran en el esquema.':'- Usa sólo props del esquema; si una acción no existe, pídela en constructionRequests como animación del objeto.',
  subj].join('\n');
}
function requestCategory(raw,id){return (raw?.constructionRequests??[]).find(r=>r?.id===id)?.category;}
// Nombres en español de los objects nativos del catálogo (enum de EntitySchema.object), para compararlos con el sujeto.
const OBJECT_NAMES={waterBottle:['botella'],waterGlass:['vaso'],apple:['manzana'],banana:['platano','banana'],dumbbell:['mancuerna','pesa'],sugarCube:['azucar','terron'],creatineJar:['creatina'],scoop:['cacito','medidor'],shaker:['shaker','coctelera']};
const words=s=>canonical(s).replace(/([a-z])([A-Z])/g,'$1 $2').split(/[^a-z0-9]+/).filter(w=>w.length>2&&!/^(de|del|con|para|los|las|una|uno)$/.test(w)).map(w=>w.replace(/(?:es|s)$/,''));
/** Un object nativo sólo es protagonista si su tipo corresponde al nombre del sujeto extraído (no cualquier objeto). */
function objectMatches(e,names=[]){
 const type=String(e?.props?.type??''),own=new Set([...words(type.replace(/([a-z])([A-Z])/g,'$1 $2')),...(OBJECT_NAMES[type]??[]).map(w=>w.replace(/(?:es|s)$/,''))]);
 return names.some(n=>words(n).some(w=>own.has(w)));
}
function namesOf(subjects=[],names=[]){return [...subjects.map(s=>s?.name).filter(x=>typeof x==='string'&&x.trim()),...(Array.isArray(names)?names:[])];}
function isSubject(e,{subjects=[],catalog=[],raw=null,names=[]}={}){
 if(!e)return false;if(e.type==='object')return objectMatches(e,namesOf(subjects,names));if(e.type!=='generated')return false;
 const id=e.props?.componentId;if(subjects.some(s=>s.componentId===id))return true;
 // Con protagonista aprobado/ensamblado, sólo cuenta ese componente; sin él, cualquier recurso de objeto declarado.
 if(subjects.length)return false;
 const c=(catalog??[]).find(c=>c.id===id);const cat=c?.category??c?.component?.category??requestCategory(raw,id)??(raw?.assets??[]).find(a=>a.component?.id===id)?.component?.category;
 return !!cat&&cat!=='character';
}
const scenesOf=p=>(p?.video??p)?.scenes??[];
function coverage(p,opts={}){const scenes=scenesOf(p);opts={...opts};const withSubject=scenes.filter(s=>(s.entities??[]).some(e=>isSubject(e,{...opts,raw:opts.raw??p}))).map(s=>s.id);return {total:scenes.length,withSubject,missing:scenes.filter(s=>!withSubject.includes(s.id)).map(s=>s.id)};}
// Efectos que explican el mecanismo: sólo tienen sentido anclados al objeto de su escena.
const EFFECTS=new Set(['airflow','particles','glow','arrow','label','shockwave','liquidStream']);
const hasEffects=s=>(s.entities??[]).some(e=>EFFECTS.has(e.type));
/** Entidad generated del protagonista, con la sugerencia de mecanismo (corte, giro, calor) si existe. */
function subjectEntity(s0,id='mechanism-subject'){return {id,type:'generated',props:{componentId:s0.componentId,version:s0.version??1,position:[0,0,0],scale:1,...(s0.mechanism&&Object.keys(s0.mechanism).length?{mechanism:structuredClone(s0.mechanism)}:{})}};}
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),norm=a=>Math.hypot(...a);
const isVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
/** Ancla los efectos de la escena al volumen del objeto: puntos fuera del radio del objeto se proyectan a su borde. */
function anchorEffects(scene,opts={}){
 const subject=(scene?.entities??[]).find(e=>isSubject(e,opts));if(!subject)return [];
 const P=isVec(subject.props?.position)?subject.props.position:[0,0,0],k=Number.isFinite(subject.props?.scale)?subject.props.scale:1,R=1.3*k,moved=[];
 const clamp=v=>{const d=sub(v,P),n=norm(d);return n<=R?v:add(P,d.map(x=>Math.round(x*R/n*1e4)/1e4));};
 for(const e of scene.entities){if(!EFFECTS.has(e.type)||!e.props)continue;let changed=false;
  for(const key of ['position','from','to','target'])if(isVec(e.props[key])){const c=clamp(e.props[key]);if(c.some((x,i)=>x!==e.props[key][i])){e.props[key]=c;changed=true;}}
  if(e.type==='airflow'&&!isVec(e.props.position)){e.props.position=[...P];changed=true;}
  if(changed)moved.push(scene.id+'/'+e.id);}
 return moved;
}
// Validación determinista post-dirección. Con protagonista aprobado o ensamblado lo inserta en: (1) toda escena con efectos
// de mecanismo (flujo, partículas, brillo, flechas), (2) la escena de cierre y (3) escenas centrales hasta la mayoría; después
// ancla los efectos al objeto. Sin protagonista y sin ninguna escena que lo contenga devuelve MECHANISM_SUBJECT_MISSING.
function enforce(p,{subjects=[],catalog=[],names=[]}={}){
 const opts={subjects,catalog,raw:p,names};const cov=coverage(p,opts);const need=Math.ceil(cov.total/2);const inserted=[],anchored=[];
 const s0=subjects[0],scenes=scenesOf(p);
 if(s0){const missing=new Set(cov.missing),order=[];
  for(const [i,s] of scenes.entries())if(missing.has(s.id)&&hasEffects(s))order.push(i);
  const last=scenes.length-1;if(last>=0&&missing.has(scenes[last].id)&&!order.includes(last))order.push(last);
  const central=cov.missing.map(id=>scenes.findIndex(s=>s.id===id)).filter(i=>!order.includes(i)).sort((a,b)=>Math.abs(a-(scenes.length-1)/2)-Math.abs(b-(scenes.length-1)/2));
  for(const i of central){if(cov.withSubject.length+order.length>=need)break;order.push(i);}
  for(const i of order){const s=scenes[i];s.entities=s.entities??[];let id='mechanism-subject',n=1;while(s.entities.some(e=>e.id===id))id='mechanism-subject-'+(++n);
   s.entities.push(subjectEntity(s0,id));inserted.push(s.id+'/'+id);}
  for(const s of scenes)anchored.push(...anchorEffects(s,opts));
  return {ok:true,inserted,anchored,coverage:coverage(p,opts)};}
 if(cov.withSubject.length){for(const s of scenes)anchored.push(...anchorEffects(s,opts));const loose=scenes.filter(s=>hasEffects(s)&&!cov.withSubject.includes(s.id)).map(s=>s.id);
  return {ok:true,inserted,anchored,coverage:cov,warning:'El objeto protagonista sólo aparece en '+cov.withSubject.length+'/'+cov.total+' escenas'+(loose.length?'; efectos sin objeto en '+loose.join(', '):'')};}
 return {ok:false,inserted,anchored,coverage:cov,defect:{code:'MECHANISM_SUBJECT_MISSING',severity:'critical',message:'Modo mecanismo: ninguna escena contiene el objeto protagonista (un object que no corresponde al sujeto no cuenta). Declara el objeto en constructionRequests (category:"object") y muéstralo como entidad generated en la mayoría de escenas, en todas las que tengan flujo/partículas/brillo y en el cierre; el presentador es secundario.'}};
}
// Anclaje: flechas/partículas/etiquetas añadidas a una escena sin objeto protagonista no son una corrección válida.
const ANCHORED=new Set(['arrow','particles','label']);
function unanchored(original,scene,opts={}){
 if(!scene)return [];if((scene.entities??[]).some(e=>isSubject(e,opts)))return [];
 const before=new Set((original?.entities??[]).map(e=>e.id));return (scene.entities??[]).filter(e=>ANCHORED.has(e.type)&&!before.has(e.id)).map(e=>e.id);
}
const MISSING=/(?:objeto|aparato|mecanismo|dispositivo|maquina|electrodomestico|artefacto|producto|pieza|componente interno|resistencia|ventilador|motor|engranaje|interior del|corte|seccion|cutaway)/;
const ABSENT=/ausen|falta|no (?:se )?(?:muestra|ve|aparece|aprecia|incluye|representa)|sin (?:mostrar|el|la|ningun)|no hay|solo (?:aparece|se ve|muestra) (?:el|un|al) (?:presentador|personaje)/;
function missingSubject(text){const t=canonical(text).replace(/[^\p{L}\p{N}]+/gu,' ');return MISSING.test(t)&&ABSENT.test(t);}
module.exports={STYLE,styleOf,isMechanism,subjectsOf,capabilities,guidance,isSubject,objectMatches,coverage,enforce,anchorEffects,subjectEntity,unanchored,missingSubject,EFFECTS};
