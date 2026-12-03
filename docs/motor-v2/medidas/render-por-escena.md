# Render por escena (escaleras, 1076 frames, 30 fps) - medida [C]

Fecha 2026-12-03, commit 02ea956 (rama motor-v2). Sólo lectura de src/; props copiados a scratch (no se tocó out/).
Método: `npx remotion bundle` una vez y, por escena, `npx remotion render <bundle> ConfigurableVideo o.mp4 --props=<copia> --frames=a-b --concurrency=4 --gl=angle`, 2 repeticiones. ms/frame = (tiempo de pared - base) / frames. Base = render de 1 frame (arranque de Chrome, carga de composición, mux): 4,8 s (3D) y 5,2 s (2D).

Nota de fiabilidad: una primera pasada hecha con la máquina cargada dio dispersión enorme (84-271 ms/frame en la misma escena) y se descartó. La pasada limpia da dispersión <= 3 ms/frame entre repeticiones (salvo scene-5 2D, 6 ms).

## Tabla (props 3D: escaleras-reto-25-7-2, cartoon3d realista; 2D: escaleras-reto-25-7-2-2d, cartoon2d)

| Escena | Frames | 3D ms/frame (rep1/rep2, media) | 2D ms/frame (media) | Entidades |
|---|---|---|---|---|
| scene-1 | 223 | 38,0 / 36,8 = 37,4 | 58,2 | character (climb) |
| scene-2 | 132 | 46,8 / 50,3 = 48,6 | 75,2 | character (walk) + figureCallout + anatomy lungs |
| scene-3 | 160 | 45,2 / 47,7 = 46,5 | 61,6 | character (exhausted) + anatomy heart + anatomy diaphragm |
| scene-4 | 165 | 43,5 / 47,7 = 45,6 | 72,5 | character (explain) + figureCallout + anatomy |
| scene-5 | 119 | 46,0 / 48,0 = 47,0 | 74,2 | character (point) + figureCallout + anatomy |
| scene-6 | 153 | 43,6 / 44,5 = 44,1 | 69,1 | character (explain) |
| scene-7 | 124 | 44,2 / 45,2 = 44,7 | 68,4 | character (point) |
| Total ponderado | 1076 | 44,2 (47,6 s + base 4,8 = 52,4 s a c=4) | 67,5 (72,6 s + 5,2 = 77,8 s) | |

Render completo medido de la props 3D (voz/música incluidas, una sola ejecución cada una): concurrency 2 = 68,3 s; 4 = 45,7 s; 6 = 41,9 s.

## Efectos activos (comunes a todas las escenas; leídos en código y props)
- `look: cinematic`, `presentation: clean`, `environment: studio` en las 7 escenas (SceneRenderer.tsx:20-21). Un `ThreeCanvas` por frame, un solo escenario (no se montan escenas vecinas).
- Luces (CinematicLook.tsx:18-28): 1 ambient + 1 hemisphere + 4 directional (key, fill, 2 rim) = 6 luces. Ninguna con `castShadow`: no hay sombras ni shadow map en este look (el `CinematicLighting` con shadow-map 2048 sólo se usa si look != cinematic, SceneRenderer.tsx:21). Sin EffectComposer, DOF ni bloom en el pipeline director (grep: no aparece en src/engine/director ni en el look).
- Suelo ciclorama: 1 círculo de 64 segmentos con ShaderMaterial transparente (CinematicLook.tsx:46-50). Viñeta: un `AbsoluteFill` con radial-gradient CSS sobre el canvas (SceneRenderer.tsx:24).
- Órganos: `meshPhysicalMaterial` con clearcoat + sheen + `onBeforeCompile` (AnatomyMaterial.tsx:9-19, 107), esferas de 40x32 segmentos (Lungs3D.tsx:41, Heart3D.tsx:42). Sin partículas.
- Personaje 3D realista: `RealisticMaterial` (PBR) en cada parte, esferas 28x20 (CartoonCharacter3D.tsx:384-385), 30 `<mesh>` literales más manos con dedos. Personaje 2D: billboard con SVG -> Image -> canvas -> CanvasTexture por frame (Character3D.tsx:190-255).
- Overlays DOM por escena: subtítulos, hookText, figureCallout, chips de serie.

