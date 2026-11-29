'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const file=folder=>path.join(folder,'optimization-pending.json');
async function save(target,value){const tmp=target+'.'+crypto.randomUUID()+'.tmp';await fs.writeFile(tmp,JSON.stringify(value,null,2),{flag:'wx'});try{await fs.rename(tmp,target);}finally{await fs.unlink(tmp).catch(()=>{});}}
async function mark(folder,{before,backup,fingerprint}){await save(file(folder),{version:1,before,backup,fingerprint,at:new Date().toISOString()});}
async function read(folder){try{return JSON.parse(await fs.readFile(file(folder),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function finish(folder,report){const pending=await read(folder);if(!pending||pending.fingerprint!==report?.fingerprint)return false;await save(path.join(folder,'quality-comparison.json'),{before:pending.before,after:report,backup:pending.backup});await fs.unlink(file(folder)).catch(e=>{if(e.code!=='ENOENT')throw e;});return true;}
module.exports={mark,read,finish};
