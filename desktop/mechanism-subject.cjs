'use strict';
// Protagonistas de un vídeo de mecanismo (estilo de canal 'mechanism3d'): extrae del tema y del guion el objeto
// cotidiano y sus piezas internas, y los construye con el servicio constructivo ANTES de la dirección visual.
// Genérico para cualquier objeto: el léxico describe funciones mecánicas (carcasa, rotor, calefactor...), no temas.
// Sólo se integra lo que el servicio constructivo aprueba; si nada se aprueba, devuelve [] y el director decide.
const fs=require('node:fs/promises'),path=require('node:path');
const STYLE='mechanism3d';
const canonical=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const slug=s=>canonical(s).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);
// Roles mecánicos → props del motor (generated.props.mechanism / airflow).
const ROLES={
 shell:/\b(carcasa|cuerpo|cubierta|tapa|puerta|caja|chasis|camara|cavidad|cubeta|deposito|recipiente|envase|housing)\b/,
 rotor:/\b(ventilador|helice|aspas?|plato giratorio|plato|motor|rotor|turbina|tambor|eje|engranajes?|rueda|cuchillas?|compresor|bomba)\b/,
 heater:/\b(resistencias?|filamento|bobina|elemento calefactor|calentador|placa|quemador|magnetron|termica|llama)\b/,
 food:/\b(patatas?|alimentos?|comida|pan|carne|pollo|agua|leche|hielo|cafe|masa|ropa|tostada)\b/,
 holder:/\b(cesta|bandeja|rejilla|soporte|filtro|cajon|vaso|jarra)\b/,
 control:/\b(termostato|sensor|temporizador|panel|boton|valvula|interruptor|circuito|placa electronica)\b/,
};
const ROLE_LABEL={shell:'carcasa exterior que se puede seccionar',rotor:'pieza giratoria',heater:'elemento que se calienta y brilla',food:'material que cambia de color o estado',holder:'soporte interno',control:'control'};
const ARTICLES=/^(?:(?:asi\s+es\s+)?como\s+funcionan?|que\s+pasa\s+(?:dentro\s+de|en)|por\s+que|el\s+secreto\s+de|dentro\s+de)\s+/;
/** Objeto protagonista desde el título/tema: "Cómo funciona una freidora de aire" → "freidora de aire". */
function subjectName(topic){
 let t=canonical(topic).replace(/[¿?¡!.:,;"“”«»]/g,' ').replace(/\s+/g,' ').trim();
 t=t.replace(ARTICLES,'').replace(/^(?:un|una|el|la|los|las|tu|su)\s+/,'');
 t=t.split(/\s+(?:y|que|para|cuando|sin|realmente|por dentro|de verdad|en \d+)\b/)[0].trim();
 return t.split(' ').slice(0,4).join(' ')||null;
}
function narrationOf(input={}){
 const parts=[input.narration,input.script?.narration,...(input.blocks??[]).map(b=>[b.text,b.narration,b.visualIntent].join(' ')),...(input.captions??[]).map(c=>c.text)];
 return parts.filter(x=>typeof x==='string').join(' ').slice(0,12000);
}
// Una pieza por concepto: los sinónimos de un mismo rol material (patatas, comida, alimentos) son UNA pieza;
// los roles mecánicos admiten dos piezas distintas (p. ej. ventilador y motor). Máximo MAX_PARTS en total.
const ROLE_MAX={shell:2,rotor:2,heater:2,food:1,holder:1,control:1},MAX_PARTS=6;
const stem=n=>canonical(n).trim().replace(/\s+/g,' ').replace(/(?:es|s)$/,'');
function dedupe(parts){
 const out=[],stems=new Set(),count={};
 for(const p of parts){const k=stem(p.name);if(!k||stems.has(k))continue;if((count[p.role]??0)>=(ROLE_MAX[p.role]??1))continue;if(out.length>=MAX_PARTS)break;stems.add(k);count[p.role]=(count[p.role]??0)+1;out.push(p);}
 return out;
}
/** Piezas internas mencionadas en el guion, con su rol mecánico. Determinista y sin IA. */
function partsFrom(text){
 const t=canonical(text),out=[];
 for(const [role,re] of Object.entries(ROLES)){const g=new RegExp(re.source,'g');let m;while((m=g.exec(t)))out.push({name:m[1],role,at:m.index});}
 return dedupe(out.sort((a,b)=>a.at-b.at).map(({name,role})=>({name,role})));
}
const validRole=r=>Object.hasOwn(ROLES,r);
function sanitize(list){
 return (Array.isArray(list)?list:[]).filter(s=>s&&typeof s.name==='string'&&s.name.trim()).slice(0,2).map(s=>({name:s.name.trim().slice(0,60),parts:dedupe((Array.isArray(s.parts)?s.parts:[]).filter(p=>p&&typeof p.name==='string'&&p.name.trim()&&validRole(p.role)).map(p=>({name:p.name.trim().slice(0,40),role:p.role})))}));
}
/** Extrae protagonistas. `ask` (opcional) recibe un prompt y devuelve {subjects:[{name,parts:[{name,role}]}]}; si falla o no existe se usa la heurística. */
async function extract({topic,directorInput={},ask}={}){
 const text=narrationOf(directorInput);let subjects=[];
 if(typeof ask==='function'){try{
  const r=await ask('Extrae el objeto cotidiano protagonista (máx. 2) y sus piezas internas visibles del tema y guion. Devuelve sólo JSON {"subjects":[{"name":"...","parts":[{"name":"...","role":"shell|rotor|heater|food|holder|control"}]}]}. No inventes piezas que el guion no menciona salvo la carcasa.\nTEMA: '+String(topic??'').slice(0,300)+'\nGUION: '+text.slice(0,4000));
  subjects=sanitize(r?.subjects);}catch{subjects=[];}}
 if(!subjects.length){const name=subjectName(topic??directorInput.title??'');if(name)subjects=[{name,parts:partsFrom(text)}];}
 for(const s of subjects)if(!s.parts.some(p=>p.role==='shell'))s.parts.unshift({name:'carcasa',role:'shell'});
 return subjects;
}
/** constructionRequests en el formato del servicio constructivo (category object, estático: el motor anima las piezas). */
function requestsFor(subjects){
 return subjects.slice(0,2).map((s,i)=>({id:('mech-'+(slug(s.name)||'object')).slice(0,56)+(i?'-'+i:''),category:'object',motion:false,
  intent:('Objeto cotidiano "'+s.name+'" en vista técnica 3D, proporciones reales, legible en vertical. Piezas separadas e identificables con id descriptivo en inglés en kebab-case: '+
   s.parts.map(p=>p.name+' ('+ROLE_LABEL[p.role]+'; id con prefijo '+p.role+'-)').join(', ')+
   '. La carcasa (ids shell-*) envuelve las piezas internas, que deben estar completas dentro para poder mostrarse en corte. Las piezas giratorias centradas en su eje de giro y en reposo: receta estática, sin poses ni ángulos acumulados (el motor las hace girar con generated.mechanism.spin); los elementos calefactores como piezas propias; el material que cambia de color como pieza propia. Sin texto ni etiquetas.').slice(0,2000)}));
}
const ROLE_ID=new RegExp('^('+Object.keys(ROLES).join('|')+')-');
/** Sugerencia de generated.props.mechanism a partir de los ids reales de las piezas aprobadas. */
function mechanismHint(component){
 const parts=(component?.parts??[]).map(p=>p.id),by=r=>parts.filter(id=>(id.match(ROLE_ID)?.[1]??'')===r);
 const shell=by('shell'),hint={};
 if(shell.length)hint.cutaway={axis:'z',side:'positive',depth:.5,shell,start:.3,end:1.5};
 if(by('rotor').length)hint.spin=by('rotor').slice(0,4).map(partId=>({partId,axis:'y',rps:3}));
 if(by('heater').length)hint.heat=by('heater').slice(0,4).map(partId=>({partId}));
 return hint;
}
function stub(requests){return {constructionRequests:requests,scenes:[{id:'mechanism-subjects',start:0,end:6,entities:requests.map(r=>({id:'subject-'+r.id,type:'generated',props:{componentId:r.id,version:1,position:[0,0,0],scale:1}}))}]};}
async function register(root,asset){
 const c=asset.component,dir=path.join(root,'assets','components',c.id,String(c.version??1));await fs.mkdir(path.join(dir,'animations'),{recursive:true});
 await fs.writeFile(path.join(dir,'component.json'),JSON.stringify(c,null,2)+'\n',{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e;});
 for(const a of asset.animations??[])await fs.writeFile(path.join(dir,'animations',a.id+'.json'),JSON.stringify(a,null,2)+'\n',{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e;});
}
/**
 * Construye los protagonistas aprobados. Devuelve {subjects:mechanismSubjects[], requests, rejected[]}.
 * mechanismSubjects: [{componentId,version,name,parts:[partId],cutaway:true,mechanism:{...sugerencia},asset}]
 * Cada petición se resuelve por separado: un rechazo no impide integrar la otra.
 */
/** Reintento único: la misma petición con el error del servicio como corrección (no relaja nada: el servicio vuelve a evaluar). */
function retryRequest(r,error){
 const fix='\nINTENTO ANTERIOR RECHAZADO por el servicio constructivo: '+String(error).replace(/\s+/g,' ').slice(0,500)+'\nCorrige la causa: receta estática sin poses (motion:false), piezas giratorias en reposo (las gira el motor), ángulos en grados dentro de ±180 y piezas completas dentro de la carcasa.';
 return {...r,intent:(r.intent.slice(0,2000-fix.length)+fix).slice(0,2000)};
}
const noRetry=e=>['AI_BUDGET','CANCELLED'].includes(e?.code)||/presupuesto/i.test(String(e?.message??''));
async function attempt(service,r,catalog){
 const {raw,resolved}=await service.resolve(stub([r]),{catalog,reserve:2,context:'Protagonista del vídeo de mecanismo; se mostrará en corte con piezas internas animadas por el motor.'});
 const asset=raw.assets?.[0],res=resolved?.[0];if(!asset||!res||!(res.score>=85))throw Error('no aprobado');return {asset,score:res.score};
}
/**
 * Construye los protagonistas. Orden: servicio constructivo → 1 reintento con el error como feedback (si queda presupuesto)
 * → ensamblado determinista por roles (mechanism-assembly), validado con las reglas del esquema.
 * Devuelve {subjects:mechanismSubjects[], requests, rejected[]}; cada subject lleva source:'service'|'assembly'.
 * mechanismSubjects: [{componentId,version,name,parts:[partId],cutaway:true,mechanism:{...},asset}]
 */
async function build({root,topic,directorInput,service,ask,catalog=[],progress=()=>{},registerAssets=true,fallback=true}={}){
 const subjects=await extract({topic,directorInput,ask});const requests=requestsFor(subjects),out=[],rejected=[];
 for(const [i,r] of requests.entries()){
  const name=subjects[i].name;let built=null,last=null;
  if(service)for(const n of [1,2]){
   const q=n===1?r:retryRequest(r,last?.message??last);
   try{progress('Mecanismo · construyendo '+name+(n>1?' (reintento con feedback)':''));built=await attempt(service,q,catalog);break;}
   catch(e){last=e;rejected.push({id:r.id,name,attempt:n,error:String(e?.message??e).slice(0,400)});progress('Mecanismo · recurso no aprobado: '+name);if(noRetry(e))break;}
  }
  if(built){const {asset,score}=built;if(registerAssets&&root)await register(root,asset);
   out.push({componentId:asset.component.id,version:asset.component.version??1,name,parts:asset.component.parts.map(p=>p.id),cutaway:true,mechanism:mechanismHint(asset.component),score,source:'service',asset});continue;}
  if(!fallback)continue;
  try{const {component,mechanism}=require('./mechanism-assembly.cjs').assemble(subjects[i],{id:(r.id.slice(0,55)+'-assembly')});const asset={component,animations:[]};
   if(registerAssets&&root)await register(root,asset);progress('Mecanismo · objeto ensamblado con primitivas por roles: '+name);
   out.push({componentId:component.id,version:1,name,parts:component.parts.map(p=>p.id),cutaway:true,mechanism,source:'assembly',asset});}
  catch(e){rejected.push({id:r.id,name,attempt:'assembly',error:String(e?.message??e).slice(0,400)});}
 }
 return {subjects:out,requests,rejected};
}
/** Añade al catálogo del director los protagonistas registrados después de exportar el contexto (aprobados o ensamblados). */
async function withCatalog(root,catalog=[],subjects=[]){
 const out=[...(Array.isArray(catalog)?catalog:[])];
 for(const s of subjects){if(out.some(c=>c.id===s.componentId))continue;const f=path.join(root,'assets','components',s.componentId,String(s.version??1),'component.json');
  const component=await fs.readFile(f,'utf8').then(JSON.parse).catch(()=>null);if(!component||component.id!==s.componentId)continue;
  out.push({id:component.id,version:component.version??1,name:component.name,category:component.category,animations:[],component});}
 return out;
}
/** Carpeta de producción más reciente con director-input.json. */
async function latestFolder(root,projectId){
 const out=path.join(root,'out');const names=(await fs.readdir(out).catch(()=>[])).filter(n=>n.startsWith('desktop-'+projectId+'-'));let best=null;
 for(const n of names){const f=path.join(out,n,'director-input.json');const st=await fs.stat(f).catch(()=>null);if(st&&(!best||st.mtimeMs>best.t))best={dir:path.join(out,n),t:st.mtimeMs};}
 return best?.dir??null;
}
/** Punto de entrada del orquestador: sólo actúa con style==='mechanism3d'; persiste mechanism-subjects.json en la carpeta. */
async function prepare({root,projectId,style,topic,service,ask,progress}={}){
 if(style!==STYLE)return null;
 const folder=await latestFolder(root,projectId);if(!folder)return {subjects:[],requests:[],rejected:[],reason:'Sin director-input.json'};
 const cached=await fs.readFile(path.join(folder,'mechanism-subjects.json'),'utf8').then(JSON.parse).catch(()=>null);
 if(cached?.subjects?.length){await publish(folder,cached.subjects);return cached;}
 const directorInput=await fs.readFile(path.join(folder,'director-input.json'),'utf8').then(JSON.parse).catch(()=>({}));
 const result=await build({root,topic,directorInput,service,ask,progress});
 await fs.writeFile(path.join(folder,'mechanism-subjects.json'),JSON.stringify({...result,at:new Date().toISOString()},null,2));
 await publish(folder,result.subjects);
 return result;
}
/** Contrato para el director y el corrector visual (sin el asset compilado: ya está en el catálogo). */
const contract=list=>(list??[]).filter(s=>/^[a-z][a-z0-9-]{0,63}$/.test(s?.componentId??'')).map(s=>({componentId:s.componentId,version:s.version??1,name:s.name,parts:s.parts,cutaway:s.cutaway===true,...(s.mechanism?{mechanism:s.mechanism}:{})}));
/** Escribe mechanismSubjects en director-input.json y visual-request.json (merge; no crea director-input). */
async function publish(folder,subjects){
 const value=contract(subjects);
 for(const name of ['director-input.json','visual-request.json']){const f=path.join(folder,name);const cur=await fs.readFile(f,'utf8').then(JSON.parse).catch(e=>e.code==='ENOENT'?null:Promise.reject(e));
  if(cur===null&&name==='director-input.json')continue;const next={...(cur??{}),mechanismSubjects:value};await fs.writeFile(f+'.tmp',JSON.stringify(next,null,2));await fs.rename(f+'.tmp',f);}
 return value;
}
module.exports={contract,publish,STYLE,subjectName,partsFrom,dedupe,extract,requestsFor,retryRequest,mechanismHint,build,prepare,latestFolder,withCatalog};
