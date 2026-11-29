'use strict';
// Escalonado general: si YouTube se publica junto a Instagram en público, se sube privado y programado tras el retraso (por defecto 24 h).
function delayHours(v=process.env.SHORTS_YOUTUBE_DELAY_HOURS){const n=Number(v??24);return Number.isFinite(n)&&n>=0&&n<=720?n:24;}
function youtubeSchedule({privacy,platforms=[],hours=delayHours(),now=Date.now()}){if(privacy!=='public'||!platforms.includes('instagram')||!hours)return {privacy,publishAt:undefined};return {privacy:'private',publishAt:new Date(now+hours*3600000).toISOString(),containsSyntheticMedia:false};}
module.exports={youtubeSchedule,delayHours};
