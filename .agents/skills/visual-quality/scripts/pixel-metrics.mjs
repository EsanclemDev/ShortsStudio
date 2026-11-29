#!/usr/bin/env node
// Objective, read-only pixel diagnostics for a ShortsStudio visual-quality capture folder.
// Diagnostic only: never changes scores, reports or production files. Requires ffmpeg in PATH.
// Usage: node pixel-metrics.mjs <visual-quality-uuid folder> [--json out.json]
import {readFileSync,existsSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const W=96,H=160,TOP=Math.floor(H*.84),BOTTOM_START=TOP;
const args=process.argv.slice(2);
const dir=args.find(a=>!a.startsWith('--'));
const jsonOut=args.includes('--json')?args[args.indexOf('--json')+1]:null;
if(!dir||!existsSync(dir)){console.error('Uso: node pixel-metrics.mjs <carpeta visual-quality-uuid> [--json salida.json]');process.exit(2);}

function frames(folder){
  const report=join(folder,'visual-report.json');
  if(existsSync(report)){const r=JSON.parse(readFileSync(report,'utf8'));if(Array.isArray(r.frames))return r.frames.filter(f=>f.status==='ok'&&/^frames\/\d+-\d+\.png$/.test(f.file)).map(f=>({scene:String(f.scene),time:f.time,file:f.file}));}
  const fd=join(folder,'frames');if(!existsSync(fd))throw Error('Sin frames/ ni visual-report.json');
  return readdirSync(fd).filter(f=>/^\d+-\d+\.png$/.test(f)).sort().map(f=>({scene:f.split('-')[0],time:null,file:'frames/'+f}));
}
function gray(file){
  const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-i',file,'-vf',`scale=${W}:${H}:flags=area,format=gray`,'-frames:v','1','-f','rawvideo','pipe:1'],{maxBuffer:1<<20,windowsHide:true});
  if(r.error)throw Error('FFmpeg no disponible: '+r.error.message);
  if(r.status!==0||r.stdout.length!==W*H)throw Error('FFmpeg falló en '+file+': '+String(r.stderr).slice(0,200));
  return r.stdout;
}
function stats(px){
  const vals=[];let sum=0;for(let i=0;i<TOP*W;i++){vals.push(px[i]);sum+=px[i];}
  vals.sort((a,b)=>a-b);const n=vals.length,mean=sum/n;
  const sd=Math.sqrt(vals.reduce((s,x)=>s+(x-mean)**2,0)/n);
  const edge=(y0,y1)=>{let e=0,c=0;for(let y=y0;y<y1-1;y++)for(let x=0;x<W-1;x++){const i=y*W+x;const g=Math.abs(px[i+1]-px[i])+Math.abs(px[i+W]-px[i]);if(g>24)e++;c++;}return c?e/c:0;};
  return {mean:+mean.toFixed(1),p10:vals[Math.floor(n*.1)],p90:vals[Math.floor(n*.9)],contrast:+sd.toFixed(1),edges:+edge(0,TOP).toFixed(3),bottomEdges:+edge(BOTTOM_START,H).toFixed(3)};
}
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:NaN;};

const folder=resolve(dir);const list=frames(folder);const rows=[];const buffers=new Map();
for(const f of list){const px=gray(join(folder,f.file));buffers.set(f.file,px);rows.push({...f,...stats(px)});}
const scenes=[];
for(const id of [...new Set(rows.map(r=>r.scene))]){
  const fr=rows.filter(r=>r.scene===id);const diffs=[];
  for(let i=1;i<fr.length;i++){const a=buffers.get(fr[i-1].file),b=buffers.get(fr[i].file);let d=0;for(let k=0;k<TOP*W;k++)d+=Math.abs(a[k]-b[k]);diffs.push(d/(TOP*W));}
  const motion=diffs.length?+(diffs.reduce((s,x)=>s+x,0)/diffs.length).toFixed(2):null;
  const ref=median(fr.slice(1).map(r=>r.mean));const darkStart=fr.length>1&&ref>0?+(fr[0].mean/ref).toFixed(2):null;
  const warnings=[];
  if(motion!==null&&motion<2)warnings.push('MOTION_LOW (escena casi estática)');
  if(darkStart!==null&&darkStart<.55&&ref>=20)warnings.push('DARK_START (primer frame oscuro)');
  if(Math.min(...fr.map(r=>r.contrast))<18)warnings.push('LOW_CONTRAST');
  if(Math.max(...fr.map(r=>r.edges))>.25)warnings.push('CLUTTER (muchos bordes)');
  if(Math.max(...fr.map(r=>r.bottomEdges))>.12)warnings.push('BOTTOM_BUSY (zona de subtítulos ocupada)');
  if(Math.min(...fr.map(r=>r.mean))<25)warnings.push('VERY_DARK_FRAME');
  scenes.push({scene:id,frames:fr.length,motion,darkStart,meanMedian:+median(fr.map(r=>r.mean)).toFixed(1),contrastMin:Math.min(...fr.map(r=>r.contrast)),edgesMax:Math.max(...fr.map(r=>r.edges)),bottomEdgesMax:Math.max(...fr.map(r=>r.bottomEdges)),warnings});
}
const result={folder,at:new Date().toISOString(),note:'Diagnóstico objetivo; no altera notas ni informes.',scenes,frames:rows};
console.log('Escena'.padEnd(22),'motion','darkSt','mean','contr','edges','bottom','avisos');
for(const s of scenes)console.log(String(s.scene).slice(0,21).padEnd(22),String(s.motion).padStart(6),String(s.darkStart).padStart(6),String(s.meanMedian).padStart(5),String(s.contrastMin).padStart(5),String(s.edgesMax).padStart(5),String(s.bottomEdgesMax).padStart(6),s.warnings.join(', '));
const motions=scenes.map(s=>s.motion).filter(Number.isFinite);
console.log(`\n${scenes.length} escenas · motion mediana ${median(motions)} · peor ${Math.min(...motions)} · escenas con avisos ${scenes.filter(s=>s.warnings.length).length}`);
if(jsonOut){writeFileSync(jsonOut,JSON.stringify(result,null,2));console.log('JSON: '+jsonOut);}
