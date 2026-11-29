#!/usr/bin/env node
// Benchmark de calidad SIN IA: lee producciones existentes out/<id> y calcula métricas comparables.
// Sólo lectura: no modifica producciones, puntuaciones ni informes. Requiere FFmpeg en PATH para las métricas de píxeles.
// Uso: node tools/manual/benchmark/measure.mjs <out/id> [<out/id> ...] [--all] [--json salida.json] [--static-threshold 3]
import {readFileSync,existsSync,readdirSync,writeFileSync,statSync} from 'node:fs';
import {join,resolve,basename,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const require=createRequire(import.meta.url);
let router=null;try{router=require(join(root,'desktop/visual-defect-router.cjs'));}catch{}
const W=96,H=160,TOP=Math.floor(H*.84);
const args=process.argv.slice(2);
const opt=n=>args.includes(n)?args[args.indexOf(n)+1]:null;
const jsonOut=opt('--json');const thr=Number(opt('--static-threshold')??3);
const skip=new Set([jsonOut,opt('--static-threshold')].filter(Boolean));
let dirs=args.filter(a=>!a.startsWith('--')&&!skip.has(a));
if(args.includes('--all')){const o=join(root,'out');dirs=readdirSync(o).filter(d=>d.startsWith('desktop-')&&statSync(join(o,d)).isDirectory()).map(d=>join(o,d));}
if(!dirs.length){console.error('Uso: node tools/manual/benchmark/measure.mjs <out/id>... [--all] [--json salida.json] [--static-threshold 3]');process.exit(2);}

const read=f=>{try{return JSON.parse(readFileSync(f,'utf8'));}catch{return null;}};
let ffmpegOk=true;
function gray(file){
  if(!ffmpegOk)return null;
  const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-i',file,'-vf',`scale=${W}:${H}:flags=area,format=gray`,'-frames:v','1','-f','rawvideo','pipe:1'],{maxBuffer:1<<20,windowsHide:true});
  if(r.error){ffmpegOk=false;return null;}
  return r.status===0&&r.stdout.length===W*H?r.stdout:null;
}
const lum=px=>{let s=0;for(let i=0;i<TOP*W;i++)s+=px[i];return s/(TOP*W);};
const diff=(a,b)=>{let s=0;for(let i=0;i<TOP*W;i++)s+=Math.abs(a[i]-b[i]);return s/(TOP*W);};
const r1=x=>x==null||!Number.isFinite(x)?null:Math.round(x*10)/10;

function captureFolder(dir,vq){
  if(vq?.folder&&existsSync(join(dir,vq.folder)))return join(dir,vq.folder);
  const c=readdirSync(dir).filter(d=>d.startsWith('visual-quality-')&&existsSync(join(dir,d,'frames'))).map(d=>join(dir,d)).sort((a,b)=>statSync(b).mtimeMs-statSync(a).mtimeMs);
  return c[0]??null;
}
function frameList(folder){
  const rep=read(join(folder,'visual-report.json'));
  if(Array.isArray(rep?.frames))return rep.frames.filter(f=>f.status==='ok'&&f.file).map(f=>({scene:String(f.scene),time:f.time,file:join(folder,f.file)}));
  return readdirSync(join(folder,'frames')).filter(f=>/^\d+-\d+\.png$/.test(f)).sort().map(f=>({scene:f.split('-')[0],time:null,file:join(folder,'frames',f)}));
}
function criticals(gate,vq){
  const out=[];
  for(const i of gate?.issues??[])out.push({code:i.code,scene:i.scene,problem:i.message??i.problem??''});
  if(!out.length)for(const s of vq?.scenes??[])for(const i of s.issues??[])if(i.severity==='critical')out.push({code:'VISUAL_CRITICAL',scene:s.id,problem:i.problem??'',category:i.category});
  const by={};for(const c of out){let k='other';try{k=router?router.classify({problem:c.problem,category:c.category,severity:'critical'}):'n/a';}catch{}by[k]=(by[k]??0)+1;}
  return {total:out.length,byRouter:by};
}

function measure(dir){
  dir=resolve(dir);const id=basename(dir);
  const gate=read(join(dir,'quality-gate.json')),vq=read(join(dir,'visual-quality.json')),ed=read(join(dir,'editorial-report.json'));
  const di=read(join(dir,'director-input.json')),video=read(join(dir,'video.json'))??read(join(dir,'props.json'));
  const scenes=video?.scenes??[];
  const duration=Number(video?.duration??di?.duration)||(scenes.length?Math.max(...scenes.map(s=>s.end)):null);
  const words=String(di?.narration??'').split(/\s+/).filter(Boolean).length;
  const ents=scenes.flatMap(s=>s.entities??[]);
  const flags={
    hookText:!!video?.hookText,
    subtitlesTop:video?.subtitles?.position==='top',
    sfx:JSON.stringify(video?.audio??{}).includes('sfx'),
    locomotion:ents.some(e=>e?.props?.locomotion!=null),
    published:readdirSync(dir).some(f=>f.endsWith('-publication.json')),
  };
  const res={id,editorial:ed?.score??gate?.editorial??null,visual:vq?.score??gate?.visual??null,gatePass:gate?.pass??null,evaluator:vq?.model??null,coverage:vq?.coverage??null,
    criticals:criticals(gate,vq),duration:r1(duration),wordsPerSecond:duration&&words?Math.round(words/duration*100)/100:null,flags,
    firstFrameLuma:null,meanMotion:null,staticSeconds:null,scenes:[],pixelSource:null};
  const folder=existsSync(dir)?captureFolder(dir,vq):null;
  if(!folder){res.pixelSource='sin frames (visual-quality-*/frames)';return res;}
  res.pixelSource=basename(folder);
  const groups=new Map();for(const f of frameList(folder)){if(!groups.has(f.scene))groups.set(f.scene,[]);groups.get(f.scene).push(f);}
  let staticSec=0,motions=[];const sceneIds=[...groups.keys()];
  sceneIds.forEach((sid,idx)=>{
    const fr=groups.get(sid);const px=fr.map(f=>gray(f.file));
    const d=[];for(let i=1;i<px.length;i++)if(px[i]&&px[i-1])d.push(diff(px[i-1],px[i]));
    const sc=scenes.find(s=>String(s.id)===sid||String(s.id)===`scene-${sid}`)??scenes[idx];
    const len=sc?sc.end-sc.start:null;const m=d.length?d.reduce((a,b)=>a+b,0)/d.length:null;
    const stat=d.length&&len?len*d.filter(x=>x<thr).length/d.length:null;
    if(stat!=null)staticSec+=stat;if(m!=null)motions.push(m);
    res.scenes.push({scene:sc?.id??sid,seconds:r1(len),motion:r1(m),staticSeconds:r1(stat),firstLuma:px[0]?r1(lum(px[0])):null});
  });
  if(!ffmpegOk){res.pixelSource+=' (FFmpeg no disponible)';return res;}
  res.firstFrameLuma=res.scenes[0]?.firstLuma??null;
  res.meanMotion=motions.length?r1(motions.reduce((a,b)=>a+b,0)/motions.length):null;
  res.staticSeconds=r1(staticSec);
  return res;
}

const results=dirs.map(d=>{try{return measure(d);}catch(e){return {id:basename(d),error:String(e.message).slice(0,200)};}});
const row=r=>r.error?[r.id.slice(0,22),'ERROR',r.error]:[r.id.slice(8,30),r.editorial??'-',r.visual??'-',r.criticals.total,Object.entries(r.criticals.byRouter).map(([k,v])=>k+':'+v).join(' ')||'-',r.staticSeconds??'-',r.meanMotion??'-',r.firstFrameLuma??'-',r.wordsPerSecond??'-',['hookText','subtitlesTop','sfx','locomotion'].filter(k=>r.flags[k]).join(',')||'-'];
const head=['id','edit','vis','crit','router','estático_s','mov','luma0','pal/s','flags'];
const table=[head,...results.map(row)].map(c=>c.map(String));
const wd=head.map((_,i)=>Math.max(...table.map(r=>(r[i]??'').length)));
console.log(table.map(r=>r.map((c,i)=>c.padEnd(wd[i])).join('  ')).join('\n'));
console.log(`\nUmbral estático: diferencia media < ${thr}/255 entre frames consecutivos (5 por escena). Comparar sólo producciones con el mismo evaluador y cobertura.`);
if(jsonOut){writeFileSync(jsonOut,JSON.stringify({at:new Date().toISOString(),staticThreshold:thr,results},null,2));console.log('JSON: '+jsonOut);}
