'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const integrity=require('./construction-integrity.cjs');
const tokens=s=>new Set(String(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').match(/[a-z0-9]{4,}/g)??[]);
const canonical=s=>String(s??'').normalize('NFC').replace(/\s+/g,' ').trim().toLowerCase();
function valid(r){
 if(r.review?.approved!==true||!r.spec||r.integrity?.version!==integrity.VERSION||!Array.isArray(r.plan?.visualChecks)||!Array.isArray(r.review.checks)||r.review.checks.length!==r.plan.visualChecks.length||r.review.checks.some((c,i)=>c.index!==i||c.pass!==true||typeof c.evidence!=='string'||!c.evidence.trim())||!Number.isFinite(r.review.score)||r.review.score<85||r.review.score>100)return false;
 const required=integrity.independentChecks({visualChecks:[]},r.spec,r.intent);if(required.some(c=>!r.plan.visualChecks.includes(c)))return false;
 const current=integrity.check(r.spec,r.intent);if(current.profile!==r.integrity.profile)return false;
 require('./construction-compiler.cjs').compile(r.spec);return true;
}
async function records(root){const dir=path.join(root,'out','construction-learning');let files;try{files=await fs.readdir(dir);}catch{return [];}const rows=[];for(const f of files.filter(x=>/^[a-f0-9-]{36}\.json$/.test(x)).slice(-200)){try{const r=JSON.parse(await fs.readFile(path.join(dir,f),'utf8'));if(valid(r))rows.push(r);}catch{}}return rows;}
async function retrieve(root,intent){const q=tokens(intent);return (await records(root)).map(r=>({score:[...tokens(r.intent)].filter(x=>q.has(x)).length,intent:r.intent,spec:r.spec})).filter(r=>r.score).sort((a,b)=>b.score-a.score).slice(0,2).map(({intent,spec})=>({intent,spec}));}
async function exact(root,intent,{category,motion}={}){return (await records(root)).filter(r=>canonical(r.intent)===canonical(intent)&&(!category||r.spec.category===category)&&(!motion||r.spec.poses?.length>=2)).sort((a,b)=>b.review.score-a.review.score)[0]??null;}
module.exports={retrieve,exact,valid};