## Escena más cara
- 3D: scene-2 (48,6 ms/frame), por poco; todas las escenas con otras entidades que el personaje solo rondan 44-49. scene-1 es la más barata (37,4) aunque es la más larga. La diferencia entre la más cara y la media es del ~10%: **el coste es casi plano por frame, no hay una escena "culpable"**.
- 2D: scene-2 (75,2), scene-5 (74,2), scene-4 (72,5).
- Ablación en scene-2 (3D, máquina limpia, 2 reps, 132 frames, tiempo total de pared): completa 11,0/10,9 s; sin anatomy 10,9/10,7; sin callout 11,0/10,8; sólo personaje 10,7/10,8. Es decir, pulmones/corazón/callout cuestan < 0,5 ms/frame (< 2%). En scene-6 cambiar la acción explain -> climb o walk: 11,3 / 11,3 / 11,4-11,6 s, sin cambio. El coste NO está en órganos ni en la acción corporal.
- Por qué scene-1 es más barata (37 vs ~45) queda sin explicar: no depende de la acción (ablación) ni de órganos. Posibles: calentamiento amortizado en 223 frames, o subtítulos/hook distintos en el tramo 0-7 s. No medido.

## Dónde se va el tiempo (knobs medidos sobre scene-2, 132 frames, 3D, 2 reps; base 4,8 s ya incluida)
| Variante | Tiempo pared |
|---|---|
| concurrency 2 | 13,6 / 13,3 s |
| concurrency 4 | 11,0 / 10,9 s |
| concurrency 6 | 10,7 / 10,8 s |
| concurrency 8 | 12,8 / 12,9 s (peor: contención) |
| `--scale=0.5` (cuarto de píxeles) | 8,7 / 9,0 s |
| `--jpeg-quality=60` | 11,0 / 10,9 s (sin efecto) |
| `--muted` | 10,7 / 10,6 s (casi sin efecto) |
| sin `--gl=angle` | 10,9 / 10,9 s (igual) |

Con `--scale=0.5` la parte de frames baja de ~6,2 s a ~4,0 s: aproximadamente un tercio del coste por frame depende de los píxeles (captura + raster WebGL); los otros dos tercios son coste fijo por frame (React/three/escena, DOM, round-trip al navegador).

## Hipótesis baratas
1. **Concurrency de producción 2 -> 4 (o 6)**. desktop/render.cjs:2 lanza la CLI con `--concurrency=2` (según CLAUDE.md; línea minificada). Medido en el render completo: 68,3 s (c2) -> 45,7 s (c4) = -33%; c6 = 41,9 s (-39%). c8 empeora. Ganancia estimada: ~20 s de un render de ~63 s. No lo toqué (la concurrencia de producción está vetada); queda como decisión del propietario. Riesgo: memoria/GPU con otros procesos (el desktop ya compite con otras cosas); c4 es el punto razonable. Nota: el "52 s de Remotion" reportado no reproduce mi c2 (68 s), así que la máquina o la carga difieren; la proporción c2/c4 es lo robusto.
2. **Textura del personaje 2D demasiado grande**. Character3D.tsx:132-133: con `clean` la textura es 2016x2640 (5,3 Mpx) y se repinta cada frame (drawImage + CanvasTexture + `advance()`, líneas 190-255) tras serializar el SVG con `renderToStaticMarkup` (línea 155). El 2D cuesta +23 ms/frame sobre el 3D (+53%, 77,8 s vs 52,4 s por vídeo). Bajar a 1008x1320 (la rama no-clean ya existe) reduce 4x los píxeles de decodificación y subida. Ganancia estimada (no medida, hay que verificarla): 8-15 ms/frame en 2D = 10-16 s por vídeo 2D; riesgo: menos nitidez, comprobar con visual-check. Sólo afecta a 2D.
3. **Coste fijo por frame, no por píxel**: ~2/3 de los ms/frame no baja al reducir resolución. Candidato barato de comprobar: `<Sequence>` y `continuousEntities`/`resolveFrame` se recalculan y `VideoRenderer` usa `key={JSON.stringify(config)}` (VideoRenderer.tsx:38) que serializa todo el config en cada render de frame; con props de ~35 s esto es pequeño pero medible. Más probable que domine el round-trip Chrome por frame que no se arregla en el motor. Ganancia estimada: < 5%, y no está medido; se lista para descartarlo con un profile (webgl-render-profiling, `--log=verbose` con `chromiumOptions`) antes de tocar nada.

Conclusión: la palanca grande y segura es la concurrencia (-33% medido). La anatomía y los efectos del look cinematic no son un problema de rendimiento en este vídeo (ablación < 2%). Para 2D, la textura clean 2016x2640 es el sospechoso principal.

## Cómo verificar
- Concurrencia: `npx remotion render src/index.ts ConfigurableVideo o.mp4 --props=<copia> --concurrency=N --gl=angle`, 3 repeticiones por N, máquina en reposo.
- Textura 2D: mismo comando con props 2D antes/después de cambiar 132-133; comparar ms/frame por escena (script de medida en el scratch de la sesión: bench.mjs) y revisar contact sheet con `node tools/ai/visual-check.mjs`.
- Datos crudos: scratchpad de la sesión (bench.json, bench-run1-noisy.json descartado, abl.log).
