'use strict';
const run=require('node:util').promisify(require('node:child_process').execFile);
async function check({execute=run,env=process.env}={}){const checks=[['Python / NumPy',env.SHORTS_PYTHON||'python',['-c','import numpy']],['FFmpeg','ffmpeg',['-version']],['FFprobe','ffprobe',['-version']]];const issues=[];for(const [name,cmd,args] of checks){try{await execute(cmd,args,{timeout:15000,windowsHide:true});}catch{issues.push(name);}}if(!env.ELEVENLABS_API_KEY)issues.push('ELEVENLABS_API_KEY');if(issues.length)throw Error('Preflight: '+issues.join(', '));return true;}
module.exports={check};
