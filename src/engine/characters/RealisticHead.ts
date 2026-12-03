import {LatheGeometry,Matrix3,SphereGeometry,Vector2,Vector3,Euler,Matrix4,Quaternion,type BufferGeometry} from 'three';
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
/** flare*: fillet into the jaw underside (G9 contrapicado) over h ∈ [L+flareFrom, L+flareTo], then a hemispherical cap inside the head. */
export const NECK={base:[0,2.04,-.05] as V3,topZ:-.015,ra:.125,waist:.088,rb:.094,waistAt:.62,flare:.03,flareFrom:-.01,flareTo:.06};
const ss=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** Neck radius at height h ∈ [0,L] along its axis; smoothstep ends have zero slope, so the hemispherical caps join tangentially (no rim). */
export const neckRadius=(h:number,L:number)=>NECK.ra-(NECK.ra-NECK.waist)*ss(0,NECK.waistAt*L,h)+(NECK.rb-NECK.waist)*ss(NECK.waistAt*L,L,h)+NECK.flare*ss(L+NECK.flareFrom,L+NECK.flareTo,h);
const neckCache=new Map<string,BufferGeometry>();
/** One lathe surface (caps + sculpted body) along +Y from 0 to L+flareTo: replaces the cylinder + two end balls, whose rim/equator break drew a ring under the jaw. */
export const realisticNeckGeometry=(L:number)=>{
 const key=L.toFixed(4),hit=neckCache.get(key);if(hit)return hit;
 const pts:Vector2[]=[],cap=12,body=28;
 for(let i=0;i<cap;i++){const a=-Math.PI/2+Math.PI/2*i/cap;pts.push(new Vector2(NECK.ra*Math.cos(a),NECK.ra*Math.sin(a)));}
 const top=L+NECK.flareTo,rt=neckRadius(top,L);
 // Denser rings through the jaw fillet (its curvature is high): ≤ 10° normal turn per ring.
 for(let i=0;i<=body;i++){const h=L*i/body;pts.push(new Vector2(neckRadius(h,L),h));}
 for(let i=1;i<=16;i++){const h=L+NECK.flareTo*i/16;pts.push(new Vector2(neckRadius(h,L),h));}
 for(let i=1;i<=cap;i++){const a=Math.PI/2*i/cap;pts.push(new Vector2(rt*Math.cos(a),top+rt*Math.sin(a)));}
 const g=new LatheGeometry(pts,32),p=g.attributes.position,n=g.attributes.normal;
 // Lathe leaves pole normals tilted per column (and the last ring unnormalised): poles point along the axis, so coincident vertices share one normal.
 for(let i=0;i<p.count;i++){if(Math.hypot(p.getX(i),p.getZ(i))<1e-9)n.setXYZ(i,0,Math.sign(p.getY(i)-top/2),0);else{const v=new Vector3(n.getX(i),n.getY(i),n.getZ(i)).normalize();n.setXYZ(i,v.x,v.y,v.z);}}
 neckCache.set(key,g);return g;
};


/** Skin weight of a neck vertex at height h: 0 on the trapezius, 1 from the jaw up, so the upper neck follows the head (smoothstep, no kink). */
export const neckSkinWeight=(h:number,L:number)=>ss(.35*L,L,h);
/** Linear-blend skin of the neck toward the head: headMotion is the head's rotation about its centre expressed in neck-local space.
 *  Writes into `out` (a per-character clone of `rest`), so the neck/jaw junction stays fixed while the head turns or tilts. */
export const skinNeckGeometry=(rest:BufferGeometry,out:BufferGeometry,L:number,headMotion:Matrix4)=>{
 const p=rest.attributes.position,n=rest.attributes.normal,op=out.attributes.position,on=out.attributes.normal,m3=new Matrix3().setFromMatrix4(headMotion),v=new Vector3(),w=new Vector3(),nv=new Vector3(),nw=new Vector3();
 for(let i=0;i<p.count;i++){const k=neckSkinWeight(p.getY(i),L);v.fromBufferAttribute(p,i);w.copy(v).applyMatrix4(headMotion);v.lerp(w,k);op.setXYZ(i,v.x,v.y,v.z);
  nv.fromBufferAttribute(n,i);nw.copy(nv).applyMatrix3(m3);nv.lerp(nw,k).normalize();on.setXYZ(i,nv.x,nv.y,nv.z);}
 op.needsUpdate=true;on.needsUpdate=true;out.computeBoundingSphere();return out;
};
/** Head rotation about its centre (Euler XYZ, as the head group) expressed in the frame of the neck mesh at base/q. */
export const neckHeadMotion=(base:V3,q:Quaternion,headPos:V3,headRot:V3)=>{
 const N=new Matrix4().compose(new Vector3(...base),q,new Vector3(1,1,1)),c=new Vector3(...headPos);
 const H=new Matrix4().makeTranslation(c.x,c.y,c.z).multiply(new Matrix4().makeRotationFromEuler(new Euler(...headRot))).multiply(new Matrix4().makeTranslation(-c.x,-c.y,-c.z));
 return N.clone().invert().multiply(H).multiply(N);
};
