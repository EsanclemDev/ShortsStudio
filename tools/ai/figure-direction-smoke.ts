import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {VideoSchema} from '../../src/engine/director/schemas/VideoSchema';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
import {ENTITY_REGISTRY} from '../../src/engine/director/registry/EntityRegistry';
const require=createRequire(import.meta.url);
const fd=require('../../desktop/figure-direction.cjs');

// The figure pass output must validate against the strict schemas and render on the screen layer.
const words=(t:string,step=400)=>t.split(' ').map((text,i)=>({text,startMs:i*step,endMs:i*step+step-50}));
const raw={video:{schemaVersion:1,id:'t',title:'Tema',fps:30,width:1080,height:1920,duration:12,subtitles:{src:'c.json',position:'top'},scenes:[
 {id:'s1',start:0,end:6,environment:'studio',camera:{position:[0,2.8,8],lookAt:[0,1.7,0]},entities:[{id:'actor',type:'character',props:{visualStyle:'cartoon3d',position:[0,0,0]}}]},
 {id:'s2',start:6,end:12,environment:'studio',camera:{position:[0,2.8,8],lookAt:[0,1.7,0]},entities:[{id:'end',type:'stamp',start:3,props:{text:'Comprobado',color:'#22c55e'}}]}]}};
const caps=words('Lo midieron en veintiséis personas durante doce semanas: perdieron diecisiete kilos y ganaron un 8 por ciento de fuerza');
const changes=fd.direct(raw,{captions:caps,series:{name:'Serie de prueba',episode:4,topic:'Grasa'}});
const codes=changes.map((c:any)=>c.code);
assert.ok(codes.includes('FIGURE_CALLOUT')&&codes.includes('STUDY_CHIP')&&codes.includes('SERIES_HEADER'));
const v=VideoSchema.parse(raw.video);
assert.equal(v.seriesHeader?.episode,4);
const chips=v.scenes.flatMap(s=>s.entities.filter(e=>e.type==='figureCallout'));
assert.ok(chips.some(e=>e.props.value==='17'&&e.props.unit==='kg'&&e.props.tone==='bad'));
for(const t of ['figureCallout','studyChip','stamp'] as const)assert.equal(ENTITY_REGISTRY[t].layer,'screen');
assert.equal(entityProps.figureCallout.safeParse({value:'12345678901'}).success,false);
console.log('figure-direction-smoke ok',chips.length);
