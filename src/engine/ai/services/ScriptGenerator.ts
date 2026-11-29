import {buildScriptPrompt,type ScriptPromptOptions} from '../prompts/ScriptPrompt';
import {ScriptSchema,GeneratedScriptSchema,type Script} from '../schemas/ScriptSchema';
import {parseAIJson,type AIProvider} from '../providers/AIProvider';
import {outcomeOf} from './OutcomeVariable';
const norm=(v:string)=>{const t=String(v).replace(',','.').trim(),n=Number(t);return Number.isFinite(n)&&t!==''?String(n):t;};
/** Figures on screen must be literal values extracted from the evidence. Returns the values that are not grounded. */
export function ungroundedFigures(script:Pick<Script,'figures'>,allowedValues:string[]=[]){const allowed=new Set(allowedValues.map(norm));return (script.figures??[]).filter(f=>!allowed.has(norm(f.value))).map(f=>f.value);}
/** Removes ungrounded figures; when none remain the script falls back to the standard format. */
export function groundScript<T extends Script>(script:T,allowedValues:string[]=[]):T{const bad=new Set(ungroundedFigures(script,allowedValues));if(!script.figures)return script;const figures=script.figures.filter(f=>!bad.has(f.value));const {figures:_f,...rest}=script;return (figures.length?{...rest,figures}:{...rest,format:'standard'}) as T;}
/** Variable the hook claim is about (claims first, then the hook narration), or null. */
export function claimOutcome(script:Pick<Script,'claims'|'blocks'>){return outcomeOf((script.claims??[]).join(' '))??outcomeOf(script.blocks?.find(b=>b.role==='hook')?.narration);}
/** Figures that measure a different variable than the claim (e.g. range of motion backing a strength claim). */
export function offTargetFigures(script:Pick<Script,'claims'|'blocks'|'figures'>){const target=claimOutcome(script);if(!target)return [];return (script.figures??[]).filter(f=>{const v=outcomeOf(String(f.label??'')+' '+String(f.sayAt??''));return v!==null&&v!==target;}).map(f=>f.value);}
/** Drops off-target figures; when none remain the script falls back to the standard format. */
export function alignFigures<T extends Script>(script:T):T{const bad=new Set(offTargetFigures(script));if(!bad.size||!script.figures)return script;const figures=script.figures.filter(f=>!bad.has(f.value));const {figures:_f,...rest}=script;return (figures.length?{...rest,figures}:{...rest,format:'standard'}) as T;}
const NUM_WORD='\\d|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|cien|mil|medio|one|two|three|four|five|six|seven|eight|nine|ten|twenty|half';
const PAYOFF=new RegExp('(?<![\\p{L}])(?:tu|your)\\s+(?:colegas?|amig[oa]s?|compañer[oa]s?|vecin[oa]s?|herman[oa]s?|pareja|prim[oa]s?|friends?|buddy|mates?|colleagues?|partner)(?![\\p{L}])[^.?!¿]*?(?<![\\p{L}])(?:pierd\\p{L}*|pierde\\p{L}*|gana\\p{L}*|deja\\p{L}*|quema\\p{L}*|consigue\\p{L}*|loses?|gains?|misses|burns?)(?![\\p{L}])[^.?!¿]*?(?<![\\p{L}])(?:'+NUM_WORD+')','iu');
/** mythFigure: the social payoff («tu colega… pierde N») must be said before the final question / CTA. */
export function hasSocialPayoff(script:Pick<Script,'blocks'>){const text=(script.blocks??[]).map(b=>b.narration).join(' ');const m=PAYOFF.exec(text);if(!m)return false;const q=text.lastIndexOf('¿'),end=q>=0?q:text.length;return m.index<end;}
/** Deterministic structural repair before validation: first block is the hook, last is the takeaway (content untouched);
 * an optional commentKeyword that the narration never says is dropped instead of failing the whole script. */
export function normalizeScriptShape(input:unknown):unknown{
 if(!input||typeof input!=='object')return input;const s={...(input as Record<string,any>)};
 if(Array.isArray(s.blocks)&&s.blocks.length>=3){s.blocks=s.blocks.map((b:any,i:number,a:any[])=>b&&typeof b==='object'?{...b,role:i===0?'hook':i===a.length-1?'takeaway':b.role==='hook'||b.role==='takeaway'?'explanation':b.role}:b);}
 if(typeof s.commentKeyword==='string'&&Array.isArray(s.blocks)&&!s.blocks.map((b:any)=>String(b?.narration??'')).join(' ').includes(s.commentKeyword.trim()))delete s.commentKeyword;
 return s;
}
export async function generateScript(provider:AIProvider,topic:string,targetSeconds=45,language='es',options:ScriptPromptOptions&{allowedFigures?:string[]}={}){
 const prompt=buildScriptPrompt(topic,targetSeconds,language,options);let correction='';
 for(let attempt=1;attempt<=2;attempt++){
 const raw=await provider.generate({system:prompt.system,prompt:prompt.user+correction,temperature:0.3});
 try{let script=ScriptSchema.parse(normalizeScriptShape(parseAIJson(raw)));const bad=ungroundedFigures(script,options.allowedFigures);if(bad.length&&attempt===1)throw new Error('figures contain values not present in evidence.figures: '+bad.join(', ')+'. Use only listed values or omit figures.');script=groundScript(script,options.allowedFigures);const off=offTargetFigures(script);if(off.length&&attempt===1)throw new Error('figures '+off.join(', ')+' measure a different variable than the hook claim ('+claimOutcome(script)+'). Use only figures of that variable or omit figures and use format standard.');script=alignFigures(script);if(script.format==='mythFigure'&&!hasSocialPayoff(script)){if(attempt===1)throw new Error('format mythFigure requires the social payoff sentence before the final question: "tu colega/amigo que hace X pierde N <unit>" with a study figure.');script={...script,format:'standard'};}const narration=script.blocks.map(b=>b.narration).join('\n\n');const wordCount=narration.trim().split(/\s+/).length;return GeneratedScriptSchema.parse({...script,narration,wordCount,targetSeconds,estimatedSeconds:Math.round(wordCount/3.3),language});}
 catch(e){console.error('[ScriptAI] validation attempt '+attempt+': '+String(e).slice(0,2000));if(attempt===2)throw e;correction='\nPrevious response invalid. Return a populated JSON instance, not the schema. Correct: '+String(e).slice(0,1500);}
 }throw Error('Guion inválido');
}
