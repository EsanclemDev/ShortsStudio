/**
 * Explicit, frame-stable draw order for character layers. three sorts transparent objects by
 * renderOrder first and only then by camera distance; when several translucent parts share the same
 * renderOrder their order flips as the body moves, which shows up as flicker between consecutive frames.
 * Every translucent part therefore gets its own layer plus a stable per-part sequence (declaration order).
 */
export const LAYER={opaque:0,skin:1,muscleOutline:2,muscle:3,skeleton:5,effect:8,halo:10} as const;
/** Sequence step inside a layer: up to 1/SEQ_STEP parts per layer before spilling into the next layer. */
export const SEQ_STEP=1e-3;
/** Stable renderOrder for the n-th part declared inside a layer. */
export function layerOrder(layer:number,seq:number){return layer+Math.min(.999,Math.max(0,seq)*SEQ_STEP);}
/** Material/mesh contract for a character part: opaque parts write depth; translucent ones are layered and never write depth. */
export function partLayer(alpha:number,layer:number=LAYER.skin,seq=0){
 const transparent=alpha<1;
 return {transparent,depthWrite:!transparent,renderOrder:transparent?layerOrder(layer,seq):LAYER.opaque};
}
