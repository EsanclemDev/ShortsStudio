const crypto=require('node:crypto'),os=require('node:os');
const stats={requests:0,avoided:0,inputTokens:0,outputTokens:0,unknownUsage:0,errors:0,durationMs:0,queued:0,active:0};let tail=Promise.resolve();const pending=new Map();
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function once(key,fn){if(pending.has(key)){stats.avoided++;return pending.get(key);}const p=Promise.resolve().then(fn).finally(()=>pending.delete(key));pending.set(key,p);return p;}
function enqueue(fn){stats.queued++;const p=tail.then(async()=>{stats.queued--;stats.active++;try{return await fn();}finally{stats.active--;}});tail=p.catch(()=>{});return p;}
async function attempt(fn){stats.requests++;const started=Date.now();try{return await fn();}catch(e){stats.errors++;throw e;}finally{stats.durationMs+=Date.now()-started;}}
function request(key,fn){return once('request:'+key,()=>enqueue(()=>attempt(fn)));}
function usage(u){const input=u?.prompt_tokens??u?.promptTokenCount,output=u?.completion_tokens??u?.candidatesTokenCount;if(Number.isFinite(input)&&Number.isFinite(output)&&input>=0&&output>=0){stats.inputTokens+=input;stats.outputTokens+=output;}else stats.unknownUsage++;}
module.exports={hash,once,enqueue,attempt,request,usage,hit:()=>stats.avoided++,status:()=>({...stats,ramPercent:Math.round(100*(1-os.freemem()/os.totalmem()))})};
