import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readdirSync,renameSync,rmSync,statSync} from 'node:fs';
import {join} from 'node:path';
function walk(dir,out){if(!existsSync(dir))return;for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())walk(p,out);else{const s=statSync(p);out.push(`${p}|${s.size}|${Math.floor(s.mtimeMs)}`);}}}
// Huella barata: ruta+tamaño+mtime de lo que entra en el bundle (src, public y configuración).
export function bundleFingerprint(root){
 const rows=[];for(const d of ['src','public'])walk(join(root,d),rows);
 for(const f of ['remotion.config.ts','package.json','package-lock.json']){const p=join(root,f);if(existsSync(p)){const s=statSync(p);rows.push(`${p}|${s.size}|${Math.floor(s.mtimeMs)}`);}}
 return createHash('sha256').update(rows.sort().join('\n')).digest('hex').slice(0,16);
}
let seq=0;const complete=d=>existsSync(join(d,'index.html'))&&existsSync(join(d,'bundle.js'));
// Varios procesos pueden empaquetar a la vez: cada uno escribe en su carpeta temporal y la publica con un rename atómico.
export async function cachedBundle({root,bundle,keep=3}){
 const base=join(root,'node_modules','.cache','shortsstudio-bundle'),dir=join(base,bundleFingerprint(root));
 if(complete(dir))return dir;
 mkdirSync(base,{recursive:true});
 const tmp=`${dir}.tmp-${process.pid}-${Date.now()}-${seq++}`;
 await bundle({entryPoint:join(root,'src/index.ts'),outDir:tmp});
 if(complete(dir))rmSync(tmp,{recursive:true,force:true});   // otro proceso ganó la carrera
 else{rmSync(dir,{recursive:true,force:true});try{renameSync(tmp,dir);}catch(e){if(!complete(dir))throw e;rmSync(tmp,{recursive:true,force:true});}}
 // Poda (una temporal ajena puede desaparecer entre readdir y stat): las temporales de otros procesos sólo si llevan más de 1 h (pueden estar empaquetando).
 const now=Date.now(),old=readdirSync(base).flatMap(n=>{try{return[{n,t:statSync(join(base,n)).mtimeMs}];}catch{return[];}}).filter(o=>!o.n.includes('.tmp-')||now-o.t>3600e3);
 const fin=old.filter(o=>!o.n.includes('.tmp-')).sort((a,b)=>b.t-a.t).slice(keep),stale=old.filter(o=>o.n.includes('.tmp-'));
 for(const o of [...fin,...stale])rmSync(join(base,o.n),{recursive:true,force:true});
 return dir;
}
