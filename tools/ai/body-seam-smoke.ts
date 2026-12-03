import assert from 'node:assert/strict';
import {CylinderGeometry,SphereGeometry} from 'three';
import {BALL_SEGMENTS,HEAD_DETAIL_SEGMENTS,TAPER_SEGMENTS} from '../../src/engine/characters/CartoonCharacter3D';
// Costuras del personaje realista sin dientes de sierra (G9 primer plano): el borde del cilindro de cada taper coincide con el ecuador de su esfera de remate,
// y el pelo/cejas usan la densidad de la cabeza para que la línea de pelo no se vea facetada.
const rb=.092,ra=.125,h=.3;
const cyl=new CylinderGeometry(rb,ra,h,TAPER_SEGMENTS,1,true).attributes.position,sph=new SphereGeometry(1,BALL_SEGMENTS[0],BALL_SEGMENTS[1]).attributes.position;
const equator:number[][]=[];for(let i=0;i<sph.count;i++)if(Math.abs(sph.getY(i))<1e-6)equator.push([sph.getX(i)*rb,sph.getZ(i)*rb]);
assert.ok(equator.length>0,'la esfera de remate tiene anillo ecuatorial');
let rim=0;for(let i=0;i<cyl.count;i++){if(Math.abs(cyl.getY(i)-h/2)>1e-6)continue;rim++;const x=cyl.getX(i),z=cyl.getZ(i);
 const d=Math.min(...equator.map(([ex,ez])=>Math.hypot(ex-x,ez-z)));assert.ok(d<1e-5,`vértice del borde del taper fuera del ecuador de la esfera (${d.toFixed(5)})`);}
assert.ok(rim>=TAPER_SEGMENTS,"borde del taper comprobado");
// Flecha de faceta de un elipsoide de radio .55 (casquete de pelo): debe quedar por debajo de 1,5 milésimas para que el cruce con la cabeza sea liso.
const sag=(seg:number)=>.55*(1-Math.cos(Math.PI/seg));
assert.ok(sag(HEAD_DETAIL_SEGMENTS[0])<.0015&&sag(HEAD_DETAIL_SEGMENTS[1]*2)<.0015,'pelo realista con densidad de cabeza');
console.log('body-seam-smoke OK');
