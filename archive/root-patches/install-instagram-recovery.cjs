const fs=require('node:fs');
const cp=require('node:child_process');
const path=require('node:path');
const file=path.resolve('tools/social/instagram/cli.mjs');
let code=fs.readFileSync(file,'utf8');
if(code.includes('IG_RECOVERY_V1'))throw Error('Patch already installed');
function replace(a,b){if(code.split(a).length!==2)throw Error('Unexpected source; no changes written: '+a.slice(0,100));code=code.replace(a,()=>b);}
replace("'publish','status','resume','schedule'","'publish','status','resume','retry','schedule'");
replace("const mut=['publish','resume','schedule','run-due']","const mut=['publish','resume','retry','schedule','run-due']");
replace("if(cmd==='resume'){if(!e||e.accountId!==id||e.hash!==hash||e.caption!==caption||!e.containerId||!['uploaded','uploading','initialized'].includes(e.state))throw Error('Cannot resume safely; reconcile manually');}\nelse{if(e)throw Error('Publication already recorded; reconcile before retrying');e={...plan,state:'pending',startedAt:new Date().toISOString()};",`/* IG_RECOVERY_V1 */
if(['resume','retry'].includes(cmd)){
 if(!e||e.accountId!==id||e.hash!==hash||e.caption!==caption||!e.containerId)throw Error('Cannot resume safely; account, file or caption changed');
 if(e.mediaId||e.state==='published')throw Error('Already published; use status');
 const remote=await api(e.containerId,{fields:'id,status_code,status'});
 e.status={status:remote.status_code,detail:remote.status};await save(ledger,e);
 if(remote.status_code==='PUBLISHED'){e.state='published';await save(ledger,e);print(e);return;}
 if(cmd==='retry'){
  if(!['ERROR','EXPIRED'].includes(remote.status_code))throw Error('Retry blocked: '+remote.status_code+'; use resume if FINISHED or status if IN_PROGRESS');
  if(!['initialized','uploading','uploaded','upload_failed','upload_unknown'].includes(e.state))throw Error('Previous publication outcome uncertain; reconcile manually');
 }
 if(cmd==='resume'&&!['IN_PROGRESS','FINISHED'].includes(remote.status_code))throw Error('Container status: '+remote.status_code+'; use retry if ERROR or EXPIRED');
}
if(cmd!=='resume'){
 if(e&&cmd!=='retry')throw Error('Publication already recorded; reconcile before retrying');
 const attempts=e?[...(e.attempts??[]),{containerId:e.containerId,state:e.state,status:e.status,uploadError:e.uploadError,startedAt:e.startedAt,archivedAt:new Date().toISOString()}]:[];
 e={...plan,attempts,state:'pending',startedAt:new Date().toISOString()};`);
replace("const result=await r.json();if(!r.ok||result.success!==true){", "const result=await r.json().catch(()=>({}));if(!r.ok||result.success!==true){");
replace("  throw Error('Upload failed: HTTP '+r.status);",`  const clean=v=>typeof v==='string'?v.split(c.accessToken).join('[REDACTED]').slice(0,500):v;
  e.uploadError={http:r.status,code:result.error?.code,subcode:result.error?.error_subcode,type:clean(result.debug_info?.type??result.error?.type),message:clean(result.debug_info?.message??result.error?.message),retriable:result.debug_info?.retriable,at:new Date().toISOString()};
  e.state='upload_failed';await save(ledger,e);
  console.error('[Instagram Upload Detail]',JSON.stringify(e.uploadError));
  throw Error('Upload failed: HTTP '+r.status);`);
replace("const r=await fetch(url,{method:'POST'", "const r=await fetch(url,{method:'POST'");
replace("signal:AbortSignal.timeout(180000)});const result=", "signal:AbortSignal.timeout(180000)}).catch(async err=>{e.state='upload_unknown';e.uploadError={type:'transport',at:new Date().toISOString()};await save(ledger,e);throw err;});const result=");
replace("for(let i=0;i<24;i++)", "for(let i=0;i<6;i++)");
replace("e.status={status:remote.status_code};await save(ledger,e);", "e.status={status:remote.status_code,detail:remote.status};await save(ledger,e);");
replace("await new Promise(r=>setTimeout(r,10000));", "if(i<5)await new Promise(r=>setTimeout(r,60000));");
const tmp=file+'.recovery-check.mjs';fs.writeFileSync(tmp,code,{flag:'wx'});try{cp.execFileSync(process.execPath,['--check',tmp],{stdio:'inherit'});fs.copyFileSync(file,file+'.pre-recovery.bak',fs.constants.COPYFILE_EXCL);fs.renameSync(tmp,file);console.log('Instagram recovery installed');}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
