import {Vector2} from 'three';

/** Base height (character units) where the sculpted trunk starts, hidden inside the pelvis. */
export const TORSO_BASE=1.14;

/**
 * Silhouette of the realistic trunk as [radius / shoulder half-width, height above TORSO_BASE]:
 * hips → waist → rib cage → chest → rounded shoulders → closed at the neck base.
 * One continuous lathe surface replaces the stacked ellipsoids (no seams between volumes).
 */
export const TORSO_PROFILE:readonly (readonly [number,number])[]=[
 [.64,0],[.66,.12],[.67,.22],[.72,.36],[.82,.52],[.92,.66],[.98,.78],[.96,.86],[.82,.93],[.5,.98],[.22,1.0],[.2,1.02],[0,1.03],
];

/** Lathe points for a trunk of shoulder half-width W (radius scales with W, height is fixed by the rig). */
// Same array per width: R3F compares geometry args by reference, so the lathe is built once, not every frame.
const cache=new Map<number,Vector2[]>();
export const torsoPoints=(W:number)=>{let p=cache.get(W);if(!p){p=TORSO_PROFILE.map(([r,y])=>new Vector2(r*W,y));cache.set(W,p);}return p;};
