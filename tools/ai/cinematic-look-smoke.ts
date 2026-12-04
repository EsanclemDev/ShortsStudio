import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SceneSchema} from '../../src/engine/director/schemas/SceneSchema';
import {CINEMATIC_RIG,VIGNETTE,FLOOR_RENDER_ORDER,GROUND_DECAL_RENDER_ORDER,OVERLAY_RENDER_ORDER} from '../../src/engine/lighting/CinematicLook';
import {LAYER} from '../../src/engine/characters/RenderLayers';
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
// el suelo translúcido se pinta antes que cualquier capa del personaje; el muñeco 2D (renderOrder 0, sin depthWrite) no queda tapado de cintura abajo
assert.ok(FLOOR_RENDER_ORDER<0&&Object.values(LAYER).every(l=>FLOOR_RENDER_ORDER<l),'suelo antes que el personaje');
// sombra de contacto: sobre el suelo y bajo el personaje; rótulos: por delante de todas las capas
assert.ok(FLOOR_RENDER_ORDER<GROUND_DECAL_RENDER_ORDER&&GROUND_DECAL_RENDER_ORDER<0,'sombra entre suelo y personaje');
assert.ok(Object.values(LAYER).every(l=>OVERLAY_RENDER_ORDER>l+1),'rótulos delante del personaje y sus efectos');

for(const [f,c] of [['src/engine/lighting/ContactShadow.tsx','GROUND_DECAL_RENDER_ORDER'],['src/engine/effects/world/AnatomyLabel.tsx','OVERLAY_RENDER_ORDER'],['src/engine/lighting/CinematicLook.tsx','FLOOR_RENDER_ORDER']])assert.match(fs.readFileSync(f,'utf8'),new RegExp('renderOrder=\{'+c+'\}'),f+' usa '+c);
console.log('cinematic-look-smoke OK');
