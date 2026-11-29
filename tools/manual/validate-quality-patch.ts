import {read,Patch,run,registerAssets,compile} from './shared';
import {join,resolve} from 'node:path';
import {mkdtemp,mkdir,cp,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {validateVideo} from '../../src/engine/director/VideoValidator';
import {hydrateComponents} from '../../src/engine/components/DirectorComponentIntegration';
import {ComponentRegistry} from '../../src/engine/components/ComponentRegistry';
run(async()=>{
 const [file,folder]=process.argv.slice(2);const p=Patch.parse(await read(file));const v=validateVideo(await read(join(folder,'video.json')));
 if(p.videoId!==v.id||p.assets.length>2)throw Error('Parche inválido');
 if(p.replaceTimeline){v.scenes=p.scenes as typeof v.scenes;}else{const seen=new Set<string>();for(const raw of p.scenes){const s=raw as typeof v.scenes[number];const i=v.scenes.findIndex(x=>x.id===s.id);if(i<0||seen.has(s.id)||s.start!==v.scenes[i].start||s.end!==v.scenes[i].end)throw Error('Escena inválida');seen.add(s.id);v.scenes[i]=s;}}
 const video=validateVideo(compile(v));const root=resolve(process.env.SHORTS_STAGE_REGISTRY||'assets/components');
 if(!p.assets.length){await hydrateComponents(video,new ComponentRegistry(root));console.log('Preflight OK');return;}
 const temp=await mkdtemp(join(tmpdir(),'shorts-repair-'));
 try{const stage=new ComponentRegistry(join(temp,'components'));await mkdir(stage.root,{recursive:true});if(await access(root).then(()=>true,()=>false))await cp(root,stage.root,{recursive:true});await registerAssets(stage,p.assets);await hydrateComponents(video,stage);console.log('Preflight OK · componentes nuevos: '+p.assets.length);}
 finally{await rm(temp,{recursive:true,force:true});}
});
