# Recetas de extensión

Una capacidad que la IA no conoce no existe: cada receta termina **actualizando el catálogo** y **añadiendo un test**.

## A. Nueva prop en un tipo de entidad existente

1. `src/engine/director/schemas/EntitySchema.ts` → añade la prop a `entityProps.<tipo>`, opcional y con rango acotado (`z.number().min().max()`, `z.enum`).
2. El componente (p. ej. `src/engine/objects/Object3D.tsx`) la consume con un valor por defecto que reproduzca el comportamiento anterior. Así los vídeos antiguos siguen renderizando igual.
3. Si debe animarse, comprueba que `KeyframeEngine.sampleTrack` sabe interpolarla: número, Vec3 o color `#rrggbb`. Los booleanos y strings no hex son escalonados.
4. Catálogo: `src/engine/ai/catalog/CapabilityCatalog.ts` y `desktop/engine-capabilities.cjs` (el director recibe `compactCatalog` y `registry`).
5. Test: un smoke en `tools/ai/` que valide un `video.json` mínimo con la prop, o un `desktop/*.test.cjs`.

## B. Nuevo tipo de entidad

1. Esquema en `entityProps` y en la unión de `EntitySchema`.
2. Componente en `src/engine/<dominio>/`. Determinista (ver `threejs-r3f`).
3. Registro: `ENTITY_REGISTRY` en `src/engine/director/registry/EntityRegistry.tsx` con `layer: 'world'` (dentro del `ThreeCanvas`) o `'screen'` (overlay HTML).
4. Bounds para composición: `local()` en `src/engine/director/composition/SceneComposer.ts`. Sin bounds, el autoencuadre y `DeterministicRepair` no lo tratan como sujeto.
5. Si es un sujeto, añádelo a `subjects`/`primary` en `DeterministicRepair.ts` y `SceneComposer.ts`.
6. Radio analítico en `desktop/spatial.cjs → radius` si debe pasar el preflight espacial.
7. Catálogo + test.

## C. Nueva acción del personaje

1. Enum `entityProps.character.action`. Si requiere articulación, añádela a la lista del `superRefine` que exige `cartoon3d`.
2. Implementación en `src/engine/characters/CartoonCharacter3D.tsx` con objetivos de mano y pie de `ArticulatedPose.ts` (`armTarget`) o una tabla de poses por fase. Ver `biomechanics` e `inverse-kinematics`.
3. Bounds: si la acción sale del box del personaje (`[-.46,-.16,-.12]..[.46,1.08,.12]` en `SceneComposer.local`), amplía el box por acción. Si no, el autoencuadre recorta.
4. `desktop/visual-defect-router.cjs → moving()` ya trata a los personajes como actores; no hace falta tocarlo.
5. Catálogo + test (bounds y pose en t = 0, mitad y final).

## D. Nuevo modo de cámara

1. Enum `camera.mode` en `SceneSchema.ts`.
2. `src/engine/director/renderers/ConfiguredCamera.tsx` y/o `src/engine/camera/CinematicCamera.tsx`: posición y lookAt como función pura de `t`.
3. `desktop/spatial.cjs` muestrea la cámara para el preflight. Si el modo no es `position/lookAt/tracks`, el preflight no lo ve. Expón la trayectoria como tracks equivalentes, o amplía `spatial.cjs`.
4. Catálogo + test.

## E. Nuevo entorno

1. `EnvironmentPreset` en `src/engine/environments/EnvironmentTypes.ts` y `ENVIRONMENT_PRESETS`: background, horizon, floor, grid, fog, ambient, key, fill y rim.
2. Enum `environment` en `SceneSchema.ts`.
3. Geometría específica opcional, como `environments/gym/`. Se monta en `CinematicWorld.tsx` y respeta `clean` (`presentation:'clean'`).
4. Comprueba que el fondo no sea negro puro: `frame-evidence` marca `PIXEL_BLACK` con ≥ 98 % de píxeles ≤ 18/255.

## F. Nueva transición

1. `TransitionTypes.ts` + enum en `SceneSchema.ts`.
2. `TransitionEngine.tsx`: progreso con `interpolate(..., clamp)` y suavizado `smoothstep`. **El contenido debe ser legible desde el frame 0** (por eso `fade` mantiene la opacidad ≥ 0,9).
3. Si puede oscurecer el inicio, decide si `desktop/local-visual-repair.cjs` debe convertirla en `cut`.

## G. Nueva operación de reparación u optimización

1. Contrato en `desktop/operation-executor.cjs` (`entityOps`, `guidance`).
2. El ejecutor no escribe en el registro ni en el proyecto; el preflight normal sigue siendo obligatorio.
3. Test en `desktop/operation-executor.test.cjs`.

## Checklist final de cualquier receta

- [ ] Los vídeos antiguos validan y se ven igual (valores por defecto).
- [ ] Catálogo actualizado (la IA lo ve).
- [ ] Bounds y preflight conocen la capacidad.
- [ ] Test nuevo; `node scripts/check-desktop.cjs --local-only` y `npx tsc --noEmit` en verde.
- [ ] Sin lógica por tema ni por ID.
