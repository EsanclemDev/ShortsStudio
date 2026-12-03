import {fileURLToPath} from 'node:url';
import {readFile,writeFile,rename,open,unlink,stat,appendFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createReadStream} from 'node:fs';
import {Readable} from 'node:stream';
import {createHash} from 'node:crypto';
const root=resolve(process.env.SHORTS_SOCIAL_DIR||'.secrets/social/instagram');
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const save=async(p,v)=>{await writeFile(p+'.tmp',JSON.stringify(v,null,2),{mode:0o600});await rename(p+'.tmp',p);};
const print=v=>console.log(JSON.stringify(v,null,2));
const digest=async p=>{const h=createHash('sha256');for await(const b of createReadStream(p))h.update(b);return h.digest('hex');};
export function uploadURL(s){const u=new URL(s);if(u.origin!=='https://rupload.facebook.com'||u.username||u.password||u.hash)throw Error('Unexpected upload URL');return u;}
export function parse(args){const [cmd,folder,...flags]=args;if(!['connect','list','stats','history','publish','status','resume','retry','schedule','run-due'].includes(cmd))throw Error('Unknown command');const mut=['publish','resume','retry','schedule','run-due'].includes(cmd);if(mut&&(!folder||folder.startsWith('--')||flags.includes('--confirm')===flags.includes('--dry-run')))throw Error('Folder and exactly one of --confirm or --dry-run required');if(cmd==='status'&&!folder)throw Error('Folder required');if(flags.some(f=>!['--confirm','--dry-run','--trial'].includes(f)&&!(cmd==='schedule'&&f.startsWith('--at='))&&!(cmd==='retry'&&f==='--force')))throw Error('Unknown flag');return {cmd,folder,flags,dry:flags.includes('--dry-run')};}
async function main(){const {cmd,folder,flags,dry}=parse(process.argv.slice(2));const c=await read(resolve(root,'token.json'));if(!c.accessToken||!/^\d+$/.test(c.instagramUserId)||!c.username)throw Error('Invalid token configuration');const id=c.instagramUserId;
async function api(path,params={},post=false){const u=new URL('https://graph.facebook.com/v26.0/'+path);const data=new URLSearchParams(params);if(!post)u.search=data.toString();const r=await fetch(u,{method:post?'POST':'GET',headers:{Authorization:'Bearer '+c.accessToken},...(post?{body:data}:{}),redirect:'error',signal:AbortSignal.timeout(30000)});const j=await r.json();if(!r.ok||j.error)throw Error(`Meta HTTP ${r.status}; code ${j.error?.code??'-'}; subcode ${j.error?.error_subcode??'-'}`);return j;}
const profile=await api(id,{fields:'id,username,name,followers_count,follows_count,media_count'});if(profile.id!==id||profile.username!==c.username)throw Error('Account mismatch');
if(['connect','stats','history'].includes(cmd)&&!folder){const snapshot={at:new Date().toISOString(),...profile};if(cmd==='history')await appendFile(resolve(root,'history.jsonl'),JSON.stringify(snapshot)+'\n');print(snapshot);return;}
if(cmd==='list'){let after;const seen=new Set();do{const j=await api(id+'/media',{fields:'id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count',limit:'50',...(after?{after}:{})});for(const v of j.data??[])print(v);if(!j.paging?.next)break;after=j.paging?.cursors?.after;if(!after||seen.has(after))throw Error('Invalid pagination');seen.add(after);}while(true);return;}
if(!folder)throw Error('Folder required');const ledger=resolve(folder,'instagram-publication.json'),schedule=resolve(folder,'instagram-schedule.json'),video=resolve(folder,'video.mp4');
if(['stats','history','status'].includes(cmd)){const e=await read(ledger);if(e.accountId!==id)throw Error('Account mismatch');const remote=e.mediaId?await api(e.mediaId,{fields:'id,caption,permalink,timestamp,like_count,comments_count'}):e.containerId?await api(e.containerId,{fields:'id,status_code,status'}):null;if(cmd==='status'&&remote){const code=remote.status_code; e.status={status:code??(e.mediaId?'PUBLISHED':'UNKNOWN')}; if(code==='PUBLISHED'||e.mediaId)e.state='published'; await save(ledger,e);}const snapshot={at:new Date().toISOString(),state:e.state,remote};if(cmd==='stats'&&e.mediaId){try{const m=await api(e.mediaId+'/insights',{metric:'reach,views,saved,shares,ig_reels_avg_watch_time,total_interactions'});snapshot.insights=Object.fromEntries((m.data??[]).map(d=>[d.name,d.values?.[0]?.value??d.total_value?.value??null]));}catch(err){snapshot.insights=null;snapshot.insightsError=err.message;}}if(cmd==='history')await appendFile(resolve(folder,'instagram-history.jsonl'),JSON.stringify(snapshot)+'\n');print(snapshot);return;}
const s=await stat(video);if(!s.isFile()||s.size<=0||s.size>1000000000)throw Error('Invalid video size');let caption;try{caption=(await read(resolve(folder,'instagram.json'))).caption;}catch(e){if(e.code!=='ENOENT')throw e;caption=(await read(resolve(folder,'publication.json'))).youtube.description;}if(typeof caption!=='string'||caption.length>2200)throw Error('Invalid caption (max 2200 characters)');const hash=await digest(video);const plan={accountId:id,video,bytes:s.size,hash,caption};
if(cmd==='schedule'){const at=flags.find(f=>f.startsWith('--at='))?.slice(5);if(!at||!/(Z|[+-]\d\d:\d\d)$/.test(at)||!Number.isFinite(Date.parse(at))||Date.parse(at)<=Date.now())throw Error('Future ISO date with timezone required');const job={...plan,at:new Date(at).toISOString()};if(!dry)await writeFile(schedule,JSON.stringify(job,null,2),{flag:'wx'});print({dryRun:dry,...job});return;}
if(cmd==='run-due'){const job=await read(schedule);if(job.accountId!==id||job.hash!==hash||job.caption!==caption||!Number.isFinite(Date.parse(job.at))||Date.parse(job.at)>Date.now())throw Error('Job not due or changed');}
if(dry){print({dryRun:true,command:cmd,...plan});return;}
const lock=ledger+'.lock',fd=await open(lock,'wx');try{let e;try{e=await read(ledger);}catch(err){if(err.code!=='ENOENT')throw err;}
/* IG_RECOVERY_V1 */
if(['resume','retry'].includes(cmd)){
 if(!e||e.accountId!==id||e.hash!==hash||e.caption!==caption||!e.containerId)throw Error('Cannot resume safely; account, file or caption changed');
 if(e.mediaId||e.state==='published')throw Error('Already published; use status');
 const remote=await api(e.containerId,{fields:'id,status_code,status'});
 e.status={status:remote.status_code,detail:remote.status};await save(ledger,e);
 if(remote.status_code==='PUBLISHED'){e.state='published';await save(ledger,e);print(e);return;}
 if(cmd==='retry'){
  /* IG_FORCE_V2 */
  const forced=flags.includes('--force')&&remote.status_code==='IN_PROGRESS';
  if(forced){
   if(!['uploading','upload_failed','upload_unknown','initialized'].includes(e.state))throw Error('Force blocked: previous upload or publication outcome not safe');
   if(!Number.isFinite(Date.parse(e.startedAt))||Date.now()-Date.parse(e.startedAt)<5*60*1000)throw Error('Force blocked: container must be at least 10 minutes old');
   console.warn('Abandoning unpublished container '+e.containerId+'; never publish this archived container');
  }
  if(!forced&&!['ERROR','EXPIRED'].includes(remote.status_code))throw Error('Retry blocked: '+remote.status_code+'; use resume if FINISHED or status if IN_PROGRESS');
  if(!['initialized','uploading','uploaded','upload_failed','upload_unknown'].includes(e.state))throw Error('Previous publication outcome uncertain; reconcile manually');
 }
 if(cmd==='resume'&&!['IN_PROGRESS','FINISHED'].includes(remote.status_code))throw Error('Container status: '+remote.status_code+'; use retry if ERROR or EXPIRED');
}
if(cmd!=='resume'){
 if(e&&cmd!=='retry')throw Error('Publication already recorded; reconcile before retrying');
 const attempts=e?[...(e.attempts??[]),{containerId:e.containerId,state:e.state,status:e.status,uploadError:e.uploadError,startedAt:e.startedAt,archivedAt:new Date().toISOString()}]:[];
 e={...plan,attempts,state:'pending',startedAt:new Date().toISOString()};await save(ledger,e);const j=await api(id+'/media',{media_type:'REELS',upload_type:'resumable',caption,share_to_feed:'true',...(process.argv.includes('--trial')?{trial_params:JSON.stringify({graduation_strategy:'SS_PERFORMANCE'})}:{})},true);if(!/^\d+$/.test(j.id))throw Error('Missing container ID');e={...e,containerId:j.id,state:'initialized'};await save(ledger,e);const url=uploadURL(j.uri);e.state='uploading';await save(ledger,e);const r=await fetch(url,{method:'POST',headers:{Authorization:'OAuth '+c.accessToken,offset:'0',file_size:String(s.size),'Content-Type':'application/octet-stream','Content-Length':String(s.size)},body:Readable.toWeb(createReadStream(video)),duplex:'half',redirect:'error',signal:AbortSignal.timeout(180000)}).catch(async err=>{e.state='upload_unknown';e.uploadError={type:'transport',at:new Date().toISOString()};await save(ledger,e);throw err;});const result=await r.json().catch(()=>({}));if(!r.ok||result.success!==true){
  console.error('[Instagram Upload]', JSON.stringify({
    status:r.status,
    code:result.error?.code,
    subcode:result.error?.error_subcode,
    message:result.error?.message,
    errorType:result.error?.type,
    debugId:result.error?.fbtrace_id
  }));
  const clean=v=>typeof v==='string'?v.split(c.accessToken).join('[REDACTED]').slice(0,500):v;
  e.uploadError={http:r.status,code:result.error?.code,subcode:result.error?.error_subcode,type:clean(result.debug_info?.type??result.error?.type),message:clean(result.debug_info?.message??result.error?.message),retriable:result.debug_info?.retriable,at:new Date().toISOString()};
  e.state='upload_failed';await save(ledger,e);
  console.error('[Instagram Upload Detail]',JSON.stringify(e.uploadError));
  throw Error('Upload failed: HTTP '+r.status);
}e.state='uploaded';await save(ledger,e);}
for(let i=0;i<6;i++){const remote=await api(e.containerId,{fields:'status_code,status'});e.status={status:remote.status_code,detail:remote.status};await save(ledger,e);console.log('Instagram container: '+remote.status_code);if(remote.status_code==='PUBLISHED'){e.state='published';await save(ledger,e);print(e);return;}if(remote.status_code==='FINISHED'){e.state='publishing';await save(ledger,e);const j=await api(id+'/media_publish',{creation_id:e.containerId},true);if(!/^\d+$/.test(j.id))throw Error('Missing published media ID; reconcile manually');e={...e,state:'published',mediaId:j.id,publishedAt:new Date().toISOString()};await save(ledger,e);print(e);return;}if(remote.status_code!=='IN_PROGRESS')throw Error('Container status: '+remote.status_code+'; reconcile manually');if(i<5)await new Promise(r=>setTimeout(r,60000));}throw Error('Processing pending; use status then resume');
}finally{await fd.close();await unlink(lock);}}
if(process.argv[1]&&resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url)))main().catch(e=>{console.error('Instagram Publisher:',e.message);process.exitCode=1;});
