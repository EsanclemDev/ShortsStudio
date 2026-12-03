import {SphereGeometry,type BufferGeometry} from 'three';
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
