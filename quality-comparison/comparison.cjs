const fs=require('node:fs/promises'),path=require('node:path');
async function read(folder,current){try{const r=JSON.parse(await fs.readFile(path.join(folder,'quality-comparison.json'),'utf8'));if(!current||r.after?.fingerprint!==current.fingerprint)return null;return r;}catch{return null;}}
function delta(a,b){return Number.isFinite(a)&&Number.isFinite(b)?Math.round((b-a)*100)/100:null;}
module.exports={read,delta};
