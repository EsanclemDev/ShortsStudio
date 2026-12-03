'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {measure,assess,scan,scanAsync,W,H}=require('./frame-evidence.cjs');

// The visual region is the top 84 % of the downscaled frame (subtitle band excluded).
const CROP=Math.floor(H*.84)*W;
const gray=(v)=>Buffer.alloc(W*H,v);
const row=(scene,time,mean,p90,blackFraction=0)=>({scene,time,mean,p90,blackFraction});
const codes=(issues)=>issues.map(i=>`${i.scene}@${i.frameTime}:${i.code}`).sort();

test('measure: uniform frame yields exact mean, p90 and zero black fraction',()=>{
  assert.equal(W,96);assert.equal(H,160);
  assert.deepEqual(measure(gray(100)),{mean:100,p90:100,blackFraction:0});
  assert.deepEqual(measure(gray(0)),{mean:0,p90:0,blackFraction:1});
});

test('measure: pixels below the crop (subtitle band) are ignored',()=>{
  const b=gray(255);b.fill(10,0,CROP);
  assert.deepEqual(measure(b),{mean:10,p90:10,blackFraction:1});
});

test('measure: near-black threshold is inclusive at 18 and exclusive at 19',()=>{
  assert.equal(measure(gray(18)).blackFraction,1);
  assert.equal(measure(gray(19)).blackFraction,0);
});

test('measure: half black / half bright crop',()=>{
  const b=gray(0);b.fill(200,CROP/2,CROP);
  const m=measure(b);
  assert.equal(m.mean,100);assert.equal(m.blackFraction,.5);assert.equal(m.p90,200);
});

test('measure: p90 boundary is the first level reaching 90 % of the crop',()=>{
  const need=Math.ceil(CROP*.9);
  const at=gray(200);at.fill(10,0,need);
  assert.equal(measure(at).p90,10);
  const below=gray(200);below.fill(10,0,need-1);
  assert.equal(measure(below).p90,200);
});

test('measure: incomplete or non-buffer input throws',()=>{
  assert.throws(()=>measure(Buffer.alloc(W*H-1)),/Captura gris incompleta/);
  assert.throws(()=>measure(Buffer.alloc(W*H+1)),/Captura gris incompleta/);
  assert.throws(()=>measure(new Uint8Array(W*H)),/Captura gris incompleta/);
  assert.throws(()=>measure(null),/Captura gris incompleta/);
});

test('assess: PIXEL_BLACK on an effectively black frame, exactly at the thresholds',()=>{
  const issues=assess([row('a',0,0,0,1),row('b',0,3,18,.98)]);
  assert.deepEqual(codes(issues),['a@0:PIXEL_BLACK','b@0:PIXEL_BLACK']);
  assert.ok(issues.every(i=>i.severity==='critical'));
});

test('assess: dark frame with visible content is not PIXEL_BLACK',()=>{
  // Low-key frame: mostly dark but with bright detail (p90 above 18) or black fraction below .98.
  assert.deepEqual(assess([row('a',0,12,19,.98)]),[]);
  assert.deepEqual(assess([row('a',0,12,18,.979)]),[]);
  assert.deepEqual(assess([row('a',0,25,80,.7)]),[]);
});

test('assess: PIXEL_DARK_START when first frame is much darker than the rest',()=>{
  // reference: median mean 100, median p90 150 -> limits mean<55, p90<102
  const rest=[row('s',1,100,150),row('s',2,100,150),row('s',3,100,150)];
  const issues=assess([row('s',0,54.9,101.9),...rest]);
  assert.deepEqual(codes(issues),['s@0:PIXEL_DARK_START']);
  assert.equal(issues[0].evidence.firstMean,54.9);assert.equal(issues[0].evidence.referenceMean,100);
});

