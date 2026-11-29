'use strict';
// Replanning may repair references, not drop constraints or weaken explicit targets.
function validate(before,after,topology){
 const names=new Set([...topology.roots,...topology.links.map(l=>l.to)]);
 const references=c=>c.type==='align'?c.points:c.type==='ik2'?[c.start,c.joint,c.end]:[c.point];
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const sameRef=(a,b)=>a===b||!names.has(a);
 const compatible=(a,b)=>{if(a.type!==b.type||!equal(a.interval??null,b.interval??null)||(b.tolerance??.03)>(a.tolerance??.03))return false;const x=references(a),y=references(b);if(x.length!==y.length||!y.every(n=>names.has(n)))return false;if(!x.every((n,i)=>sameRef(n,y[i]))&&!(a.type==='align'&&x.every((n,i)=>sameRef(n,y[y.length-1-i]))))return false;
 // A missing point may only be replaced in an alignment chain, not in a contact or IK requirement.
 if(a.type!=='align'&&!equal(x,y))return false;
 if(a.type==='align'){if(!names.has(x[0])||!names.has(x.at(-1)))return false;const parent=new Map(topology.links.map(l=>[l.to,l.from]));const ancestor=(a,b)=>{const seen=new Set();while(parent.has(b)&&!seen.has(b)){seen.add(b);b=parent.get(b);if(a===b)return true;}return false;};if(!y.slice(1).every((n,i)=>ancestor(y[i],n))&&!y.slice(1).every((n,i)=>ancestor(n,y[i])))return false;}
 return ['target','pole','axis','value','interval'].every(k=>a[k]===undefined||equal(a[k],b[k]));};
 const used=new Set();for(const a of before.required){const i=after.required.findIndex((b,i)=>!used.has(i)&&compatible(a,b));if(i<0)throw Error('Replan: requisito obligatorio no conservado '+JSON.stringify(a));used.add(i);}if(after.required.some(c=>!references(c).every(n=>names.has(n))))throw Error('Replan: anclaje todavía inexistente');return after;
}
module.exports={validate};
