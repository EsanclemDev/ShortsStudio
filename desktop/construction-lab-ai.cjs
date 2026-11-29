'use strict';
const {compile}=require('./construction-compiler.cjs');
const knowledge=require('./construction-knowledge.cjs');
const {parseChoice}=require('./ai-json.cjs');
async function generate(intent,request){
 if(typeof intent!=='string')throw Error('Indicación constructiva: se esperaba texto, recibido '+typeof intent);
 intent=intent.trim();if(!intent)throw Error('Escribe una indicación constructiva antes de generar');if(intent.length>3000)throw Error('Indicación constructiva demasiado larga: '+intent.length+'/3000 caracteres');
 const messages=[{role:'system',content:'Diseña una sola receta procedural para ShortsStudio. Devuelve exclusivamente el objeto spec, sin envoltorio, con id, name, category, parts, rig o points y poses opcionales. No devuelvas assets externos ni código. Usa los ejemplos como referencia del contrato, no como límites creativos. Conserva anclajes y longitudes; usa rig angular para extremidades. Representa toda la intención solicitada. La receta debe ser compilable por el motor. Cada clave de poses.angles debe coincidir EXACTAMENTE con un rig.links[].to; no uses nombres de piezas ni raíces. Cada valor es [azimut,elevación] en grados, azimut ±360 y elevación ±90. Los ángulos son direcciones absolutas en el espacio local del componente, NO flexiones relativas al padre. Declara todos los anclajes antes de usarlos. Conserva la intención original al corregir. Para apoyos y agarres fijos declara constraints ik2 o fixed; para alineación usa align. Comprueba la orientación de todos los segmentos, no solo del torso. Omite tolerance o usa un valor numérico positivo <=0.03. No declares restricciones incompatibles ni omitas las esenciales para la intención. '+require('./construction-integrity.cjs').guidance},{role:'user',content:JSON.stringify({intent,constructionKnowledge:knowledge.context()})}];
 let last;
 for(let i=0;i<2;i++){
  const result=await request('composition',{messages,temperature:.2,max_tokens:6500,response_format:{type:'json_object'}});
  const choice=result.data?.choices?.[0];
  try{const {value:spec,changes}=require('./construction-normalizer.cjs').normalize(parseChoice(choice));if(Buffer.byteLength(JSON.stringify(spec))>131072)throw Error('Receta demasiado grande');require('./construction-integrity.cjs').check(spec,intent);const asset=compile(spec);return {spec,normalization:changes,model:result.model,attempts:i+1,parts:asset.component.parts.length,tracks:asset.animations[0]?.tracks.length??0};}
  catch(e){last=e;if(i===0){const content=choice?.message?.content;if(typeof content==='string'&&content.length<=30000)messages.push({role:'assistant',content});messages.push({role:'user',content:'Corrige la receta completa. Error de compilación o JSON: '+String(e.message).slice(0,1500)});}}
 }
 throw Error('Construction Lab IA: '+last.message);
}
module.exports={generate};
