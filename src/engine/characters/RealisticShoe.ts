import {Matrix4,Quaternion,Vector3} from 'three';
import type {V3} from './ArticulatedPose';

export type ShoeTone='upper'|'cap'|'heel'|'collar'|'lace'|'midsole'|'outsole';
export type ShoePart={center:V3,radii:V3,tone:ShoeTone};
/** Ankle→toe of the standing rig foot (stand posture): the shoe is modelled in this pose, +z forward, y up. */
const FLAT=new Vector3(0,-.07,.10).normalize();
/** Standing toe landmark (0.211) minus the sole depth below it (0.09): how far a standing realistic body sinks so the sole touches the floor. */
export const SOLE_DROP=.121;
/**
 * Procedural sneaker in the foot's local frame, centred on the toe landmark (same footprint as the old single
 * ellipsoid: ±0.14 wide, ±0.28 long, sole bottom ≈ −0.09): outsole, white midsole, upper, toe cap, heel counter,
 * padded collar and three laces. Ellipsoids only, so it shades like the rest of the realistic body.
 */
export const SHOE_PARTS:readonly ShoePart[]=[
 {center:[0,-.064,.005],radii:[.142,.026,.28],tone:'outsole'},
 {center:[0,-.038,0],radii:[.138,.036,.272],tone:'midsole'},
 {center:[0,.004,-.035],radii:[.118,.072,.215],tone:'upper'},
 {center:[0,-.012,.155],radii:[.112,.052,.10],tone:'cap'},
 {center:[0,.022,-.185],radii:[.108,.078,.075],tone:'heel'},
 {center:[0,.075,-.115],radii:[.088,.026,.085],tone:'collar'},
 ...[0,1,2].map(i=>({center:[0,.07-i*.016,-.02+i*.055] as V3,radii:[.07,.012,.016] as V3,tone:'lace' as const})),
];
/** Rotation taking the flat-foot shoe to the current ankle→toe direction (pointed toes, kneeling, lying). */
export function shoeQuaternion(ankle:V3,toe:V3):Quaternion{
 const d=new Vector3(toe[0]-ankle[0],toe[1]-ankle[1],toe[2]-ankle[2]);
 return d.lengthSq()<1e-12?new Quaternion():new Quaternion().setFromUnitVectors(FLAT,d.normalize());
}
/** Lowest sole point relative to the toe landmark for the shoe oriented ankle→toe (−0.09 for the flat standing foot). */
export function soleBottom(ankle:V3,toe:V3):number{
 const m=new Matrix4().makeRotationFromQuaternion(shoeQuaternion(ankle,toe)).elements;
 // world y of a rotated ellipsoid: centre row-1 dot c, half-extent |row-1 ∘ radii|
 return Math.min(...SHOE_PARTS.map(({center:c,radii:r})=>m[1]*c[0]+m[5]*c[1]+m[9]*c[2]-Math.hypot(m[1]*r[0],m[5]*r[1],m[9]*r[2])));
}
/** Height (rig units) above the floor at which a foot's contact shadow has faded out completely. */
export const FOOT_SHADOW_FADE=.4;
/**
 * Contact shadow of one foot on a flat floor: footprint centre (x,z) under the shoe, yaw of the ankle→toe line and
 * opacity by sole height. ankle/toe are leg-local points swung about the hip (x axis) by `swing`, like the rendered leg.
 */
export function footShadow(hip:V3,ankle:V3,toe:V3,swing:number,floorY:number):{x:number,z:number,yaw:number,opacity:number,scale:number}{
 const c=Math.cos(swing),s=Math.sin(swing),sw=(p:V3):V3=>{const y=p[1]-hip[1],z=p[2]-hip[2];return [p[0],hip[1]+y*c-z*s,hip[2]+y*s+z*c];};
 const a=sw(ankle),t=sw(toe),h=Math.max(0,t[1]+soleBottom(a,t)-floorY),dx=t[0]-a[0],dz=t[2]-a[2];
 // ContactShadow is long along x: rotate x onto the horizontal ankle→toe line (standing foot when it is vertical).
 const yaw=Math.hypot(dx,dz)<1e-6?-Math.PI/2:Math.atan2(-dz,dx),k=Math.max(0,1-h/FOOT_SHADOW_FADE);
 return {x:t[0],z:t[2],yaw,opacity:k*k,scale:1+.8*h};
}
