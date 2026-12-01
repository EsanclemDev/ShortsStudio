import {mkdtemp,rm,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
export async function captureSession({root,inputProps,frames,dir,save,api,concurrency=Number(process.env.VISUAL_CHECK_CONCURRENCY)||1,serveUrl:cachedServeUrl}){
 const {bundle,openBrowser,selectComposition,renderStill}=api;
 const work=await mkdtemp(join(tmpdir(),'shortsstudio-review-'));
 let browser;
 try {
  const serveUrl=cachedServeUrl||await bundle({entryPoint:join(root,'src/index.ts'),outDir:join(work,'bundle')});
  browser=await openBrowser('chrome',{chromiumOptions:{gl:'angle'},forceDeviceScaleFactor:1/3});
  const composition=await selectComposition({serveUrl,id:'ConfigurableVideo',inputProps,puppeteerInstance:browser,timeoutInMilliseconds:60000});
  if(api.renderFrames)return await shootAll({frames,composition,serveUrl,inputProps,browser,dir,save,concurrency,renderFrames:api.renderFrames});
  const shoot=async(f,i)=>{
   console.log(`[${i+1}/${frames.length}] ${f.scene} @ ${f.time.toFixed(2)}s`);
   try {
    if(f.frame>=composition.durationInFrames)throw Error('Frame fuera de composición');
    const output=join(dir,f.file);
    await renderStill({composition,serveUrl,inputProps,puppeteerInstance:browser,frame:f.frame,output,imageFormat:'png',scale:1/3,timeoutInMilliseconds:60000});
    if(!(await stat(output)).size)throw Error('Captura vacía');
    f.status='ok';save();
   }catch(e){f.status='failed';f.error=String(e.message||e);save();throw e;}
  };
  // Por defecto secuencial: en paralelo algunos frames difieren en ±1 de luma (no byte-idénticos).
  let next=0;
  await Promise.all(Array.from({length:Math.min(concurrency,frames.length)},async()=>{while(next<frames.length){const i=next++;await shoot(frames[i],i);}}));
 } finally {
  try {if(browser)await browser.close({silent:true});}finally{await rm(work,{recursive:true,force:true}).catch(()=>{});}
 }
}
// Una sola página para todos los frames (renderFrames con lista `frames`) en vez de una página por renderStill.
export async function shootAll({frames,composition,serveUrl,inputProps,browser,dir,save,concurrency,renderFrames}){
 const out=frames.find(f=>f.frame>=composition.durationInFrames);
 if(out){out.status='failed';out.error='Frame fuera de composición';save();throw Error(out.error);}
 const byFrame=new Map();for(const f of frames){if(!byFrame.has(f.frame))byFrame.set(f.frame,[]);byFrame.get(f.frame).push(f);}
 let done=0;
 try {
  await renderFrames({composition,serveUrl,inputProps,puppeteerInstance:browser,frames:[...byFrame.keys()],imageFormat:'png',scale:1/3,concurrency,muted:true,outputDir:null,timeoutInMilliseconds:60000,onStart:()=>{},
   onFrameUpdate:()=>{},
   onFrameBuffer:async(buffer,frame)=>{
    if(!buffer?.length)throw Error('Captura vacía');
    for(const f of byFrame.get(frame)){console.log(`[${++done}/${frames.length}] ${f.scene} @ ${f.time.toFixed(2)}s`);await writeFile(join(dir,f.file),buffer);f.status='ok';}
    save();
   }});
 }catch(e){for(const f of frames)if(f.status!=='ok'){f.status='failed';f.error=String(e.message||e);}save();throw e;}
}
