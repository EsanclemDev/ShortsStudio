import {MockProvider} from '../../src/engine/ai/providers/MockProvider';
import {generateScript,groundScript,ungroundedFigures,offTargetFigures,alignFigures,claimOutcome,hasSocialPayoff} from '../../src/engine/ai/services/ScriptGenerator';
import {buildScriptPrompt} from '../../src/engine/ai/prompts/ScriptPrompt';
import {ScriptSchema} from '../../src/engine/ai/schemas/ScriptSchema';
const check=(ok:unknown,msg:string)=>{if(!ok)throw new Error(msg);};
const base={title:'T',description:'D',hashtags:['#t'],claims:['c']};
const blocks=(end:string)=>[{role:'hook',narration:'Lo estás haciendo al revés.',visualIntent:'Persona en máquina'},{role:'explanation',narration:'Crece un 14 % frente a un 9 %.',visualIntent:'Dos barras'},{role:'takeaway',narration:end,visualIntent:'Pregunta en pantalla'}];
async function main(){
 // Legacy scripts (no optional fields) stay valid.
 check(ScriptSchema.safeParse({...base,blocks:blocks('Envíaselo a quien entrena contigo.')}).success,'legacy script rejected');
 // Optional on-screen data accepted when grounded and literal.
 const rich={...base,blocks:blocks('¿Tú lo haces recto o echado? Comenta RECTO o ECHADO.'),format:'mythFigure',figures:[{value:'14',unit:'%',label:'respaldo atrás',sayAt:'un 14 %'},{value:'9',unit:'%',label:'respaldo recto'}],study:{n:45,population:'adultos',duration:'12 semanas'},commentKeyword:'RECTO'};
 check(ScriptSchema.safeParse(rich).success,'rich script rejected');
 check(!ScriptSchema.safeParse({...rich,commentKeyword:'NADA'}).success,'keyword absent from narration accepted');
 check(!ScriptSchema.safeParse({...rich,figures:[{value:'14',unit:'%',label:'x',sayAt:'frase inexistente'}]}).success,'non-literal sayAt accepted');
 check(!ScriptSchema.safeParse({...rich,extra:1}).success,'unknown field accepted');
 // Comment CTAs must never promise deliveries or rewards.
 for(const end of ['Comenta RUTINA y te la envío.','Comenta GUIA y te mando el enlace.','Comenta y te lo paso por privado.','Comenta SI y te regalo el PDF.'])check(!ScriptSchema.safeParse({...base,blocks:blocks(end)}).success,'promise CTA accepted: '+end);
 for(const end of ['¿Con qué ejercicio te pasa? Coméntalo.','Etiqueta a tu colega que lo hace.'])check(ScriptSchema.safeParse({...base,blocks:blocks(end)}).success,'open comment CTA rejected: '+end);
 // Prompt: format preferred with comparable figures, CTA alternates and forbids promises.
 const comment=buildScriptPrompt('x',30,'es',{cta:'comment'}),share=buildScriptPrompt('x',30,'es');
 check(/mythFigure/.test(comment.system)&&/condition A versus condition B/.test(comment.system),'myth+figure format missing');
 check(/Never promise anything in exchange/.test(comment.system)&&/no guides, routines, links/.test(comment.system),'promise prohibition missing');
 check(/send it to whoever/.test(share.system)&&!/Never promise anything in exchange/.test(share.system)&&JSON.parse(share.user).cta==='share'&&JSON.parse(comment.user).cta==='comment','CTA variant not applied');
 check(/Never invent, round or extrapolate a number/.test(share.system),'figure grounding rule missing');
 // Grounding: figures not present in evidence are rejected once, then dropped.
 check(ungroundedFigures(rich,['14','9']).length===0&&ungroundedFigures(rich,['14']).join()==='9','grounding check wrong');
 const dropped=groundScript(rich as never,[]) as {figures?:unknown,format?:string};check(!dropped.figures&&dropped.format==='standard','ungrounded figures kept');
 let calls=0;const provider=new MockProvider(JSON.stringify(rich));const original=provider.generate.bind(provider);provider.generate=async(r)=>{calls++;return original(r);};
 const out=await generateScript(provider,'x',30,'es',{cta:'comment',allowedFigures:['14']});
 check(calls===2&&out.figures?.length===1&&out.figures[0].value==='14','ungrounded figure not retried/dropped');
 const ok=await generateScript(new MockProvider(JSON.stringify(rich)),'x',30,'es',{allowedFigures:['14','9,0']});check(ok.figures?.length===2&&ok.commentKeyword==='RECTO','grounded figures lost');
 // Figures must measure the claim's variable: range of motion never backs a strength claim.
 const rom={...base,claims:['El estiramiento estático reduce la fuerza máxima.'],blocks:[{role:'hook',narration:'¿Estiras antes de entrenar fuerza?',visualIntent:'x'},{role:'explanation',narration:'El rango de movimiento mejoró 3.45 cm frente a 0.93 cm. Tu colega que estira antes pierde 3.45 cm de excusas.',visualIntent:'x'},{role:'takeaway',narration:'¿Tú cuándo estiras? Comenta FUERZA.',visualIntent:'x'}],format:'mythFigure',figures:[{value:'3.45',unit:'cm',label:'range of motion increase',sayAt:'3.45 cm'},{value:'0.93',unit:'cm',label:'control range of motion'}],commentKeyword:'FUERZA'};
 check(ScriptSchema.safeParse(rom).success,'rom fixture invalid');
 check(claimOutcome(rom as never)==='strength'&&offTargetFigures(rom as never).join()==='3.45,0.93','ROM figures accepted for a strength claim');
 const aligned=alignFigures(rom as never) as {figures?:unknown,format?:string};check(!aligned.figures&&aligned.format==='standard','off-target figures kept');
 const strength={...rom,figures:[{value:'3.45',unit:'cm',label:'jump height (power)'}]};check(offTargetFigures(strength as never).length===0,'same-variable figure rejected');
 let romCalls=0;const romProvider=new MockProvider(JSON.stringify(rom));const romGen=romProvider.generate.bind(romProvider);romProvider.generate=async(r)=>{romCalls++;return romGen(r);};
 const romOut=await generateScript(romProvider,'x',30,'es',{allowedFigures:['3.45','0.93']});check(romCalls===2&&!romOut.figures&&romOut.format==='standard','ROM vs strength not retried and dropped');
 // mythFigure requires the social payoff («tu colega… pierde N») before the final question.
 check(hasSocialPayoff(rom as never),'social payoff not detected');
 check(hasSocialPayoff({blocks:[{role:'hook',narration:'Tu amigo que entrena así pierde dos semanas de progreso. ¿Y tú?',visualIntent:'x'}]} as never),'word-number payoff not detected');
 check(!hasSocialPayoff(rich as never),'missing payoff accepted');
 check(!hasSocialPayoff({blocks:[{role:'takeaway',narration:'¿Tú qué haces? Tu colega pierde 3 kg.',visualIntent:'x'}]} as never),'payoff after the final question accepted');
 let payCalls=0;const payProvider=new MockProvider(JSON.stringify(rich));const payGen=payProvider.generate.bind(payProvider);payProvider.generate=async(r)=>{payCalls++;return payGen(r);};
 const payOut=await generateScript(payProvider,'x',30,'es',{allowedFigures:['14','9']});check(payCalls===2&&payOut.format==='standard'&&payOut.figures?.length===2,'missing payoff not retried / not downgraded');
 const withPay={...rich,blocks:[rich.blocks[0],{...rich.blocks[1],narration:'Crece un 14 % frente a un 9 %. Tu colega que lo hace recto gana 9 % menos.'},rich.blocks[2]]};
 let okCalls=0;const okProvider=new MockProvider(JSON.stringify(withPay));const okGen=okProvider.generate.bind(okProvider);okProvider.generate=async(r)=>{okCalls++;return okGen(r);};
 const okOut=await generateScript(okProvider,'x',30,'es',{allowedFigures:['14','9']});check(okCalls===1&&okOut.format==='mythFigure','valid mythFigure retried');
 console.log('Script format (mito + cifra) smoke OK');
}
void main().catch(e=>{console.error(e);process.exitCode=1;});
