import assert from 'node:assert/strict';
import {SURFACE,RIM_GLSL,surfaceKind} from '../../src/engine/characters/RealisticMaterial';
const skin=['#eab18b','#e0a985'],eyes=['#f4efe8','#5b4030','#12161c'];
assert.equal(surfaceKind('#eab18b',skin,eyes),'skin');
assert.equal(surfaceKind('#5b4030',skin,eyes),'eye');
assert.equal(surfaceKind('#DC2626',skin,eyes),'cloth');
assert.equal(surfaceKind('#ffffff',skin,eyes),'glint');
// piel: borde cálido (subsurface falso) más visible que en la tela; la tela brilla por sheen
assert.ok(SURFACE.skin.rim.strength>SURFACE.cloth.rim.strength&&SURFACE.skin.rim.strength<=.4,'rim de piel suave, sin quemar');
assert.ok(SURFACE.cloth.sheen>=SURFACE.skin.sheen&&SURFACE.cloth.roughness>SURFACE.skin.roughness);
assert.ok(SURFACE.eye.clearcoat===1&&SURFACE.eye.roughness<.3,'córnea brillante');
// el shader sólo suma luz (no oscurece: evita PIXEL_DARK_START) y conserva el include sustituido
assert.match(RIM_GLSL,/gl_FragColor\.rgb\+=/);assert.match(RIM_GLSL,/#include <dithering_fragment>$/);
assert.doesNotMatch(RIM_GLSL,/time|random/i,'determinista');
console.log('realistic-material-smoke OK');
