const fs=require('node:fs'),path=require('node:path');
const file='tools/ai/visual-check.mjs';let s=fs.readFileSync(file,'utf8');
const marker='// ShortsStudio shared Review session';
if(s.includes(marker)){console.log('Ya instalado');process.exit(0);}
const start=s.indexOf('const pkg=require.resolve(\'@remotion/cli/package.json\')');const end=s.indexOf('mkdirSync(join(dir,\'frames\')',start);
const a=s.indexOf('for(const [i,f] of frames.entries())');const b=s.indexOf('const good=frames.filter',a);
if([start,end,a,b].some(x=>x<0)||!(start<end&&end<a&&a<b))throw Error('Versión incompatible; no se ha modificado nada');
const next=s.slice(0,start)+s.slice(end,a)+`${marker}\nconst {captureSession}=await import('../../review-batch/session.mjs');\nconst {bundle}=require('@remotion/bundler');\nconst renderer=require('@remotion/renderer');\nawait captureSession({root,inputProps:JSON.parse(readFileSync(props,'utf8')),frames,dir,save,api:{bundle,...renderer}});\n`+s.slice(b);
const backup='.review-batch-backup-'+Date.now();fs.mkdirSync(path.join(backup,'tools/ai'),{recursive:true});fs.copyFileSync(file,path.join(backup,file));fs.writeFileSync(file,next);console.log('Instalado. Backup: '+backup);
