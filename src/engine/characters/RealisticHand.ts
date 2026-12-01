import {Quaternion,Vector3} from 'three';

type V3=[number,number,number];
export type HandBone={a:V3;b:V3;r:number};
export type HandShape={palm:{center:V3;radii:V3;quaternion:Quaternion};bones:HandBone[]};

/** Hand length as a fraction of the forearm (elbow→wrist). Human ≈ 0.74; slightly smaller reads cleaner at phone size. */
export const HAND_TO_FOREARM=.7;

// Local hand frame: fingers along −Y, spread along X, palm facing −Z (relaxed, pronated). Units: hand lengths.
// [x offset from the hand's centre line (+ = away from the thumb), finger length, base radius]
const FINGERS:readonly (readonly [number,number,number])[]=[[-.14,.42,.068],[-.045,.46,.07],[.05,.43,.066],[.14,.34,.058]];
export type HandGrip='relaxed'|'open'|'fist'|'point';
// Flexion (rad) of the proximal and distal segments toward the palm, per grip; spread scales finger X offsets.
const CURL:Record<Exclude<HandGrip,'point'>,number[]>={relaxed:[.18,.6],open:[.03,.1],fist:[1.35,1.55]};
const SPREAD:Record<HandGrip,number>={relaxed:1,open:1.25,fist:.9,point:.9};
const THUMB:Record<HandGrip,number[]>={relaxed:[0,.25],open:[-.15,.05],fist:[.55,.7],point:[.55,.7]};

/** Hand grip for an action: fists for effort/locomotion, open palm for explaining, index finger for pointing. */
export const gripFor=(action:string,selected:boolean):HandGrip=>{
 if(['run','flex','bicepsCurl','bicepsCurlFatigue','climb','lift'].includes(action))return 'fist';
 if(['celebrate','surprised','dance'].includes(action))return 'open';
 if(!selected)return 'relaxed';
 if(action==='point')return 'point';
 if(['drink','thumbsUp'].includes(action))return 'fist';
 if(['explain','wave','talk'].includes(action))return 'open';
 return 'relaxed';
};

const rotX=(v:Vector3,a:number)=>new Vector3(v.x,v.y*Math.cos(a)-v.z*Math.sin(a),v.y*Math.sin(a)+v.z*Math.cos(a));

/**
 * Procedural realistic hand: palm + four two-segment fingers + thumb, oriented along the forearm.
 * `sign` is the body side (±1); the thumb sits on the medial side (−sign·X), as in a relaxed hanging hand.
 */
export const handShape=(elbow:V3,wrist:V3,sign:number,grip:HandGrip='relaxed'):HandShape=>{
 const d=new Vector3(...wrist).sub(new Vector3(...elbow));
 const H=d.length()*HAND_TO_FOREARM;
 const q=new Quaternion().setFromUnitVectors(new Vector3(0,-1,0),d.normalize());
 const w=new Vector3(...wrist);
 const toWorld=(v:Vector3):V3=>v.clone().multiplyScalar(H).applyQuaternion(q).add(w).toArray() as V3;
 const bones:HandBone[]=[];
 const chain=(base:Vector3,dir:Vector3,len:number,r:number,curls:number[])=>{
  let p=base,ang=0;
  curls.forEach((c,i)=>{ang+=c;const seg=len*(i?.45:.55),next=p.clone().add(rotX(dir,ang).multiplyScalar(seg));bones.push({a:toWorld(p),b:toWorld(next),r:r*H*(i?.82:1)});p=next;});
 };
 FINGERS.forEach(([x,len,r],f)=>chain(new Vector3(sign*x*SPREAD[grip],-.46,0),new Vector3(0,-1,0),len,r,grip==='point'?(f===0?[0,.04]:CURL.fist):CURL[grip]));
 chain(new Vector3(-sign*.2,-.1,-.04),new Vector3(-sign*.55,-.78,-.3).normalize(),.4,.08,THUMB[grip]);
 return {palm:{center:toWorld(new Vector3(0,-.24,0)),radii:[.24*H,.27*H,.12*H],quaternion:q},bones};
};
