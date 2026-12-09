// Convierte tiempos por carácter (ElevenLabs: alignment/normalized_alignment) o por palabra
// (Whisper / explainroo: [{word,start,end}] o {words:[...]}) en el lipsync.json del motor.
// Uso: npx tsx tools/audio/alignment-to-lipsync.ts <entrada.json> <salida.json> [--fps 30] [--offset 0] [--visemes]
import {readFileSync,writeFileSync} from 'node:fs';
import {lipSyncFromVisemes,visemeTrack,wordsToAlignment,type CharAlignment,type TimedWord} from '../../src/engine/audio/Visemes';
const args=process.argv.slice(2);const opt=(k:string,d:number)=>{const i=args.indexOf(k);return i>=0?Number(args[i+1]):d;};
const [input,output]=args.filter((a,i)=>!a.startsWith('--')&&!args[i-1]?.startsWith('--fps')&&!args[i-1]?.startsWith('--offset'));
if(!input||!output){console.error('Uso: alignment-to-lipsync <entrada.json> <salida.json> [--fps 30] [--offset s] [--visemes]');process.exit(2);}
const fps=opt('--fps',30),offset=opt('--offset',0);
const raw=JSON.parse(readFileSync(input,'utf8'));
const words:TimedWord[]|undefined=Array.isArray(raw)?raw:Array.isArray(raw.words)?raw.words:undefined;
const al:CharAlignment|undefined=raw.alignment??raw.normalized_alignment??(raw.characters?raw:undefined);
const alignment=words?wordsToAlignment(words):al;
if(!alignment)throw new Error('Formato no reconocido: se esperaba alignment de ElevenLabs o una lista de palabras con start/end');
const seq=visemeTrack(alignment,{fps,offset});
writeFileSync(output,JSON.stringify(args.includes('--visemes')?{fps,visemes:seq.join('')}:lipSyncFromVisemes(seq,fps)));
console.log(`${output}: ${seq.length} fotogramas a ${fps} fps`);
