/* Producción autónoma: Tema → Ajustes → Generar → Seguimiento → Revisión.
   Presentation layer only. It uses the same IPC calls and payloads as before
   (productionAuto, productionAutoStatus, productionConfig, ideas, audioCatalog, technicalLearning)
   plus the optional read-only productionReportOpen to open local reports. Nothing is published from here. */
(()=>{'use strict';
const panel=document.getElementById('auto-production'),heading=document.getElementById('heading');if(!panel||!heading)return;
const TARGET=85;
const el=(parent,tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=text;if(cls)n.className=cls;parent.append(n);return n;};
const button=(parent,text,cls,fn)=>{const b=el(parent,'button',text,cls);b.type='button';if(fn)b.onclick=async()=>{if(b.__busy)return;b.__busy=true;b.classList.add('is-busy');b.setAttribute('aria-busy','true');try{await fn();}catch(e){fail(e);}finally{b.__busy=false;b.classList.remove('is-busy');b.removeAttribute('aria-busy');}};return b;};
const fmtTime=s=>{s=Math.max(0,Math.round(s));if(s<60)return s+' s';const m=Math.floor(s/60),r=s%60;if(m<60)return m+' min '+String(r).padStart(2,'0')+' s';return Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min';};
const since=(a,b)=>(Date.parse(b??new Date().toISOString())-Date.parse(a))/1000;

/* ---------- Header + status (always visible) ---------- */
el(panel,'h2','Producción autónoma','auto-title');
const notice=el(panel,'p',undefined,'auto-notice');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
const status=el(panel,'section',undefined,'auto-status');status.hidden=true;status.setAttribute('aria-label','Estado de la producción');
const banner=el(status,'div',undefined,'banner');banner.setAttribute('aria-live','polite');
const bannerIcon=el(banner,'div','','banner-icon');bannerIcon.setAttribute('aria-hidden','true');
const bannerText=el(banner,'div');const bannerTitle=el(bannerText,'h3');const bannerBody=el(bannerText,'p');
const bannerActions=el(banner,'div',undefined,'banner-actions');
const kpis=el(status,'div',undefined,'auto-kpis');
function meter(parent,label){const m=el(parent,'div',undefined,'meter card');const head=el(m,'div',undefined,'meter-head');el(head,'span',label);const goal=el(head,'span','Objetivo '+TARGET);const value=el(m,'div','—','meter-value');const track=el(m,'div',undefined,'meter-track');const fill=el(track,'div',undefined,'meter-fill');const target=el(track,'div',undefined,'meter-target');target.style.left=TARGET+'%';target.dataset.label=String(TARGET);const note=el(m,'small');track.setAttribute('role','meter');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-label',label);return {m,value,fill,note,track,goal};}
const mEditorial=meter(kpis,'Nota editorial'),mVisual=meter(kpis,'Nota visual');
const kCritical=el(kpis,'div',undefined,'kpi card');el(kCritical,'span','Defectos críticos','kpi-label');const kCriticalValue=el(kCritical,'div','—','kpi-value');const kCriticalNote=el(kCritical,'small','Deben ser 0 para aprobar');
const kBudget=el(kpis,'div',undefined,'kpi card');el(kBudget,'span','Presupuesto IA','kpi-label');const kBudgetValue=el(kBudget,'div','—','kpi-value');const kBudgetTrack=el(kBudget,'div',undefined,'meter-track');const kBudgetFill=el(kBudgetTrack,'div',undefined,'meter-fill');const kBudgetNote=el(kBudget,'small');
const kTime=el(kpis,'div',undefined,'kpi card');el(kTime,'span','Tiempo','kpi-label');const kTimeValue=el(kTime,'div','—','kpi-value');const kTimeNote=el(kTime,'small');

/* ---------- Tabs ---------- */
const tabs=el(panel,'div',undefined,'tabs auto-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Producción autónoma');
const sections={};let tab='config';
function show(id){tab=id;for(const [k,s] of Object.entries(sections))s.hidden=k!==id;for(const b of tabs.children){const on=b.dataset.tab===id;b.setAttribute('aria-selected',String(on));b.setAttribute('aria-pressed',String(on));b.tabIndex=on?0:-1;}}
const tabDefs=[['config','1 · Tema y ajustes'],['pipeline','2 · Seguimiento'],['review','3 · Revisión'],['research','Fuentes'],['history','Historial y aprendizaje']];
for(const [i,[id,label]] of tabDefs.entries()){const b=el(tabs,'button',label);b.type='button';b.dataset.tab=id;b.id='auto-tab-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls','auto-panel-'+id);b.onclick=()=>show(id);b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const j=e.key==='Home'?0:e.key==='End'?tabDefs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabDefs.length)%tabDefs.length;show(tabDefs[j][0]);tabs.children[j].focus();};const s=el(panel,'section');s.id='auto-panel-'+id;s.setAttribute('role','tabpanel');s.setAttribute('aria-labelledby',b.id);sections[id]=s;}

/* ---------- 1 · Tema y ajustes ---------- */
const form=el(sections.config,'div',undefined,'auto-form');
const field=(parent,label,tag='input',hint)=>{const wrap=el(parent,'label',undefined,'auto-field');el(wrap,'span',label,'auto-field-label');const input=el(wrap,tag);if(hint)el(wrap,'span',hint,'field-hint');return input;};
const topicRow=el(form,'div',undefined,'auto-topic-row');
const project=field(topicRow,'Proyecto','select','Elige uno existente para reanudarlo.');
const topic=field(topicRow,'Tema del vídeo','input','Una pregunta o idea concreta. Ej.: ¿Qué músculos trabajan en una sentadilla?');topic.maxLength=160;topic.placeholder='¿Sobre qué quieres el vídeo?';topic.classList.add('auto-topic');
const basics=el(form,'div',undefined,'auto-basics');
const seconds=field(basics,'Duración','select'),style=field(basics,'Estilo visual','select'),voice=field(basics,'Voz','select'),model=field(basics,'Modelo de voz','select');
const advanced=el(form,'details',undefined,'auto-advanced');el(advanced,'summary','Opciones avanzadas');const advBody=el(advanced,'div',undefined,'auto-adv-body');
const query=field(advBody,'Búsqueda científica (opcional)','input','Términos en inglés para Europe PMC. Si se deja vacío se usa el tema.');query.maxLength=160;
const visualNotes=field(advBody,'Indicaciones visuales','textarea','Acciones, poses o planos que el vídeo debe mostrar.');visualNotes.maxLength=1000;
const checks=el(advBody,'div',undefined,'auto-checks');
const optWrap=el(checks,'label',undefined,'auto-check');const opt=el(optWrap,'input');opt.type='checkbox';opt.checked=true;el(optWrap,'span','Optimización autónoma (hasta 5 correcciones si la nota queda por debajo de 85)');
const visWrap=el(checks,'label',undefined,'auto-check');const visual=el(visWrap,'input');visual.type='checkbox';visual.checked=true;visual.disabled=true;el(visWrap,'span','Revisión visual obligatoria (siempre activa)');
const actions=el(sections.config,'div',undefined,'auto-actions');
const start=button(actions,'Generar vídeo','btn-primary btn-lg');
const load=button(actions,'Recargar proyectos y voces','');
const quota=el(actions,'span',undefined,'muted auto-quota');
el(sections.config,'p','Se usan créditos de IA y de voz. El proceso termina siempre en revisión: nada se publica sin tu confirmación.','muted auto-cost');

/* ---------- 2 · Seguimiento ---------- */
const progressHead=el(sections.pipeline,'div',undefined,'auto-progress-head');const summary=el(progressHead,'p');const stageNow=el(progressHead,'p',undefined,'muted');
const progress=el(sections.pipeline,'progress',undefined,'auto-progress');progress.max=10;progress.value=0;progress.setAttribute('aria-label','Etapas completadas');
const list=el(sections.pipeline,'ol',undefined,'stepper');list.setAttribute('aria-label','Etapas del proceso');
const criticalBox=el(sections.pipeline,'section',undefined,'auto-block');criticalBox.hidden=true;el(criticalBox,'h3','Defectos críticos');const criticalList=el(criticalBox,'ul',undefined,'issue-list');
const warnBox=el(sections.pipeline,'section',undefined,'auto-block');warnBox.hidden=true;el(warnBox,'h3','Avisos y motivos');const warnings=el(warnBox,'ul',undefined,'issue-list');
const pipelineEmpty=el(sections.pipeline,'div',undefined,'state');el(pipelineEmpty,'strong','Todavía no hay ninguna producción');el(pipelineEmpty,'span','Escribe un tema en «Tema y ajustes» y pulsa Generar vídeo.');button(pipelineEmpty,'Ir a Tema y ajustes','',()=>{show('config');topic.focus();});

/* ---------- 3 · Revisión ---------- */
const reviewBox=el(sections.review,'div',undefined,'auto-review');

/* ---------- Fuentes / Historial ---------- */
const sourceStatus=el(sections.research,'p');const sourceAttempts=el(sections.research,'div');const sourceList=el(sections.research,'ul',undefined,'auto-sources');
const history=el(sections.history,'div');const memoryRow=el(sections.history,'div',undefined,'btn-row');const memory=button(memoryRow,'Ver aprendizaje técnico','');const extra=el(sections.history,'div');

let running=false,lastJob=null,projects=[],polling=false,loaded=false;
const fail=e=>{notice.textContent=String(e?.message??e);notice.dataset.tone='error';};
const info=t=>{notice.textContent=t;notice.dataset.tone='';};
function options(s,rows){s.replaceChildren();for(const [id,name] of rows){const o=el(s,'option',name);o.value=id;}}
options(style,[['auto','Automático'],['cartoon3d','Cartoon 3D real'],['cartoon2d','Cartoon 2D'],['anatomy','Anatomía']]);
options(seconds,[15,30,45,60].map(n=>[n,n+' segundos']));seconds.value='30';options(project,[['','Nuevo proyecto']]);
// Producción pendiente de otro canal: sigue visible y reanudable (el orquestador usa el canal del proyecto).
const foreignJob=()=>lastJob?.project&&!projects.some(p=>p.id===lastJob.project)?[[lastJob.project,(lastJob.config?.topic??'Producción pendiente')+' · canal '+(lastJob.config?.channel??'otro')]]:[];const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function enable(){const busy=running||!!lastJob?.running;for(const input of [project,topic,query,style,visualNotes,seconds,voice,model,opt,load])input.disabled=busy;topic.disabled=topic.disabled||!!project.value;start.disabled=busy;start.title=busy?'Hay una producción en curso':'';}
function resetView(){lastJob=null;progress.value=0;summary.textContent='Sin producción seleccionada';stageNow.textContent='';list.replaceChildren();warnings.replaceChildren();criticalList.replaceChildren();warnBox.hidden=criticalBox.hidden=true;pipelineEmpty.hidden=false;sourceList.replaceChildren();sourceStatus.textContent='Todavía no hay una investigación';sourceAttempts.replaceChildren();history.replaceChildren();extra.replaceChildren();status.hidden=true;reviewKey='';drawReviewEmpty();}

load.onclick=async()=>{try{const selected=project.value,ideas=await studio.ideas();projects=ideas.projects;options(project,[['','Nuevo proyecto'],...projects.map(p=>[p.id,p.title]),...foreignJob()]);project.value=selected||(!loaded?lastJob?.project??'':'');if(!project.value)project.value='';const a=await studio.audioCatalog();options(voice,a.voices.map(x=>[x.id,x.name]));options(model,a.models.map(x=>[x.id,x.name]));quota.textContent=`ElevenLabs ${a.tier??''} · ${Math.max(0,a.limit-a.used).toLocaleString('es-ES')} créditos de voz restantes`;loaded=true;await project.onchange();if(!lastJob)info('Configuración cargada');}catch(e){fail(e);}};
project.onchange=async()=>{try{if(!project.value){topic.value='';resetView();info('Configura un proyecto nuevo');start.textContent='Generar vídeo';enable();return;}topic.value=projects.find(p=>p.id===project.value)?.title??(lastJob?.project===project.value?lastJob.config?.topic??'':'');const saved=await studio.productionConfig(project.value),c=saved?.config;if(c){query.value=c.query;visualNotes.value=c.visualNotes??'';style.value=c.style??(/3d/i.test(c.visualNotes??'')?'cartoon3d':'auto');seconds.value=c.seconds;voice.value=c.voice;model.value=c.model;opt.checked=c.optimize;start.textContent='Reanudar generación';display(saved.job);}else{resetView();start.textContent='Continuar proyecto';info('Selecciona parámetros del proyecto');}enable();}catch(e){fail(e);}};
start.onclick=async()=>{if(running)return;const duplicate=!project.value&&projects.find(p=>normalize(p.title)===normalize(topic.value));if(duplicate){if(confirm('Proyecto existente: '+duplicate.title+'. ¿Abrirlo?')){project.value=duplicate.id;await project.onchange();}return;}if(!project.value&&!topic.value.trim()){info('Introduce un tema');show('config');topic.focus();return;}if(!voice.value||!model.value){info('Carga y selecciona voz y modelo');show('config');return;}if(!confirm('Se utilizarán créditos de IA y voz. La publicación requiere aprobación. ¿Continuar?'))return;running=true;enable();show('pipeline');try{const result=await studio.productionAuto({project:project.value||undefined,topic:topic.value,query:query.value,style:style.value,visualNotes:visualNotes.value,seconds:Number(seconds.value),voice:voice.value,model:model.value,optimize:opt.checked,visual:true});if(result){display(result);const ideas=await studio.ideas();projects=ideas.projects;options(project,[['','Nuevo proyecto'],...projects.map(p=>[p.id,p.title]),...foreignJob()]);project.value=result.project;topic.value=result.topic;start.textContent='Reanudar generación';}}catch(e){fail(e);const j=await studio.productionAutoStatus().catch(()=>null);if(j){display(j);if(projects.some(p=>p.id===j.project))project.value=j.project;}}finally{running=false;await poll();enable();}};
memory.onclick=async()=>{try{const m=await studio.technicalLearning();extra.replaceChildren();el(extra,'p',`Auditorías de render: ${m.checked} · Limpias: ${m.latestClean} · Con defectos: ${m.latestDefective}`);el(extra,'p','Reglas aprendidas: '+Object.keys(m.rules).join(', '));el(extra,'p',Object.entries(m.incidents??{}).map(([k,v])=>k+': '+v).join(' · ')||'Sin incidencias de auditoría registradas');if(m.autonomy){el(extra,'h3','Aprendizaje estratégico');el(extra,'p',`${m.autonomy.count} eventos registrados`);for(const [k,v] of Object.entries(m.autonomy.outcomes))el(extra,'p',`${strategyName(k)}: ${v.accepted} aceptados / ${v.rejected} descartados`);for(const e of m.autonomy.recent){const d=el(extra,'details');el(d,'summary',`${e.type} · ${strategyName(e.strategy??'')} · ${e.reason??e.status??''}`);el(d,'pre',JSON.stringify(e,null,2));}}}catch(e){fail(e);}};

/* ---------- Human language ---------- */
const STEP_STATUS={done:['✓','Completada'],running:['●','En curso'],error:['✕','Error'],degraded:['!','Con avisos'],blocked:['⛔','Bloqueada'],pending:['','Pendiente']};
const STRATEGIES={targeted:'Corrección dirigida',restructure:'Reestructuración',regenerate:'Regeneración',components:'Componentes nuevos',rethink:'Replanteamiento'};
const strategyName=s=>STRATEGIES[s]??s;
const ISSUE_TEXT={PIXEL_BLACK:'Fotogramas negros en la escena',PIXEL_DARK_START:'La escena empieza con un fotograma oscuro',STYLE_2D:'Personaje plano (2D) dentro de un vídeo cartoon 3D',BLACK_INITIAL_FRAMES:'El vídeo renderizado empieza en negro',BLACK_INTERVAL:'Hay un tramo negro en el vídeo renderizado',AUDIO_MISSING:'El vídeo renderizado no tiene audio',SPATIAL_OVERSIZE:'Un elemento es demasiado grande para el encuadre',SPATIAL_OUT_OF_FRAME:'Un elemento queda fuera de cuadro',SPATIAL_OVERLAP:'Elementos superpuestos'};
const issueText=i=>ISSUE_TEXT[i.code]??i.message??i.problem??i.code??'Defecto';
const ok=v=>Number.isFinite(v)&&v>=TARGET;
function stateOf(j){const wait=j.providerWait?Math.max(0,Math.ceil((Date.parse(j.providerWait.retryAt)-Date.now())/1000)):null;const e=j.editorialScore,v=j.visualScore,crit=(j.qualityGate?.issues??[]).length;
 const failing=[];if(!ok(e))failing.push(Number.isFinite(e)?`la nota editorial es ${e}/${TARGET}`:'falta la nota editorial');if(!ok(v))failing.push(Number.isFinite(v)?`la nota visual es ${v}/${TARGET}`:'falta la nota visual');if(crit)failing.push(crit===1?'hay 1 defecto crítico':`hay ${crit} defectos críticos`);
 if(j.running)return wait!=null?{tone:'warning',icon:'…',title:'Esperando al proveedor de IA',body:`Reanudación automática en ${wait} s. No hace falta hacer nada.`}:{tone:'info',icon:'●',title:'Generando: '+(j.steps.find(s=>s.status==='running')?.label??j.stage??'en curso'),body:(j.stage??'')+' · Puedes cambiar de pantalla; el proceso sigue en segundo plano.'};
 switch(j.result){
  case 'review_required':return {tone:'success',icon:'✓',title:'Listo para tu revisión',body:`Ha superado la puerta de calidad (editorial ${e??'—'}/${TARGET}, visual ${v??'—'}/${TARGET}, sin defectos críticos). Revisa el vídeo; nada se publica sin tu confirmación.`,primary:'review'};
  case 'quality_blocked':return {tone:'warning',icon:'!',title:'Calidad insuficiente'+(failing.length?': '+failing.join(', '):''),body:(j.stopReason?j.stopReason+'. ':'')+'Puedes reanudar la corrección automática o revisar las escenas en el Director.',primary:'resume',primaryLabel:'Reanudar corrección'};
  case 'research_blocked':return {tone:'warning',icon:'?',title:'No se encontraron fuentes científicas',body:(j.stopReason?j.stopReason+'. ':'')+'No se escribe un guion sin evidencia. Prueba otra «Búsqueda científica» en Opciones avanzadas y reanuda.',primary:'resume',primaryLabel:'Reanudar búsqueda',secondary:'edit'};
  case 'provider_blocked':return {tone:'danger',icon:'⚡',title:'El proveedor de IA no está disponible',body:(j.stopReason||j.error||'Error temporal')+'. Lo ya generado se conserva; al reanudar no se repite.',primary:'resume',primaryLabel:'Reanudar sin regenerar',secondary:'ai'};
  case 'failed':return {tone:'danger',icon:'✕',title:'La producción se ha detenido por un error',body:(j.error||j.stopReason||'Error desconocido')+'. Consulta el historial para ver el detalle.',primary:'resume',primaryLabel:'Reintentar',secondary:'history'};
 }
 return {tone:'info',icon:'○',title:j.stage||'Producción preparada',body:j.error||'',primary:'resume',primaryLabel:'Reanudar generación'};}

async function resume(){if(lastJob&&project.value!==lastJob.project){if(!loaded)await load.onclick();if([...project.options].some(o=>o.value===lastJob.project)){project.value=lastJob.project;await project.onchange();}}await start.onclick();}
const goPage=name=>{const b=[...document.querySelectorAll('#nav button')].find(b=>b.dataset.page===name||b.dataset.ssNav===name||b.textContent.trim().endsWith(name));if(b)b.click();};
const canOpenReport=()=>typeof studio.productionReportOpen==='function';
async function openReport(kind){if(!lastJob?.videoKey)throw Error('Todavía no hay composición para esta producción');await studio.productionReportOpen(lastJob.videoKey,kind);}

let bannerKey='';
function drawBanner(j,st){banner.dataset.tone=st.tone;bannerIcon.textContent=st.icon;bannerTitle.textContent=st.title;bannerBody.textContent=st.body;const key=JSON.stringify([j.project,j.running,j.result,st.primary,st.secondary,!!j.videoKey]);if(key===bannerKey)return;bannerKey=key;bannerActions.replaceChildren();if(j.running){button(bannerActions,'Ver etapas','',()=>show('pipeline'));return;}
 if(st.primary==='review'){button(bannerActions,'Revisar vídeo','btn-primary',()=>show('review'));}
 else if(st.primary==='resume'){button(bannerActions,st.primaryLabel,'btn-primary',resume);}
 if(st.secondary==='edit')button(bannerActions,'Editar búsqueda','',()=>{show('config');advanced.open=true;query.focus();});
 if(st.secondary==='ai')button(bannerActions,'Revisar proveedores IA','',()=>goPage('IA'));
 if(st.secondary==='history')button(bannerActions,'Ver detalle','',()=>show('history'));
 if(j.result==='quality_blocked'){if(j.videoKey&&canOpenReport())button(bannerActions,'Ver informe visual','',()=>openReport('visual'));button(bannerActions,'Abrir en Director','btn-ghost',()=>goPage('Producción'));}}

function setMeter(mt,v,raw){const has=Number.isFinite(v);mt.value.textContent=has?String(v):'—';if(has)el(mt.value,'small','/100');mt.fill.style.width=(has?Math.max(0,Math.min(100,v)):0)+'%';mt.m.dataset.tone=!has?'':v>=TARGET?'success':v>=TARGET-10?'warning':'danger';mt.track.setAttribute('aria-valuenow',has?String(v):'0');mt.note.textContent=!has?'Pendiente de evaluar':v>=TARGET?'Supera el objetivo':`Faltan ${TARGET-v} punto${TARGET-v===1?"":"s"}`;if(raw!=null&&raw!==v)mt.note.textContent+=` · original ${raw}, limitada por defectos espaciales`;}

function drawKpis(j){setMeter(mEditorial,j.editorialScore,j.editorialRawScore);setMeter(mVisual,j.visualScore);
 const crit=j.qualityGate?.issues;kCriticalValue.textContent=crit?String(crit.length):'—';kCritical.dataset.tone=crit?crit.length?'danger':'success':'';kCriticalNote.textContent=crit?crit.length?'Bloquean la aprobación · ver Seguimiento':'Ninguno detectado':'Se comprueban al evaluar';
 if(j.budget){const pct=j.budget.max?Math.min(100,100*j.budget.used/j.budget.max):0;kBudgetValue.textContent=`${j.budget.used} / ${j.budget.max}`;kBudgetFill.style.width=pct+'%';kBudget.dataset.tone=pct>=90?'danger':pct>=70?'warning':'';kBudgetNote.textContent=`${Math.max(0,j.budget.max-j.budget.used)} peticiones restantes`;}else{kBudgetValue.textContent='—';kBudgetFill.style.width='0%';kBudgetNote.textContent='Sin consumo registrado';}
 if(j.startedAt){kTimeValue.textContent=fmtTime(since(j.startedAt,j.running?null:j.endedAt));const r=j.steps.find(s=>s.status==='running');kTimeNote.textContent=r?.startedAt?`Etapa actual: ${fmtTime(since(r.startedAt))}`:j.endedAt?'Finalizada '+new Date(j.endedAt).toLocaleString('es-ES'):'';}else{kTimeValue.textContent='—';kTimeNote.textContent='';}}

function drawSteps(j){list.replaceChildren();for(const [i,s] of j.steps.entries()){const n=el(list,'li');n.dataset.status=s.status;const [icon,label]=STEP_STATUS[s.status]??STEP_STATUS.pending;el(n,'span',icon||String(i+1),'step-icon').setAttribute('aria-hidden','true');el(n,'span',s.label,'step-label');let meta=label;if(s.startedAt)meta+=' · '+fmtTime(since(s.startedAt,s.endedAt));el(n,'span',meta,'step-meta');n.setAttribute('aria-label',`Etapa ${i+1} de ${j.steps.length}: ${s.label}, ${meta}`);if(s.status==='running')n.setAttribute('aria-current','step');}}

function drawIssues(j){criticalList.replaceChildren();warnings.replaceChildren();const crit=j.qualityGate?.issues??[];for(const i of crit){const li=el(criticalList,'li');li.dataset.severity='critical';el(li,'span','✕').setAttribute('aria-hidden','true');el(li,'span',issueText(i)+(i.scene?` · escena ${i.scene}`:'')+(i.entity?` · ${i.entity}`:''));el(li,'small',[i.code,i.message&&i.message!==issueText(i)?i.message:null].filter(Boolean).join(' · '));}criticalBox.hidden=!crit.length;
 const add=(text,code)=>{const li=el(warnings,'li');el(li,'span','!').setAttribute('aria-hidden','true');el(li,'span',text);if(code)el(li,'small',code);};
 if(j.editorialRawScore!=null&&j.editorialRawScore!==j.editorialScore)add(`Nota editorial original ${j.editorialRawScore}/100, limitada por defectos espaciales`);
 for(const i of j.editorialIssues??[])add(`${issueText(i)}${i.scene?' · escena '+i.scene:''}${i.entity?' · '+i.entity:''}`,[i.code,i.message].filter(Boolean).join(' · '));
 for(const w of [...(j.qualityGate?.reasons??[]),...(j.warnings??[])])add(w);warnBox.hidden=!warnings.children.length;}

let reviewKey='';
function drawReviewEmpty(){reviewBox.replaceChildren();const s=el(reviewBox,'div',undefined,'state');el(s,'strong','La revisión estará disponible al terminar');el(s,'span','Cuando la producción supere la puerta de calidad podrás ver aquí el vídeo, abrir los informes y pasar a publicar.');}
function drawReview(j){const key=JSON.stringify([j.project,j.videoKey,j.result,j.steps[8]?.status]);if(key===reviewKey)return;reviewKey=key;reviewBox.replaceChildren();if(!j.videoKey){drawReviewEmpty();return;}
 const rendered=j.steps[8]?.status==='done';const layout=el(reviewBox,'div',undefined,'auto-review-layout');
 const media=el(layout,'div',undefined,'auto-review-media');if(rendered){const v=el(media,'video');v.src='studio-video://local/'+encodeURIComponent(j.videoKey);v.controls=true;v.preload='metadata';v.setAttribute('aria-label','Vídeo renderizado');}else{const s=el(media,'div',undefined,'state');el(s,'strong','Sin vídeo final todavía');el(s,'span','El render se hace sólo cuando la composición supera la puerta de calidad.');}
 const side=el(layout,'div',undefined,'auto-review-side');
 const gate=el(side,'div',undefined,'card');el(gate,'h3','Puerta de calidad');const pass=j.result==='review_required';el(gate,'span',pass?'Aprobada':'No aprobada','badge '+(pass?'badge-success':'badge-danger'));el(gate,'p',`Editorial ${j.editorialScore??'—'}/${TARGET} · Visual ${j.visualScore??'—'}/${TARGET} · Críticos ${(j.qualityGate?.issues??[]).length}`,'muted');
 const reports=el(side,'div',undefined,'card');el(reports,'h3','Informes');const row=el(reports,'div',undefined,'btn-row');
 if(canOpenReport()){button(row,'Contact sheet','',()=>openReport('contact-sheet'));button(row,'Informe visual','',()=>openReport('visual'));button(row,'Carpeta de la producción','btn-ghost',()=>openReport('folder'));}else el(reports,'p','Abre la producción desde Producción → Director.','muted');
 if(rendered)button(row,'Abrir vídeo','',()=>studio.open(j.videoKey));
 const next=el(side,'div',undefined,'card');el(next,'h3','Siguiente paso');
 if(pass&&rendered){el(next,'p','Si el vídeo te convence, revisa los textos y confirma la publicación. Se te pedirá confirmación explícita por plataforma.','muted');button(next,'Ir a Publicación','btn-primary',()=>goPage('Publicación'));}
 else{el(next,'p','Corrige primero los motivos indicados en el estado. Puedes ajustar escenas a mano en el Director.','muted');button(next,'Abrir en Director','',()=>goPage('Producción'));}}

let historyKey='',historyProject=null;const opened=new Map();
function display(j){if(!j)return;lastJob=j;pipelineEmpty.hidden=true;status.hidden=false;
 const completed=j.steps.filter(s=>s.status==='done'||s.status==='degraded').length;progress.value=completed;
 const st=stateOf(j);drawBanner(j,st);drawKpis(j);drawSteps(j);drawIssues(j);drawReview(j);
 info(j.topic+' · '+(j.providerWait?'Proveedor en espera · reanudación automática':j.error||j.stage||''));
 summary.textContent=`${completed} de ${j.steps.length} etapas completadas`+(j.steps.some(s=>s.status==='degraded')?' (algunas con avisos)':'');stageNow.textContent=j.stage?'Estado: '+j.stage:'';
 for(const b of tabs.children)if(b.dataset.tab==='review')b.textContent='3 · Revisión'+(j.result==='review_required'?' ✓':'');
 sourceStatus.textContent=({retrieved_not_verified:'Fuentes recuperadas · sin verificación independiente',no_results:'Sin resultados relevantes',unavailable:'Proveedores no disponibles',running:'Buscando fuentes'}[j.research?.status])??((j.sources??[]).length?'Fuentes recuperadas (sin verificación independiente)':'Sin fuentes recuperadas');
 sourceAttempts.replaceChildren();for(const a of j.research?.attempts??[])el(sourceAttempts,'p',`${a.provider} · ${a.query} · ${a.status} · ${a.retrieved??0} recuperadas${a.error?' · '+a.error:''}`,'muted');
 sourceList.replaceChildren();if(!(j.sources??[]).length)el(sourceList,'li','No hay artículos disponibles. Consulta los intentos de búsqueda.');for(const s of j.sources??[]){const li=el(sourceList,'li');el(li,'strong',s.title);el(li,'p',s.url);if(s.provider)el(li,'small',s.provider);}
 const key=JSON.stringify([j.project,j.learning,j.iterations,j.qualityGate?.issues,j.stopReason,j.scriptEvidence]);
 if(key!==historyKey){if(historyProject!==j.project){opened.clear();historyProject=j.project;}else for(const d of history.querySelectorAll('details[data-history-key]'))opened.set(d.dataset.historyKey,d.open);historyKey=key;history.replaceChildren();
  if(j.stopReason)el(history,'p','Fin del ciclo: '+j.stopReason,'auto-stop');
  if((j.iterations??[]).length){el(history,'h3',`Intentos de corrección (${j.iterations.length})`);}
  for(const [index,r] of (j.iterations??[]).entries()){const d=el(history,'details',undefined,'auto-iteration');d.dataset.historyKey='iteration-'+index;d.open=opened.get(d.dataset.historyKey)??false;const s=el(d,'summary');el(s,'span',r.accepted===false?'Descartado':'Aceptado','badge '+(r.accepted===false?'badge-warning':'badge-success'));el(s,'span',` ${r.type==='visual'?'Visual':r.type==='editorial'?'Editorial':r.type} · ${strategyName(r.strategy??'—')}${r.route?' · '+r.route.kind:''} · ${r.before??'—'} → ${r.candidate??r.after??'—'}`);
   el(d,'p',r.reason??'Sin motivo registrado');if(r.correctionSource)el(d,'p','Método: '+r.correctionSource,'muted');if(r.route)el(d,'p',`Corrección: ${r.route.kind} · ${r.route.scene} · intento ${1+(r.route.attempts??0)}${r.route.target?' · sujeto '+r.route.target:''}`,'muted');if(r.plan?.constructionService?.length)for(const c of r.plan.constructionService)el(d,'p',`Construcción ${c.requested} · ${c.score}/100 · ${c.reused?'reutilizada':'validada en laboratorio'}`,'muted');
   const evidence=(label,data)=>{if(!data?.length)return;el(d,'p',label);el(d,'pre',JSON.stringify(data,null,2));};evidence('Incidencias del original (antes)',r.baselineIssues??r.issues);evidence('Incidencias del candidato (después)',r.candidateIssues);if(r.regression&&!r.regression.pass)evidence('Regresiones detectadas',[...r.regression.newMotion,...r.regression.newCritical]);}
  for(const i of j.qualityGate?.issues??[])el(history,'p',`${i.code??'Defecto'} · ${i.scene??''} · ${i.message??i.problem??''}`,'muted');
  if(j.scriptEvidence)el(history,'p','Evidencia del guion: '+({generated_with_sources:'Generado con fuentes',revised_with_sources:'Revisado y ajustado',reviewed_unchanged:'Revisado sin cambios',reused_with_same_sources:'Reutilizado con las mismas fuentes'}[j.scriptEvidence]??j.scriptEvidence));
  const l=j.learning;if(l){const d=el(history,'details',undefined,'auto-iteration');d.dataset.historyKey='learning';d.open=opened.get('learning')??false;el(d,'summary','Aprendizaje de métricas reales');el(d,'p',`Sincronización: ${l.sync} · Última métrica: ${l.latestMetricAt??'Sin datos'}`);el(d,'p',`Vinculados: ${l.linked??0}/${l.total??0} · Muestras elegibles: ${l.eligible??0} · Patrones: ${l.patterns??0}`);for(const p of l.platforms??[])el(d,'p',`${p.platform}: ${p.ok?'Consulta OK':'Sin actualizar'} · ${p.count??0} actualizadas · ${p.message??''} · Último dato ${l.freshness?.[p.platform]?.latest??'—'}`);el(d,'p',`Aprendizaje aplicado: guion ${l.appliedToScript?'sí':'reutilizado o pendiente'} · Director ${l.appliedToDirector?'sí':'reutilizado o pendiente'}`);for(const g of l.general??[])el(d,'p',`Base general ${g.platform}: ${g.count} publicaciones · media ${Math.round(g.averageViews)} vistas · ${g.watchSamples} con tiempo medio`);if(l.strategicEvents!=null)el(d,'p',`Experiencias estratégicas disponibles: ${l.strategicEvents}`);if(l.exclusions)el(d,'p','Exclusiones: '+Object.entries(l.exclusions).map(([k,v])=>`${k}: ${v}`).join(' · '));
   if(l.samples?.length){const s=el(history,'details',undefined,'auto-iteration');s.dataset.historyKey='publication-diagnostics';s.open=opened.get(s.dataset.historyKey)??false;el(s,'summary','Diagnóstico por publicación');for(const sample of l.samples)el(s,'p',`${sample.platform} · ${sample.title??''} · ${sample.reasons?.join('; ')||'Elegible'} · ${sample.linkSource??'Sin vínculo'}`);}}
  if(!history.children.length)el(history,'p','Sin intentos registrados todavía.','muted');}
 enable();}

async function poll(){if(panel.hidden||polling)return;polling=true;try{const j=await studio.productionAutoStatus();if(j&&(running||j.running||project.value===j.project||!loaded)){display(j);if(j.running||running){if(projects.some(p=>p.id===j.project))project.value=j.project;}}}catch(e){if(!running)fail(e);}finally{polling=false;}}
function visibility(){panel.hidden=heading.textContent!=='Generación autónoma';if(!panel.hidden){poll().then(()=>{if(!loaded&&!running&&!lastJob?.running)load.onclick();if(lastJob&&tab==='config'&&!visibility.once){visibility.once=true;show('pipeline');}});}}
drawReviewEmpty();show(tab);new MutationObserver(visibility).observe(heading,{childList:true,subtree:true,characterData:true});visibility();setInterval(poll,2000);
})();
