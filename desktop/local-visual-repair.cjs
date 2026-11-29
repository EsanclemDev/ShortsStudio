'use strict';
// A cut means an explicit full-visibility cut, not the implicit continuous camera mode.
function propose(video){const scenes=[],changes=[];for(const s of video?.scenes??[]){if(!s.transition||!['fade','wipe'].includes(s.transition.type))continue;const next=structuredClone(s);next.transition={type:'cut'};scenes.push(next);changes.push({scene:s.id,code:'VISIBLE_TRANSITION',before:s.transition.type,after:'cut'});}return scenes.length?{patch:{schemaVersion:1,videoId:video.id,scenes,assets:[]},changes}:null;}
function sanitize(scenes){for(const s of scenes??[])if(['fade','wipe'].includes(s.transition?.type))s.transition={type:'cut'};return scenes;}
// Environment continuity: scenes of the same narrative scale share one environment (the first authored for that scale);
// the environment changes only on a macro↔inner (organ/tissue/cell) scale change, so a video uses at most two families.
const INNER=new Set(['anatomy','micro','osmosis']);
function scaleOf(s){const es=s.entities??[];if(es.some(e=>e.type==='character'))return 'macro';if(s.environment==='microscopic'||es.some(e=>INNER.has(e.type)))return 'inner';return 'macro';}
function unifyEnvironments(scenes){const chosen={},changes=[];for(const s of scenes??[]){if(typeof s.environment!=='string')continue;const k=scaleOf(s);chosen[k]??=s.environment;if(s.environment!==chosen[k]){changes.push({scene:s.id,code:'ENVIRONMENT_CONTINUITY',before:s.environment,after:chosen[k]});s.environment=chosen[k];}}return changes;}
module.exports={propose,sanitize,unifyEnvironments,scaleOf};
// Coherent setting: a training/exercise topic (or a plan that asks for a gym) is staged in the native gym environment,
// never on an empty gradient preset. Only macro scenes (presenter scale) on a generic preset are moved; organ/cell scenes keep theirs.
const GENERIC=new Set(['studio','dark','healthy','danger']);
const TRAINING=/\b(entren\w*|gimnasio|gym|ejercicios?|pesas|mancuernas?|sentadillas?|flexiones|dominadas|peso muerto|musculaci\w*|hipertrofia|repeticiones|rutina de fuerza|levantamiento\w*|workout|training|exercises?|squats?|deadlifts?|dumbbells?|weightlifting|resistance training)\b/gi;
const GYM_PLAN=/\b(gimnasio|gym)\b/i;
const textOf=(video,input)=>[video?.title,input?.title,input?.narration,...(input?.blocks??[]).flatMap(b=>[b?.narration,b?.visualIntent])].filter(x=>typeof x==='string').join(' ');
function isTraining(video,input){const t=textOf(video,input);if((input?.blocks??[]).some(b=>GYM_PLAN.test(String(b?.visualIntent??''))))return true;const hits=new Set((t.match(TRAINING)??[]).map(w=>w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').slice(0,6)));return hits.size>=2||GYM_PLAN.test(t);}
function coherentEnvironment(video,input={}){const scenes=video?.scenes??[],changes=[];if(!scenes.length||!isTraining(video,input))return changes;for(const s of scenes){if(scaleOf(s)!=='macro'||s.environment==='microscopic'||s.environment==='medical'||s.environment==='gym')continue;if(s.environment!==undefined&&!GENERIC.has(s.environment))continue;changes.push({scene:s.id,code:'TRAINING_ENVIRONMENT',before:s.environment??null,after:'gym'});s.environment='gym';}return changes;}
// Presenter/background contrast: clothing that blends into the environment (background, horizon, floor) is recoloured.
// Same source colour → same replacement across scenes, so the presenter keeps one identity. Mirrors EnvironmentPresets.ts.
const ENV_COLORS={studio:['#041522','#12465e','#062436'],medical:['#071c2b'],microscopic:['#100b24'],danger:['#200609'],healthy:['#031b16'],dark:['#050509'],gym:['#101923','#26394a','#222a32','#687583','#465565']};
const OUTFIT=['#F59E0B','#E2E8F0','#3B82F6','#10B981','#F472B6','#FACC15','#DC2626'];
const rgb=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(String(h??''));if(!m)return null;const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255];};
const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;});return 0.2126*r+0.7152*g+0.0722*b;};
function contrast(a,b){const x=rgb(a),y=rgb(b);if(!x||!y)return Infinity;const [l1,l2]=[lum(x),lum(y)].sort((p,q)=>q-p);return (l1+0.05)/(l2+0.05);}
const MIN_CONTRAST=2.2;
const dist=(a,b)=>{const x=rgb(a),y=rgb(b);return x&&y?Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2]):Infinity;};
// Blends = similar luminance AND similar hue (a saturated red on a grey of equal luminance still reads).
const blends=(color,env)=>(ENV_COLORS[env]??ENV_COLORS.studio).some(c=>contrast(color,c)<MIN_CONTRAST&&dist(color,c)<120);
function outfitContrast(video){const changes=[],map={};for(const s of video?.scenes??[])for(const e of s.entities??[]){if(e.type!=='character')continue;const env=s.environment??'studio';const targets=[...(typeof e.props?.outfitColor==='string'?[[e.props,'outfitColor']]:[]),...(e.props?.appearance?['shirtColor','shortsColor'].filter(k=>typeof e.props.appearance[k]==='string').map(k=>[e.props.appearance,k]):[])];for(const [obj,k] of targets){const before=obj[k];if(!blends(before,env))continue;const key=env+'|'+k+'|'+before.toLowerCase();const used=new Set(targets.map(([o,kk])=>String(o[kk]).toLowerCase()));map[key]??=OUTFIT.find(c=>!blends(c,env)&&!used.has(c.toLowerCase()))??OUTFIT[0];obj[k]=map[key];changes.push({scene:s.id,entity:e.id,code:'OUTFIT_CONTRAST',property:k,before,after:obj[k]});}}return changes;}
module.exports.coherentEnvironment=coherentEnvironment;module.exports.isTraining=isTraining;module.exports.outfitContrast=outfitContrast;module.exports.contrast=contrast;
