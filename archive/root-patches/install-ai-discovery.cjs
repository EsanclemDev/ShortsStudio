const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir='desktop',files=new Map();const get=f=>fs.readFileSync(path.join(dir,f),'utf8');
function patch(f,old,next){const s=files.get(f)??get(f);if(s.includes(next)){files.set(f,s);return;}if(!s.includes(old))throw Error('Versión incompatible: '+f+' · '+old);files.set(f,s.replace(old,next));}
if(!get('ai-pool.cjs').includes('function createPool')||!get('ai-ui.js').includes('function renderAI'))throw Error('Instala primero v0.8.8.2.3');
patch('main.cjs',"handle('studio:ai-test',id=>aiPool.test(id));","handle('studio:ai-test',(id,kind)=>aiPool.test(id,kind));handle('studio:ai-discover',force=>aiPool.discover(force===true));handle('studio:ai-google-save',key=>aiPool.googleSave(key));handle('studio:ai-google-test',(id,kind)=>aiPool.googleTest(id,kind));handle('studio:ai-google-add',v=>aiPool.googleAdd(v));");
patch('preload.cjs',"aiTest:id=>ipcRenderer.invoke('studio:ai-test',id),","aiTest:(id,kind)=>ipcRenderer.invoke('studio:ai-test',id,kind),aiDiscover:force=>ipcRenderer.invoke('studio:ai-discover',force),aiGoogleSave:key=>ipcRenderer.invoke('studio:ai-google-save',key),aiGoogleTest:(id,kind)=>ipcRenderer.invoke('studio:ai-google-test',id,kind),aiGoogleAdd:v=>ipcRenderer.invoke('studio:ai-google-add',v),");
files.set('index.html',get('index.html').replace(/DESKTOP\s*\/\s*\d+(?:\.\d+)+/,'DESKTOP / 0.8.8.2.3.1'));
for(const f of ['ai-pool.cjs','ai-ui.js'])files.set(f,fs.readFileSync(path.join(__dirname,'ai-discovery',f),'utf8'));
for(const [f,s] of files)if(/\.(js|cjs)$/.test(f))new vm.Script(s,{filename:f});
const backup='.ai-discovery-backup-'+Date.now();fs.mkdirSync(backup);for(const [f,s] of files){fs.copyFileSync(path.join(dir,f),path.join(backup,f));fs.writeFileSync(path.join(dir,f),s);}console.log('AI Provider Discovery 0.8.8.2.3.1 · Backup '+backup);
