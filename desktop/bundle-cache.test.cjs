const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
test('bundleFingerprint cambia con el código y es estable sin cambios',async()=>{
 const {bundleFingerprint}=await import('../tools/ai/bundle-cache.mjs');
 const r=fs.mkdtempSync(path.join(os.tmpdir(),'bc-'));fs.mkdirSync(path.join(r,'src'));
 const f=path.join(r,'src','a.ts');fs.writeFileSync(f,'1');
 const a=bundleFingerprint(r);assert.equal(a,bundleFingerprint(r));
 fs.writeFileSync(f,'22');assert.notEqual(a,bundleFingerprint(r));
 fs.rmSync(r,{recursive:true,force:true});
});
test('cachedBundle publica de forma atómica y rehace una caché a medias',async()=>{
 const {cachedBundle}=await import('../tools/ai/bundle-cache.mjs');
 const r=fs.mkdtempSync(path.join(os.tmpdir(),'bc-'));fs.mkdirSync(path.join(r,'src'));fs.writeFileSync(path.join(r,'src','a.ts'),'1');
 let n=0;const bundle=async({outDir})=>{n++;fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,'index.html'),'x');fs.writeFileSync(path.join(outDir,'bundle.js'),'y');};
 const d=await cachedBundle({root:r,bundle});fs.rmSync(path.join(d,'bundle.js'));   // caché a medias (sin bundle.js)
 assert.equal(await cachedBundle({root:r,bundle}),d);assert.equal(n,2);assert.ok(fs.existsSync(path.join(d,'bundle.js')));
 const [a,b]=await Promise.all([cachedBundle({root:r,bundle}),cachedBundle({root:r,bundle})]);assert.equal(a,d);assert.equal(b,d);assert.equal(n,2);
 assert.deepEqual(fs.readdirSync(path.dirname(d)).filter(x=>x.includes('.tmp-')),[]);
 fs.rmSync(r,{recursive:true,force:true});
});
test('cachedBundle aguanta dos procesos empaquetando a la vez',async()=>{
 const {cachedBundle}=await import('../tools/ai/bundle-cache.mjs');
 const r=fs.mkdtempSync(path.join(os.tmpdir(),'bc-'));fs.mkdirSync(path.join(r,'src'));fs.writeFileSync(path.join(r,'src','a.ts'),'1');
 const bundle=async({outDir})=>{fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,'index.html'),'x');await new Promise(z=>setTimeout(z,30));fs.writeFileSync(path.join(outDir,'bundle.js'),'y');};
 const [a,b]=await Promise.all([cachedBundle({root:r,bundle}),cachedBundle({root:r,bundle})]);
 assert.equal(a,b);assert.ok(fs.existsSync(path.join(a,'bundle.js')));
 assert.deepEqual(fs.readdirSync(path.dirname(a)).filter(x=>x.includes('.tmp-')),[]);
 fs.rmSync(r,{recursive:true,force:true});
});
