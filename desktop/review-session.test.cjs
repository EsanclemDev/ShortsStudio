const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const mk=()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'rs-'));fs.mkdirSync(path.join(d,'frames'));return d;};
test('shootAll pide todos los frames en una sola llamada y escribe cada archivo',async()=>{
 const {shootAll}=await import('../review-batch/session.mjs');const dir=mk();let calls=0,saves=0;
 const frames=[{scene:'a',frame:0,time:0,file:'frames/001-1.png'},{scene:'a',frame:5,time:.2,file:'frames/001-2.png'},{scene:'b',frame:5,time:.2,file:'frames/002-1.png'}];
 const renderFrames=async o=>{calls++;assert.deepEqual(o.frames,[0,5]);assert.equal(o.imageFormat,'png');assert.equal(o.scale,1/3);assert.equal(o.muted,true);for(const f of o.frames)await o.onFrameBuffer(Buffer.from('png'+f),f);};
 await shootAll({frames,composition:{durationInFrames:10},serveUrl:'x',inputProps:{},browser:{},dir,save:()=>saves++,concurrency:1,renderFrames});
 assert.equal(calls,1);assert.ok(saves>0);assert.ok(frames.every(f=>f.status==='ok'));
 assert.equal(fs.readFileSync(path.join(dir,'frames/002-1.png'),'utf8'),'png5');
 fs.rmSync(dir,{recursive:true,force:true});
});
test('shootAll marca fallos: frame fuera de composición y error de render',async()=>{
 const {shootAll}=await import('../review-batch/session.mjs');const dir=mk();
 const out=[{scene:'a',frame:0,time:0,file:'frames/1.png'},{scene:'a',frame:20,time:1,file:'frames/2.png'}];
 await assert.rejects(shootAll({frames:out,composition:{durationInFrames:10},dir,save(){},renderFrames:async()=>assert.fail('no debe renderizar')}),/fuera de composición/);
 assert.equal(out[1].status,'failed');
 const fr=[{scene:'a',frame:0,time:0,file:'frames/1.png'},{scene:'a',frame:1,time:0,file:'frames/2.png'}];
 await assert.rejects(shootAll({frames:fr,composition:{durationInFrames:10},dir,save(){},renderFrames:async o=>{await o.onFrameBuffer(Buffer.from('x'),0);throw Error('boom');}}),/boom/);
 assert.deepEqual(fr.map(f=>f.status),['ok','failed']);assert.equal(fr[1].error,'boom');
 fs.rmSync(dir,{recursive:true,force:true});
});
// Al renderizar, ThreeCanvas va con frameloop "never": una textura que se actualiza en un onload asíncrono debe pintar con advance(),
// o la captura dispersa (shootAll/renderFrames) muestra la pose del frame capturado antes (gesto «surprised» en vez de reposo).
test('Character3D pinta con advance() tras cargar la textura del muñeco 2D',()=>{
 const src=fs.readFileSync(path.join(__dirname,'..','src/engine/characters/Character3D.tsx'),'utf8');
 const onload=src.slice(src.indexOf('image.onload'),src.indexOf('image.onerror'));
 assert.match(onload,/needsUpdate = true;[\s\S]*advance\(/);
});