test('assess: PIXEL_DARK_START boundaries are strict on both ratios',()=>{
  // reference mean 80 / p90 100 -> limits are exactly representable (44 and 68)
  const rest=[row('s',1,80,100),row('s',2,80,100)];
  assert.deepEqual(assess([row('s',0,44,50),...rest]),[],'mean at exactly 0.55 × reference');
  assert.deepEqual(assess([row('s',0,10,68),...rest]),[],'p90 at exactly 0.68 × reference');
  assert.deepEqual(codes(assess([row('s',0,43.99,67.99),...rest])),['s@0:PIXEL_DARK_START']);
});

test('assess: PIXEL_DARK_START requires a bright enough reference (mid ≥ 20, bright ≥ 45)',()=>{
  const at=[row('s',1,20,45),row('s',2,20,45)];
  assert.deepEqual(codes(assess([row('s',0,10,30),...at])),['s@0:PIXEL_DARK_START']);
  assert.deepEqual(assess([row('s',0,10,30),row('s',1,19.99,45),row('s',2,19.99,45)]),[]);
  assert.deepEqual(assess([row('s',0,10,30),row('s',1,20,44),row('s',2,20,44)]),[]);
});

test('assess: uniformly dark scene (legitimate low key) is not flagged',()=>{
  const frames=[0,1,2,3,4].map(t=>row('night',t,15,40,.4));
  assert.deepEqual(assess(frames),[]);
});

test('assess: fewer than 3 frames in a scene never produces PIXEL_DARK_START',()=>{
  assert.deepEqual(assess([row('s',0,5,20),row('s',1,120,200)]),[]);
  assert.deepEqual(assess([row('s',0,5,20)]),[]);
});

test('assess: first frame is chosen by time, not by input order',()=>{
  const issues=assess([row('s',2,100,150),row('s',1,100,150),row('s',0,10,30)]);
  assert.deepEqual(codes(issues),['s@0:PIXEL_DARK_START']);
  assert.deepEqual(assess([row('s',2,10,30),row('s',1,100,150),row('s',0,100,150)]),[]);
});

test('assess: does not duplicate DARK_START when the first frame is already BLACK',()=>{
  const issues=assess([row('s',0,0,0,1),row('s',1,100,150),row('s',2,100,150)]);
  assert.deepEqual(codes(issues),['s@0:PIXEL_BLACK']);
});

test('assess: median reference tolerates one dark frame later in the scene',()=>{
  const issues=assess([row('s',0,10,30),row('s',1,100,150),row('s',2,5,20),row('s',3,100,150),row('s',4,100,150)]);
  assert.deepEqual(codes(issues),['s@0:PIXEL_DARK_START']);
});

test('assess: scenes are evaluated independently',()=>{
  const issues=assess([row('a',0,10,30),row('a',1,100,150),row('a',2,100,150),row('b',0,100,150),row('b',1,100,150),row('b',2,100,150)]);
  assert.deepEqual(codes(issues),['a@0:PIXEL_DARK_START']);
});

const frame=(scene,time,file=`frames/${scene}-${time}.png`,status='ok')=>({scene,time,file,status});
function fakeExecute(map){const calls=[];const fn=(cmd,args,opts)=>{calls.push({cmd,args,opts});const input=args[args.indexOf('-i')+1];return map(input);};fn.calls=calls;return fn;}

test('scan: available with issues when FFmpeg returns valid gray buffers',()=>{
  const lum={'0-0':0,'0-1':120,'0-2':120};
  const exec=fakeExecute(input=>{const k=path.basename(input,'.png');return {status:0,stdout:gray(lum[k])};});
  const r=scan('/tmp/vq',[frame(0,0,'frames/0-0.png'),frame(0,1,'frames/0-1.png'),frame(0,2,'frames/0-2.png')],exec);
  assert.equal(r.available,true);assert.equal(r.rows.length,3);
  assert.deepEqual(codes(r.issues),['0@0:PIXEL_BLACK']);
  assert.equal(exec.calls.length,3);assert.equal(exec.calls[0].cmd,'ffmpeg');
  assert.equal(exec.calls[0].args[exec.calls[0].args.indexOf('-i')+1],path.join('/tmp/vq','frames/0-0.png'));
  assert.ok(exec.calls[0].args.includes(`scale=${W}:${H}:flags=area,format=gray`));
});

