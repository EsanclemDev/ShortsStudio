# Coste JS fijo por frame del camino director - medida [C]

Fecha 2026-12-03, commit dc01054 (rama motor-v2). Sin cambios de código: la mejora posible es < 1 %, por debajo del umbral del 3 %.

## Qué se midió
Script Node (tsx) en el scratch de la sesión (`b-perf/bench.mts`) que valida las props con `validateVideo` y, para los 1076 frames, ejecuta lo mismo que hace React por frame:
`resolveFrame` → `continuousEntities` → `characterSpan` por personaje (SceneRenderer) → `continuousCamera` → mapeo de `subtitleWords` (89 palabras) → `JSON.stringify(config)` (la `key` de VideoRenderer, contada como si corriera cada frame). 5 repeticiones, media por frame. Props: copias de `escaleras-reto-25-7-2` (3D) y `escaleras-reto-25-7-2-2d` (2D); no se ejecutó build.mjs.

| ms/frame | 3D | 2D |
|---|---|---|
| resolveFrame | 0,009 | 0,007 |
| continuousEntities | 0,006 | 0,002 |
| characterSpan (SceneRenderer) | 0,026-0,029 | 0,020 |
| continuousCamera | 0,002 | 0,002 |
| subtitleWords (map+filter) | 0,004 | 0,003 |
| JSON.stringify(config) | 0,043-0,046 | 0,038 |
| **Total medio** | **0,11** (p99 0,28; máx 0,32 en f808) | **0,07** (p99 0,13) |
| Render real por frame (render-por-escena.md, c=4) | 44,2 | 67,5 |
| Peso del camino JS | **0,25 %** | **0,10 %** |

Huellas SHA-256 de la salida serializada de todos los frames (referencia por si alguien toca este camino): 3D `13fe58995ab4aba5`, 2D `0095b42d48f31230`.

## `key={JSON.stringify(config)}`
`VideoRenderer` no usa `useCurrentFrame()`; en Remotion el frame llega por contexto y sólo re-renderizan los componentes que lo leen (`LoadedVideo` y descendientes), así que la `key` se calcula al montar / al cambiar props, no por frame. Aunque corriera cada frame, cuesta 0,04 ms.

## Conclusión
El coste fijo por frame (~2/3 de 44 ms ≈ 29 ms) **no está** en el resolutor de timeline, la continuidad ni los subtítulos: todo ese camino suma 0,1 ms. Memoizar `subtitleWords` o cachear `characterSpan` en un WeakMap ahorraría < 0,05 ms/frame (< 0,1 %), no medible en un render. No se dejan cambios.
Dónde buscar los ~29 ms: reconciliación React/R3F del árbol completo (personaje con ~30 meshes + manos, materiales PBR), `ThreeCanvas` por frame, overlays DOM y el round-trip de captura de Remotion. Siguiente paso sugerido: perfil de Chrome (`webgl-render-profiling`) sobre unos pocos frames, no más optimización del timeline.
No se repitió el render real antes/después porque no hay "después" (sin cambios de código).
