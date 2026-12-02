# Motor v2: hoja de ruta (objetivo: calidad cercana a Kling, 100 % procedural)

Punto de partida (2026-11-30): personaje 3D realista opcional (`appearance.realism`) con canon de Vitruvio, miembros continuos, clavícula, narrador en off y encuadres por tipo de escena.

Prioridad por impacto visual (reordénala si las capturas dicen otra cosa):
1. **Iluminación cinematográfica:**
   - luz clave, de relleno y contraluz por escena;
   - sombras suaves de contacto y oclusión ambiental;
   - fondo con profundidad (degradado, y suelo con sombra o reflejo).
2. **Materiales:**
   - piel con subsurface falso (shader determinista, fresnel o rim);
   - tela con sheen y pliegues procedurales;
   - pelo con mechones de geometría;
   - ojos con córnea y brillo especular.
3. **Postproceso:**
   - color grading, viñeta suave y bloom contenido;
   - desenfoque de profundidad en planos cerrados;
   - motion blur de cámara, si es determinista.
   - Sin frames oscuros.
4. **Cuerpo:**
   - torso esculpido (lathe o extrusión en vez de elipsoides);
   - manos con dedos articulados y pies con zapatilla modelada;
   - cuello y trapecio;
   - ropa con caída.
5. **Cara y actuación:**
   - expresiones sutiles de cejas, párpados y boca;
   - mirada dirigida;
   - micro-movimientos (respiración, peso, parpadeo);
   - anticipación y seguimiento en las acciones.
6. **Animación:** easing y arcos naturales, pies sin deslizar y transiciones suaves entre acciones.
7. **Cámara:** movimientos con inercia, profundidad de campo y composición (tercios, aire sobre la cabeza).
8. **2D:** personaje 2D con animación profesional (línea limpia, sombreado en 2 tonos, squash and stretch, poses claras) y los mismos planos de cámara.
9. **Órganos:** materiales húmedos o translúcidos, detalle anatómico e integración con la luz de la escena.

## PRIORIDAD DEL USUARIO (2026-12-01, antes que el resto de pendientes)
**Subir escaleras no se lee: parece correr en el sitio con las piernas rectas.**
- Hay que dibujar escalones procedurales bajo los pies (escalera que avanza o desplazamiento de cámara/escalera) para que cada paso apoye en un escalón real.
- Hay que flexionar de verdad cadera y rodilla en el personaje realista: con `REALISTIC_LEG_SCALE`, `climbStep` acaba con las piernas casi rectas.
- Cómo comprobarlo: capturas de la escena 1 de `escaleras-reto-25-7-2`.
- Ya hecho en sesión (commit aparte): órganos reducidos (`GROW`) y subidos al pecho realista (`ORGAN_DY = 0.15` en build.mjs).

## Siguientes pasos propuestos por el ingeniero (2026-12-01, tras cerrar los pendientes 1–8)
- [C] `tools/check.mjs` con smokes en paralelo (`--jobs N`); objetivo < 60 s (hoy 131 s).
- [C] Caché del benchmark de la freidora: el JSON de las piezas como clave cuesta ~5 s; buscar invalidación más barata.
- [C] Captura de QA (38 s / 35 frames): reutilizar el bundle de Remotion entre capturas por huella del código.
- [A] Realista arrodillado (rodilla en el suelo) y `benchSupine` (tronco sobre el banco).
- [A] Material húmedo también en músculos (`RigMuscle3D`) y nervios (`PeripheralNerve3D`).
- [B] Acercamiento al órgano sin cortar la cabeza también en 2D (`HEAD_TOP` del muñeco 2D).
- [A] Autoencuadre de `camera-director` en 16:9 (sólo se comprobó la cámara fija).

### Estado tras las iteraciones 16–18 (2026-12-01)
- Hecho: smokes en paralelo (131 → 29 s), check-desktop 97 → 30 s, realista arrodillado y banco, acercamiento 2D sin cortar la cabeza, músculos y nervios húmedos, caché del bundle de QA.
- Descartado: agrandar el órgano 2D en el acercamiento (tapa la cara; ver BITACORA iteración 18).
- Siguientes:
  - [C] Captura de QA en una sola página o con `renderFrames` (hoy ~1 s/frame por abrir página nueva); comparar frames byte a byte.
  - [C] Clave barata para la caché de esquinas de `mechanism-staging` (hoy JSON de las piezas, ~5 s en el benchmark).
  - [B] Plano 2D de órgano con el órgano a un lado de la cara (o subtítulos más bajos en ese plano) para que se lea grande.
  - [A] Autoencuadre de `camera-director` en 16:9.
  - [A] Revisar `lie` realista con cama dibujada.

### Estado tras la iteración 19 (2026-12-01)
- Hecho: QA en una página (35 → 8 s), acento por escena en el render secuencial, caché/rotaciones de mechanism-staging (20 → 7 s), render c=4 (74 → 44 s), camera-director según el aspecto (16:9), realista tumbado con cama, pelvis esculpida, `organAside` 2D opcional.
- Siguientes:
  - [B] `organAside` por defecto en 2D: hecho el lado/brazo/20 %; falta revisar un render completo y decidir el valor por defecto; `gestureHand`/amplitud para cartoon2d.
  - [C] Medir c=6 frente a c=4 con la máquina libre y el bundle fijado (la pérdida de PSNR era código distinto).
  - [A] Pelvis que siga también `extraLean`/twist; revisar press de banca, `hinge` y `squat` con la pelvis nueva.
  - [A] `RealisticMaterial`: `key={kind}` si se confirma el arrastre.

