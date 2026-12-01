import {mkdtemp,rm,stat} from 'node:fs/promises';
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
