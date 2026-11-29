---
name: threejs-r3f
description: Patrones Three.js 0.178 + React Three Fiber 9 + @remotion/three 4.0.546 para render determinista de ShortsStudio. Úsala al escribir o revisar cualquier componente 3D en src/engine (geometrías memoizadas, InstancedMesh, materiales, iluminación, sombras, postprocesado, planos de recorte) o al depurar frames distintos entre capturas, WebGL lento o errores del canvas.
---

# Three.js + R3F dentro de Remotion

Versiones fijadas: `three 0.178`, `@react-three/fiber 9.2`, `@react-three/postprocessing 3`, `postprocessing 6.37`, `@remotion/three 4.0.546`. **No hay `@react-three/drei`**: no la importes ni la añadas sin decisión explícita, y nada de loaders de modelos ni texturas externas.

## Reglas de render (confirmadas en la documentación de Remotion)

1. `ThreeCanvas` (no `Canvas`) con `width` y `height` explícitos. Ya lo hace `SceneRenderer.tsx`.
2. Toda animación sale de `useCurrentFrame()` / `useVideoConfig()`. **Prohibido** `useFrame()` de R3F: en render, `frameloop` es `'never'` y el frame se avanza con `advance()`.
3. `<Sequence>` dentro de `ThreeCanvas` necesita `layout="none"`.
4. Aleatoriedad sólo con semilla: `createRandom(seed)` (`src/engine/particles/ParticleRandom.ts`, LCG) o `random(seed)` de `remotion`. Nunca `Math.random`, `Date.now` ni `performance.now`.
5. Si mutas un objeto three (matrices de `InstancedMesh`, uniforms) en `useLayoutEffect`, llama después a `invalidate()` de `useThree` (patrón de `ParticleSystem.tsx`). Si la textura se actualiza de forma asíncrona, usa `advance()`.
6. Renderer OpenGL `angle` (`remotion.config.ts`). En las APIs Node hay que pasarlo en `chromiumOptions: {gl:'angle'}`.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Patrones de componente (memo, dispose, instancing, uniforms por frame, shaders) | `references/r3f-remotion-patterns.md` |
| Materiales, iluminación, sombras, color, postprocesado | `references/materials-lighting.md` |
| Vistas seccionadas con planos de recorte | `references/clipping-sections.md` |
| Rendimiento y diagnóstico de WebGL | `references/performance-debug.md` |

Para cualquier API de three, R3F o Remotion que no esté aquí: Context7 (`/mrdoob/three.js`, `/websites/remotion_dev`) o el skill `remotion-docs`.

## Suplemento (2026-11-28)

| Necesidad | Archivo |
|---|---|
| Sombras: tipos, frustum, bias, artefactos y sombra de contacto falsa | `references/shadows-supplement.md` |
| Shaders y materiales personalizados | skill `shaders-materials` |
| Perfilado del render offline | skill `webgl-render-profiling` |