test('scan: available without issues for bright frames',()=>{
  const exec=fakeExecute(()=>({status:0,stdout:gray(140)}));
  const r=scan('/tmp/vq',[frame(1,0,'frames/1-0.png'),frame(1,1,'frames/1-1.png'),frame(1,2,'frames/1-2.png')],exec);
  assert.equal(r.available,true);assert.deepEqual(r.issues,[]);
});

test('scan: invalid path or failed capture makes evidence unavailable without calling FFmpeg',()=>{
  for(const f of [frame(0,0,'../frames/0-0.png'),frame(0,0,'frames/a-0.png'),frame(0,0,'frames/0-0.jpg'),frame(0,0,'frames/0-0.png','error')]){
    const exec=fakeExecute(()=>({status:0,stdout:gray(100)}));
    const r=scan('/tmp/vq',[f],exec);
    assert.equal(r.available,false);assert.deepEqual(r.issues,[]);assert.match(r.error,/ruta inválida/);
    assert.equal(exec.calls.length,0);
  }
});

test('scan: FFmpeg error makes evidence unavailable and keeps rows measured before',()=>{
  const exec=fakeExecute(input=>input.endsWith('0-1.png')?{status:1,stderr:'boom decoder'}:{status:0,stdout:gray(100)});
  const r=scan('/tmp/vq',[frame(0,0,'frames/0-0.png'),frame(0,1,'frames/0-1.png')],exec);
  assert.equal(r.available,false);assert.equal(r.rows.length,1);assert.deepEqual(r.issues,[]);
  assert.match(r.error,/^FFmpeg: boom decoder/);
  const spawnErr=scan('/tmp/vq',[frame(0,0,'frames/0-0.png')],()=>({status:null,error:new Error('ENOENT ffmpeg')}));
  assert.equal(spawnErr.available,false);assert.match(spawnErr.error,/ENOENT ffmpeg/);
});

test('scan: short FFmpeg buffer makes evidence unavailable',()=>{
  const r=scan('/tmp/vq',[frame(0,0,'frames/0-0.png')],()=>({status:0,stdout:Buffer.alloc(W*H-10)}));
  assert.equal(r.available,false);assert.match(r.error,/Captura gris incompleta/);assert.deepEqual(r.issues,[]);
});

test('scanAsync: same result as scan, rows in input order despite out-of-order completion, bounded concurrency',async()=>{
  const lum={'0-0':0,'0-1':120,'0-2':120,'1-0':30,'1-1':140,'1-2':140};
  const frames=Object.keys(lum).map(k=>frame(Number(k[0]),Number(k[2]),`frames/${k}.png`));
  const sync=scan('/tmp/vq',frames,fakeExecute(input=>({status:0,stdout:gray(lum[path.basename(input,'.png')])})));
  let live=0,peak=0;
  const exec=async(cmd,args)=>{live++;peak=Math.max(peak,live);const k=path.basename(args[args.indexOf('-i')+1],'.png');await new Promise(r=>setTimeout(r,k.endsWith('0')?15:1));live--;return {status:0,stdout:gray(lum[k])};};
  assert.deepEqual(await scanAsync('/tmp/vq',frames,3,exec),sync);
  assert.equal(peak,3);
});

test('scanAsync: invalid path skips FFmpeg; FFmpeg error makes evidence unavailable',async()=>{
  let calls=0;const ok=async()=>{calls++;return {status:0,stdout:gray(100)};};
  const bad=await scanAsync('/tmp/vq',[frame(0,0,'frames/0-0.png'),frame(0,1,'../x.png')],4,ok);
  assert.equal(bad.available,false);assert.match(bad.error,/ruta inválida/);assert.equal(calls,0);
  const err=await scanAsync('/tmp/vq',[frame(0,0,'frames/0-0.png')],4,async()=>({status:1,stderr:'boom'}));
  assert.equal(err.available,false);assert.match(err.error,/^FFmpeg: boom/);assert.deepEqual(err.issues,[]);
});
