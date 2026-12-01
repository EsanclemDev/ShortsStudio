import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readdirSync,rmSync,statSync} from 'node:fs';
import {join} from 'node:path';
function walk(dir,out){if(!existsSync(dir))return;for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())walk(p,out);else{const s=statSync(p);out.push(`${p}|${s.size}|${Math.floor(s.mtimeMs)}`);}}}
// Huella barata: ruta+tamaño+mtime de lo que entra en el bundle (src, public y configuración).
export function bundleFingerprint(root){
 const rows=[];for(const d of ['src','public'])walk(join(root,d),rows);
 for(const f of ['remotion.config.ts','package.json','package-lock.json']){const p=join(root,f);if(existsSync(p)){const s=statSync(p);rows.push(`${p}|${s.size}|${Math.floor(s.mtimeMs)}`);}}
 return createHash('sha256').update(rows.sort().join('\n')).digest('hex').slice(0,16);
}
export async function cachedBundle({root,bundle,keep=3}){
 const base=join(root,'node_modules','.cache','shortsstudio-bundle'),dir=join(base,bundleFingerprint(root));
 if(existsSync(join(dir,'index.html')))return dir;
 mkdirSync(base,{recursive:true});rmSync(dir,{recursive:true,force:true});
 await bundle({entryPoint:join(root,'src/index.ts'),outDir:dir});
 const old=readdirSync(base).map(n=>({n,t:statSync(join(base,n)).mtimeMs})).sort((a,b)=>b.t-a.t).slice(keep);
 for(const o of old)rmSync(join(base,o.n),{recursive:true,force:true});
 return dir;
}
