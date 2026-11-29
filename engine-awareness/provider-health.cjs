'use strict';
function create(now=Date.now,cooldownMs=60000){const state=new Map();function mark(origin,status){if(status>=200&&status<300){state.delete(origin);return;}if(status!==503)return;const time=now(),old=state.get(origin);const failures=old&&time-old.last<=60000?old.failures+1:1;state.set(origin,{failures,last:time,until:failures>=3?time+cooldownMs:0});}function until(origin){return state.get(origin)?.until??0;}return {mark,until};}
module.exports={create};
