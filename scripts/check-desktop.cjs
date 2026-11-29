'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');process.chdir(root);
const local=process.argv.includes('--local-only');
function run(args){console.log('\n> node '+args.join(' '));const r=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit'});if(r.error||r.status!==0){console.error(r.error||'Check failed: '+r.status);process.exit(1);}}
const desktop=fs.readdirSync('desktop').filter(f=>/\.(cjs|mjs|js)$/.test(f)&&fs.statSync(path.join('desktop',f)).isFile());
for(const f of desktop){const r=spawnSync(process.execPath,['--check',path.join('desktop',f)],{encoding:'utf8'});if(r.status!==0){console.error(f,r.stderr);process.exit(1);}}
console.log('Syntax OK: '+desktop.length+' desktop files');
run(['--test',...desktop.filter(f=>f.endsWith('.test.cjs')).map(f=>path.join('desktop',f))]);
run(['tools/ai/visual-check.mjs','--self-test']);
if(!local){const tsc=path.join(root,'node_modules','typescript','bin','tsc');if(!fs.existsSync(tsc)){console.error('TypeScript missing: install project dependencies first');process.exit(1);}run([tsc,'--noEmit','--pretty','false']);}else console.log('LOCAL ONLY: TypeScript and full renderer not checked');
