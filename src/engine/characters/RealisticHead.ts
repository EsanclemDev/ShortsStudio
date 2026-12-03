import {LatheGeometry,SphereGeometry,Vector2,Vector3,type BufferGeometry} from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {V3} from './ArticulatedPose';

/** Realistic head = skull + jaw ellipsoids. Drawn as two meshes they intersect just above the mouth and leave a hard crease that reads as the face split in two (G9). */
export const SKULL={center:[0,.02,0] as V3,radii:[.52,.64,.55] as V3};
export const JAW={center:[0,-.34,.09] as V3,radii:[.41,.27,.42] as V3};
/** Ray origin inside both ellipsoids, so their union is star-shaped from here. */
export const HEAD_ORIGIN:V3=[0,-.12,.05];
/** Soft-union sharpness: higher = closer to the hard union; at equal radii the blend bulges 2^(1/K)-1 ≈ 3 %. */
export const HEAD_BLEND=24;

const rayEllipsoid=(d:V3,e:{center:V3;radii:V3})=>{
 const q=[0,1,2].map(i=>(HEAD_ORIGIN[i]-e.center[i])/e.radii[i]),dd=[0,1,2].map(i=>d[i]/e.radii[i]);
 const A=dd[0]**2+dd[1]**2+dd[2]**2,B=2*(q[0]*dd[0]+q[1]*dd[1]+q[2]*dd[2]),C=q[0]**2+q[1]**2+q[2]**2-1;
 return (-B+Math.sqrt(B*B-4*A*C))/(2*A);
};
/** Distance from HEAD_ORIGIN to the head surface along unit direction d (smooth max of both ellipsoids). */
export const headRadius=(d:V3)=>{const a=rayEllipsoid(d,SKULL),b=rayEllipsoid(d,JAW);return (a**HEAD_BLEND+b**HEAD_BLEND)**(1/HEAD_BLEND);};

let cached:BufferGeometry|undefined;
/** One continuous mesh with shared normals (seam vertices welded), so no crease or shading break at the jaw line. */
export const realisticHeadGeometry=()=>{
 if(cached)return cached;
 const g=new SphereGeometry(1,64,48);g.deleteAttribute('uv');g.deleteAttribute('normal');
 const p=g.attributes.position;
 for(let i=0;i<p.count;i++){const d:V3=[p.getX(i),p.getY(i),p.getZ(i)],r=headRadius(d);p.setXYZ(i,HEAD_ORIGIN[0]+d[0]*r,HEAD_ORIGIN[1]+d[1]*r,HEAD_ORIGIN[2]+d[2]*r);}
 cached=mergeVertices(g,1e-6);cached.computeVertexNormals();g.dispose();
 return cached;
};

/** Realistic neck: base on the trapezius (inside the shirt), waist, slight flare into the jaw. Radii in body units. */
export const NECK={base:[0,2.04,-.05] as V3,topZ:-.015,ra:.125,waist:.088,rb:.094,waistAt:.62};
const ss=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** Neck radius at height h ∈ [0,L] along its axis; smoothstep ends have zero slope, so the hemispherical caps join tangentially (no rim). */
export const neckRadius=(h:number,L:number)=>NECK.ra-(NECK.ra-NECK.waist)*ss(0,NECK.waistAt*L,h)+(NECK.rb-NECK.waist)*ss(NECK.waistAt*L,L,h);
const neckCache=new Map<string,BufferGeometry>();
/** One lathe surface (caps + sculpted body) along +Y from 0 to L: replaces the cylinder + two end balls, whose rim/equator break drew a ring under the jaw. */
export const realisticNeckGeometry=(L:number)=>{
 const key=L.toFixed(4),hit=neckCache.get(key);if(hit)return hit;
 const pts:Vector2[]=[],cap=10,body=28;
 for(let i=0;i<cap;i++){const a=-Math.PI/2+Math.PI/2*i/cap;pts.push(new Vector2(NECK.ra*Math.cos(a),NECK.ra*Math.sin(a)));}
 for(let i=0;i<=body;i++){const h=L*i/body;pts.push(new Vector2(neckRadius(h,L),h));}
 for(let i=1;i<=cap;i++){const a=Math.PI/2*i/cap;pts.push(new Vector2(NECK.rb*Math.cos(a),L+NECK.rb*Math.sin(a)));}
 const g=new LatheGeometry(pts,32),p=g.attributes.position,n=g.attributes.normal;
 // Lathe leaves pole normals tilted per column (and the last ring unnormalised): poles point along the axis, so coincident vertices share one normal.
 for(let i=0;i<p.count;i++){if(Math.hypot(p.getX(i),p.getZ(i))<1e-9)n.setXYZ(i,0,Math.sign(p.getY(i)-L/2),0);else{const v=new Vector3(n.getX(i),n.getY(i),n.getZ(i)).normalize();n.setXYZ(i,v.x,v.y,v.z);}}
 neckCache.set(key,g);return g;
};
