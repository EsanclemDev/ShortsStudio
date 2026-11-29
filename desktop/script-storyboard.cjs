'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const normalize=s=>String(s??'').replace(/\s+/g,' ').trim();
const hash=s=>crypto.createHash('sha256').update(normalize(s)).digest('hex');
const file=(root,id)=>{if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Proyecto inválido');return path.join(root,'.secrets','desktop','storyboards',id+'.json');};
function valid(script,narration){return !!script&&typeof script.title==='string'&&typeof script.description==='string'&&Array.isArray(script.blocks)&&script.blocks.length>=3&&script.blocks.length<=12&&script.blocks[0].role==='hook'&&script.blocks.at(-1).role==='takeaway'&&script.blocks.every(b=>typeof b.narration==='string'&&b.narration.trim()&&typeof b.visualIntent==='string'&&b.visualIntent.trim()&&['hook','explanation','takeaway'].includes(b.role))&&Array.isArray(script.hashtags)&&Array.isArray(script.claims)&&hash(script.blocks.map(b=>b.narration).join(' '))===hash(narration);}
async function save(root,id,narration,script){if(!valid(script,narration))return false;const f=file(root,id);await fs.mkdir(path.dirname(f),{recursive:true});await fs.writeFile(f+'.tmp',JSON.stringify({hash:hash(narration),script}));await fs.rename(f+'.tmp',f);return true;}
async function load(root,id,narration){try{const r=JSON.parse(await fs.readFile(file(root,id),'utf8'));return r.hash===hash(narration)&&valid(r.script,narration)?r.script:null;}catch{return null;}}
module.exports={save,load,valid,hash};
