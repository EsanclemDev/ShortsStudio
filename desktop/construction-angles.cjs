'use strict';
// Generic rooted point graph. Angles in degrees, directions in component-local space.
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(x);
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const vec=x=>Array.isArray(x)&&x.length===3&&x.every(n=>Number.isFinite(n)&&Math.abs(n)<=30);
const angles=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite)&&Math.abs(x[1])<=90;
// Azimuth is periodic: an accumulated angle (e.g. 720 for a turning part) is the same direction wrapped to (-180,180].
const wrap=a=>{const w=((a+180)%360+360)%360-180;return w===-180?180:w;};
const fail=(p,m)=>{throw Error('Construction: '+p+' — '+m);};
function resolve(spec,options={}){
 if(!spec||spec.rig===undefined){if(spec?.constraints!==undefined)fail('constraints','requiere rig angular');return spec;}
 const r=object(spec.rig)?{...spec.rig,links:Array.isArray(spec.rig.links)?[...spec.rig.links]:spec.rig.links}:spec.rig;if(spec.points!==undefined)fail('rig','no mezclar rig y points');
 if(!object(r)||!object(r.roots)||!Object.keys(r.roots).length||!Array.isArray(r.links)||!r.links.length||Object.keys(r.roots).length+r.links.length>48)fail('rig','roots mapa Vec3 y links array (máx. 48 puntos)');
 const names=new Set();for(const [k,v] of Object.entries(r.roots)){if(!id(k)||!vec(v))fail('rig.roots.'+k,'esperado [x,y,z] finitos');names.add(k);}
 const links=new Map();for(let [i,l] of r.links.entries()){const p='rig.links['+i+']';if(!object(l)||!id(l.from)||!id(l.to)||names.has(l.to)||!names.has(l.from))fail(p,'from debe existir antes de to; to debe ser nuevo');if(!Number.isFinite(l.length)||l.length<.01||l.length>20)fail(p+'.length','esperado 0.01–20');if(!angles(l.angles))fail(p+'.angles','[azimut, elevación] en grados; elevación ±90');l=l.angles[0]===wrap(l.angles[0])?l:{...l,angles:[wrap(l.angles[0]),l.angles[1]]};r.links[i]=l;names.add(l.to);links.set(l.to,l);}
 const constraints=require('./construction-constraints.cjs'),cs=constraints.prepare(spec,links,names);
 const defaults=Object.fromEntries(r.links.map(l=>[l.to,l.angles]));
 function points(roots,a,time=0){const out=structuredClone(roots);for(const l of r.links){const [az,el]=a[l.to].map(x=>x*Math.PI/180);const d=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)];out[l.to]=out[l.from].map((v,i)=>v+l.length*d[i]);if(!vec(out[l.to]))fail('rig.links.'+l.to,'punto calculado fuera de rango');}const active=constraints.active(cs,time);return constraints.solve(require("./construction-pose-solver.cjs").repair(out,active,links,spec.poseSolver),active,links,options.warnings);}
 const rest=points(r.roots,defaults);const out={...spec,points:rest};delete out.rig;
 if(spec.poses===undefined){constraints.validate(rest,cs,0);return out;}
 if(!Array.isArray(spec.poses)||spec.poses.length<2||spec.poses.length>12)fail('poses','2–12 poses');
 let last=-1;const keys=spec.poses.map((p,i)=>{const loc='poses['+i+']';if(!object(p)||!Number.isFinite(p.time)||p.time<=last||p.time>60||(i===0&&p.time!==0))fail(loc+'.time','tiempos crecientes, primero 0');last=p.time;if(p.points!==undefined)fail(loc+'.points','usa angles y roots con rig');const a=p.angles??{},roots=p.roots??{};if(!object(a)||!object(roots))fail(loc,'angles y roots deben ser mapas');for(const [k,v] of Object.entries(a)){const field=loc+'.angles.'+k;if(!links.has(k))fail(field,'anclaje hijo inexistente; hijos disponibles: '+[...links.keys()].join(', '));if(!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite))fail(field,'esperado exactamente [azimut,elevación] numéricos en grados');if(Math.abs(v[1])>90)fail(field,'elevación fuera de rango ±90');}for(const [k,v] of Object.entries(roots))if(!Object.hasOwn(r.roots,k)||!vec(v))fail(loc+'.roots.'+k,'raíz conocida y Vec3');const wrapped=Object.fromEntries(Object.entries(a).map(([k,v])=>[k,[wrap(v[0]),v[1]]]));return {time:p.time,angles:{...defaults,...wrapped},roots:{...r.roots,...roots}};});
 const samples=[];const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);const delta=(a,b)=>((b-a+540)%360+360)%360-180;
 for(let i=1;i<keys.length;i++){const a=keys[i-1],b=keys[i];let max=0;for(const k of links.keys())max=Math.max(max,Math.abs(delta(a.angles[k][0],b.angles[k][0])),Math.abs(a.angles[k][1]-b.angles[k][1]));const n=Math.max(1,Math.ceil(max/45));const fractions=new Set(Array.from({length:n},(_,j)=>j/n));for(const c of cs)for(const t of c.interval??[])if(t>a.time&&t<b.time)fractions.add((t-a.time)/(b.time-a.time));for(const t of [...fractions].sort((a,b)=>a-b)){const ang=Object.fromEntries([...links.keys()].map(k=>[k,[a.angles[k][0]+delta(a.angles[k][0],b.angles[k][0])*t,a.angles[k][1]+(b.angles[k][1]-a.angles[k][1])*t]]));const roots=Object.fromEntries(Object.keys(r.roots).map(k=>[k,mix(a.roots[k],b.roots[k],t)]));samples.push({time:a.time+(b.time-a.time)*t,points:points(roots,ang,a.time+(b.time-a.time)*t)});}}
 const end=keys.at(-1);samples.push({time:end.time,points:points(end.roots,end.angles,end.time)});if(samples.length>12)fail('poses','trayectoria demasiado compleja para 12 poses compiladas; divide la acción');if(spec.loop){const first=samples[0].points,last=samples.at(-1).points;if(Object.keys(first).every(k=>first[k].every((v,i)=>Math.abs(v-last[k][i])<1e-8)))samples.at(-1).points=structuredClone(first);}
 // Validate both resolved poses and the linear point interpolation used by the compiler.
 for(let i=0;i<samples.length;i++){const a=samples[i];constraints.validate(a.points,cs,a.time);if(i){const b=samples[i-1];for(let j=1;j<16;j++){const t=j/16;const p=Object.fromEntries(Object.keys(rest).map(k=>[k,mix(b.points[k],a.points[k],t)]));constraints.validate(p,cs,b.time+(a.time-b.time)*t);}}}
 out.poses=samples;return out;
}
module.exports={resolve};
