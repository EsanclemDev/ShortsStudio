'use strict';
// Canonical humanoid rig owned by the engine. AI recipes reference these IDs; the engine
// renames explicit aliases, collapses terminal hand/foot points into wrist/ankle, completes
// missing body anchors and limb geometry from the canonical template (never stretching an
// existing link) and lints constraints that contradict the rig's articulation.
// IDs follow src/engine/characters/BodyPosture.ts landmarks; left = character's left (-X).
const SIDES=[['left',-1],['right',1]];
const SKIN='#D8AE79',SHIRT='#2385A4',PANTS='#34465D';
// [from,to,length,[azimuth,elevation]] in a 1.8 u tall standing figure (biomechanics/humanoid-rig.md proportions).
const LINKS=[['pelvis','chest',.45,[0,90]],['chest','neck',.1,[0,90]],['neck','head',.14,[0,90]]];
for(const [s,g] of SIDES)LINKS.push(['chest',s+'-shoulder',.2,[g*90,0]],[s+'-shoulder',s+'-elbow',.31,[0,-90]],[s+'-elbow',s+'-wrist',.27,[0,-90]],['pelvis',s+'-hip',.17,[g*90,0]],[s+'-hip',s+'-knee',.45,[0,-90]],[s+'-knee',s+'-ankle',.45,[0,-90]]);
const ROOT='pelvis',ROOT_POSITION=[0,.95,0];
const CANON=new Map(LINKS.map(([from,to,length,angles])=>[to,{from,to,length,angles}]));
const IDS=[ROOT,...CANON.keys()];
const REQUIRED=IDS.filter(k=>k!=='neck');
// Visible geometry: [id,kind,from|at,to,radius|size,color,offset]
const PARTS=[['torso','segment','pelvis','chest',.15,SHIRT],['pelvis','joint','pelvis',null,.14,PANTS],['head','joint','head',null,.12,SKIN]];
for(const [s] of SIDES)PARTS.push([s+'-upper-arm','segment',s+'-shoulder',s+'-elbow',.055,SKIN],[s+'-forearm','segment',s+'-elbow',s+'-wrist',.045,SKIN],[s+'-hand','joint',s+'-wrist',null,.05,SKIN],[s+'-thigh','segment',s+'-hip',s+'-knee',.075,PANTS],[s+'-shin','segment',s+'-knee',s+'-ankle',.06,SKIN],[s+'-foot','box',s+'-ankle',null,[.1,.07,.22],PANTS,[0,-.02,.07]]);
const norm=x=>typeof x==='string'?x.trim().normalize('NFD').replace(/\p{M}/gu,'').replace(/([a-z0-9])([A-Z])/g,'$1-$2').replace(/[ _.]+/g,'-').toLowerCase():'';
// Explicit alias → canonical map. Ambiguous words (back, spine-mid) are only renamed when the
// topology proves their role (see structural()).
const ALIAS=new Map();
const alias=(canonical,list)=>{for(const a of list)ALIAS.set(norm(a),canonical);};
alias('pelvis',['pelvis','hip','hips','pelvis-center','pelvis-root','root','root-hip','hip-center','hips-center','mid-hip','spine-root','spine-base','spine-0','lower-spine','spine-lower','waist','sacrum','body-root','cadera','caderas']);
alias('chest',['chest','torso','torso-top','upper-torso','thorax','sternum','chest-center','spine','spine-top','upper-spine','spine-upper','shoulders','shoulder-center','upper-body','back','upper-back','pecho','torax']);
alias('neck',['neck','cervical','neck-base','cuello']);
alias('head',['head','head-center','skull','cranium','cabeza']);
const LIMB={shoulder:['shoulder','hombro'],elbow:['elbow','codo'],wrist:['wrist','muneca'],hip:['hip','pelvis','thigh-root','upper-leg-root','cadera'],knee:['knee','rodilla'],ankle:['ankle','tobillo']};
const TERMINAL={hand:['hand','mano','palm','fist'],foot:['foot','pie','toe','toes','heel']};
const SIDE_WORDS={left:['left','l','izquierda','izquierdo','izq'],right:['right','r','derecha','derecho','der']};
for(const [side,words] of Object.entries(SIDE_WORDS))for(const w of words)for(const [joint,list] of Object.entries(LIMB))for(const n of list)alias(side+'-'+joint,[w+'-'+n,n+'-'+w]);
const terminal=new Map();for(const [side,words] of Object.entries(SIDE_WORDS))for(const w of words)for(const [kind,list] of Object.entries(TERMINAL))for(const n of list)for(const k of [w+'-'+n,n+'-'+w])terminal.set(norm(k),{side,kind,parent:side+'-'+(kind==='hand'?'wrist':'ankle')});
function canonicalName(n){return ALIAS.get(norm(n))??null;}
function terminalOf(n){return terminal.get(norm(n))??null;}
function topology(){return {roots:[ROOT],links:LINKS.map(([from,to,length])=>({from,to,length})),note:'Rig humanoide canónico del motor: usa exactamente estos IDs. Manos y pies son piezas sobre muñeca/tobillo (left-wrist, left-ankle…), no puntos. El motor completa anclajes y extremidades ausentes; declara solo puntos nuevos que no sean del cuerpo (silla, barra, objeto).'};}
function template(){const parts=PARTS.map(([id,kind,a,b,r,color,offset])=>kind==='segment'?{id,kind,from:a,to:b,radius:r,color}:kind==='joint'?{id,kind,at:a,radius:r,color}:{id,kind,at:a,size:r,color,offset});return {rig:{roots:{[ROOT]:[...ROOT_POSITION]},links:LINKS.map(([from,to,length,angles])=>({from,to,length,angles:[...angles]}))},parts};}
const humanoidSpec=spec=>spec&&spec.category==='character'&&spec.rig&&typeof spec.rig==='object'&&spec.rig.roots&&Array.isArray(spec.rig.links);
const refs=c=>c?.type==='align'?(Array.isArray(c.points)?c.points:[]):c?.type==='ik2'?[c.start,c.joint,c.end]:[c?.point];
function renameConstraint(c,map){if(!c||typeof c!=='object')return c;const r={...c};const f=n=>map.get(n)??n;if(Array.isArray(r.points))r.points=r.points.map(f);for(const k of ['start','joint','end','point'])if(typeof r[k]==='string')r[k]=f(r[k]);return r;}
function rename(spec,map){if(!map.size)return spec;const f=n=>map.get(n)??n;const s=spec;s.rig.roots=Object.fromEntries(Object.entries(s.rig.roots).map(([k,v])=>[f(k),v]));s.rig.links=s.rig.links.map(l=>({...l,from:f(l.from),to:f(l.to)}));s.parts=(s.parts??[]).map(p=>{const q={...p};for(const k of ['at','from','to'])if(typeof q[k]==='string')q[k]=f(q[k]);return q;});if(Array.isArray(s.poses))s.poses=s.poses.map(p=>({...p,...(p.angles?{angles:Object.fromEntries(Object.entries(p.angles).map(([k,v])=>[f(k),v]))}:{}),...(p.roots?{roots:Object.fromEntries(Object.entries(p.roots).map(([k,v])=>[f(k),v]))}:{})}));if(Array.isArray(s.constraints))s.constraints=s.constraints.map(c=>renameConstraint(c,map));if(Array.isArray(s.poseSolver?.roots))s.poseSolver={...s.poseSolver,roots:s.poseSolver.roots.map(f)};return s;}
function graph(spec){const roots=Object.keys(spec.rig.roots),parent=new Map(spec.rig.links.map(l=>[l.to,l.from])),names=new Set([...roots,...parent.keys()]);const children=new Map();for(const [c,p] of parent){if(!children.has(p))children.set(p,[]);children.get(p).push(c);}const ancestors=k=>{const out=[],seen=new Set();while(parent.has(k)&&!seen.has(k)){seen.add(k);k=parent.get(k);out.push(k);}return out;};const descendants=k=>{const out=new Set(),q=[k];while(q.length)for(const c of children.get(q.shift())??[])if(!out.has(c)){out.add(c);q.push(c);}return out;};return {roots,parent,names,children,ancestors,descendants};}
const dir=([az,el])=>{const a=az*Math.PI/180,e=el*Math.PI/180;return [Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)];};
// Renames aliases and structurally proven roles to canonical IDs without collisions.
function canonicalize(input,planInput){
 const spec=structuredClone(input),plan=planInput?structuredClone(planInput):null,changes=[];
 if(!humanoidSpec(spec))return {spec,plan,changes,applied:false};
 const map=new Map();
 const apply=()=>{if(!map.size)return;rename(spec,map);if(plan?.required)plan.required=plan.required.map(c=>renameConstraint(c,map));for(const [from,to] of map)changes.push({renamed:from,to});map.clear();};
 // 1) Limb joints and head/neck by explicit alias, when unique and the canonical ID is free.
 const byAlias=(filter)=>{const g=graph(spec),wanted=new Map();for(const n of g.names){if(IDS.includes(n))continue;const c=canonicalName(n);if(!c||!filter(c)||g.names.has(c))continue;if(!wanted.has(c))wanted.set(c,[]);wanted.get(c).push(n);}for(const [c,list] of wanted)if(list.length===1)map.set(list[0],c);apply();};
 byAlias(c=>c!=='pelvis'&&c!=='chest');
 // A hand/foot point that ends the forearm/shin (no wrist/ankle declared) plays the wrist/ankle role.
 {const g=graph(spec);for(const n of g.names){const t=terminalOf(n);if(!t||IDS.includes(n)||g.names.has(t.parent)||[...map.values()].includes(t.parent))continue;const mid=t.side+'-'+(t.kind==='hand'?'elbow':'knee');if(g.parent.get(n)===mid)map.set(n,t.parent);}apply();}
 // 2) Pelvis and chest: nearest common ancestor of the paired hips/shoulders proves the role;
 // otherwise an explicit alias is accepted only if it lies on the body tree.
 const role=(canonical,pair,check)=>{const g=graph(spec);if(g.names.has(canonical))return;let found=null;if(pair.every(k=>g.names.has(k))){const a=[pair[0],...g.ancestors(pair[0])],b=new Set([pair[1],...g.ancestors(pair[1])]);found=a.find(k=>b.has(k)&&!pair.includes(k))??null;if(found&&IDS.includes(found))found=null;}if(!found&&canonical==='chest'&&g.names.has('head')){const neckLike=n=>n==='neck'||canonicalName(n)==='neck';found=g.ancestors('head').find(k=>!neckLike(k))??null;if(found&&(IDS.includes(found)||!g.parent.has(found)))found=null;}if(!found){const list=[...g.names].filter(n=>!IDS.includes(n)&&canonicalName(n)===canonical&&check(n,g));if(list.length===1)found=list[0];}if(found)map.set(found,canonical);apply();};
 role('chest',['left-shoulder','right-shoulder'],(n,g)=>{const d=g.descendants(n);return ['head','neck','left-shoulder','right-shoulder'].some(k=>d.has(k))||g.parent.get(n)==='pelvis';});
 role('pelvis',['left-hip','right-hip'],(n,g)=>{const d=g.descendants(n);return ['chest','left-hip','right-hip','left-knee','right-knee'].some(k=>d.has(k));});
 // 3) Terminal hand/foot points (child of wrist/ankle, no children, no segment) become pieces on
 // wrist/ankle with a constant offset; constraint targets shift by the same offset (exact equivalence).
 {const g=graph(spec);for(const n of [...g.names]){const t=terminalOf(n);if(!t)continue;const link=spec.rig.links.find(l=>l.to===n);if(!link||link.from!==t.parent||g.children.has(n)||(spec.parts??[]).some(p=>p.kind==='segment'&&(p.from===n||p.to===n)))continue;const offset=dir(link.angles).map(v=>v*link.length);spec.rig.links=spec.rig.links.filter(l=>l!==link);if(Array.isArray(spec.poses))for(const p of spec.poses)if(p.angles)delete p.angles[n];spec.parts=(spec.parts??[]).map(p=>p.at===n?{...p,at:t.parent,offset:(p.offset??[0,0,0]).map((v,i)=>v+offset[i])}:p);const shift=c=>{if(!c)return c;const r=renameConstraint(c,new Map([[n,t.parent]]));const moved=refs(c).at(-1)===n||c.point===n;if(moved&&Array.isArray(r.target))r.target=r.target.map((v,i)=>v-offset[i]);if(r.type==='plane'&&c.point===n&&Number.isFinite(r.value))r.value=r.value-offset[r.axis];return r;};if(Array.isArray(spec.constraints))spec.constraints=spec.constraints.map(shift);if(plan?.required)plan.required=plan.required.map(shift);changes.push({collapsed:n,into:t.parent,offset:offset.map(v=>Math.round(v*1e6)/1e6)});}}
 // 4) Plan references that are still undeclared are mapped by alias/terminal onto declared IDs.
 if(plan?.required){const g=graph(spec);const resolveRef=n=>{if(g.names.has(n))return n;const c=canonicalName(n);if(c&&g.names.has(c))return c;const t=terminalOf(n);if(t&&g.names.has(t.parent))return t.parent;return n;};plan.required=plan.required.map(c=>{const m=new Map(refs(c).filter(Boolean).map(n=>[n,resolveRef(n)]).filter(([a,b])=>a!==b));if(!m.size)return c;for(const [a,b] of m)changes.push({planAnchor:a,to:b});return renameConstraint(c,m);});}
 return {spec,plan,changes,applied:true};
}
// Adds missing canonical anchors and visible limb geometry. Existing links are never altered.
function complete(input){
 const spec=structuredClone(input),changes=[];
 if(!humanoidSpec(spec))return {spec,changes};
 let g=graph(spec);
 if(!g.names.has(ROOT))return {spec,changes};
 const ratios=[];for(const l of spec.rig.links){const c=CANON.get(l.to);if(c&&c.from===l.from&&Number.isFinite(l.length))ratios.push(l.length/c.length);}ratios.sort((a,b)=>a-b);const scale=ratios.length?Math.max(.25,Math.min(4,ratios[Math.floor(ratios.length/2)])):1;
 const mirror=k=>k.replace(/^(left|right)-/,(_,s)=>(s==='left'?'right':'left')+'-');
 for(const id of IDS){if(id===ROOT||!REQUIRED.includes(id)||g.names.has(id))continue;const c=CANON.get(id);let from=c.from,length=c.length*scale,angles=[...c.angles];
  const twin=spec.rig.links.find(l=>l.to===mirror(id)&&l.from===mirror(c.from)&&mirror(id)!==id);if(twin&&g.names.has(c.from)){length=twin.length;angles=[-twin.angles[0],twin.angles[1]];}
  while(!g.names.has(from)){const p=CANON.get(from);if(!p)break;length+=p.length*scale;from=p.from;}
  if(!g.names.has(from))continue;
  spec.rig.links.push({from,to:id,length:Math.round(length*1e6)/1e6,angles});changes.push({addedAnchor:id,from,length:Math.round(length*1e6)/1e6});g=graph(spec);}
 const parts=spec.parts??=[];const used=new Set(parts.map(p=>p.id));const color=(kind,fallback)=>parts.find(p=>p.kind===kind&&/^#[0-9a-f]{6}$/i.test(p.color??''))?.color??fallback;
 const visibleSegment=(a,b)=>parts.some(p=>p.kind==='segment'&&((p.from===a&&p.to===b)||(p.from===b&&p.to===a))&&Number.isFinite(p.radius)&&p.radius>=.01);
 const uid=base=>{let id=base,i=2;while(used.has(id))id=base+'-'+i++;used.add(id);return id;};
 for(const [id,kind,a,b,r,col,offset] of PARTS){if(!g.names.has(a)||(b&&!g.names.has(b)))continue;
  if(kind==='segment'){if(visibleSegment(a,b))continue;const twin=parts.find(p=>p.kind==='segment'&&p.from===mirror(a)&&p.to===mirror(b));parts.push({id:uid(id),kind,from:a,to:b,radius:twin?.radius??Math.round(r*scale*1e6)/1e6,color:twin?.color??col});changes.push({addedPart:id,from:a,to:b});}
  else{if(parts.some(p=>p.at===a))continue;if(kind==='joint'&&id!=='head'&&id!=='pelvis')continue;parts.push(kind==='joint'?{id:uid(id),kind,at:a,radius:Math.round(r*scale*1e6)/1e6,color:color('joint',col)}:{id:uid(id),kind,at:a,size:r.map(v=>Math.round(v*scale*1e6)/1e6),color:col,offset:offset.map(v=>Math.round(v*scale*1e6)/1e6)});changes.push({addedPart:id,at:a});}}
 for(const [id,kind,a,,r,col,offset] of PARTS){if(kind==='segment'||id==='head'||id==='pelvis'||!g.names.has(a)||parts.some(p=>p.at===a))continue;parts.push(kind==='joint'?{id:uid(id),kind,at:a,radius:Math.round(r*scale*1e6)/1e6,color:col}:{id:uid(id),kind,at:a,size:r.map(v=>Math.round(v*scale*1e6)/1e6),color:col,offset:offset.map(v=>Math.round(v*scale*1e6)/1e6)});changes.push({addedPart:id,at:a});}
 if(parts.length>64)throw Error('Humanoide canónico: completar extremidades excede 64 piezas; reduce piezas decorativas');
 if(g.names.size>48)throw Error('Humanoide canónico: completar anclajes excede 48 puntos; reduce puntos auxiliares');
 return {spec,changes};
}
const overlap=(a,b)=>!a.interval||!b.interval||Math.max(a.interval[0],b.interval[0])<=Math.min(a.interval[1],b.interval[1])+1e-8;
// An alignment through the interior joint of an IK chain contradicts the IK flexion (its pole
// defines the bending plane): the IK governs the limb and the alignment is removed with a warning.
function lint(specInput,planInput){
 const spec=structuredClone(specInput),plan=planInput?structuredClone(planInput):null,warnings=[];
 const ik=[...(spec.constraints??[]),...(plan?.required??[])].filter(c=>c?.type==='ik2'&&c.joint);
 const contradicts=c=>{if(c?.type!=='align'||!Array.isArray(c.points))return null;const inner=c.points.slice(1,-1);return ik.find(k=>overlap(k,c)&&inner.includes(k.joint)&&[k.start,k.end].some(x=>c.points.includes(x)))??null;};
 const filter=(list,where)=>list.filter(c=>{const k=contradicts(c);if(!k)return true;warnings.push({type:'align-removed',where,points:c.points,interval:c.interval??null,reason:'alineación sobre articulación flexionada por IK '+k.start+'→'+k.joint+'→'+k.end+'; la flexión la gobierna ik2 con su polo'});return false;});
 if(Array.isArray(spec.constraints))spec.constraints=filter(spec.constraints,'spec');
 if(plan?.required)plan.required=filter(plan.required,'plan');
 // A movable root cannot carry a fixed support that no IK resolves (pose solver would reject it):
 // the root stays still instead; no constraint is removed or relaxed.
 if(spec.rig&&Array.isArray(spec.poseSolver?.roots)){const parent=new Map((spec.rig.links??[]).map(l=>[l.to,l.from]));const rootOf=k=>{const seen=new Set();while(parent.has(k)&&!seen.has(k)){seen.add(k);k=parent.get(k);}return k;};const cs=spec.constraints??[];const blocked=new Set(cs.filter(c=>c?.type==='fixed'&&!cs.some(i=>i?.type==='ik2'&&i.end===c.point)).map(c=>rootOf(c.point)));const keep=spec.poseSolver.roots.filter(r=>!blocked.has(r));if(keep.length!==spec.poseSolver.roots.length){warnings.push({type:'pose-solver-root-fixed',roots:spec.poseSolver.roots.filter(r=>blocked.has(r)),reason:'raíz móvil con apoyo fijo sin IK; se mantiene inmóvil'});if(keep.length)spec.poseSolver={...spec.poseSolver,roots:keep};else delete spec.poseSolver;}}
 return {spec,plan,warnings};
}
function prepare(spec,plan){const a=canonicalize(spec,plan);if(!a.applied){const l=lint(a.spec,a.plan);return {spec:l.spec,plan:l.plan??plan,changes:[],warnings:l.warnings};}const b=complete(a.spec);const c=lint(b.spec,a.plan);return {spec:c.spec,plan:c.plan??plan,changes:[...a.changes,...b.changes],warnings:c.warnings};}
const guidance='Rig humanoide canónico del motor (category character): raíz pelvis; pelvis→chest→neck→head; chest→{side}-shoulder→{side}-elbow→{side}-wrist; pelvis→{side}-hip→{side}-knee→{side}-ankle; side=left|right (izquierda del personaje, -X). Manos y pies son piezas (joint/box) sobre {side}-wrist y {side}-ankle. Usa exactamente estos IDs; el motor renombra alias, completa anclajes y extremidades ausentes y no acepta nombres inventados.';
module.exports={IDS,REQUIRED,ROOT,topology,template,canonicalName,canonicalize,complete,lint,prepare,guidance,humanoidSpec};
