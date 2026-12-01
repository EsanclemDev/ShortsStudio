import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
import {validateVideo} from '../../src/engine/director/VideoValidator';
import {validateComponent} from '../../src/engine/components/ComponentSchema';
import {validateMechanism,mechanismState,mixColor} from '../../src/engine/components/MechanismRig';
import {componentBounds} from '../../src/engine/components/SpatialBounds';
import {airflowPoint} from '../../src/engine/effects/world/Airflow3D';
import {buildCapabilityCatalog} from '../../src/engine/ai/catalog/CapabilityCatalog';
import {applianceComponent,applianceMechanism,mechanismVideo} from './mechanism-fixture';

// Schemas: strict, references checked, windows ordered.
const component=validateComponent(applianceComponent());
const mech=validateMechanism(applianceMechanism(),component);
assert.throws(()=>validateMechanism({spin:[{partId:'missing-part',rps:1}]},component),/unknown part/);
assert.throws(()=>validateMechanism({heat:[{partId:'heater-coil',bogus:1}]},component));
assert.throws(()=>validateMechanism({colorShift:[{partId:'food-a',from:'#000000',to:'#ffffff',start:3,end:2}]},component));
assert.throws(()=>entityProps.airflow.parse({mode:'tornado'}));
entityProps.airflow.parse({mode:'loop',count:12});
const video=validateVideo(mechanismVideo());
entityProps.generated.parse(video.scenes[0].entities[0].props);

// Deterministic state and causal change over time.
const a=mechanismState(component,mech,2.5),b=mechanismState(component,mech,2.5);
assert.deepEqual(a,b,'same time must give identical state');
const start=mechanismState(component,mech,0),end=mechanismState(component,mech,5.5);
assert.equal(start.cut?.progress,0);assert.equal(end.cut?.progress,1);
assert.equal(start.overrides['shell-body'].clip,false);assert.equal(end.overrides['shell-body'].clip,true);
assert.equal(end.overrides['rotor-fan'].clip,undefined,'internals are never clipped');
assert.equal(start.overrides['food-a'].color,'#f3e3b0');assert.equal(end.overrides['food-a'].color,'#c97a1e');
assert.equal(mixColor('#000000','#ffffff',.5),'#808080');
assert.ok((end.overrides['heater-coil'].emissiveIntensity??0)>0&&start.overrides['heater-coil']===undefined);
const s1=mechanismState(component,mech,1)!.overrides['rotor-fan'].spin![1],s2=mechanismState(component,mech,2)!.overrides['rotor-fan'].spin![1];
assert.ok(Math.abs((s2-s1)-3*Math.PI*2)<1e-9,'steady 3 rps after ramp');
// clip plane at full progress passes through the centre of the depth axis (depth .5)
{const bb=componentBounds(component);assert.ok(Math.abs(end.cut!.constant-(bb.min[2]+bb.max[2])/2)<1e-6&&end.cut!.normal[2]===-1);}
for(const mode of ['cyclone','loop','rise'] as const)for(let u=0;u<1;u+=.05){const p=airflowPoint(mode,u,3,1,1.2,false);assert.ok(p.every(Number.isFinite));assert.ok(Math.abs(p[0])<=1.01&&Math.abs(p[2])<=1.01&&Math.abs(p[1])<=.61);}
assert.deepEqual(airflowPoint('cyclone',.3,2,1,1,true),airflowPoint('cyclone',.3,2,1,1,true));

// The AI catalog exposes both capabilities.
const cat=JSON.stringify(buildCapabilityCatalog());
assert.match(cat,/"airflow"/);assert.match(cat,/colorShift/);assert.match(cat,/cutaway/);

// Pixel determinism: two renders of the same frame are byte-identical (skip with --no-render).
void (async()=>{if(!process.argv.includes('--no-render')){
 const dir=mkdtempSync(join(tmpdir(),'ss-mechanism-'));
 try{const {bundle}=require('@remotion/bundler'),{selectComposition,renderStill}=require('@remotion/renderer');
  // @ts-expect-error untyped .mjs helper
  const {cachedBundle}=await import('./bundle-cache.mjs');const root=resolve(__dirname,'../..');
  const serveUrl=await cachedBundle({root,bundle}),inputProps={video:mechanismVideo()},chromiumOptions={gl:'angle' as const};
  const composition=await selectComposition({serveUrl,id:'ConfigurableVideo',inputProps,chromiumOptions});
  const shot=async(n:string)=>{const output=join(dir,n+'.png');await renderStill({composition,serveUrl,output,frame:75,imageFormat:'png',inputProps,chromiumOptions});return createHash('sha256').update(readFileSync(output)).digest('hex');};
  const [h1,h2]=await Promise.all([shot('a'),shot('b')]);assert.equal(h1,h2,'two renders of frame 75 must be identical');
 }finally{rmSync(dir,{recursive:true,force:true});}
}
console.log('mechanism-smoke ok');})().catch(e=>{console.error(e);process.exit(1);});
