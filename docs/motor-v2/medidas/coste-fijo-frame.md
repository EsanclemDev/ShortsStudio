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

## Dónde está el coste fijo: desglose por frame del render real (medida [C], 2026-12-03)

Método: un `npx remotion bundle` en el scratch de la sesión (`d-prof/`), y `npx remotion render <bundle> ConfigurableVideo --props=<copia> --frames=223-354 --log=verbose` (scene-2, 132 frames; 3D = copia de `escaleras-reto-25-7-2`, 2D = copia de `tex/after.json`). Remotion imprime con `--log=verbose` la media de `capture` (`Page.captureScreenshot`, de `renderer/dist/screenshot-task.js`) y cada `delayRender` del frame ("Setting the current frame", "Waiting for R3F to render frame", "Extracting audio"). ms/frame = (pared − 4,8 s de arranque [5,2 s en 2D], de render-por-escena.md) / 132. `--log=verbose` no altera el tiempo (10,9 s verbose vs 10,8-11,0 s sin él). 2 repeticiones salvo indicación.

### Desglose por componente (concurrency 1, sin contención; ms por frame)
| Componente | 3D completo | 3D sin entidades (escenario vacío) | 2D |
|---|---|---|---|
| Fijar frame (seek, React) | 5,4 | 4,8 | 5,4 |
| Render R3F (reconciliación + three `render()`, emisión GL) | 15,9 | 6,9 | 10,2 |
| Audio `@remotion/media` (3 pistas, en paralelo) | 2,7 | 2,5 | 2,6 |
| **capture** (`Page.captureScreenshot`: composición + lectura GPU + JPEG) | **80-94** | **82-83** | **84** |
| piping a FFmpeg | 2 | 2 | 2 |
| Pared por frame | 105-120 | 104-106 | 109 |

Con `--scale=0.5` (¼ de píxeles) la captura sólo baja a 64-69 ms: ≈ 59 ms de la captura son **fijos e independientes de la escena y de la resolución**; ≈ 28 ms escalan con píxeles. Vaciar la escena (sin personaje, órganos ni callout) no cambia el tiempo total ni a c=1 ni a c=4 (45,8 vs 45,8 ms/frame). **El coste fijo es el round-trip de captura de Chrome** (`captureBeyondViewport: true`, `fromSurface: true`, JPEG + base64 por CDP), no React, three.js ni la escena.

### Opciones probadas (3D, concurrency 4 salvo indicación; ms/frame de pared)
| Opción | rep1 / rep2 | vs base |
|---|---|---|
| Base (`--gl=angle`, JPEG) | 45,8 / 46,4 | — |
| `--image-format=png` | 72,3 / 69,2 | +54 % (capture 94 → 142 ms) |
| `--scale=0.5` | 33,6 / 32,4 | −28 % (cambia la imagen) |
| `--gl=vulkan` | 51,7 (1 rep) | +12 % |
| `--gl=angle-egl` | 711 (1 rep) | ×15 |
| `--gl=swangle` | 2295 (1 rep) | ×50 (software) |
| `DISABLE_FROM_SURFACE=1` | falla en Windows ("Failed to print window") | — |
| `--jpeg-quality=60`, `--muted`, sin `--gl` | sin efecto (render-por-escena.md) | ≈ 0 |
| Escenario vacío (sin entidades) | 45,4 / 46,2 | 0 % |
| concurrency 2 | 64,8 (1 rep) | +41 % |
| 2 procesos × c3 en paralelo (frames partidos) | 40,8 / 41,3 | −11 % |
| 2 procesos × c2 | 43,9 / 43,8 | −5 % |
| 3 procesos × c2 | 44,1 / 43,1 | −5 % |

2D (concurrency 4): base 73,1 / 74,4; `--scale=0.5` 54,5 / 58,7; c=3 77,5; c=2 87,1; c=1 108,9 (1 rep cada una). A c=1 el 2D cuesta lo mismo que el 3D (109 vs 105-120), pero **escala peor con la concurrencia**: a c=4 la captura media sube a 222-232 ms (3D: 93-94), porque cada pestaña sube una CanvasTexture de 5,3 Mpx por frame al mismo proceso GPU de Chrome (Character3D.tsx:132-133, 190-255).

Shared-memory capture de Remotion 4.0.546 (evita JPEG+base64) no se activa: el FFmpeg incluido en Windows no expone el dispositivo `remotionshm` (`prespawn-ffmpeg.js`), así que la ruta usada es `image2pipe` mjpeg. No probado en Linux/WSL.

### Conclusión y recomendación
- **No hay flag de CLI que ahorre ≥ 15 % sin cambiar la imagen.** Los únicos ahorros ≥ 15 % cambian píxeles (`--scale=0.5`, −28 %); el resto es igual o peor. No se hizo SSIM porque ningún candidato idéntico en imagen llegó al umbral.
- 3D: el coste fijo es la captura de Chrome y está saturado a c=4 (un único proceso GPU para todas las pestañas). Lo único medido que ayuda sin tocar la imagen es partir el rango en **2 procesos Remotion × concurrency 3** y concatenar (−11 % en el tramo de frames; menos sobre el vídeo completo por el arranque doble). Por debajo del 15 %: no lo recomiendo para `tools/claude-studio/render.mjs` (riesgo: concatenación de audio/vídeo en el corte, el doble de RAM).
- 2D (palanca ≥ 15 %): **reducir la textura del personaje 2D** (Character3D.tsx:132-133, rama `clean` 2016×2640 → la resolución de la rama no-clean, 1008×1320). Si con ello el 2D escala como el 3D a c=4, bajaría de ~74 a ~46 ms/frame (≈ −35 % del render 2D; estimación por la igualdad a c=1, no medida tras el cambio). Riesgo: nitidez del personaje en primeros planos; verificar con `node tools/ai/visual-check.mjs` y SSIM contra el render actual antes de adoptarlo. Alternativa de menor riesgo: no repintar la textura en frames en los que la pose SVG no cambia.
- `render.mjs` ya usa `--concurrency=4`; c=6 da −8 % (render-por-escena.md). No se cambió código.

Datos crudos: `d-prof/results.txt`, `d-prof/log-*.txt` en el scratch de la sesión.
