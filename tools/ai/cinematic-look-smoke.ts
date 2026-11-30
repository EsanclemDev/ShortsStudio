import assert from 'node:assert/strict';
import {SceneSchema} from '../../src/engine/director/schemas/SceneSchema';
import {CINEMATIC_RIG,VIGNETTE} from '../../src/engine/lighting/CinematicLook';
const base={id:'s',start:0,end:2,environment:'studio',entities:[]};
assert.ok(SceneSchema.safeParse(base).success,'look es opcional: el aspecto por defecto no cambia');
assert.ok(SceneSchema.safeParse({...base,look:'cinematic'}).success);
assert.ok(!SceneSchema.safeParse({...base,look:'neon'}).success,'valores desconocidos se rechazan');
// tres puntos: clave delante, contraluces detrás, relleno más débil que la clave
assert.ok(CINEMATIC_RIG.key.position[2]>0&&CINEMATIC_RIG.rims.every(r=>r.position[2]<0));
assert.ok(CINEMATIC_RIG.fill.intensity<CINEMATIC_RIG.key.intensity/2);
assert.ok(CINEMATIC_RIG.key.position[0]*CINEMATIC_RIG.fill.position[0]<0,'clave y relleno en lados opuestos');
// la viñeta deja el centro sin oscurecer (evita PIXEL_DARK_START)
assert.match(VIGNETTE,/rgba\(0,0,0,0\) 5\d%/);
console.log('cinematic-look-smoke OK');
