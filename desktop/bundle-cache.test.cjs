const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
test('bundleFingerprint cambia con el código y es estable sin cambios',async()=>{
 const {bundleFingerprint}=await import('../tools/ai/bundle-cache.mjs');
 const r=fs.mkdtempSync(path.join(os.tmpdir(),'bc-'));fs.mkdirSync(path.join(r,'src'));
 const f=path.join(r,'src','a.ts');fs.writeFileSync(f,'1');
 const a=bundleFingerprint(r);assert.equal(a,bundleFingerprint(r));
 fs.writeFileSync(f,'22');assert.notEqual(a,bundleFingerprint(r));
 fs.rmSync(r,{recursive:true,force:true});
});
