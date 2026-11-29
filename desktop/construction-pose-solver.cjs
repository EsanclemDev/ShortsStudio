'use strict';
// Bounded translation of explicitly movable root trees. No limb stretching.
const sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>Math.hypot(...a);
function repair(points,cs,links,policy){
 if(policy===undefined)return points;
 if(!policy||!Array.isArray(policy.roots)||!policy.roots.length||new Set(policy.roots).size!==policy.roots.length||!Number.isFinite(policy.maxShift)||policy.maxShift<=0||policy.maxShift>.5)throw Error('Pose solver: roots y maxShift (0–0.5) requeridos');
 const root=k=>{while(links.has(k))k=links.get(k).from;return k;};
 for(const k of policy.roots)if(!Object.hasOwn(points,k)||links.has(k))throw Error('Pose solver: raíz desconocida '+k);
 const out=structuredClone(points), movable=new Set(policy.roots);
 for(const c of cs)if(c.type==='fixed'&&movable.has(root(c.point))&&!cs.some(i=>i.type==='ik2'&&i.end===c.point))throw Error('Pose solver: apoyo fijo sin IK en raíz móvil '+c.point);
 for(const k of movable){const chains=cs.filter(c=>c.type==='ik2'&&root(c.start)===k);const members=Object.keys(out).filter(x=>root(x)===k);const initial=[...out[k]];
  for(let pass=0;pass<48;pass++){let changed=false;for(const c of chains){const d=sub(c.target,out[c.start]),r=norm(d),a=links.get(c.joint).length,b=links.get(c.end).length;const lo=Math.max(1e-7,Math.abs(a-b)),hi=a+b;const desired=Math.max(lo,Math.min(hi,r));if(Math.abs(r-desired)<1e-8)continue;if(r<1e-8)throw Error('Pose solver: dirección indeterminada '+c.end);const shift=d.map(v=>v*(r-desired)/r);for(const x of members)out[x]=out[x].map((v,i)=>v+shift[i]);if(norm(sub(out[k],initial))>policy.maxShift+1e-8)throw Error('Pose solver: desplazamiento excede límite '+k);changed=true;}if(!changed)break;}
  for(const c of chains){const r=norm(sub(c.target,out[c.start])),a=links.get(c.joint).length,b=links.get(c.end).length;if(r>a+b+1e-8||r<Math.abs(a-b)-1e-8)throw Error('Pose solver: restricciones simultáneas incompatibles '+c.end);}
 }
 return out;
}
module.exports={repair};
