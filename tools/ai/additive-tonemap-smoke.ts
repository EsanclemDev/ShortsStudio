import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
// Con tone mapping ACES (look cinematic) un material aditivo sin toneMapped=false vira de color: todo uso de AdditiveBlending en src/engine debe llevarlo.
const OK=/toneMapped\s*(=\s*\{\s*false\s*\}|:\s*false)/;
/** Devuelve los índices (en `src`) de usos aditivos cuyo material (etiqueta JSX u objeto literal) no desactiva toneMapped. */
export const findBad=(src:string):number[]=>{
 const code=src.replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' ')).replace(/\/\/[^\n]*/g,m=>' '.repeat(m.length)).replace(/^\s*import[^\n]*$/gm,m=>' '.repeat(m.length));
 const bad:number[]=[];
 for(const m of code.matchAll(/\bAdditiveBlending\b/g)){
  const i=m.index!;let s=-1,e=-1;
  const tag=[...code.slice(Math.max(0,i-800),i).matchAll(/<\w*[Mm]aterial\b/g)].pop();
  const tagStart=tag?Math.max(0,i-800)+tag.index!:-1;
  if(tagStart>=0&&!/\/>|<\/\w*Material>/.test(code.slice(tagStart,i))){s=tagStart;const c=code.indexOf('/>',i);e=c<0?code.length:c+2;}
  else{ // objeto literal: llaves equilibradas alrededor
   let d=0;for(s=i;s>0;s--){const ch=code[s];if(ch==='}')d++;else if(ch==='{'){if(d===0)break;d--;}}
   d=0;for(e=i;e<code.length;e++){const ch=code[e];if(ch==='{')d++;else if(ch==='}'){if(d===0)break;d--;}}
  }
  if(!OK.test(code.slice(s,e)))bad.push(i);
 }
 return bad;
};
// Auto-test del detector.
assert.equal(findBad('<meshBasicMaterial color="#fff" blending={AdditiveBlending} toneMapped={false}/>').length,0);
assert.equal(findBad('<meshBasicMaterial color="#fff" blending={THREE.AdditiveBlending} depthWrite={false}/><mesh toneMapped={false}/>').length,1);
assert.equal(findBad('new MeshBasicMaterial({blending:AdditiveBlending,toneMapped:false})').length,0);
assert.equal(findBad('new MeshBasicMaterial({blending:AdditiveBlending})').length,1);
const files:string[]=[];const walk=(d:string)=>{for(const f of readdirSync(d,{withFileTypes:true})){const p=join(d,f.name);if(f.isDirectory())walk(p);else if(/\.tsx?$/.test(f.name))files.push(p);}};
walk('src/engine');
let uses=0;const fails:string[]=[];
for(const f of files){const src=readFileSync(f,'utf8');uses+=(src.match(/\bAdditiveBlending\b/g)||[]).length;
 for(const i of findBad(src))fails.push(`${f}:${src.slice(0,i).split('\n').length}`);}
if(fails.length){console.error('Material aditivo sin toneMapped=false:\n'+fails.join('\n'));process.exit(1);}
console.log(`additive-tonemap-smoke OK (${files.length} archivos, ${uses} referencias a AdditiveBlending)`);
