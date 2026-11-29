const fs=require('node:fs');
const path=require('node:path');
const cp=require('node:child_process');
const file=path.resolve('tools/social/instagram/cli.mjs');
let code=fs.readFileSync(file,'utf8');
if(code.includes('IG_FORCE_V2')){console.log('Already installed');process.exit(0);}
if(!code.includes('IG_RECOVERY_V1'))throw Error('Install Instagram Recovery V1 first');
function replace(a,b){if(code.split(a).length!==2)throw Error('Unexpected source; no changes written: '+a);code=code.replace(a,()=>b);}
replace("if(flags.some(f=>!['--confirm','--dry-run'].includes(f)&&!(cmd==='schedule'&&f.startsWith('--at='))))", "if(flags.some(f=>!['--confirm','--dry-run'].includes(f)&&!(cmd==='schedule'&&f.startsWith('--at='))&&!(cmd==='retry'&&f==='--force')))");
replace("if(!['ERROR','EXPIRED'].includes(remote.status_code))throw Error('Retry blocked: '+remote.status_code+'; use resume if FINISHED or status if IN_PROGRESS');", `/* IG_FORCE_V2 */
  const forced=flags.includes('--force')&&remote.status_code==='IN_PROGRESS';
  if(forced){
   if(!['uploading','upload_failed','upload_unknown','initialized'].includes(e.state))throw Error('Force blocked: previous upload or publication outcome not safe');
   if(!Number.isFinite(Date.parse(e.startedAt))||Date.now()-Date.parse(e.startedAt)<15*60*1000)throw Error('Force blocked: container must be at least 15 minutes old');
   console.warn('Abandoning unpublished container '+e.containerId+'; never publish this archived container');
  }
  if(!forced&&!['ERROR','EXPIRED'].includes(remote.status_code))throw Error('Retry blocked: '+remote.status_code+'; use resume if FINISHED or status if IN_PROGRESS');`);
const tmp=file+'.force-check.mjs';fs.writeFileSync(tmp,code,{flag:'wx'});
try{cp.execFileSync(process.execPath,['--check',tmp],{stdio:'inherit'});fs.copyFileSync(file,file+'.pre-force.bak',fs.constants.COPYFILE_EXCL);fs.renameSync(tmp,file);console.log('Instagram force recovery installed');}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
