#!/usr/bin/env node
// Read-only audit of the working tree against ShortsStudio mandatory rules. Exit 1 on blocking findings.
// Usage: node audit-rules.mjs [baseRef=main]
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

let root=dirname(fileURLToPath(import.meta.url));while(root!==dirname(root)&&!existsSync(join(root,'package.json')))root=dirname(root);
const base=process.argv[2]??'main';
const git=(...a)=>{const r=spawnSync('git',a,{cwd:root,encoding:'utf8',maxBuffer:256*1024*1024});if(r.status!==0)throw Error('git '+a.join(' ')+': '+r.stderr);return r.stdout;};
const findings=[];const add=(sev,rule,where,detail)=>findings.push({sev,rule,where,detail});

const changed=git('diff','--name-status',base).trim().split('\n').filter(Boolean).map(l=>{const [s,...p]=l.split('\t');return {status:s[0],path:p.at(-1)};});
const untracked=git('ls-files','--others','--exclude-standard').trim().split('\n').filter(Boolean).map(p=>({status:'A',path:p}));
const files=[...changed,...untracked];
const added=files.filter(f=>f.status==='A');

// 1. External assets
const assetExt=/\.(glb|gltf|fbx|obj|stl|png|jpe?g|webp|hdr|exr|mp3|wav|ttf|otf|woff2?)$/i;
for(const f of added)if(/^(src|assets|public)\//.test(f.path)&&assetExt.test(f.path)&&!/^public\/audio\/director\//.test(f.path))add('BLOQUEO','Sin assets externos',f.path,'archivo binario nuevo: verificar que es generado por el motor');

// Diff lines (tracked) + full content of untracked text files
const diff=git('diff','--unified=0',base);
const lines=[];let cur=null;
for(const l of diff.split('\n')){if(l.startsWith('+++ '))cur=l.slice(6);else if(cur&&l.startsWith('+')&&!l.startsWith('+++'))lines.push({file:cur,kind:'+',text:l.slice(1)});else if(cur&&l.startsWith('-')&&!l.startsWith('---'))lines.push({file:cur,kind:'-',text:l.slice(1)});}
for(const f of untracked){if(!/^(src|desktop|tools|scripts)\//.test(f.path)||!/\.(c?js|mjs|ts|tsx)$/.test(f.path))continue;try{for(const t of readFileSync(join(root,f.path),'utf8').split('\n'))lines.push({file:f.path,kind:'+',text:t});}catch{}}

const code=f=>/^(src|desktop|tools|scripts)\//.test(f)&&!/(\.test\.cjs|-smoke\.ts|\/fixtures\/)/.test(f);
for(const {file,kind,text} of lines){
  if(kind!=='+')continue;
  if(/^src\//.test(file)&&/https?:\/\//.test(text)&&!/^\s*(\/\/|\*|\/\*)/.test(text))add('AVISO','Sin assets externos',file,'URL añadida: '+text.trim().slice(0,120));
  if(code(file)&&/desktop-[0-9a-f]{8}-[0-9a-f]{4}-|['"][0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}['"]/.test(text))add('BLOQUEO','Sin soluciones por vídeo',file,'ID literal: '+text.trim().slice(0,120));
  if(/^(desktop|tools|scripts)\//.test(file)&&!/\.test\.cjs$|-smoke\.(ts|mjs)$/.test(file)&&/\b(fs\.rm|rmSync|unlink(Sync)?|rmdir(Sync)?)\b|rm -rf/.test(text))add('AVISO','No borrar datos',file,'borrado añadido: '+text.trim().slice(0,120));
  if(/AIza[0-9A-Za-z_-]{20,}|\bsk-[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9._-]{20,}/.test(text))add('BLOQUEO','Secretos',file,'posible credencial en el diff');
  if(/(\.test\.cjs|-smoke\.ts)$/.test(file)&&/test\.skip|\.only\(|\{\s*skip\s*:\s*true/.test(text))add('BLOQUEO','No relajar validaciones',file,'test desactivado o aislado: '+text.trim().slice(0,120));
  else if(/(\.test\.cjs|-smoke\.ts)$/.test(file)&&/\{\s*skip\s*:/.test(text))add('AVISO','No relajar validaciones',file,'skip condicional (comprobar que la condición es de entorno): '+text.trim().slice(0,120));
}
for(const {file,kind,text} of lines)if(kind==='-'&&/(\.test\.cjs|-smoke\.ts)$/.test(file)&&/\bassert\b/.test(text))add('BLOQUEO','No relajar validaciones',file,'aserción eliminada (revisar si se reescribió): '+text.trim().slice(0,120));

// 2. Protected validation files
const protectedFiles=['desktop/production-policy.cjs','desktop/quality.cjs','desktop/visual-quality.cjs','desktop/frame-evidence.cjs','desktop/editorial.cjs','desktop/editorial-specification.txt','desktop/construction-normalizer.cjs','desktop/construction-integrity.cjs'];
for(const f of files)if(protectedFiles.includes(f.path)){if(f.status==='A')add('AVISO','No relajar validaciones',f.path,'archivo de validación nuevo respecto a la base: revisar en conjunto');else add('BLOQUEO','No relajar validaciones',f.path,'archivo de validación modificado: requiere justificación explícita');}

// 3. Secrets in index
for(const f of files)if(/(^|\/)\.secrets\/|(^|\/)\.env(\.|$)|token\.json$|settings\.local\.json$/.test(f.path))add('BLOQUEO','Secretos',f.path,'ruta sensible en el diff o sin ignorar');

// 4. Runtime dependency
if(!existsSync(join(root,'review-fix','check.cjs')))add('BLOQUEO','Dependencia de runtime','review-fix/check.cjs','falta (lo usa desktop/visual-quality.cjs)');

const blocking=findings.filter(f=>f.sev==='BLOQUEO');
console.log(`Auditoría de reglas frente a ${base}: ${files.length} archivos cambiados (${untracked.length} sin seguimiento)`);
for(const f of findings)console.log(`[${f.sev}] ${f.rule} · ${f.where} · ${f.detail}`);
console.log(`\n${blocking.length} bloqueos, ${findings.length-blocking.length} avisos`);
process.exitCode=blocking.length?1:0;
