'use strict';
// Deterministic mapping from a grounded visual defect (text of the accepted review) to the native
// articulated posture system of cartoon3d characters (posture/postureFrom/bodyTouch/expression).
// General vocabulary only: no topic, production or scene specific rules.
const crypto=require('node:crypto');
const canonical=v=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const LANDMARKS=[
 ['thigh',/muslo|pierna|thigh|\bleg\b/],['knee',/rodilla|knee/],['shin',/espinilla|pantorrilla|gemelo|\bshin|\bcalf/],['foot',/\bpie\b|\bpies\b|tobillo|\bfoot|\bfeet|ankle/],
 ['hip',/cadera|\bhip/],['stomach',/estomago|barriga|vientre|abdomen|tripa|stomach|belly|abdomen/],['chest',/pecho|torax|corazon|chest/],
 ['neck',/cuello|nuca|garganta|\bneck|throat/],['face',/\bcara\b|mejilla|frente|\bboca\b|nariz|\bface|cheek|forehead/],['head',/cabeza|sien|\bhead|temple/]];
const TOUCH=/(?:toca|tocar|tocandose|tocarse|se toca|frota|frotar|frotandose|frotarse|rasca|rascarse|rascandose|masajea|masajear|masajeandose|sujeta|sujetandose|agarra|agarrandose|presiona|palpa|se lleva (?:la|una|ambas) manos? a|pone (?:la|una) mano (?:en|sobre)|mano (?:en|sobre)|touch(?:es|ing)?|rub(?:s|bing)?|scratch(?:es|ing)?|hold(?:s|ing)?|press(?:es|ing)?)\b(.{0,40})/;
// Gait vocabulary (walk/jog/run) and technique variants, mapped to the native `locomotion` cycle of cartoon3d.
function inferLocomotion(t){
 // Nouns (corredor, carrera, runner) only qualify the gait; a body that stops does not run.
 const runNoun=/carrera|corredor|runner|atleta/.test(t);
 const run=/\bcorr(?:e|es|er|en|o|emos|iendo|io|a|as|an)\b|\bsprint|esprint|\bruns?\b|running/.test(t)||runNoun&&/avanza|se desplaza|recorre|se aleja|alejandose|en movimiento|moves|heads/.test(t);
 const jog=/trot(?:a|ar|e|ando)\b|footing|\bjog(?:s|ging)?\b/.test(t);
 const walk=/camin(?:a|ar|an|ando|ata)\b|\bandar\b|\banda\b|andando|\bmarcha\b|\bpasos?\b|\bwalk(?:s|ing)?\b|\bgait\b/.test(t);
 const stride=/zancada|braceo|bracea|pisada|\bstride|arm swing|foot ?strike|cadencia|cadence|pies? (?:golpe|pisa|apoy|aterriz|impact)|golpe\w* (?:el |contra el )?suelo|camara lenta de (?:los |las )?(?:brazos|pies|piernas|zancada)|feet (?:hit|strik)/.test(t);
 const guide=/lineas? de guia|\bguias?\b|linea vertical|plomada|guide lines?/.test(t)&&(runNoun||run||jog||walk||stride);
 if(!run&&!jog&&!walk&&!stride&&!guide)return null;
 if(!run&&!jog&&!walk&&/se detiene|se para\b|detenid|parad[oa]|stops|stopped/.test(t))return null;
 const out={gait:run?'run':jog?'jog':walk?'walk':'run'};
 if(guide){out.hipLine=true;out.contact=true;}
 if(run||jog||walk)out.gaitExplicit=true;
 if(/sobrezancada|overstrid|zancada (?:demasiado |muy )?larga|(?:pie|talon)\w* (?:aterriza|cae|apoya|llega)\w* (?:muy )?(?:por )?delante|lejos de la cadera|ahead of the hip/.test(t))out.overstride=true;
 if(/antepie|metatars|\bpunta(?:s)? del pie|forefoot|\bball of the foot/.test(t))out.footStrike='forefoot';
 else if(/mediopie|medio pie|planta completa|midfoot/.test(t))out.footStrike='midfoot';
 else if(/talon|talonazo|\bheel/.test(t))out.footStrike='heel';
 if(/brazos? (?:que )?(?:cruz|atraviesa)|cruzando (?:el|la) (?:pecho|linea)|cruzan? (?:por )?delante del (?:pecho|cuerpo)|cross(?:es|ing)? (?:the )?(?:body|chest|midline)/.test(t))out.armSwing='crossing';
 else if(/tens[oiac]|rigid|crispad|hombros? (?:levantad|subid|encogid|tens)|shoulders? (?:tense|raised|shrug)|tense/.test(t)){out.armSwing='tense';out.shoulders='tense';}
 else if(/braceo|bracea|brazos|arm swing|\barms?\b/.test(t))out.armSwing='relaxed';
 const lean=t.match(/(?:inclin\w*|lean\w*)[^0-9]{0,30}(\d{1,2})\s*(?:º|°|grados|degrees)/);
 if(lean)out.trunkLean=Math.min(30,Number(lean[1]));
 else if(/inclin\w* (?:hacia |ligeramente )?(?:adelante|delante)|lean(?:s|ing)? forward/.test(t))out.trunkLean=10;
 else if(/endereza|erguid|espalda recta|upright|straight back/.test(t))out.trunkLean=4;
 else if(/encorvad|jorobad|hunched|slouch/.test(t))out.trunkLean=22;
 if(/camara lenta|camara super lenta|a camara lenta|ralenti|slow ?motion|slow-mo/.test(t))out.slow=true;
 if(/golpe\w*|pisada|apoyo|contacto|aterriz|impacto|strike|landing|contact/.test(t))out.contact=true;
 if(out.overstride||/cadera|\bhip/.test(t)&&out.contact)out.hipLine=true;
 // Travel is not inferred: automatic repairs keep the body in place on a scrolling ground so the framing stays valid.
 return out;
}
/** Concrete `locomotion` prop for a scene of the given duration (seconds), from inferLocomotion output. */
function locomotionProp(w,duration=4,current){
 // Refines an existing gait: unspecified aspects (and the gait itself, unless named) are kept.
 const l={...(current??{}),gait:w.gaitExplicit||!current?.gait?w.gait:current.gait};
 for(const k of ['footStrike','overstride','armSwing','shoulders','trunkLean','travel'])if(w[k]!==undefined)l[k]=w[k];
 if(w.slow){const d=Math.max(1,duration);l.slowMotion=[{start:Math.round(d*.3*100)/100,end:Math.round(d*.8*100)/100,timeScale:.3}];}
 if(w.contact||w.hipLine)l.guides={...(l.guides??{}),...(w.hipLine?{hipLine:true}:{}),...(w.contact?{contact:true}:{})};
 return l;
}
function infer(text){
 const t=canonical(text),out={};
 if(/cruz\w* (?:las |sus )?piernas|piernas cruzadas|pierna (?:sobre|encima de) (?:la )?otra|cross(?:ed|es|ing)? (?:his |her |their |the )?legs|legs crossed/.test(t))out.posture='sitCrossLegs';
 else if(/sentadilla|agachad|agacharse|agacha|en cuclillas|squat|crouch/.test(t))out.posture='squat';
 else if(/arrodill|de rodillas|hinca|kneel/.test(t))out.posture='kneel';
 else if(/tumbad|tumbarse|se tumba|acostad|acostarse|se acuesta|tendid|en la cama|boca arriba|al dormir|dormirse|se duerme|dormid|lying|lies down|lie down|in bed|falls? asleep|asleep/.test(t))out.posture='lie';
 else if(/sentad|sentarse|se sienta|sentandose|tomar asiento|toma asiento|en una silla|en un taburete|en el sofa|\bsits?\b|sitting|seated/.test(t))out.posture='sit';
 if(/se sienta|sentarse|sentandose|toma asiento|tomar asiento|sits down|sitting down/.test(t)&&out.posture&&out.posture!=='squat'&&out.posture!=='kneel')out.postureFrom='stand';
 if(/se agacha|agacharse|agachandose|baja a|crouches|squats down/.test(t)&&out.posture==='squat')out.postureFrom='stand';
 if(/se arrodilla|arrodillarse|arrodillandose|kneels down/.test(t)&&out.posture==='kneel')out.postureFrom='stand';
 // "Sentada, cruza las piernas": the visible action is crossing them while already seated.
 if(out.posture==='sitCrossLegs'&&!out.postureFrom&&/\bcruz(?:a|ar|ando|o)\b|\bcross(?:es|ing)?\b/.test(t)&&!/piernas cruzadas|legs crossed/.test(t))out.postureFrom='sit';
 if(/se levanta|levantarse|levantandose|ponerse de pie|se pone de pie|stands up|gets up/.test(t)){out.postureFrom=out.posture&&out.posture!=='stand'?out.posture:'sit';out.posture='stand';}
 // Whole-body startle (hypnic jerk, sobresalto): timed native gesture, valid lying, seated or standing.
 if(/sacudid|sacudida|sobresalt|respingo|\bcae(?:s|r)?\b|caida|cayendo|startle|\bjerk|\bjolt/.test(t))out.startle=true;
 const touch=t.match(TOUCH);
 if(touch){const near=touch[1];const hit=LANDMARKS.map(([id,re])=>({id,at:near.search(re)})).filter(x=>x.at>=0).sort((a,b)=>a.at-b.at)[0];if(hit)out.bodyTouch=hit.id;}
 const gait=inferLocomotion(t);
 if(gait&&!['sit','sitCrossLegs','lie','kneel','squat'].includes(out.posture))out.locomotion=gait;
 if(/extran|confus|desconcert|perplej|\bduda|dubitativ|confused|puzzled|bewilder/.test(t))out.expression='confused';
 else if(/sorpres|asombr|surpris|astonish/.test(t))out.expression='surprised';
 return Object.keys(out).length?out:null;
}
const STATIC=['walk','run','dance'];
function patch(video,original,route,prior=[]){
 if(route?.kind!=='motion'||!route.target)return null;
 if(prior.some(r=>r.route?.key===route.key&&r.plan?.action==='native-posture'&&r.accepted===false))return null;
 const old=original.entities.find(e=>e.id===route.target);
 if(!old||old.type!=='character')return null;
 const wanted=infer([route.issue?.problem??route.issue?.message,route.issue?.suggestion].join(' '));
 if(!wanted||!wanted.posture&&!wanted.bodyTouch&&!wanted.startle&&!wanted.locomotion)return null;
 const scene=structuredClone(original),e=scene.entities.find(x=>x.id===old.id),p=e.props;
 const before=JSON.stringify(p);
 p.visualStyle='cartoon3d';
 if(wanted.posture&&wanted.posture!=='stand')p.posture=wanted.posture;else delete p.posture;
 // A visible change of state keeps the actor alive: when the review only asks for a static posture, the character
 // still settles into it during the first second unless it already holds that posture.
 const from=wanted.postureFrom??(p.posture&&old.props?.posture!==p.posture?'stand':undefined);
 if(from&&from!==(p.posture??'stand'))p.postureFrom=from;else delete p.postureFrom;
 if(wanted.bodyTouch)p.bodyTouch=wanted.bodyTouch;
 if(wanted.locomotion){p.locomotion=locomotionProp(wanted.locomotion,(original.end??4)-(original.start??0),old.props?.locomotion);delete p.posture;delete p.postureFrom;if(!wanted.bodyTouch){delete p.bodyTouch;delete p.handTarget;}if(STATIC.includes(p.action))p.action='idle';if(p.facing===undefined)p.facing=1.5708;
  e.tracks=(e.tracks??[]).filter(t=>!['action','props.action','facing','props.facing'].includes(t.property));}
 if(wanted.expression)p.expression=wanted.expression;
 if(wanted.startle&&p.startleAt===undefined)p.startleAt=.8;
 if(p.posture&&STATIC.includes(p.action))p.action='idle';
 // Tracks animating action/handTarget would fight with the posture; keep the others.
 if(wanted.bodyTouch)e.tracks=(e.tracks??[]).filter(t=>!['action','props.action','handTarget','props.handTarget'].includes(t.property));
 if(JSON.stringify(p)===before||!articulated(old,e))return null;
 return {patch:{schemaVersion:1,videoId:video.id,scenes:[scene],assets:[]},plan:{action:'native-posture',route,posture:{entity:e.id,...wanted},id:crypto.createHash('sha256').update(JSON.stringify(p)).digest('hex').slice(0,12)}};
}
// A native articulated repair counts as motion only if it actually introduces articulated acting on a cartoon3d character.
function articulated(before,after){
 if(!after||after.type!=='character'||after.props?.visualStyle!=='cartoon3d')return false;
 const a=before?.props??{},b=after.props;
 const changed=['posture','postureFrom','bodyTouch','startleAt'].some(k=>a[k]!==b[k])||JSON.stringify(a.locomotion)!==JSON.stringify(b.locomotion);
 const moves=!!b.locomotion||!!b.bodyTouch||b.startleAt!==undefined||(!!b.postureFrom&&b.postureFrom!==(b.posture??'stand'));
 return changed&&moves;
}
// Time range (s) of each script block, from word-level captions (sequential word counts, proportional fallback).
function blockTimes(blocks=[],captions=[]){
 const words=blocks.map(b=>String(b.narration??'').split(/\s+/).filter(Boolean).length),total=words.reduce((a,b)=>a+b,0);
 if(!captions.length||!total)return [];
 const scale=captions.length/total;let at=0;
 return words.map(n=>{const from=Math.min(captions.length-1,Math.round(at*scale)),to=Math.max(from,Math.min(captions.length-1,Math.round((at+n)*scale)-1));at+=n;return {start:captions[from].startMs/1000,end:captions[to].endMs/1000};});
}
const ACTING=['reach','tickle','point','drink','wave','bicepsCurl','bicepsCurlFatigue','celebrate','dance','flex'];
/**
 * Initial-generation coherence: when the script's visual intent for a scene asks for a posture or a self-contact that the
 * director did not stage, apply it with the native articulated system. Creative choices already made by the director
 * (an explicit posture, contact, hand target or acting) are never overridden. Returns the list of changes.
 */
