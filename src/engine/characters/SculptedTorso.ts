import {Vector2} from 'three';

/** Base height (character units) where the sculpted trunk starts, hidden inside the pelvis. */
export const TORSO_BASE=1.14;

/**
 * Silhouette of the realistic trunk as [radius / shoulder half-width, height above TORSO_BASE]:
 * hips → waist → rib cage → chest → rounded shoulders → trapezius sloping up into the neck.
 * One continuous lathe surface replaces the stacked ellipsoids (no seams between volumes).
 */
export const TORSO_PROFILE:readonly (readonly [number,number])[]=[
 [.64,0],[.66,.12],[.67,.22],[.72,.36],[.82,.52],[.92,.66],[.98,.78],[.96,.86],[.84,.92],[.64,.96],[.44,.995],[.3,1.03],[.24,1.06],[0,1.07],
];

/** Lathe points for a trunk of shoulder half-width W (radius scales with W, height is fixed by the rig). */
// Same array per width: R3F compares geometry args by reference, so the lathe is built once, not every frame.
const cache=new Map<number,Vector2[]>();
export const torsoPoints=(W:number)=>{let p=cache.get(W);if(!p){p=TORSO_PROFILE.map(([r,y])=>new Vector2(r*W,y));cache.set(W,p);}return p;};

type P3=[number,number,number];
/** Upper-arm radius (× limb·upperArm scale) at the shoulder and at the elbow of the realistic arm. */
export const UPPER_ARM_RADII=[.13,.095] as const;
/**
 * Realistic deltoid: a short tapered cap from just above the shoulder joint to ~45 % down the upper arm,
 * barely wider than the arm (≤ 8 %) so it reads as muscle flowing into the arm, not as a round shoulder pad.
 */
export const deltoidCap=(shoulder:P3,elbow:P3,s:number)=>{const t=.45,[r0,r1]=UPPER_ARM_RADII;return {
 a:[shoulder[0],shoulder[1]+.015*s,shoulder[2]] as P3,
 b:shoulder.map((v,i)=>v+(elbow[i]-v)*t) as P3,
 ra:r0*1.06*s,rb:(r0+(r1-r0)*t)*.985*s,// ends just inside the arm: no ring where it meets it
};};

/**
 * Realistic pelvis/trousers below the trunk, same units as TORSO_PROFILE (radius / shoulder half-width, height above TORSO_BASE):
 * closed seat → widest at the hip joints (covers the thigh roots) → waist band just outside the shirt, then tucked inside it.
 * Drawn with the trunk's elliptical section squashed by PELVIS_DEPTH, so lying down it sits about as deep as the back.
 * The seat is a superellipse quarter (n = 2.5, 0.13 deep) from the hip line to the axis: one continuous glute curve, no flat
 * disc or corner when the pelvis tilts (hinge, deadlift).
 */
export const PELVIS_PROFILE:readonly (readonly [number,number])[]=[
 [0,-.15],[.265,-.148],[.453,-.141],[.608,-.13],[.733,-.114],[.829,-.095],[.893,-.071],[.926,-.041],[.93,-.02],[.92,.04],[.86,.10],[.76,.16],[.685,.20],[.66,.215],[.5,.235],
];
/** Pelvis depth relative to the trunk section (z radius = r·PELVIS_DEPTH·0.8·trunk depth). */
export const PELVIS_DEPTH=.85;
const pelvisCache=new Map<number,Vector2[]>();
export const pelvisPoints=(W:number)=>{let p=pelvisCache.get(W);if(!p){p=PELVIS_PROFILE.map(([r,y])=>new Vector2(r*W,y));pelvisCache.set(W,p);}return p;};
