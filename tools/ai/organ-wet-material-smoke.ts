import assert from 'node:assert/strict';
import {WET_ORGAN,organMaterialProps} from '../../src/engine/anatomy/AnatomyMaterial';
import {RIM_GLSL} from '../../src/engine/characters/RealisticMaterial';
const base={color:'#d34a50',activity:.5,roughness:.55,metalness:.02,alpha:1};
// Aspecto por defecto (cartoon / app de escritorio): exactamente el material estándar de siempre.
assert.deepEqual(organMaterialProps(base,false),{color:'#d34a50',roughness:.55,metalness:.02,emissive:'#d34a50',emissiveIntensity:.03+.5*.25,transparent:false,opacity:1,depthWrite:true,vertexColors:false});
assert.equal(organMaterialProps({...base,alpha:.4},false).transparent,true);
assert.equal(organMaterialProps({...base,alpha:.4},false).depthWrite,false);
assert.equal(organMaterialProps({...base,emissiveIntensity:.1},false).emissiveIntensity,.1);
// Look cinematográfico: película húmeda (clearcoat alto y pulido) + sheen tenue + fresnel cálido.
const wet=organMaterialProps(base,true);
assert.ok(wet.clearcoat!>=.8&&wet.clearcoatRoughness!<=.2,'película húmeda');
assert.ok(wet.sheen!>0&&wet.sheen!<=.4,'sheen tenue');
assert.ok(WET_ORGAN.rim.strength>0&&WET_ORGAN.rim.strength<=.3,'borde cálido sin quemar');
// Conserva color, emisión y transparencia del estándar; sin transmission (pase extra y oscurecimiento con ANGLE).
for(const k of ['color','roughness','emissive','emissiveIntensity','opacity','transparent','depthWrite'] as const)assert.equal(wet[k],organMaterialProps(base,false)[k],k);
assert.equal((wet as Record<string,unknown>).transmission,undefined);
// El shader sólo suma luz y no depende del tiempo: determinista.
assert.match(RIM_GLSL,/gl_FragColor\.rgb\+=/);assert.doesNotMatch(RIM_GLSL,/time|random/i);
assert.deepEqual(organMaterialProps(base,true),wet,'mismas entradas, mismas salidas');
console.log('organ-wet-material-smoke OK');
