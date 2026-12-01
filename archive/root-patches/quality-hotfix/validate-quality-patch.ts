import {read,Patch,run} from './shared';
import {join,resolve} from 'node:path';
import {validateVideo} from '../../src/engine/director/VideoValidator';
import {hydrateComponents} from '../../src/engine/components/DirectorComponentIntegration';
import {ComponentRegistry} from '../../src/engine/components/ComponentRegistry';
run(async()=>{const [file,folder]=process.argv.slice(2);const p=Patch.parse(await read(file));const v=validateVideo(await read(join(folder,'video.json')));if(p.videoId!==v.id||p.assets.length)throw Error('Parche inválido');const seen=new Set<string>();for(const raw of p.scenes){const s=raw as typeof v.scenes[number];const i=v.scenes.findIndex(x=>x.id===s.id);if(i<0||seen.has(s.id)||s.start!==v.scenes[i].start||s.end!==v.scenes[i].end)throw Error('Escena inválida');seen.add(s.id);v.scenes[i]=s;}await hydrateComponents(validateVideo(v),new ComponentRegistry(resolve('assets/components')));console.log('Preflight OK');});
