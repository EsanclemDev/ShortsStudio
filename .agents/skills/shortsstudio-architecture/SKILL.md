---
name: shortsstudio-architecture
description: Flujo de datos y puntos de extensión del motor ShortsStudio (video.json → schemas Zod → EntityRegistry → SceneRenderer, y el pipeline desktop que lo genera). Úsala antes de añadir o cambiar una capacidad del motor (tipo de entidad, prop, acción, modo de cámara, entorno, transición, operación de reparación) o cuando necesites saber qué archivos tocar y en qué orden para que la IA pueda usar la capacidad.
---

# Arquitectura de ShortsStudio

`CLAUDE.md` tiene el mapa de módulos y las reglas obligatorias. Esta skill explica **cómo fluye un vídeo** y **cómo extender el motor sin romper el contrato**.

## Flujo de un vídeo

```
tema → research.cjs (Europe PMC) → script-ai.ts (guion + claims)
     → audio.cjs (ElevenLabs) + transcribe (Whisper) → captions.json, lipsync.json
     → director.prepare → director-input.json {narration, blocks, captions}
     → director.generate (IA, rol composition) → video.json  ──┐
     → DeterministicRepair / spatial-repair / local-visual-repair│ reparaciones deterministas
     → editorial (rol editorial) → editorial-report.json        │
     → optimize / optimizeVisual (rol optimizer) → parche → ─────┘ (sólo si es comparable y mejora)
     → visual-check.mjs (frames) → visual-quality (rol visual) → visual-quality.json
     → gate() → render.cjs (remotion CLI) → render-audit → video.mp4
```

En Remotion: `src/index.ts` → `Root.tsx` → composición `ConfigurableVideo` → `VideoRenderer` → `validateVideo` → `TimelineEngine.resolveFrame` → `SceneRenderer` (un `ThreeCanvas` por escena, FOV vertical 40°, cámara por defecto `[0,2.8,8]` mirando a `[0,1.7,0]`) → `EntityRenderer` → `ENTITY_REGISTRY[type].render(props)` con props resueltas por `PropertyResolver` en cada frame.

## Cuatro invariantes que no se rompen

1. **Contrato cerrado**: todos los esquemas son `z.strictObject`. Una prop desconocida invalida la entidad entera.
2. **Tiempo**: escenas en segundos absolutos; `entity.start/end` y keyframes relativos a la escena; animaciones de componente con tiempo local `0..duration`.
3. **Determinismo**: el valor de cualquier píxel es función pura de `(props, frame)`.
4. **Un track sólo anima una prop que ya existe** en `props` (`PropertyResolver` lanza `Missing property x`). Declara siempre el valor inicial en `props`.

## Qué referencia cargar

| Tarea | Referencia |
|---|---|
| Añadir o cambiar una capacidad (entidad, prop, acción, cámara, entorno, transición) | `references/extension-recipes.md` |
| Entender o escribir `video.json`, parches, `director-input.json` o el formato de producción | `references/data-contracts.md` |
| Saber qué capa del pipeline debe resolver un problema | `references/layer-responsibilities.md` |

## Skills relacionadas

Geometría → `procedural-geometry`. R3F y materiales → `threejs-r3f`. Animación → `procedural-animation`. Pipeline autónomo → `autonomous-generation`. Validación → `regression-testing`.

Para APIs de Remotion usa el plugin (`remotion-best-practices`, `remotion-docs`) o Context7 (`/websites/remotion_dev`). Versión fijada: 4.0.546.
