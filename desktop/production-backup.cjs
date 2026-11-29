const fs=require('node:fs/promises');const path=require('node:path');const {randomUUID}=require('node:crypto');
const files=['video.json','props.json','manual-context.json','video.mp4','validation-report.json','editorial-report.json','resource-review.json','visual-quality.json','quality-gate.json'];
const exists=p=>fs.access(p).then(()=>true,()=>false);
async function change(folder,operation){
 for(const p of ['youtube','instagram','tiktok'])if(await exists(path.join(folder,p+'-publication.json')))throw Error('Producción con registro de publicación: no se modifica');
 const backup=path.join(folder,'backups',randomUUID());await fs.mkdir(backup,{recursive:true});const present=[];
 for(const f of files)if(await exists(path.join(folder,f))){await fs.copyFile(path.join(folder,f),path.join(backup,f));present.push(f);}
 try{await operation();await fs.rm(path.join(folder,'video.mp4'),{force:true});await fs.writeFile(path.join(folder,'quality-gate.json'),JSON.stringify({pass:false,reasons:['Composición modificada: requiere reevaluación y render']}));return backup;}catch(e){for(const f of files){if(present.includes(f))await fs.copyFile(path.join(backup,f),path.join(folder,f));else await fs.rm(path.join(folder,f),{force:true});}throw e;}
}
module.exports={change};
