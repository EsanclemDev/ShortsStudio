'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const e='desktop/editorial.cjs',o='desktop/optimizer.cjs',h='desktop/ai-json.cjs';let a=fs.readFileSync(e,'utf8'),b=fs.readFileSync(o,'utf8');function replace(s,from,to){if(s.includes(to))return s;if(s.split(from).length!==2)throw Error('Versión incompatible: '+from.slice(0,90));return s.replace(from,to);}
a=replace(a,"const {rubric}=require('./quality.cjs');","const {parseChoice}=require('./ai-json.cjs');const {rubric}=require('./quality.cjs');");
a=replace(a,"temperature:0.2,max_tokens:6000","temperature:request.role==='optimizer'?0.1:0.2,max_tokens:request.role==='optimizer'?12000:6000,response_format:{type:'json_object'}");
const start="if(choice?.finish_reason==='length')",end='raw._pool=';if(!a.includes('const raw=parseChoice(choice);')){const i=a.indexOf(start),j=a.indexOf(end,i);if(i<0||j<0)throw Error('Parser incompatible');a=a.slice(0,i)+'const raw=parseChoice(choice);'+a.slice(j);}
if(!b.includes('let generated=false;')){
 b=replace(b,'const raw=await generate({role:', 'let generated=false;try{const raw=await generate({role:');
 b=replace(b,'previousError:feedback})});','previousError:feedback})});generated=true;');
 if(!b.includes('try{if(!Array.isArray(raw.scenes)'))throw Error('Validación incompatible');b=b.replace('try{if(!Array.isArray(raw.scenes)','if(!Array.isArray(raw.scenes)');
 b=replace(b,'}catch(e){feedback=String(e.message)',"}catch(e){if(!generated&&e.code!=='AI_JSON_INVALID')throw e;feedback=String(e.message)");
}
for(const s of [a,b])new vm.Script(s);const dir='.json-repair-backup-'+Date.now();for(const f of [e,o,h])if(fs.existsSync(f)){const dst=path.join(dir,f);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(f,dst);}fs.copyFileSync('json-repair/parse.cjs',h);fs.writeFileSync(e,a);fs.writeFileSync(o,b);console.log('JSON Repair instalado. Backup: '+dir);
