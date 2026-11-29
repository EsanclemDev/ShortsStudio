---
name: cinematography
description: Cinematografía 3D vertical (1080×1920) para ShortsStudio. Gramática de planos, matemática de encuadre con FOV vertical 40°, autoencuadre (camera-director cameraPlans, SceneComposer.fitCamera), cámaras dinámicas (dolly, orbit, crane, follow, raíles, rack focus), transiciones sin frames oscuros, iluminación motivada y generación procedural de entornos. Úsala al decidir o reparar la cámara, el plano, la transición, el entorno o la luz de una escena.
---

# Cinematografía vertical

## Hechos del motor

- `SceneRenderer`: cámara por defecto `position [0,2.8,8]`, `fov 40` (vertical), `near 0.1`, `far 100`; `lookAt` por defecto `[0,1.7,0]` (`Continuity.cameraAt`).
- Modos (`SceneSchema`): `static, zoomIn, zoomOut, orbit, pan, follow, closeUp, wide, slowZoom, slowOrbit, slowZoomOut`, o bien `position/lookAt/tracks`.
- Autoencuadre: `desktop/camera-director.cjs` (`cameraPlans {sceneId, focus[], angle: front|three-quarter|side|high, shot: wide .68|medium .82|detail .92}`), `construction-framing.cjs` y `SceneComposer.fitCamera`.
- Preflight `desktop/spatial.cjs` (`SPATIAL_*` → el router lo clasifica como `camera`). `Continuity.continuousCamera` mantiene la cámara entre escenas contiguas.
- Transiciones (`TransitionEngine`): `fade` mantiene la opacidad ≥ 0,9; `local-visual-repair.cjs` convierte `fade/wipe` en `cut` cuando hay riesgo visible.

## Reglas de plano

1. Acción corporal: cuerpo completo durante **toda** la animación (bounds en movimiento, no en reposo).
2. Estructura anatómica o micro: el plano es de la estructura, no del presentador.
3. Encadenar tamaños (wide → medium → detail) para progresar; volver a wide para el takeaway.
4. Sujeto en el tercio central-superior; el 16 % inferior es para subtítulos y la franja derecha (~12 %) para la UI de la plataforma.
5. Cámara motivada: el zoom cambia de escala, el orbit muestra volumen y la cámara estática permite leer.
6. Nunca usar la cámara para esconder un defecto.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Matemática de encuadre, distancias, zonas seguras, look room | `references/framing-math.md` |
| Movimientos de cámara dinámicos (actuales y a incorporar) | `references/dynamic-cameras.md` |
| Transiciones y continuidad entre escenas | `references/transitions-continuity.md` |
| Iluminación motivada y generación procedural de entornos | `references/lighting-environments.md` |

Los materiales y la luz a nivel three se cubren en `threejs-r3f/references/materials-lighting.md`.
