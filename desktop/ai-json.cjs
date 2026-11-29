'use strict';
function invalid(message){return Object.assign(new Error(message),{code:'AI_JSON_INVALID'});}
// Only separators may change: never add/drop values, keys, brackets or strings.
function tokens(text){
 const re=/\s+|"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\],:]/gy;
 const out=[];let i=0;
 while(i<text.length){re.lastIndex=i;const m=re.exec(text);if(!m)return null;i=re.lastIndex;if(!/^\s+$/.test(m[0])&&m[0]!==','&&m[0]!==':')out.push(m[0]);}
 return out;
}
function removeTrailing(text){let out='',quoted=false,escaped=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){out+=c;if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}if(c==='"')quoted=true;if(c===','&&/^\s*[}\]]/.test(text.slice(i+1)))continue;out+=c;}return out;}
function parseChoice(choice,{repairJson,onRepair=()=>{}}={}){
 if(choice?.finish_reason==='length')throw invalid('Respuesta IA truncada por límite de tokens');
 if(choice?.finish_reason&&choice.finish_reason!=='stop')throw Error('Generación IA interrumpida: '+choice.finish_reason);
 let s=choice?.message?.content;if(typeof s!=='string')throw invalid('Respuesta IA sin texto JSON');
 if(s.length>2*1024*1024)throw invalid('Respuesta IA demasiado grande');
 s=s.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');let raw;
 try{raw=JSON.parse(s);}catch(original){
  const pos=/position (\d+)/.exec(original.message)?.[1];
  const message='JSON IA mal formado'+(pos?' en posición '+pos:'')+'; no se ha aplicado ningún cambio';
  let repaired;
  try{
   const before=tokens(s);if(!before||before[0]!=='{'||before.at(-1)!=='}')throw Error('Respuesta incompleta o ambigua');
   repaired=removeTrailing(s);
   try{raw=JSON.parse(repaired);}catch{
    // Loading is deferred so valid JSON never depends on the repair library.
    const fn=repairJson??require('jsonrepair').jsonrepair;
    repaired=fn(s);raw=JSON.parse(repaired);
   }
   const after=tokens(repaired);
   if(!after||before.length!==after.length||before.some((v,i)=>v!==after[i]))throw Error('La reparación alteraría datos');
  }catch{throw invalid(message);}
  onRepair({kind:'separators',position:pos??null});
 }
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw invalid('La respuesta IA debe ser un objeto JSON');return raw;
}
module.exports={parseChoice};
