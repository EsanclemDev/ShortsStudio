'use strict';
// The planner describes a resource; code binds it to the requested entity.
// No renderer, registry or project writes here: the ordinary preflight remains mandatory.
const entityOps=new Set(['add-entity','add-component','replace-component','create-animation']);
const id=x=>typeof x==='string'&&x.trim().length>0&&x.length<=128;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const fail=m=>{throw Error('Operation Executor: '+m);};
const same=(a,b)=>require('node:util').isDeepStrictEqual(a,b);
const guidance=`En operaciones estructurales sobre entidades, usa payload ejecutable dentro de plan.operations. Ejemplo: {type:'replace-component',sceneId:'scene-id',entityId:'host',purpose:'Postura solicitada',constructionId:'custom-rig',entity:{type:'generated',props:{position:[0,0,0],scale:1}}}. constructionId debe coincidir exactamente con el id de una spec declarada en constructions (o un componente nuevo de assets); el ejecutor asigna entity.id y componentId/version y, si hay poses, animationId:motion. No escribas otro ID en entity. Incluye los puntos, piezas y poses completos de la construcción, no solo su nombre. Para una entidad nativa nueva devuelve entity:{type,props,start?,end?,tracks?} compatible con entityProps. Para reemplazar, conserva entityId de la entidad original; no uses add-entity con ese ID. No es necesario repetir la entidad en scenes si la has incluido en la operación. Puedes devolver scenes omitido para aplicar las operaciones ejecutables sobre la escena original intacta; si cambias cámara, entorno o divides escena, devuelve scenes completas de la ventana. Las operaciones add-scene/split-scene requieren las escenas completas y sus intervalos. add-component requiere un componente nuevo generado y realmente utilizado, no partículas nativas ni un recurso existente renombrado. No uses un órgano u objeto semánticamente incorrecto por parecido geométrico: construye el recurso que necesita la narración. Todas las operaciones deben corresponder a la ventana indicada y no a otras escenas.`;
function materialize(input,original,ops){
 if(!obj(input)||!obj(original)||!id(original.id))fail('ventana original inválida');
 const raw=structuredClone(input),execution=[];
 if(raw.scenes===undefined){if(!ops.every(o=>entityOps.has(o.type)&&(o.entity!==undefined||o.constructionId!==undefined)))fail('scenes omitido sin operaciones ejecutables completas');raw.scenes=[structuredClone(original)];}
 if(!Array.isArray(raw.scenes)||!raw.scenes.length||raw.scenes.length>4)fail('ventana de escenas inválida');
 const scenes=new Map();for(const s of raw.scenes){if(!obj(s)||!id(s.id)||scenes.has(s.id)||!Array.isArray(s.entities))fail('escena sin entidades o ID único');scenes.set(s.id,s);const ids=new Set();for(const e of s.entities){if(!obj(e)||!id(e.id)||ids.has(e.id))fail('entidades con ID duplicado o inválido: '+s.id);ids.add(e.id);}}
 const constructions=raw.constructions??[],assets=raw.assets??[];
 if(!Array.isArray(constructions)||!Array.isArray(assets))fail('constructions/assets deben ser arrays');
 const definitions=new Map();for(const c of constructions){if(!id(c?.id)||definitions.has(c.id))fail('ID de construcción inválido o duplicado');definitions.set(c.id,{version:1,animationId:c.poses===undefined?undefined:'motion'});}
 for(const a of assets){const c=a?.component;if(!id(c?.id)||definitions.has(c.id))fail('ID de asset inválido o duplicado');definitions.set(c.id,{version:c.version,animations:a.animations??[]});}
 const old=new Map((original.entities??[]).map(e=>[e.id,e]));const written=new Map();
 for(const op of ops){const scene=scenes.get(op.sceneId);if(!scene)fail('operación fuera de la ventana resultante: '+op.sceneId);if(!entityOps.has(op.type)){execution.push({type:op.type,sceneId:op.sceneId,source:'scene-payload'});continue;}
  const current=scene.entities.find(e=>e.id===op.entityId),previous=old.get(op.entityId);
  if(op.type==='add-entity'&&previous)fail('add-entity reutiliza un ID original: '+op.entityId+'; usa replace-component si necesitas sustituirlo');
  if(op.type==='replace-component'&&!previous)fail('replace-component sin entidad original: '+op.entityId);
  if(op.entity===undefined&&op.constructionId===undefined){execution.push({type:op.type,sceneId:op.sceneId,entityId:op.entityId,source:'legacy-scene-payload'});continue;}
  if(op.entity!==undefined&&(!obj(op.entity)||op.entity.id!==undefined&&op.entity.id!==op.entityId))fail('payload de entidad no coincide con entityId: '+op.entityId);
  // When linking a new construction, require explicit placement (or an explicit entity
  // payload). Never carry native action/size/opacity tracks across an incompatible type.
  let entity=op.entity!==undefined?structuredClone(op.entity):current?structuredClone(current):null;
  if(!entity||!obj(entity.props))fail('falta entity con props para '+op.entityId);
  if(op.constructionId!==undefined){const ref=definitions.get(op.constructionId);if(!ref)fail('constructionId sin definición: '+op.constructionId);if(entity.type!=='generated')fail('constructionId requiere entity.type generated: '+op.entityId);const p=entity.props;if(p.componentId!==undefined&&p.componentId!==op.constructionId||p.version!==undefined&&p.version!==ref.version)fail('referencia contradictoria para '+op.entityId);p.componentId=op.constructionId;p.version=ref.version;if(ref.animationId){if(p.animationId!==undefined&&p.animationId!==ref.animationId)fail('animationId incompatible con poses compiladas: '+op.entityId);p.animationId=ref.animationId;}}
  if(!id(entity.type))fail('tipo de entidad ausente: '+op.entityId);entity.id=op.entityId;
  const key=scene.id+'\0'+op.entityId;if(written.has(key)&&!same(written.get(key),entity))fail('dos payloads contradictorios para '+op.entityId);written.set(key,entity);
  const index=scene.entities.findIndex(e=>e.id===op.entityId);if(index<0)scene.entities.push(entity);else scene.entities[index]=entity;
  execution.push({type:op.type,sceneId:scene.id,entityId:entity.id,source:'operation-executor',componentId:entity.props.componentId,animationId:entity.props.animationId});
 }
 return {raw,execution};
}
module.exports={materialize,guidance};
