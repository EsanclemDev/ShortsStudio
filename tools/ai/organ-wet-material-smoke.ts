import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AdditiveBlending,Color,Mesh,MeshBasicMaterial,MeshStandardMaterial,Scene,ShaderLib,SphereGeometry,type WebGLRenderer} from 'three';
import {WET_ORGAN,TRANSLUCENCY_GLSL,WET_UNIFORMS_GLSL,injectWetShader,organMaterialProps,wetSheenColor} from '../../src/engine/anatomy/AnatomyMaterial';
import {INVERSE_ACES_GLSL,POST_TONE_MAPPED,acesFilmic,injectInverseAces,inverseAces,inverseAcesBlended,keepDisplayReferred} from '../../src/engine/effects/postToneMapping';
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
// Iteración 51: con look cinematic la vena (#3a5aa8) viraba a malva (sheen rosa sobre azul) y los impulsos cian se apagaban (ACES del post sobre toneMapped=false).
// Sheen: tejidos cálidos o neutros, el de siempre; tejidos fríos saturados, sheen en su propio tono (nada de rosa sobre azul).
for(const c of ['#d34a50','#ef4444','#efcf8f','#a23c3c','#c62f35','#fff3dc','#888888'])assert.equal(organMaterialProps({...base,color:c},true).sheenColor,WET_ORGAN.sheenColor,'sheen cálido intacto: '+c);
const veinSheen=new Color(wetSheenColor('#3a5aa8'));
assert.ok(veinSheen.b>veinSheen.r&&veinSheen.b>veinSheen.g,'sheen de la vena azul, no malva: '+veinSheen.getHexString());
assert.equal(organMaterialProps({...base,color:'#3a5aa8'},true).sheenColor,wetSheenColor('#3a5aa8'));
assert.equal(organMaterialProps({...base,color:'#3a5aa8'},false).sheenColor,undefined,'look por defecto sin cambios');
// Materiales toneMapped=false (señales, halos): ACES del post ∘ ACES inverso ≈ color de autor (sin virar ni apagarse).
const lin=(h:string)=>{const c=new Color(h);return [c.r,c.g,c.b] as [number,number,number];};
const hsl=(v:number[])=>new Color(v[0],v[1],v[2]).getHSL({h:0,s:0,l:0});
for(const h of ['#3fa0c0','#ff7a35','#5d6b78','#406080']){const c=lin(h),r=acesFilmic(inverseAces(c));for(let i=0;i<3;i++)assert.ok(Math.abs(r[i]-c[i])<.01,`${h} canal ${i}: ${r[i].toFixed(3)} vs ${c[i].toFixed(3)}`);}
// Cian de la señal (fuera de la gama que ACES alcanza a ese brillo): conserva el tono y recupera saturación y brillo.
const cy=lin('#7fe9ff'),raw=hsl(acesFilmic(cy)),fixd=hsl(acesFilmic(inverseAces(cy)));
assert.ok(Math.abs(fixd.h-hsl(cy).h)<.01,'tono del cian');assert.ok(fixd.s>raw.s+.2,`saturación ${fixd.s.toFixed(2)} vs ${raw.s.toFixed(2)}`);assert.ok(fixd.l>=raw.l,'no se apaga');
assert.ok(inverseAces(cy).every(k=>k<20),'sin valores explosivos (halos aditivos quemados)');
// Fundidos y halos aditivos (alfa a sobre negro): invertir el color premultiplicado llega a a·c; a·inversa(c) viraba el azul cielo a azul real.
for(const h of ['#38bdf8','#ef4444','#f59e0b'])for(const a of [.15,.4]){const c=lin(h),want=c.map(k=>k*a),r=acesFilmic(inverseAcesBlended(c,a).map(k=>k*a) as typeof c);for(let i=0;i<3;i++)assert.ok(Math.abs(r[i]-want[i])<.01,`${h} a=${a} canal ${i}: ${r[i].toFixed(3)} vs ${want[i].toFixed(3)}`);}
{const c=lin('#38bdf8'),old=hsl(acesFilmic(inverseAces(c).map(k=>k*.15) as typeof c)),fix=hsl(acesFilmic(inverseAcesBlended(c,.15).map(k=>k*.15) as typeof c)),want=hsl(c);
assert.ok(Math.abs(old.h-want.h)>.02&&Math.abs(fix.h-want.h)<.01,`tono del fundido: antes ${(old.h*360).toFixed(0)}°, ahora ${(fix.h*360).toFixed(0)}°, autor ${(want.h*360).toFixed(0)}°`);}
assert.deepEqual(inverseAcesBlended(lin('#3fa0c0'),1),inverseAces(lin('#3fa0c0')),'opaco sin cambios');
// Inyección sobre el shader real de three: justo después de tonemapping_fragment.
const basic={fragmentShader:ShaderLib.basic.fragmentShader};injectInverseAces(basic);
assert.ok(basic.fragmentShader.startsWith(INVERSE_ACES_GLSL));assert.match(basic.fragmentShader,/#include <tonemapping_fragment>\ngl_FragColor\.rgb = inverseACESFilmic\( gl_FragColor\.rgb \);\n\s*#include <colorspace_fragment>/);
assert.doesNotMatch(INVERSE_ACES_GLSL,/time|random/i);
const blend={fragmentShader:ShaderLib.sprite.fragmentShader};injectInverseAces(blend,true);assert.match(blend.fragmentShader,/inverseACESFilmic\( gl_FragColor\.rgb \* gl_FragColor\.a \) \/ max\( gl_FragColor\.a, 1e-4 \)/);
// Sólo los toneMapped=false, idempotente, y sólo en renderers con ACES en post (el look por defecto no cambia).
const sc=new Scene(),glow=new MeshBasicMaterial({toneMapped:false}),tissue=new MeshStandardMaterial();sc.add(new Mesh(new SphereGeometry(),glow),new Mesh(new SphereGeometry(),tissue));
keepDisplayReferred(sc);keepDisplayReferred(sc);
assert.match(glow.customProgramCacheKey(),/\|post-aces-inverse$/);assert.doesNotMatch(glow.customProgramCacheKey(),/post-aces-inverse\|post-aces-inverse/);assert.equal(tissue.userData.postAces,undefined);
{const s2=new Scene(),halo=new MeshBasicMaterial({toneMapped:false,transparent:true,blending:AdditiveBlending});s2.add(new Mesh(new SphereGeometry(),halo));keepDisplayReferred(s2);assert.match(halo.customProgramCacheKey(),/\|post-aces-inverse-blended$/);
const sh={fragmentShader:ShaderLib.basic.fragmentShader,uniforms:{},vertexShader:''};const r={} as WebGLRenderer;POST_TONE_MAPPED.add(r);halo.onBeforeCompile(sh as never,r);assert.ok(sh.fragmentShader.includes('* gl_FragColor.a )'),'halo aditivo usa la inversa premultiplicada');}
const post={} as WebGLRenderer,plain={} as WebGLRenderer;POST_TONE_MAPPED.add(post);
const shA={fragmentShader:ShaderLib.basic.fragmentShader,uniforms:{},vertexShader:''},shB={...shA};
glow.onBeforeCompile(shA as never,post);glow.onBeforeCompile(shB as never,plain);
assert.ok(shA.fragmentShader.includes('inverseACESFilmic(')&&!shB.fragmentShader.includes('inverseACESFilmic('));
assert.match(readFileSync(new URL('../../src/engine/director/renderers/ConfiguredCamera.tsx',import.meta.url),'utf8'),/POST_TONE_MAPPED\.add\(gl\)[\s\S]*keepDisplayReferred\(scene\)/,'LensPost conectado');
console.log('organ-wet-material-smoke OK');
