'use strict';
const {AsyncLocalStorage}=require('node:async_hooks');const storage=new AsyncLocalStorage();
function run(max,fn){const parent=storage.getStore();return storage.run({max,used:0,parent},fn);}
function current(){return storage.getStore();}
function reserve(b){if(!b)return;for(let p=b;p;p=p.parent)if(p.used>=p.max)throw Object.assign(Error('Presupuesto IA agotado: '+p.max+' intentos HTTP. No se enviaron más peticiones.'),{code:'AI_BUDGET',pool:true});for(let p=b;p;p=p.parent)p.used++;}
function remaining(b=current()){let n=Infinity;for(let p=b;p;p=p.parent)n=Math.min(n,Math.max(0,p.max-p.used));return n;}
module.exports={run,current,reserve,remaining};
