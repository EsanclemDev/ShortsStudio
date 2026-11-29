# Agente 3 — Locomoción (checkpoint)

Diseño: `src/engine/characters/Locomotion.ts` (puro, determinista). Prop `locomotion` en character (cartoon3d).
Foot locking exacto por construcción: pie en apoyo se mueve a -v en local; raíz (travel) +v o suelo (treadmill) -v.
Pelvis baja lo necesario para que el IK nunca se recorte (sin estirar segmentos).

## Pasos
- [x] 1 Locomotion.ts (ciclo, fases, variantes, timeScale por intervalo, guías, puntos del rig)
- [x] 2 EntitySchema (prop locomotion) + CartoonCharacter3D integración
- [x] 3 posture-intent.cjs (infer gait) + test
- [x] 4 Catálogo (engine-capabilities, CapabilityCatalog, DirectorRules, export-context)
- [x] 5 locomotion-smoke (111 variantes) en check.mjs; tsc limpio; check-desktop 259/259; visual-check local OK (scratchpad loco-vc)

## Notas para el agente de cámara
- Exponer rigPointWorld(point,{position,size,facing},rig) de Locomotion.ts (hip, rodillas, pies, manos, chest, head) a camera-director para planos detalle de pies/brazos.
- En la captura, las cámaras existentes de escenas 2,4,5,6 recortan los pies: con locomotion el autoencuadre debe incluir pies+suelo (y=0).
- travel:"forward" desplaza la raíz a ~2.4 u/s: requiere cámara follow; posture-intent nunca lo infiere (usa inPlace).
- 3b: visual-defect-router.cjs classify: regla gait→motion (insertada tras la regla motion existente)
- Paso 6 (coordinador): alignIntents (ya invocado en video-generator tras harmonizeActors) ahora usa narración de los bloques solapados como respaldo, posture 'stand' no bloquea, corredor que se detiene = locomotion con end 40% (max 1.6 s) y luego bodyTouch; regla 'Obligatorio' en catálogo. Repro 4b05ad1a: scene-1 y scene-3 reciben locomotion (2 y 4 ya la traían). 263/263.
