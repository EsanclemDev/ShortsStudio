'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const {createReadStream}=require('node:fs');
const policy=require('./production-policy.cjs');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const optional=async f=>read(f).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
async function digest(file){const h=createHash('sha256');for await(const b of createReadStream(file))h.update(b);return h.digest('hex');}
async function atomic(file,value){const temp=file+'.'+randomUUID()+'.tmp';try{await fs.writeFile(temp,JSON.stringify(value,null,2),{flag:'wx'});await fs.rename(temp,file);}finally{await fs.rm(temp,{force:true});}}
async function fingerprint(root,dir){
 const props=await read(path.join(dir,'props.json'));const v=props.video??props;const refs=new Set([v.audio?.voice?.src,v.audio?.music?.src,...(v.audio?.effects??[]).map(x=>x.src),v.subtitles?.src,v.lipsync].filter(Boolean));
 const files=[['props.json',await digest(path.join(dir,'props.json'))],['video.json',await digest(path.join(dir,'video.json'))]];
 for(const ref of [...refs].sort()){
  if(typeof ref!=='string'||path.isAbsolute(ref)||ref.split(/[\\/]/).includes('..')||/^[a-z]+:/i.test(ref))throw Error('Recurso no local o inválido: '+ref);
  let f=path.join(root,'public',ref);if(!await fs.access(f).then(()=>true,()=>false))f=path.join(root,ref);
  if(!await fs.access(f).then(()=>true,()=>false))throw Error('Recurso ausente: '+ref+' (buscado en public/ y raíz)');files.push([ref,await digest(f)]);
 }
 return createHash('sha256').update(JSON.stringify(files)).digest('hex');
}
function auditPass(a){return a?.status==='checked'&&Array.isArray(a.issues)&&!a.issues.some(i=>['BLACK_INITIAL_FRAMES','BLACK_INTERVAL','AUDIO_MISSING'].includes(i.code));}
async function verify(root,dir,gate){if(gate?.compositionHash&&await fingerprint(root,dir)!==gate.compositionHash)throw Error('Quality Gate: composición o audio modificados; valida de nuevo');}
function create({root,director,render,publisher, audit=require('./render-audit.cjs')}){
 let busy=false,last=null;
 async function validateVideo(key){const m=/^desktop-([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.exec(key);if(!m)throw Error('Selecciona una producción de ShortsStudio');return start(m[1],'final',key);}
 async function start(id,mode,expectedKey){
  if(busy||publisher.isBusy()||render.status()?.running)throw Error('Render, validación o publicación en curso');
  if(mode!=='final')throw Error('Modo inválido');busy=true;last=null;let dir;let renderResult;let pending;let phase='Localizar producción';let writable=false;
  try{
   const state=await director.state(id);if(!state.ready||!/^desktop-[a-f0-9-]+$/.test(state.key))throw Error('Importa una producción válida primero');
   if(expectedKey&&state.key!==expectedKey)throw Error('El vídeo seleccionado pertenece a una versión de audio anterior. Selecciona la producción actual.');
   dir=path.join(root,'out',state.key);const gateFile=path.join(dir,'quality-gate.json');const proofFile=path.join(dir,'manual-render-proof.json');const target=path.join(dir,'video.mp4');
   for(const p of ['youtube','instagram','tiktok'])if(await fs.access(path.join(dir,p+'-publication.json')).then(()=>true,()=>false))throw Error('Producción con registro de publicación; no se modifica');
   writable=true;phase='Comprobar archivos y fingerprint';console.log('[Quality Gate]',state.key,phase);const revision=await fingerprint(root,dir);
   const unchanged=async()=>{if((await director.state(id)).key!==state.key||await fingerprint(root,dir)!==revision)throw Error('La composición o el audio cambiaron durante la validación');};
   const save=async (value)=>{pending=value;await atomic(gateFile,{...value,compositionHash:revision,at:new Date().toISOString()});};
   const previous=await optional(gateFile);const proof=await optional(proofFile);let renderHash=await digest(target).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
   if(previous?.pass&&previous.compositionHash===revision&&previous.renderHash===renderHash&&renderHash){return last={id,mode,ok:true,running:false,progress:100,log:'Render y Quality Gate vigentes',qualityGate:previous};}
   await save({pass:false,reasons:['Validación manual en curso']});
   let report;phase='Render y auditoría FFmpeg';console.log('[Quality Gate]',state.key,phase);
   if(proof?.compositionHash===revision&&proof.renderHash===renderHash&&renderHash){
    report=await audit.audit(target); // reauditar el mismo MP4, no regenerarlo
   }else{
    renderResult=await render.start(id,mode);report=renderResult.audit;await unchanged();renderHash=await digest(target);
    if(auditPass(report))await atomic(proofFile,{compositionHash:revision,renderHash,at:new Date().toISOString()});
   }
   if(!auditPass(report)){await save({pass:false,reasons:['Auditoría FFmpeg no superada o no disponible'],issues:report?.issues??[]});throw Error('Quality Gate: auditoría FFmpeg no superada');}
   await unchanged();
   // Evaluaciones frescas, no confiar en informes de otra revisión.
   phase='Evaluación editorial';console.log('[Quality Gate]',state.key,phase);const editorial=await director.qualityAI(id);await unchanged();
   phase='Captura visual';console.log('[Quality Gate]',state.key,phase);await director.visualCapture(id);await unchanged();
   phase='Evaluación visual';console.log('[Quality Gate]',state.key,phase);const visual=await director.visualQuality(id);await unchanged();
   phase='Aplicar política de calidad';const request=await optional(path.join(dir,'visual-request.json'));
   const config={...(request??{}),style:request?.style??policy.styleFor({}),visualNotes:request?.visualNotes??''};
   const issues=policy.defects(await read(path.join(dir,'video.json')),visual,config);
   const gate=policy.gate({editorial:editorial?.score,visual:visual?.score,issues,visualRequired:true});
   await unchanged();if(await digest(target)!==renderHash)throw Error('El MP4 cambió durante la validación');
   await save({...gate,pass:gate.pass===true,editorial:editorial?.score??null,visual:visual?.score??null,renderHash,issues});
   return last={...(renderResult??{id,mode,ok:true,progress:100}),running:false,audit:report,qualityGate:{...gate,renderHash},log:gate.pass?'Render completado · Quality Gate aprobado':'Render completado · Quality Gate no aprobado: '+(gate.reasons??[]).join('; ')};
  }catch(e){last={id,mode,running:false,ok:false,error:e.message,log:e.message};console.error('[Quality Gate]',phase,e.message);if(dir&&writable){const gateFile=path.join(dir,'quality-gate.json');await atomic(gateFile,{...pending,pass:false,reasons:[...(pending?.reasons??[]),phase+': '+e.message],at:new Date().toISOString()}).catch(()=>{});}throw Error(phase+': '+e.message,{cause:e});}finally{busy=false;}
 }
 return {start,validateVideo,isBusy:()=>busy,status:()=>busy?{...render.status(),running:true,log:render.status()?.running?render.status().log:'Validando Quality Gate manual…'}:last??render.status()};
}
module.exports={create,fingerprint,verify,auditPass};
