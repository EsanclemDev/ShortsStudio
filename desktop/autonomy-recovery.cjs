'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
function temporary(e){return ['AI_JSON_INVALID','COOLDOWN','NETWORK','ETIMEDOUT','ECONNRESET','UND_ERR_CONNECT_TIMEOUT'].includes(e?.code)||[408,429,500,502,503,504].includes(e?.status)||/Proveedor en espera|HTTP (?:408|429|500|502|503|504)\b/i.test(e?.message??'')||malformedJson(e);}
// Malformed model JSON (parser/jsonrepair messages without the AI_JSON_INVALID code) is a transient provider defect: retry it like AI_JSON_INVALID.
function malformedJson(e){return e instanceof SyntaxError||/Unexpected (?:character|token|end of (?:JSON )?input)|Unterminated string|in JSON at position|Expected .{1,40} (?:at|in JSON at) position/i.test(e?.message??'');}
function delay(e){if(e?.code==='AI_JSON_INVALID'||malformedJson(e))return 1000;const seconds=Number(/(?:intentar en|espera de)\s+(\d+)\s*s/i.exec(e.message??'')?.[1]);return Math.max(1000,Number(e.retryAfterMs)||0,Number.isFinite(seconds)?seconds*1000+1000:60000);}
async function retry(fn,{onWait=async()=>{},onResume=async()=>{},sleep=ms=>new Promise(r=>setTimeout(r,ms)),remaining=()=>Infinity,check=()=>{},state={used:0},max=3}={}){while(true){check();try{return await fn();}catch(e){if(!temporary(e)||state.used>=max||remaining()<=0||delay(e)>120000)throw e;state.used++;const ms=delay(e);await onWait({retryAt:new Date(Date.now()+ms).toISOString(),attempt:state.used,reason:String(e.message).slice(0,500)});await sleep(ms);check();if(remaining()<=0)throw e;await onResume();}}}
const target=folder=>path.join(folder,'autonomy-candidate.json');
async function save(folder,data){const f=target(folder);await fs.writeFile(f+'.tmp',JSON.stringify(data,null,2));await fs.rename(f+'.tmp',f);}
async function load(folder,fingerprint){try{const r=JSON.parse(await fs.readFile(target(folder),'utf8'));return r.fingerprint===fingerprint&&r.patch?r:null;}catch{return null;}}
async function clear(folder){await fs.rm(target(folder),{force:true});}
module.exports={temporary,delay,retry,save,load,clear};
