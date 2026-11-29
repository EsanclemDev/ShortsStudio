#!/usr/bin/env node
// Read-only quality baseline over existing productions in out/. No AI calls, no writes to out/.
// Usage: node quality-baseline.mjs [--since YYYY-MM-DD] [--json file] [--root path]
import {readdirSync,readFileSync,existsSync,statSync,writeFileSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const args=process.argv.slice(2),opt=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined;
let root=opt('--root');
if(!root){let d=dirname(fileURLToPath(import.meta.url));while(d!==dirname(d)&&!existsSync(join(d,'package.json')))d=dirname(d);root=d;}
root=resolve(root);const since=opt('--since')?Date.parse(opt('--since')):-Infinity,jsonOut=opt('--json');
const require=createRequire(join(root,'package.json'));
let classify=()=>'?';try{classify=require(join(root,'desktop','visual-defect-router.cjs')).classify;}catch{}
const read=f=>{try{return JSON.parse(readFileSync(f,'utf8'));}catch{return null;}};
const out=join(root,'out');if(!existsSync(out)){console.error('No existe '+out);process.exit(1);}
const rows=[];
for(const name of readdirSync(out)){
  const dir=join(out,name);if(!statSync(dir).isDirectory())continue;
  const gate=read(join(dir,'quality-gate.json')),vq=read(join(dir,'visual-quality.json')),ed=read(join(dir,'editorial-report.json'));
  if(!gate&&!vq&&!ed)continue;
  const at=gate?.at??vq?.at??ed?.at;if(at&&Date.parse(at)<since)continue;
  const issues=(vq?.scenes??[]).flatMap(s=>(s.issues??[]).map(i=>({...i,scene:s.id})));
  const crit=issues.filter(i=>String(i.severity).toLowerCase()==='critical');
  const classes={};for(const i of issues)if(['critical','high'].includes(String(i.severity).toLowerCase())){const c=classify(i);classes[c]=(classes[c]??0)+1;}
  const pixel=(vq?.pixelEvidence?.issues??[]).map(i=>i.code);
  rows.push({folder:name,at:at??null,editorial:gate?.editorial??ed?.score??null,visual:gate?.visual??vq?.score??null,pass:gate?(gate.qualityPassed??gate.pass):null,critical:crit.length,highByClass:classes,pixel,visualModel:vq?.model??null,coverage:vq?.coverage??null,published:['youtube','instagram','tiktok'].filter(p=>existsSync(join(dir,p+'-publication.json')))});
}
rows.sort((a,b)=>String(a.at).localeCompare(String(b.at)));
const fin=a=>a.filter(Number.isFinite),med=a=>{const s=fin(a).sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:null;};
console.log('Fecha'.padEnd(11),'Edit','Vis ','Pass','Crit','Alta/crít. por clase'.padEnd(34),'Píxel','Carpeta');
for(const r of rows)console.log(String(r.at??'').slice(0,10).padEnd(11),String(r.editorial??'—').padStart(4),String(r.visual??'—').padStart(4),String(r.pass===null?'—':r.pass?'sí':'no').padStart(4),String(r.critical).padStart(4),Object.entries(r.highByClass).map(([k,v])=>k+':'+v).join(' ').padEnd(34),r.pixel.join(',').padEnd(5),r.folder.slice(0,46));
const allClasses={};for(const r of rows)for(const [k,v] of Object.entries(r.highByClass))allClasses[k]=(allClasses[k]??0)+v;
const summary={productions:rows.length,editorialMedian:med(rows.map(r=>r.editorial)),visualMedian:med(rows.map(r=>r.visual)),visualWorst:fin(rows.map(r=>r.visual)).length?Math.min(...fin(rows.map(r=>r.visual))):null,passCount:rows.filter(r=>r.pass===true).length,criticalTotal:rows.reduce((s,r)=>s+r.critical,0),highCriticalByClass:allClasses,models:[...new Set(rows.map(r=>r.visualModel).filter(Boolean))]};
console.log('\nResumen:',JSON.stringify(summary));
if(summary.models.length>1)console.log('Aviso: hay varios modelos evaluadores visuales; las notas no son comparables entre sí.');
if(jsonOut){writeFileSync(jsonOut,JSON.stringify({root,at:new Date().toISOString(),summary,rows},null,2));console.log('JSON: '+jsonOut);}
