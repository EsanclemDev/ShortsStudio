'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{randomUUID}=require('node:crypto');
const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
async function exists(f){try{return await fs.lstat(f);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function remove(root,db,id){
 if(typeof id!=='string'||!new RegExp('^'+uuid+'$').test(id))throw Error('Proyecto inválido');
 const project=db.scripts.project(id),script=db.scripts.load(id);
 const out=path.join(root,'out'), secret=path.join(root,'.secrets','desktop'), pattern=new RegExp('^desktop-'+id+'-'+uuid+'$');
 const dirs=async base=>(await fs.readdir(base,{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e;})).filter(d=>pattern.test(d.name));
 const items=[];
 for(const d of await dirs(out)){
  if(!d.isDirectory()||d.isSymbolicLink())throw Error('Ruta de producción no segura');
  const dir=path.join(out,d.name);
  for(const p of ['youtube','instagram','tiktok'])if(await exists(path.join(dir,p+'-publication.json')))throw Error('Proyecto con registro de publicación: no se puede borrar');
  items.push([dir,path.join('out',d.name)]);
 }
 for(const d of await dirs(path.join(root,'public','audio','director')))items.push([path.join(root,'public','audio','director',d.name),path.join('public-audio',d.name)]);
 for(const rel of [path.join('audio',id),path.join('production-jobs',id+'.json'),path.join('research',id+'.json'),path.join('research',id+'.script.json')])items.push([path.join(secret,rel),path.join('state',rel)]);
 const trash=path.join(secret,'deleted-projects',id+'-'+randomUUID());await fs.mkdir(trash,{recursive:true});
 const moved=[];
 try{
  await fs.writeFile(path.join(trash,'project.json'),JSON.stringify({project,script,deletedAt:new Date().toISOString()},null,2));
  for(const [src,rel] of items){const st=await exists(src);if(!st)continue;if(st.isSymbolicLink())throw Error('Ruta no segura: '+rel);const dest=path.join(trash,rel);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.rename(src,dest);moved.push([src,dest]);}
  const idea=db.ideas.removeProject(id);return {id,idea,archived:true};
 }catch(e){for(const [src,dest] of moved.reverse())await fs.rename(dest,src);throw e;}
}
module.exports={remove};
