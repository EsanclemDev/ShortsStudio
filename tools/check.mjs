import {execFile} from 'node:child_process';
import {availableParallelism} from 'node:os';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const args=process.argv.slice(2);
const ji=args.indexOf('--jobs');const jobs=ji<0?Math.max(2,availableParallelism()-2):Number(args[ji+1]);
if(!(jobs>=1)||args.some((a,i)=>a!=='--fail-fast'&&a!=='--jobs'&&i!==ji+1)) {console.error('Usage: node tools/check.mjs [--fail-fast] [--jobs N]');process.exit(2);}
const failFast=args.includes('--fail-fast');
const tests=['smoke','provider-smoke','script-smoke','script-format-smoke','director-smoke','repair-smoke','normalizer-smoke','quality-smoke','track-normalizer-smoke','quality-regression-smoke','scene-repair-smoke','component-contract-smoke','component-builder-smoke','component-geometry-smoke','component-animation-smoke','component-registry-smoke','component-spatial-smoke','scene-composition-smoke','deterministic-repair-smoke','body-posture-smoke','lift-stretch-smoke','locomotion-smoke','body-effects-smoke','joint-anatomy-smoke','character-continuity-smoke','timeline-boundary-smoke','retention-direction-smoke','figure-direction-smoke','render-layers-smoke','mechanism-smoke','mechanism-assembly-smoke','camera-continuity-smoke','posture-cycle-smoke','climb-smoke','figure-fit-smoke','cinematic-look-smoke','realistic-material-smoke','sculpted-torso-smoke','realistic-hand-smoke','action-blend-smoke','realistic-shoe-smoke','realistic-face-smoke','camera-inertia-smoke','clean-2d-smoke','frontal-gait-smoke','arm-swing-2d-smoke','mix-pose-2d-smoke','organ-wet-material-smoke','realistic-poses-smoke','clean-texture-smoke','foot-shadow-smoke','point2d-target-smoke','diaphragm-structure-smoke','realistic-head-smoke','body-seam-smoke','torso-organ-stack-smoke','heart-breath-follow-smoke','additive-tonemap-smoke','profile-framing-smoke','liquid-order-smoke','continuity-gait-carry-smoke','preroll-smoke'];
const steps=[{name:'TypeScript',native:true,args:['node_modules/typescript/bin/tsc','--noEmit']},...tests.map(t=>({name:t,file:`tools/ai/${t}.ts`,native:true,args:['--import','tsx',`tools/ai/${t}.ts`]}))];
steps.push({name:'visual-qa-smoke',file:'tools/ai/visual-check.mjs',args:['tools/ai/visual-check.mjs','--self-test'],native:true});
steps.push({name:'multimodal-review-smoke',file:'tools/ai/visual-review.mjs',args:['tools/ai/visual-review.mjs','--self-test'],native:true});
steps.push({name:"creative-context-smoke",file:"tools/ai/creative-context.mjs",args:["tools/ai/creative-context.mjs","--self-test"],native:true});
steps.push({name:'creative-intelligence-smoke',file:'tools/ai/creative-intelligence-smoke.ts',native:true,args:['--import','tsx','tools/ai/creative-intelligence-smoke.ts']});
steps.push({name:'visual-beat-compiler-smoke',file:'tools/ai/visual-beat-compiler-smoke.ts',native:true,args:['--import','tsx','tools/ai/visual-beat-compiler-smoke.ts']});
steps.push({name:'repair-retry-smoke',file:'tools/ai/repair-retry-smoke.mjs',args:['tools/ai/repair-retry-smoke.mjs'],native:true});
steps.push({name:'social-schema-smoke',file:'tools/social/social-smoke.ts',native:true,args:['--import','tsx','tools/social/social-smoke.ts']});
steps.push({name:'social-management-smoke',file:'tools/social/management-smoke.ts',native:true,args:['--import','tsx','tools/social/management-smoke.ts']});
steps.push({name:'tiktok-recovery-smoke',file:'tools/social/tiktok/smoke.ts',native:true,args:['--import','tsx','tools/social/tiktok/smoke.ts']});
steps.push({name:'script-shape-smoke',file:'tools/ai/script-shape-smoke.ts',native:true,args:['--import','tsx','tools/ai/script-shape-smoke.ts']});
steps.push({name:'appearance-muscle-smoke',file:'tools/ai/appearance-muscle-smoke.ts',native:true,args:['--import','tsx','tools/ai/appearance-muscle-smoke.ts']});
steps.push({name:'instagram-smoke',file:'tools/social/instagram/smoke.mjs',args:['tools/social/instagram/smoke.mjs'],native:true});
// Los más lentos primero para que el pool no los deje al final.
const slow=['TypeScript','mechanism-smoke','social-management-smoke'];const rank=s=>{const i=slow.indexOf(s.name);return i<0?0:slow.length-i;};steps.sort((a,b)=>rank(b)-rank(a));
const results=new Array(steps.length);const started=Date.now();
function run(s){return new Promise(done=>{
 const start=Date.now();const fin=(status,output,exitCode)=>done({name:s.name,status,exitCode,durationMs:Date.now()-start,output});
 if(s.file&&!existsSync(resolve(root,s.file)))return fin('failed',`Missing file: ${s.file}`,1);
 const win=process.platform==='win32';
 execFile(s.native?process.execPath:win?'cmd.exe':'npx',s.native?s.args:win?['/d','/s','/c','npx '+s.args.join(' ')]:s.args,{cwd:root,encoding:'utf8',timeout:180000,maxBuffer:8*1024*1024},(err,stdout,stderr)=>{
  const exitCode=err?(typeof err.code==='number'?err.code:1):0;
  fin(err?'failed':'passed',[stdout,stderr,err&&typeof err.code!=='number'?err.message:''].filter(Boolean).join('\n'),exitCode);});});}
// Cada smoke usa tmpdir propio (mkdtemp) o no escribe: sin rutas fijas compartidas, no hace falta serializar ninguno.
let next=0,printed=0,stop=false;
const flush=()=>{for(;printed<steps.length&&results[printed];printed++){const r=results[printed];console.log(`
[${printed+1}/${steps.length}] ${r.name}`);console.log(r.output.trim());console.log(`${r.status.toUpperCase()} (${(r.durationMs/1000).toFixed(1)}s)`);}};
async function worker(){while(!stop&&next<steps.length){const i=next++;const r=await run(steps[i]);results[i]=r;if(r.status==='failed'&&failFast)stop=true;flush();}}
await Promise.all(Array.from({length:Math.min(jobs,steps.length)},worker));
flush();
steps.forEach((s,i)=>{results[i]??={name:s.name,status:'not-run'};});
const passed=results.filter(r=>r.status==='passed').length;const failed=results.filter(r=>r.status==='failed').length;
const report={date:new Date().toISOString(),durationMs:Date.now()-started,total:steps.length,passed,failed,results};
const dir=resolve(root,'out/checks');mkdirSync(dir,{recursive:true});writeFileSync(resolve(dir,'latest.json'),JSON.stringify(report,null,2));
console.log(`\n${passed}/${steps.length} passed; ${failed} failed. Report: out/checks/latest.json`);process.exitCode=failed?1:0;
