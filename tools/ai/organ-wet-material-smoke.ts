import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WET_ORGAN,TRANSLUCENCY_GLSL,WET_UNIFORMS_GLSL,injectWetShader,organMaterialProps} from '../../src/engine/anatomy/AnatomyMaterial';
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
// Músculo (emisión = color, vertexColors) y nervio (emisión negra, coat .5): idénticos al material de siempre sin el look; húmedos con él.
const muscle={color:'#ef4444',activity:0,roughness:.42,metalness:.02,alpha:.6,emissiveIntensity:.5,vertexColors:true};
assert.deepEqual(organMaterialProps(muscle,false),{color:'#ef4444',roughness:.42,metalness:.02,emissive:'#ef4444',emissiveIntensity:.5,transparent:true,opacity:.6,depthWrite:false,vertexColors:true});
const nerve={color:'#efcf8f',emissive:'#000000',emissiveIntensity:1,coat:.5,roughness:.5,metalness:.02,alpha:1};
assert.deepEqual(organMaterialProps(nerve,false),{color:'#efcf8f',roughness:.5,metalness:.02,emissive:'#000000',emissiveIntensity:1,transparent:false,opacity:1,depthWrite:true,vertexColors:false});
assert.equal(organMaterialProps(muscle,true).clearcoat,WET_ORGAN.clearcoat);
assert.ok(organMaterialProps(nerve,true).clearcoat!>0&&organMaterialProps(nerve,true).clearcoat!<WET_ORGAN.clearcoat,'vaina más mate que un órgano');
assert.equal(organMaterialProps(nerve,true).emissive,'#000000');
// El componente del nervio pinta sus tejidos con AnatomyMaterial (no un meshStandardMaterial propio) y vaina coat .5.
const nerveSrc=readFileSync(new URL('../../src/engine/anatomy/models/PeripheralNerve3D.tsx',import.meta.url),'utf8');
assert.match(nerveSrc,/<AnatomyMaterial[^>]*coat=\{\.5\}/,'nervio con material húmedo');
assert.doesNotMatch(nerveSrc,/<mesh(Standard|Physical)Material/,'sin material propio que esquive el look húmedo');
// Translucidez falsa (iteración 39): sólo suma luz de las direccionales de la escena, tenue, sin tiempo, y declara todos sus uniforms.
assert.match(TRANSLUCENCY_GLSL,/gl_FragColor\.rgb\s*\+=/);assert.doesNotMatch(TRANSLUCENCY_GLSL,/gl_FragColor\s*=|time|random/i);
assert.match(TRANSLUCENCY_GLSL,/directionalLights\[i\]/);assert.match(TRANSLUCENCY_GLSL,/#if NUM_DIR_LIGHTS > 0[\s\S]*#endif/);
for(const u of TRANSLUCENCY_GLSL.match(/\bu[A-Z]\w+/g)!)assert.ok(WET_UNIFORMS_GLSL.includes(u+';'),'uniform declarado: '+u);
assert.ok(WET_ORGAN.sss.strength>0&&WET_ORGAN.sss.strength<=.2,'translucidez tenue (no aplana el volumen)');
assert.ok(WET_ORGAN.sss.wrap>0&&WET_ORGAN.sss.wrap<1&&WET_ORGAN.sss.power>=1);
// La inyección real: el fragment del material físico de three acaba con dithering_fragment; ahí entran translucidez y borde, y todos los uniforms existen.
const sh={uniforms:{} as Record<string,{value:unknown}>,fragmentShader:'void main(){\n#include <opaque_fragment>\n#include <dithering_fragment>\n}'};
injectWetShader(sh);
assert.ok(sh.fragmentShader.includes(TRANSLUCENCY_GLSL)&&sh.fragmentShader.indexOf(TRANSLUCENCY_GLSL)<sh.fragmentShader.indexOf(RIM_GLSL),'translucidez antes del borde');
assert.ok(sh.fragmentShader.trimEnd().endsWith('#include <dithering_fragment>\n}'),'dithering conservado al final');
for(const u of WET_UNIFORMS_GLSL.match(/\bu[A-Z]\w+/g)!)assert.ok(u in sh.uniforms,'uniform con valor: '+u);
assert.equal((sh.uniforms.uSssStrength as {value:number}).value,WET_ORGAN.sss.strength);
console.log('organ-wet-material-smoke OK');
