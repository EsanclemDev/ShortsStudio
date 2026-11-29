const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const files=['ai-ui.js','ai-pool.cjs'];const dir='desktop';const source=files.map(f=>[f,fs.readFileSync(path.join(__dirname,'ai-edit',f),'utf8')]);
for(const [f,s] of source){const old=fs.readFileSync(path.join(dir,f),'utf8');if(!old.includes(f==='ai-ui.js'?'function drawCatalogue':'async function googleAdd'))throw Error('Instala primero v0.8.8.2.3.1: '+f);new vm.Script(s,{filename:f});}
const backup='.ai-edit-backup-'+Date.now();fs.mkdirSync(backup);for(const [f] of source)fs.copyFileSync(path.join(dir,f),path.join(backup,f));for(const [f,s] of source)fs.writeFileSync(path.join(dir,f),s);console.log('AI Pool Editor 0.8.8.2.3.2 · Backup '+backup);
