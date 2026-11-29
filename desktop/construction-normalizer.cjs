'use strict';
// AI proposals cannot loosen the engine's acceptance threshold.
const MAX_TOLERANCE=.03;
const TYPES=new Set(['fixed','plane','align','ik2']);
function tolerance(value,where='tolerance'){
 if(value===undefined)return MAX_TOLERANCE;
 if(typeof value!=='number'||!Number.isFinite(value)||value<=0)throw Error(where+': tolerancia numérica positiva requerida');
 return Math.min(value,MAX_TOLERANCE);
}
function normalize(input,field='constraints'){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Construction normalizer: objeto esperado');
 const result=structuredClone(input),changes=[];
 if(result[field]===undefined&&field==='constraints')return {value:result,changes};
 if(!Array.isArray(result[field]))throw Error(field+': array requerido');
 for(const [i,c] of result[field].entries()){
  if(!c||!TYPES.has(c.type))throw Error(`${field}[${i}].type: restricción no admitida`);
  if(c.interval!==undefined)require('./construction-constraints.cjs').interval(c);const before=c.tolerance,after=tolerance(before,`${field}[${i}].tolerance`);
  c.tolerance=after;
  if(before!==after)changes.push({field:`${field}[${i}].tolerance`,type:c.type,before:before??null,after});
 }
 return {value:result,changes};
}
function same(a,b){return a.type===b.type&&JSON.stringify(a.interval??null)===JSON.stringify(b.interval??null)&&(a.type==='align'?Array.isArray(a.points)&&Array.isArray(b.points)&&(JSON.stringify(a.points)===JSON.stringify(b.points)||JSON.stringify(a.points)===JSON.stringify([...b.points].reverse())):a.type==='ik2'?['start','joint','end'].every(k=>a[k]===b[k]):a.point===b.point&&(a.type!=='plane'||a.axis===b.axis&&a.value===b.value));}
function bindTolerance(spec,plan){
 const s=normalize(spec),p=normalize(plan,'required'),changes=[...s.changes,...p.changes];
 for(const [i,c] of (s.value.constraints??[]).entries())for(const r of p.value.required){if(!same(c,r))continue;const before=c.tolerance;c.tolerance=Math.min(before,r.tolerance);if(before!==c.tolerance)changes.push({field:`constraints[${i}].tolerance`,type:c.type,before,after:c.tolerance,source:'plan'});}
 return {spec:s.value,plan:p.value,changes};
}
module.exports={MAX_TOLERANCE,tolerance,normalize,same,bindTolerance};
