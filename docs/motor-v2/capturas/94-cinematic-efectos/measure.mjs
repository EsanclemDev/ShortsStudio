// Quemado por región: % píxeles con algún canal >=250, % casi blancos (todos >=235), tono/saturación medios. Frames 360x640, escenas 001=default 002=cinematic.
import {execFileSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
const dir=process.argv[2]+'/frames',W=360;
const raw=f=>execFileSync('ffmpeg',['-v','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1<<26});
const hsv=(r,g,b)=>{const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360;}return {h,s:mx?d/mx:0};};
const R=process.argv[3]==="stress"?{glowAzul:[200,360,155,315],glowAzulBorde:[160,200,155,315],glowRojo:[0,160,300,460],etiqueta:[60,300,95,140],onda:[0,360,440,520]}:{glowRojo:[40,140,260,360],glowAzul:[245,345,165,265],etiqueta1:[60,300,95,140],etiqueta2:[50,310,405,450],flecha:[220,330,395,525],onda:[0,360,455,525]};
const out={};
for(const f of readdirSync(dir).filter(f=>!f.endsWith('-1.png')).sort()){const b=raw(dir+'/'+f),sc=f.slice(0,3);
 for(const [k,[x0,x1,y0,y1]] of Object.entries(R)){let n=0,hot=0,white=0,sx=0,sy=0,ss=0,nc=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*3,r=b[i],g=b[i+1],bl=b[i+2];n++;if(Math.max(r,g,bl)>=250)hot++;if(Math.min(r,g,bl)>=235)white++;const {h,s}=hsv(r,g,bl);if(s>.35&&Math.max(r,g,bl)>90){nc++;ss+=s;sx+=Math.cos(h*Math.PI/180);sy+=Math.sin(h*Math.PI/180);}}
  const o=(out[sc]??={})[k]??={n:0,hot:0,white:0,nc:0,ss:0,sx:0,sy:0};o.n+=n;o.hot+=hot;o.white+=white;o.nc+=nc;o.ss+=ss;o.sx+=sx;o.sy+=sy;}}
for(const [sc,rs] of Object.entries(out)){console.log(sc==='001'?'DEFAULT':'CINEMATIC');for(const [k,o] of Object.entries(rs))console.log(' ',k.padEnd(10),'canal>=250',(100*o.hot/o.n).toFixed(1)+'%','blanco',(100*o.white/o.n).toFixed(1)+'%','tono',o.nc?Math.round((Math.atan2(o.sy,o.sx)*180/Math.PI+360)%360):'-','sat',o.nc?(o.ss/o.nc).toFixed(2):'-');}
