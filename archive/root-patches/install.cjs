'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(process.argv[2]||process.cwd()),desk=path.join(root,'desktop'),file=path.join(desk,'main.cjs');
let main=fs.readFileSync(file,'utf8');
if(!main.includes("manualGate=require('./manual-quality-gate.cjs').create({root,director,render,publisher});"))throw Error('No se encuentra la inicialización del parche v1. Instala primero v1.');
const re=/handle\('studio:render-start',\(id,mode\)=>[^;]*?\);|handle\('studio:render-start',\(id,mode\)=>\{[^}]*\}\);/g;
// Match entire known handler rather than arbitrary JavaScript.
const variants=["handle('studio:render-start',(id,mode)=>render.start(id,mode));","handle('studio:render-start',(id,mode)=>{if(labBusy||aiBusy)throw Error('Hay otro proceso activo');return manualGate.start(id,mode);});"];
const found=variants.filter(s=>main.includes(s));if(found.length!==1)throw Error('Handler distinto del esperado; no se modifica ningún archivo.');
main=main.replace(found[0],"handle('studio:render-start',async(id,mode)=>{console.log('[Quality Gate] Render final solicitado:',id,mode);if(labBusy)throw Error('Construction Lab activo');return manualGate.start(id,mode);});");
const service=fs.readFileSync(path.join(__dirname,'manual-quality-gate.cjs'),'utf8');
const backup=path.join(root,'.quality-gate-v2-backup-'+Date.now());fs.mkdirSync(backup);const files={'main.cjs':main,'manual-quality-gate.cjs':service};
for(const [n,s] of Object.entries(files)){fs.copyFileSync(path.join(desk,n),path.join(backup,n));const f=path.join(backup,n+'.check.cjs');fs.writeFileSync(f,s);cp.execFileSync(process.execPath,['--check',f],{stdio:'inherit'});}
try{for(const [n,s] of Object.entries(files))fs.writeFileSync(path.join(desk,n),s);}catch(e){for(const n of Object.keys(files))fs.copyFileSync(path.join(backup,n),path.join(desk,n));throw e;}
console.log('Quality Gate v2 instalado. Backup:',backup);console.log('Handler:',main.match(/handle\('studio:render-start'.{0,250}/)?.[0]);