function alignIntents(video,input={}){
 const times=blockTimes(input.blocks,input.captions),changes=[],last=new Map(),lastEnd=new Map();
 for(const s of video?.scenes??[]){
  const overlap=times.map((b,i)=>({i,o:Math.min(b.end,s.end)-Math.max(b.start,s.start)})).sort((a,b)=>b.o-a.o)[0];
  const actors=(s.entities??[]).filter(e=>e.type==='character'&&e.props?.visualStyle==='cartoon3d'&&(e.props.opacity??1)>=.3);
  let wanted=overlap&&overlap.o>0&&actors.length===1?infer(input.blocks[overlap.i].visualIntent):null;
  // Gait fallback: when the visual intent names no gait but the block narration does (corres, caminar…), the actor moves
  // with that gait, unless the intent stages a stop. A runner who stops runs first, then stops (the gait ends at 40 %).
  if(overlap&&overlap.o>0&&actors.length===1){const b=input.blocks[overlap.i],vi=canonical(b.visualIntent);
   const stop=/se detiene|se para\b|detenid|parad[oa]|stops|stopped/.test(vi),gesture=/senal|apunt|asient|saluda|point|nod/.test(vi);
   const narration=times.map((x,i)=>({i,o:Math.min(x.end,s.end)-Math.max(x.start,s.start)})).filter(x=>x.o>.5).map(x=>input.blocks[x.i].narration).join(' ');
   if(!wanted?.locomotion){
    const gait=stop&&/corredor|runner|atleta|caminante/.test(vi)?{gait:/caminante/.test(vi)?'walk':'run',stopAt:Math.round(Math.min(1.6,(s.end-s.start)*.4)*100)/100}:!stop&&!gesture?inferLocomotion(canonical(narration||b.narration)):null;
    if(gait&&(gait.stopAt||gait.gait))wanted={...(wanted??{}),locomotion:gait};
   }
  }
  const adjacent=id=>lastEnd.has(id)&&Math.abs(lastEnd.get(id)-s.start)<1e-3;
  for(const e of actors){
   const p=e.props;
   const before=JSON.stringify(p);
   if(wanted&&e===actors[0]){
    if(wanted.posture&&p.posture===undefined&&wanted.posture!=='stand'&&!['walk','run','dance'].includes(p.action)){p.posture=wanted.posture;const from=wanted.postureFrom??last.get(e.id);if(from&&from!==p.posture)p.postureFrom=from;}
    if(wanted.bodyTouch&&!p.bodyTouch&&!p.handTarget&&!ACTING.includes(p.action))p.bodyTouch=wanted.bodyTouch;
    const stopAt=wanted.locomotion?.stopAt;
    if(wanted.locomotion&&!p.locomotion&&(p.posture===undefined||p.posture==='stand')&&!p.postureFrom&&(stopAt||!p.bodyTouch)&&!p.handTarget&&(stopAt||!ACTING.includes(p.action))){delete p.posture;p.locomotion=locomotionProp(wanted.locomotion,s.end-s.start);if(stopAt)p.locomotion.end=stopAt;if(['walk','run'].includes(p.action))p.action='idle';if(p.facing===undefined)p.facing=1.5708;}
    if(wanted.expression&&!p.expression)p.expression=wanted.expression;
    if(wanted.startle&&p.startleAt===undefined)p.startleAt=Math.round(Math.max(.3,times[overlap.i].start-s.start+.3)*100)/100;
   }
   // Continuity: an actor that continues into the next scene with another posture changes it visibly, never by a pop.
   const prev=last.get(e.id);
   if(adjacent(e.id)&&prev&&prev!==(p.posture??'stand')&&!p.postureFrom&&!['walk','run'].includes(p.action))p.postureFrom=prev;
   if(JSON.stringify(p)!==before)changes.push({scene:s.id,entity:e.id,block:wanted?overlap.i:null,applied:{locomotion:p.locomotion,startleAt:p.startleAt,posture:p.posture,postureFrom:p.postureFrom,bodyTouch:p.bodyTouch,expression:p.expression}});
   last.set(e.id,p.posture??'stand');lastEnd.set(e.id,s.end);
  }
 }
 return changes;
}
module.exports={infer,inferLocomotion,locomotionProp,patch,articulated,canonical,alignIntents,blockTimes};
