import {google} from 'googleapis';
import {read,run} from './core';
import {authorized} from './auth';
import {resolve} from 'node:path';
// Sólo lectura: métricas de retención de un vídeo (Analytics va con 24-72 h de retraso → campos a null).
run(async()=>{const folder=process.argv[2];if(!folder)throw Error('Folder required');const e=await read(resolve(folder,'youtube-publication.json'));if(!e.id)throw Error('Missing video id');const {auth}=await authorized();const start=String(e.status?.publishAt??e.uploadedAt??e.startedAt??'').slice(0,10)||'2020-01-01';const end=new Date().toISOString().slice(0,10);const r=await google.youtubeAnalytics({version:'v2',auth}).reports.query({ids:'channel==MINE',filters:`video==${e.id}`,startDate:start<end?start:end,endDate:end,metrics:'views,averageViewDuration,averageViewPercentage,shares,likes,subscribersGained'});const h=(r.data.columnHeaders??[]).map(c=>c.name),row=r.data.rows?.[0];const g=(n:string)=>row?(row[h.indexOf(n)]??null):null;console.log(JSON.stringify({id:e.id,averageViewPercentage:g('averageViewPercentage'),averageViewDuration:g('averageViewDuration'),shares:g('shares'),subscribersGained:g('subscribersGained')}));});
