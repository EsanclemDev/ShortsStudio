/** Deterministic two-segment arm solver; coordinates in unscaled character-local space. */
export type V3=[number,number,number];
const add=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a:V3,k:number):V3=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const len=(a:V3)=>Math.hypot(...a);
const normal=(a:V3):V3=>len(a)>1e-7?mul(a,1/len(a)):[0,-1,0];
const mix=(a:V3,b:V3,k:number):V3=>add(a,mul(sub(b,a),k));
export function solveArm(shoulder:V3,target:V3,pole:V3,upper=.46,lower=.43){
 const delta=sub(target,shoulder),d0=len(delta),dir=normal(delta);
 const d=Math.max(Math.abs(upper-lower)+.001,Math.min(upper+lower-.001,d0));
 let bend=sub(pole,mul(dir,dot(pole,dir)));
 if(len(bend)<1e-6){const alternate:V3=Math.abs(dir[0])<.8?[1,0,0]:[0,1,0];bend=sub(alternate,mul(dir,dot(alternate,dir)));}
 const along=(upper*upper-lower*lower+d*d)/(2*d),height=Math.sqrt(Math.max(0,upper*upper-along*along));
 const hand=add(shoulder,mul(dir,d)),elbow=add(add(shoulder,mul(dir,along)),mul(normal(bend),height));
 return {shoulder,elbow,hand,clamped:Math.abs(d-d0)>.005};
}
export function armTarget(action:string,sign:number,t:number,selected:boolean,target?:V3):V3{
 const idle:V3=[sign*.54,1.14,.03],w=Math.sin(t*5),a=Math.sin(t*3);
 if(['walk','run'].includes(action))return [sign*.52,1.21,sign*w*(action==='run'?.37:.23)];
 // climb: brazos alternos al ritmo del paso (periodo 1,1 s de stairStep/climbStep), codo algo flexionado y un poco adelantados
 if(action==='climb')return [sign*.48,1.36,.16+sign*Math.sin(2*Math.PI*t/1.1)*.42];
 if(action==='laugh')return [sign*.24,1.61,.37+Math.sin(t*8)*.025];
 if(action==='surprised')return [sign*(.66+.03*w),2.29,.20];
 if(action==='celebrate'||action==='dance')return [sign*(.65+.1*a),2.54+.13*Math.sin(t*5+sign),.15];
 if(action==='flex')return [sign*.69,2.34,.08];
 if(action==='exhausted')return [sign*.36,1.25,.35];
 if(action==='bicepsCurl'||action==='bicepsCurlFatigue')return mix(idle,[sign*.50,2.27,.25],(1-Math.cos(t*(action==='bicepsCurl'?3:2)))/2);
 if(!selected)return action==='explain'?[sign*.62,1.65,.28]:idle;
 switch(action){
 case 'drink':return [sign*.12,2.40,.48];
 case 'wave':return [sign*(.69+.10*w),2.50+.08*w,.20];
 case 'thumbsUp':return [sign*.46,2.03,.55];
 case 'point':return target??[sign*.98,2.08,.12];
 case 'think':return [sign*.18,2.34,.48];
 case 'talk':case 'explain':return [sign*(.59+.12*a),1.72+.12*w,.36+.06*a];
 case 'selfTickle':return [-sign*.25,1.55+Math.sin(t*13)*.035,.32+Math.sin(t*16)*.035];
 case 'tickle':{const g:V3=target??[sign*1.18,1.55,.18];return [g[0],g[1]+Math.sin(t*14)*.045,g[2]+Math.sin(t*18)*.04];}
 case 'reach':return mix(idle,target??[sign*1.08,1.85,.25],Math.min(1,t*3));
 default:return idle;
 }
}
