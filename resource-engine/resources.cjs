const crypto=require('node:crypto');
const stats={requests:0,avoided:0,inputTokens:0,outputTokens:0,unknownUsage:0,queued:0,active:0};let tail=Promise.resolve();const pending=new Map();
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function once(key,fn){if(pending.has(key)){stats.avoided++;return pending.get(key);}const p=Promise.resolve().then(fn).finally(()=>pending.delete(key));pending.set(key,p);return p;}
function request(key,fn){return once('request:'+key,()=>{stats.queued++;const p=tail.then(async()=>{stats.queued--;stats.active++;stats.requests++;try{return await fn();}finally{stats.active--;}});tail=p.catch(()=>{});return p;});}
function usage(u){if(Number.isFinite(u?.prompt_tokens)&&Number.isFinite(u?.completion_tokens)){stats.inputTokens+=u.prompt_tokens;stats.outputTokens+=u.completion_tokens;}else stats.unknownUsage++;}
module.exports={hash,once,request,usage,hit:()=>stats.avoided++,status:()=>({...stats,ramPercent:Math.round(100*(1-require('node:os').freemem()/require('node:os').totalmem()))})};
