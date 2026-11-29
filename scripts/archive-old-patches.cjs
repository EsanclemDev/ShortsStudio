'use strict';
const fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'..');const files=[];
for(const n of fs.readdirSync(root)){if(/^\.[a-z0-9-]+-backup-[a-zA-Z0-9]+$/.test(n)&&fs.lstatSync(path.join(root,n)).isDirectory())files.push(n);}
for(const n of fs.readdirSync(path.join(root,'desktop'))){if(/\.(?:pre-process-monitor|bak|backup-\d+)$/.test(n)&&fs.lstatSync(path.join(root,'desktop',n)).isFile())files.push(path.join('desktop',n));}
console.log(files.join('\n'));if(!process.argv.includes('--apply')){console.log('Dry run: '+files.length+' backup entries. Nothing moved. Use --apply to archive outside project.');process.exit(0);}
if(!files.length)process.exit(0);const dest=fs.mkdtempSync(path.join(path.dirname(root),'shortsstudio-old-patches-'));for(const f of files){const to=path.join(dest,f);fs.mkdirSync(path.dirname(to),{recursive:true});fs.renameSync(path.join(root,f),to);}console.log('Archived (not deleted): '+dest);
