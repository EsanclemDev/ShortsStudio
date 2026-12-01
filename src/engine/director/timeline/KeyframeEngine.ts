import type {Track,KeyframeValue} from '../VideoTypes';
export function sampleTrack(track:Track,time:number):KeyframeValue {
 const keys=track.keyframes; if(time<=keys[0].time)return keys[0].value;
 for(let i=1;i<keys.length;i++){const a=keys[i-1],b=keys[i];if(time===b.time)return b.value;if(time>b.time)continue;let p=(time-a.time)/(b.time-a.time);switch(b.easing){case 'step':return a.value;case 'easeIn':p*=p;break;case 'easeOut':p=1-(1-p)**2;break;case 'easeInOut':p=p*p*(3-2*p);}
 const x=a.value,y=b.value; if(typeof x==='number'&&typeof y==='number')return x+(y-x)*p;
 if(Array.isArray(x)&&Array.isArray(y))return x.map((v,j)=>v+(y[j]-v)*p) as [number,number,number];
 if(typeof x==='string'&&typeof y==='string'&&/^#[0-9a-f]{6}$/i.test(x)&&/^#[0-9a-f]{6}$/i.test(y))return '#'+[1,3,5].map(j=>Math.round(parseInt(x.slice(j,j+2),16)+(parseInt(y.slice(j,j+2),16)-parseInt(x.slice(j,j+2),16))*p).toString(16).padStart(2,'0')).join('');return x;
 }return keys[keys.length-1].value;
}
/** Camera inertia: zero-delay Gaussian smoothing of a vector track (sigma in seconds). The track is known in advance, so the window is centred
 * (no lag behind the narration); samples never cross a 'step' keyframe, so hard cuts stay cuts. Pure function of time: deterministic. */
export function sampleInertial(track:Track,time:number,sigma:number):KeyframeValue {
 const v=sampleTrack(track,time);if(!(sigma>0)||!Array.isArray(v))return v;
 let lo=-Infinity,hi=Infinity;for(const k of track.keyframes)if(k.easing==='step'){if(k.time<=time)lo=Math.max(lo,k.time);else hi=Math.min(hi,k.time);}
 const acc=[0,0,0];let w=0;
 for(let i=-6;i<=6;i++){const s=i/3,t=Math.min(Math.max(time+s*sigma,lo+1e-6),hi-1e-6),g=Math.exp(-s*s/2),x=sampleTrack(track,t) as number[];for(let j=0;j<3;j++)acc[j]+=x[j]*g;w+=g;}
 return acc.map(a=>a/w) as [number,number,number];
}