### Estado tras la iteración 20 (2026-12-01)
- Hecho: suites más rápidas (check-desktop 17→11 s, check.mjs 28→16 s, tsc 14→10 s), caché de staging (freidora 6,7→4,5 s), caché por huella del runner (QA y render), `organAside` por defecto en 2D, pelo bajo la cifra, hook sin pisar la cara, raíz del muslo/pelvis realista, banco musculado, cabeza realista en el modelo espacial (QA 40/40), tráquea bajo la barbilla.
- Siguientes:
  - [A/B] Regla de la banda del hook también en el plano de partida y en escenas sin órgano (`shot()`); botella de `drink` en el modelo espacial.
  - [A] `keepGestures` cuando la cámara lleva pista de `lookAt` (manos que rozan el borde lateral en el plano cerrado).
  - [C] `mechanism-smoke`: stills en paralelo sobre un bundle compartido (sin carrera de rspack).
  - [C] Medir c=6 frente a c=4 con la máquina libre (pendiente).
  - [A] Comparación de renders con tolerancia ±1 nivel en escenas con `GaitGround` (no determinismo de ANGLE, no del código).

### Estado tras la iteración 21 (2026-12-01)
- Hecho: banda del hook en plano de partida y escenas sin órgano (alejar durante el hook y volver), mechanism-smoke con bundle compartido (14 → 3,6 s).
- Siguientes:
  - [A] `keepGestures` cuando la cámara lleva pista de `lookAt`.
  - [A] Vuelta tras el hook con duración proporcional al salto de distancia (hoy 0,6 s fijos).
  - [C] Medir c=6 frente a c=4 con la máquina libre.
  - [A] Comparación de renders con tolerancia ±1 nivel en escenas con `GaitGround`.

### Estado tras la iteración 22 (2026-12-01, noche, G0)
- **G0 hecho (primera pasada):** caminar y correr del muñeco 2D con marcha frontal (`src/engine/animations/frontalGait.ts`): flexión sagital escorzada, pie de apoyo fijo, vuelo al correr, brazos en oposición, sin tijera lateral ni ladeo. Smoke `frontal-gait-smoke`.
- Pendiente de G0: braceo al caminar todavía poco visible de frente; inclinación del tronco al correr no se ve en vista frontal (haría falta vista de 3/4 o perfil del muñeco 2D); recalcular `ARM_2D.walk/run` de `build.mjs` (hoy conservador: brazos más cerca del cuerpo que la tabla).
- Siguiente: G1 (métricas de retención/compartidos en `tools/studio/metrics.mjs`), G2 (hook visual desde el frame 0).

### Estado tras la iteración 23 (2026-12-02, franja del director: sólo revisión)
- Siguientes:
  - [G6] `tools/claude-studio/render.mjs`: `-g 60 -keyint_min 60 -sc_threshold 0` (GOP cerrado de 2 s) y `-r 30` explícito; comprobar con ffprobe que los keyframes caen cada 2 s.
  - [G6/C] Publicación IG en el runner: ante `ProcessingFailedError` en la subida, sondear el contenedor (`status_code`) hasta 15 min y llamar a `resume` si queda FINISHED; registrar el éxito parcial (YouTube publicado, IG pendiente) para que la ficha no quede en `seo`/`scheduled` con `upload_failed` (fallos repetidos del DIRECTOR_LOG del 01-12).
  - [G1] métricas de retención/compartidos a 1/24/72 h; [G2] hook visual desde el frame 0.

### Diseño de G1 (iteración 25, 2026-12-02, franja del director: sólo revisión)
- YouTube: `tools/social/auth.ts` ya pide `yt-analytics.readonly`, así que **no hace falta OAuth nuevo**. Añadir a `tools/social/stats.ts` (o un `analytics.ts` hermano) una consulta a YouTube Analytics `reports.query` con `ids=channel==MINE`, `filters=video==<id>`, `metrics=views,averageViewDuration,averageViewPercentage,shares,likes,subscribersGained` y `dimensions` vacías; la retención (`audienceWatchRatio` por `elapsedVideoTimeRatio`) en una segunda consulta opcional. Ojo: Analytics tiene 24–72 h de retraso, así que en la ventana 1h esos campos vendrán vacíos (guardar `null`, no 0).
- Instagram: `tools/social/instagram/discover.mjs` ya sondea `reach`, `views`, `ig_reels_avg_watch_time`, `reposts`, `total_interactions`… con el token actual; falta llevar a `cli.mjs stats` un `insights?metric=reach,views,saved,shares,ig_reels_avg_watch_time,total_interactions`. Si alguna devuelve `permission`, es `instagram_manage_insights`: **no pedirlo**; registrar `null` y anotarlo para el usuario.
- `tools/studio/metrics.mjs`: ventanas `[1h, 24h, 72h, 7d, 14d]` (añadir `72h` = 72·H), filas con los campos nuevos (`avgViewPct`, `avgViewSec`, `shares`, `saved`, `reach`, `subsGained`), test de `windowOf` con 72 h y de que un campo ausente queda `null`.
- Orden de trabajo fuera de franja: 72h + campos (mecánico, sonnet/Codex) → consulta YT Analytics → insights IG.
