'use strict';
function assetsFor(raw,ctx){
 const assets=raw.assets??[];
 if(!Array.isArray(assets)||assets.length>2)throw Error('Máximo 2 componentes nuevos por corrección');
 const existing=new Set((ctx.catalog??[]).map(c=>c.id));const ids=new Set();
 const refs=raw.scenes.flatMap(s=>(s.entities??[]).filter(e=>e.type==='generated').map(e=>e.props??{}));
 for(const a of assets){const c=a?.component;
  if(!c||c.schemaVersion!==1||c.dimension!=='3d'||!(/^[a-z][a-z0-9-]{0,63}$/).test(c.id)||!Number.isSafeInteger(c.version)||c.version!==1)throw Error('Componente nuevo inválido: se requiere 3D, schemaVersion 1 y version 1');
  if(ids.has(c.id)||existing.has(c.id))throw Error('Reutiliza el componente existente: '+c.id);ids.add(c.id);
  if(!refs.some(r=>r.componentId===c.id&&r.version===c.version))throw Error('Componente nuevo no utilizado: '+c.id);
  if(!Array.isArray(c.parts)||!c.parts.length||c.parts.length>64)throw Error('Geometría inválida');
  const animations=a.animations??[];if(!Array.isArray(animations)||animations.length>3)throw Error('Máximo 3 animaciones por componente');
  for(const anim of animations)if(!refs.some(r=>r.componentId===c.id&&r.version===c.version&&r.animationId===anim.id))throw Error('Animación nueva no utilizada: '+anim.id);
 }
 if(Buffer.byteLength(JSON.stringify(assets))>512*1024)throw Error('Assets demasiado grandes');
 return assets;
}
function compact(ctx){return {...ctx,catalog:Array.isArray(ctx.catalog)?ctx.catalog.map(({id,version,name,category,animations,component,spatial})=>({id,version,name,category,animations,description:component?.description,spatial})):ctx.catalog};}
module.exports={assetsFor,compact};
