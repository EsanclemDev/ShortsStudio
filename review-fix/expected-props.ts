import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {ComponentRegistry} from '../src/engine/components/ComponentRegistry';
import {hydrateComponents} from '../src/engine/components/DirectorComponentIntegration';
async function main(){const video=JSON.parse(await readFile(process.argv[2],'utf8'));const hydrated=await hydrateComponents(video,new ComponentRegistry(resolve(process.env.SHORTS_STAGE_REGISTRY||'assets/components')));process.stdout.write(JSON.stringify({video:hydrated}));}
main().catch(e=>{console.error(e);process.exitCode=1;});
