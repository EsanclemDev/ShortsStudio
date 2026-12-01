/**
 * Procedural appearance of the articulated cartoon character: age, build, facial hair and outfit.
 * Pure data → proportions; no assets. Joint positions (and therefore IK, contacts and landmarks) are unchanged by
 * appearance: only volumes (head, trunk, limb radii) and colours change, so every posture stays valid.
 */
export const AGES=['young','adult','senior'] as const;
export const BUILDS=['slim','average','stocky'] as const;
export const FACIAL_HAIR=['none','stubble','mustache','beard'] as const;
/** realistic: adult proportions (smaller head on a visible neck, slimmer limbs), iris eyes, nose and matte materials. */
/** Leg length factor of the realistic body over the shared rig: crotch near half the height (Vitruvian canon, ~7.5 heads). */
export const REALISTIC_LEG_SCALE=1.45;
export const REALISM=['cartoon','realistic'] as const;
export const LEGWEAR=['shorts','pants'] as const;
export type Age=typeof AGES[number];
export type Build=typeof BUILDS[number];
export type FacialHair=typeof FACIAL_HAIR[number];

export type AppearanceInput={age?:Age,build?:Build,facialHair?:FacialHair,legwear?:typeof LEGWEAR[number],realism?:typeof REALISM[number],eyeColor?:string,outfitColor?:string,muscularity?:number,upperBodyMuscularity?:number,lowerBodyMuscularity?:number,shirtColor?:string,shortsColor?:string,hairColor?:string};
export type BodyLook={
 /** Head scale around the head centre (cartoon kids have big heads; adults ≈ 0.88, seniors 0.86). */
 head:number,
 /** Hairline recession 0..1: the hair cap moves back and up, revealing the forehead (entradas). */
 recession:number,
 /** Torso radii multipliers (width/depth) and limb radius multiplier. */
 torso:[number,number],
 limb:number,
 /** Muscle development 0..1 (animatable via appearance.*Muscularity tracks): radius multipliers per segment. */
 /** Muscle definition [upper,lower] 0..1: separate bellies (pecs, abs, delts, biceps, quads, calves) are drawn on top. */
 def:[number,number],upperArm:number,forearm:number,thigh:number,shin:number,chest:number,
 /** Slight forward head/upper-back posture of older adults (radians, added to the head pitch). */
 headForward:number,
 hairColor:string,
 shirt:string,
 legs:string,
 pants:boolean,
 facialHair:FacialHair,
 /** Crow's-feet/nasolabial lines drawn at 0..1 intensity. */
 lines:number,
 /** Realistic rendering: smaller head lifted on a neck, iris eyes, nose, matte skin and cloth. */
 realistic:boolean,neck:number,eyeColor:string,
};
const clamp01=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const RED_COLORS=new Set(['red','crimson','darkred','firebrick','maroon','tomato','indianred']);
/** Muscle overlays are red: a reddish shirt would hide them, so it is always shifted to a contrasting blue (same colour in every scene). */
export function isReddish(color:string){
 const value=color.trim().toLowerCase();
 if(RED_COLORS.has(value))return true;
 const hex=/^#[0-9a-f]{3}$/.test(value)?value.slice(1).replace(/./g,digit=>digit+digit):value;
 const match=/^#?([0-9a-f]{6})$/.exec(hex);
 if(!match)return false;
 const rgb=parseInt(match[1],16),r=rgb>>16&255,g=rgb>>8&255,b=rgb&255;
 return r>110&&r>1.6*g&&r>1.6*b;
}
export const MUSCLE_CONTRAST_SHIRT='#2f6fb5';
const shade=(hex:string,k:number)=>{const m=/^#?([0-9a-f]{6})$/i.exec(hex);if(!m)return hex;const v=parseInt(m[1],16);const c=(x:number)=>Math.max(0,Math.min(255,Math.round(x*k))).toString(16).padStart(2,'0');return '#'+c(v>>16&255)+c(v>>8&255)+c(v&255);};
export const shadeColor=(hex:string,k:number)=>shade(hex,k);
export function bodyLook(a:AppearanceInput={}):BodyLook{
 const age=a.age??'young',build=a.build??'average';
 const realistic=a.realism==='realistic';
 const head=(age==='young'?.82:age==='adult'?.68:.66)*(realistic?.47:1);
 const torso0:[number,number]=build==='slim'?[.88,.9]:build==='stocky'?[1.14,1.12]:[1,1],torso:[number,number]=realistic?[torso0[0]*.82,torso0[1]*.9]:torso0;
 const limb=(build==='slim'?.88:build==='stocky'?1.1:1)*(realistic?.86:1);
 const hairColor=a.hairColor??(age==='senior'?'#c9c6c2':age==='adult'?'#3a2f2a':'#282331');
 const shirt0=a.shirtColor??a.outfitColor??'#2f8f83',shirt=isReddish(shirt0)?MUSCLE_CONTRAST_SHIRT:shirt0;
 const legs=a.shortsColor??(a.outfitColor?shade(a.outfitColor,.55):'#334b79');
 const u=clamp01(a.upperBodyMuscularity??a.muscularity??0),l=clamp01(a.lowerBodyMuscularity??a.muscularity??0);
 return {realistic,neck:realistic?.16:0,eyeColor:a.eyeColor??'#5b4030',def:[u,l],upperArm:1+.25*u,forearm:1+.2*u,chest:1+.12*u,thigh:1+.2*l,shin:1+.15*l,head,recession:age==='young'?0:age==='adult'?.45:.8,torso,limb,headForward:age==='senior'?.10:0,hairColor,shirt,legs,pants:(a.legwear??(age==='young'?'shorts':'pants'))==='pants',facialHair:a.facialHair??'none',lines:age==='young'?0:age==='adult'?.35:.8};
}
