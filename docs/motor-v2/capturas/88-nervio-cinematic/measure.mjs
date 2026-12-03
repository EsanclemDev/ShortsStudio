// Mide la vena (caja fija) y los impulsos cian (pixeles cian dentro del nervio) en los frames 1-5 de cada escena.
import {execFileSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
const dir=process.argv[2]+'/frames';
const W=360,H=640;
const raw=f=>execFileSync('ffmpeg',['-v','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1<<26});
const hsv=(r,g,b)=>{const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360;}return {h,s:mx?d/mx:0,v:mx};};
const stats=(buf,x0,x1,y0,y1,pred)=>{let n=0,R=0,G=0,B=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*3,r=buf[i],g=buf[i+1],b=buf[i+2];if(pred&&!pred(r,g,b))continue;n++;R+=r;G+=g;B+=b;}if(!n)return {n:0};R/=n;G/=n;B/=n;const {h,s}=hsv(R,G,B);const luma=.2126*R+.7152*G+.0722*B,chroma=Math.max(R,G,B)-Math.min(R,G,B);return {n,rgb:[R,G,B].map(Math.round),hue:Math.round(h),luma:+luma.toFixed(1),chroma:+chroma.toFixed(1)};};
const cyan=(r,g,b)=>{const {h,s}=hsv(r,g,b);return h>=170&&h<=205&&s>=.2&&b>=120;};
for(const f of readdirSync(dir).sort()){const b=raw(dir+'/'+f);console.log(f,'vena',JSON.stringify(stats(b,277,293,100,206)),'impulsos',JSON.stringify(stats(b,110,240,50,517,cyan)));}
