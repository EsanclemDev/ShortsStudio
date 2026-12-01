'use strict';
const fs=require('node:fs'),path=require('node:path');
const base='generative-repair';const opt='desktop/optimizer.cjs',shared='tools/manual/shared.ts',pre='tools/manual/validate-quality-patch.ts',helper='desktop/repair-assets.cjs';
function replace(s,a,b){if(s.includes(b))return s;if(s.split(a).length!==2)throw Error('Ancla incompatible: '+a.slice(0,100));return s.replace(a,b);}
let s=fs.readFileSync(opt,'utf8'),t=fs.readFileSync(shared,'utf8');
if(!s.includes('repair-assets.cjs')){
 s=replace(s,"const editorial=require('./editorial.cjs');","const editorial=require('./editorial.cjs');const {assetsFor,compact}=require('./repair-assets.cjs');");
 const anchor="const system='Optimiza las escenas.";
 if(!s.includes(anchor))throw Error('Optimizador incompatible');
 s=s.replace(anchor,"for(const name of ['ComponentSchema.ts','ComponentAnimation.ts'])schemas[name]=await fs.readFile(path.resolve(__dirname,'../src/engine/components',name),'utf8');\n const system='Optimiza las escenas.");
 s=replace(s,'Devuelve JSON {scenes:[escenas completas modificadas]}.','Devuelve JSON {scenes:[escenas completas modificadas],assets:[{component,animations:[]}]}.');
 s=replace(s,'Otros órganos solo mediante generated con componentId y version existentes en catálogo; no inventes assets ni animaciones. Si no existe recurso, usa una representación alternativa válida.','Otros órganos y objetos mediante generated con props.componentId y version. Reutiliza catálogo antes de crear. Si falta un objeto clave (por ejemplo lata de bebida energética), crea hasta 2 componentes 3D declarativos nuevos (schemaVersion:1, version:1, ID nuevo, parts según ComponentSchema). Devuelve sus definiciones completas en assets y referencia cada uno en una escena modificada; no incluyas código, rutas ni propiedades inventadas. Hasta 3 animaciones utilizadas por componente según ComponentAnimation. Para lata, usa cilindros, tapas metálicas y detalles geométricos negros y verdes cuando corresponda; no prometas texto o texturas no soportadas. Los tiempos de entidades son relativos a la escena. Si no hacen falta componentes nuevos, assets:[].');
 s=replace(s,'attempt<3','attempt<2');
 s=replace(s,'{context:ctx,schemas,categories,issues,previousError:feedback}','{context:compact(ctx),schemas,categories,issues,previousError:feedback}');
 s=replace(s,'scenes:raw.scenes,assets:[]','scenes:raw.scenes,assets:assetsFor(raw,ctx)');
 s=replace(s,'tras 3 intentos','tras 2 intentos');
}
t=replace(t,'async function registerAssets(registry:','export async function registerAssets(registry:');
for(const x of ['src/engine/components/ComponentSchema.ts','src/engine/components/ComponentAnimation.ts',pre])fs.accessSync(x);
const backup='.generative-repair-backup-'+Date.now();for(const f of [opt,shared,pre,helper])if(fs.existsSync(f)){const dest=path.join(backup,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(f,dest);}
fs.writeFileSync(opt,s);fs.writeFileSync(shared,t);fs.copyFileSync(path.join(base,'validate-quality-patch.ts'),pre);fs.copyFileSync(path.join(base,'assets.cjs'),helper);console.log('Generative Repair instalado. Backup: '+backup);
