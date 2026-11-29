'use strict';
// Structural acceptance policy for AI recipes. Partial anatomical diagrams use category anatomy.
const VERSION=1;
const guidance='Para un humanoide completo usa category character y conserva cabeza, tronco, pelvis, dos brazos (hombro-codo-muñeca/mano) y dos piernas (cadera-rodilla-tobillo/pie). Cada segmento principal necesita geometría visible kind segment conectada a sus anclajes; declarar puntos sin piezas no basta. Usa los IDs del rig humanoide canónico (pelvis, chest, head, {side}-shoulder/elbow/wrist, {side}-hip/knee/ankle). No elimines extremidades para satisfacer restricciones ni durante correcciones. Para un órgano o extremidad aislada usa category anatomy, no character. Los modelos abstractos no humanoides usan su categoría apropiada.';
const norm=x=>String(x??'').trim().replace(/([a-z0-9])([A-Z])/g,'$1-$2').replace(/[ _]+/g,'-').toLowerCase();
function humanoidIntent(intent){const s=String(intent??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();return /\b(humanoides?|humans?|humanos?|humanas?|personajes?|personas?|munecos?|munecas?|humanoid|person|character|mannequin|maniqui|hombre|mujer)\b/.test(s)&&!/\b(solo|unicamente|aislad[oa]|primer plano|close.up)\b.{0,45}\b(cabeza|cara|brazo|pierna|mano|pie|torso|rostro|head|arm|leg|hand|foot|face)\b/.test(s);}
function check(spec,intent=''){
 if(!spec||typeof spec!=='object')throw Error('Integridad constructiva: receta inválida');
 if(spec.category!=='character'&&!humanoidIntent(intent))return {profile:'general',version:VERSION};
 if(spec.category!=='character')throw Error('Integridad humanoide: la intención requiere category character');
 const parts=Array.isArray(spec.parts)?spec.parts:[], names=new Set([...Object.keys(spec.rig?.roots??spec.points??{}),...(Array.isArray(spec.rig?.links)?spec.rig.links.map(l=>l?.to):[])]);
 const links=new Map((spec.rig?.links??[]).map(l=>[l.to,l.from]));
 const errors=[];
 // Aliases are ordered by priority: a declared canonical ID wins over a secondary alias (left-ankle over left-foot).
 const find=(role,aliases)=>{for(const a of aliases){const m=[...names].filter(n=>norm(n)===a);if(m.length===1)return m[0];if(m.length>1){errors.push(role+' ambiguo');return null;}}errors.push(role+' ausente');return null;};
 const visible=(p)=>p&&((['joint','segment'].includes(p.kind)&&Number.isFinite(p.radius)&&p.radius>=.01)||(['box','ellipsoid'].includes(p.kind)&&Array.isArray(p.size)&&p.size.length===3&&p.size.every(x=>Number.isFinite(x)&&x>=.01)));
 const segment=(a,b)=>a&&b&&parts.some(p=>visible(p)&&p.kind==='segment'&&((p.from===a&&p.to===b)||(p.from===b&&p.to===a)));
 const bodyPath=(a,b)=>{if(!a||!b)return false;const edges=parts.filter(p=>visible(p)&&p.kind==='segment');const seen=new Set([a]),q=[a];while(q.length){const x=q.shift();if(x===b)return true;for(const e of edges){const next=e.from===x?e.to:e.to===x?e.from:null;if(next&&!seen.has(next)){seen.add(next);q.push(next);}}}return false;};
 const connected=(a,b)=>{if(!a||!b)return false;if(a===b)return true;if(!spec.rig)return segment(a,b);const seen=new Set();let k=b;while(links.has(k)&&!seen.has(k)){seen.add(k);k=links.get(k);if(k===a)return true;}return false;};
 const pelvis=find('pelvis',['pelvis','hip','hips','root-hip']),chest=find('torso',['chest','torso','shoulders','upper-spine','spine-top']),head=find('cabeza',['head','head-center','skull']);
 if(pelvis&&chest&&!bodyPath(pelvis,chest))errors.push('torso sin geometría conectada');
 if(head&&!parts.some(p=>visible(p)&&p.at===head))errors.push('cabeza sin geometría');
 if(chest&&head&&spec.rig&&!connected(chest,head))errors.push('cabeza desconectada del torso');
 for(const side of ['left','right']){
  const shoulder=find(side+'-shoulder',[side+'-shoulder']),elbow=find(side+'-elbow',[side+'-elbow']),wrist=find(side+'-wrist',[side+'-wrist',side+'-hand']);
  const hip=find(side+'-hip',[side+'-hip',side+'-pelvis']),knee=find(side+'-knee',[side+'-knee']),ankle=find(side+'-ankle',[side+'-ankle',side+'-foot']);
  for(const [a,b,label] of [[shoulder,elbow,side+'-upper-arm'],[elbow,wrist,side+'-forearm'],[hip,knee,side+'-thigh'],[knee,ankle,side+'-shin']])if(!segment(a,b))errors.push(label+' sin segmento visible');
  if(spec.rig&&chest&&shoulder&&!connected(chest,shoulder))errors.push(side+'-shoulder desconectado');
  if(spec.rig&&pelvis&&hip&&!connected(pelvis,hip))errors.push(side+'-hip desconectado');
  if(spec.rig)for(const [a,b,label] of [[shoulder,elbow,'brazo'],[elbow,wrist,'antebrazo'],[hip,knee,'muslo'],[knee,ankle,'pantorrilla']])if(a&&b&&!connected(a,b))errors.push(side+' '+label+' sin cadena articulada');
 }
 if(errors.length)throw Error('Humanoide incompleto: '+[...new Set(errors)].join('; '));
 return {profile:'humanoid3d-core',version:VERSION};
}
const baseChecks=['La acción y TODOS los elementos esenciales de la intención original son reconocibles en las muestras, no solo los del plan.','El componente está completo, bien encuadrado y sin recortes, oclusiones o defectos visuales críticos.'];
const humanoidCheck='Humanoide completo: cabeza, tronco, dos brazos completos y dos piernas completas visibles en las muestras. No aprobar si falta una extremidad o se oculta persistentemente.';
function independentChecks(plan,spec,intent){return [...plan.visualChecks,...baseChecks,...(spec.category==='character'||humanoidIntent(intent)?[humanoidCheck]:[])];}
module.exports={VERSION,guidance,check,humanoidIntent,independentChecks};
