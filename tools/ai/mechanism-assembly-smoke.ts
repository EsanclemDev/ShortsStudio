// El fallback determinista del modo mecanismo produce componentes y mecanismos válidos con los esquemas reales del motor
// (Component3DSchema/validateComponent, MechanismSchema, entityProps.generated, validateVideo) para aparatos distintos.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {validateComponent} from '../../src/engine/components/ComponentSchema';
import {validateMechanism,mechanismState} from '../../src/engine/components/MechanismRig';
import {entityProps} from '../../src/engine/director/schemas/EntitySchema';
import {validateVideo} from '../../src/engine/director/VideoValidator';
const require=createRequire(import.meta.url);
const A=require('../../desktop/mechanism-assembly.cjs'),M=require('../../desktop/mechanism-subject.cjs'),MD=require('../../desktop/mechanism-direction.cjs');
const cases=[
 {topic:'Cómo funciona una freidora de aire',text:'La resistencia calienta el aire, el ventilador lo mueve dentro de la cavidad y alrededor de la cesta; las patatas, la comida, los alimentos se doran.'},
 {topic:'Cómo funciona un microondas por dentro',text:'El magnetron emite ondas, el plato giratorio gira y el agua de la comida se calienta. El temporizador controla el tiempo.'},
 {topic:'Qué pasa dentro de una lavadora',text:'El motor hace girar el tambor con la ropa y la bomba vacía el agua.'},
 {topic:'Cómo funciona un secador de pelo',text:'Un motor mueve la helice y el aire pasa por la resistencia.'},
];
void (async()=>{for(const c of cases){
 const [s]=await M.extract({topic:c.topic,directorInput:{blocks:[{text:c.text}]}});
 assert.ok(s.parts.length<=6,c.topic);
 const roles=s.parts.map((p:{role:string})=>p.role);assert.ok(roles.filter((r:string)=>r==='food').length<=1,c.topic);
 const {component,mechanism}=A.assemble(s,{id:'mech-smoke-assembly'});
 const valid=validateComponent(component);const mech=validateMechanism(mechanism,valid);
 entityProps.generated.parse({componentId:valid.id,version:1,position:[0,0,0],scale:1,component:valid,mechanism:mech});
 const a=mechanismState(valid,mech,3),b=mechanismState(valid,mech,3);assert.deepEqual(a,b);assert.equal(a.cut?.progress,1);
 if(mech.spin?.length)assert.ok(Math.abs(a.overrides[mech.spin[0].partId].spin![1])>0,'el rotor gira');
 const video={schemaVersion:1,id:'mech-smoke',title:'t',fps:30,width:1080,height:1920,duration:4,scenes:[
  {id:'a',start:0,end:2,environment:'studio',camera:{position:[0,.4,6],lookAt:[0,0,0]},entities:[{id:'air',type:'airflow',props:{mode:'cyclone',position:[0,5,0]}}]},
  {id:'b',start:2,end:4,environment:'studio',camera:{position:[0,.4,6],lookAt:[0,0,0]},entities:[]}]};
 const r=MD.enforce(video,{subjects:[{componentId:valid.id,version:1,name:s.name,parts:valid.parts.map(p=>p.id),cutaway:true,mechanism}]});
 assert.deepEqual(r.coverage.missing,[]);for(const sc of video.scenes)for(const e of sc.entities as {type:string,props:Record<string,unknown>}[])if(e.type==='generated')e.props.component=valid;
 validateVideo(video);
}
console.log("mechanism-assembly-smoke: OK ("+cases.length+" aparatos)");})().catch(e=>{console.error(e);process.exitCode=1;});
