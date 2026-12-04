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

### Diseño de G2, G3, G4 y G7 en `compose()` (iteración 26, 2026-12-02 11:10, franja del director: sólo revisión)
Lectura de `tools/claude-studio/build.mjs → compose()` (líneas 259–388). Todo como reglas generales, cada una con su test en `desktop/*.test.cjs` sobre un guion sintético (sin voz: `words` de ejemplo).
- **G2 (hook desde el frame 0)**. Hoy: en la escena 1 el órgano entra en `min(0.3, d/4)` s y la cámara `shot()` parte de un plano quieto. Cambios: (a) si `i === 0` y hay órgano, `start: 0` (el órgano ya está en el frame 0) y el plano de partida es el cerrado del órgano, no el general; (b) si la escena 1 no tiene órgano, acción con movimiento desde el frame 0 (nunca `idle` en el primer keyframe) y cámara con desplazamiento desde el primer frame; (c) aviso en `compose()` (y regla en GUIONES.md) si la pregunta del hook acaba después de 1,5 s (`times[0].end > 1.5`). Test: escena 1 con órgano → `organ.start === 0`; sin órgano → primer keyframe de acción ≠ `idle`.
- **G3 (20–30 s y bucle)**. GUIONES.md dice hoy «25–40 s, 70–110 palabras» (línea 44): pasar a 20–30 s y 55–80 palabras **fuera de franja** (el director la lee para publicar). En `compose()`: la última escena termina con la pose de cámara del primer keyframe de la escena 1 (mismo `position/lookAt`, el último ~0,6 s en `easeInOut`) y la misma acción, de modo que el corte al reinicio no salte. Test: último keyframe de cámara de la última escena == primer keyframe de la escena 1 (antes de `LIFT/FLAT_DY`, que son comunes).
- **G4 (cierre para compartir)**. Última escena: `point` hacia cámara (`facing: 0`, en 2D `act2d` lo convierte en `talk`: hay que permitir `point` en 2D sólo aquí o añadir un gesto 2D de señalar a cámara) + entidad `text` (ya existe en el registro, capa screen) «Envíaselo a quien…» en `L.figure`, sin promesas (memoria `cta-no-promises`). Opt-out `script.cta === false`. Ojo con `keepGestures`: ya aleja la cámara para no cortar la mano. Test: última escena con entidad `text` y acción `point`.
- **G7 (momento wow a mitad)**. Escena `round(n/2)`: si tiene órgano, `organPush` con plano más cerrado (`topFrac` menor y escala ×1,3 del órgano) y `figureCallout` con el dato del beat; si no tiene, se elige la escena con órgano más cercana a la mitad. No hay modelo interior de órganos (no existe `cutaway` en `src/engine/anatomy`): primer paso, acercamiento extremo; segundo paso (A), corte/vista interior procedural del órgano.
- Orden fuera de franja: G6 en código (GOP 2 s) → G1 (72 h + campos) → G2 → G4 → G3 → G7. Subagentes: G6 y G1 mecánicos (sonnet); G2/G4 juntos (opus, mismo `compose()`, no en paralelo con G3/G7).

### Estado tras la iteración 27 (2026-12-02 12:50)
- Hecho: G6 en código (GOP 2 s y resume/retry de Instagram en el reintento), G1 (72 h y retención/compartidos; IG depende de `instagram_manage_insights`, sin pedir), G2, G3, G4, G7 en `compose()`, G0 braceo e inclinación al correr, `keepGestures` con pista de `lookAt` constante.
- Siguientes:
  - [G7/B] Momento wow 2D sin abrir el plano: órgano en el lado libre con el pico calculado contra la cara (hoy z 4,8 → 6,3).
  - [G4] Texto del CTA con caja o contorno y un tamaño cercano al de la cifra; comprobar su legibilidad en la QA.
  - [G2] Guiones con la primera frase por debajo de 1,5 s (el aviso salta en todos); regla en `GUIONES.md` ya puesta, falta aplicarla a los guiones nuevos.
  - [G3/A] Bucle exacto en 3D cuando la escena 1 es un plano cerrado y el cierre señala (por ejemplo, señalar con la mano del lado interior).
  - [B] Hombros encogidos al correr en 2D (en `Character.tsx`).
  - [G1] Probar `yt-analytics.ts` con datos reales en la siguiente ejecución del director (sólo lectura).

### Estado tras la iteración 28 (2026-12-02 13:51)
- Hecho: CTA con caja de 84 px (G4), cintura escapular 2D con bucle exacto (G0), wow 2D sin abrir el plano y ARM_2D actualizado (G7), pendiente 7 (translucidez de órganos), pendiente 8 (realista sentado en el suelo; silla, sentadilla y cama ya estaban bien). La lista PENDIENTES 1–8 queda completa.
- Siguientes (propuestos):
  - [A] Cama presente desde el frame 0 al pasar de pie a tumbado (hoy entra con un fundido).
  - [A] `desktop/spatial.cjs → actorShape` para el realista sentado o en el suelo (hoy sólo lo modela de pie).
  - [A] Medir la translucidez en escenas con músculos y nervios.
  - [G3/A] Bucle exacto en 3D cuando se señala en el cierre.
  - [G2] Hooks por debajo de 1,5 s en los guiones nuevos.
  - [C] Subcarpeta de scratch por subagente, para que no se pisen.

### Estado tras la iteración 29 (2026-12-02 14:35)
- Hecho: cama desde el frame 0 con el cuerpo esperando al lado, bucle exacto 3D al señalar, `actorShape` por postura, hombros/codos al correr en 2D, caché del bundle atómica.
- Siguientes:
  - Hecho en la 2.ª ronda: autoencuadre con la cama y `bedside`; empalme de la acción en el bucle.
  - [A] Sombra de contacto que siga a `sideX` (dentro de `CartoonCharacter3D`).
  - [A/G3] `expression` animable por pista para empalmar también la cara en el bucle.
  - [A] `postureCycle` con `lie`: pasar por el leg pass (cama).
  - [G2] Hooks por debajo de 1,5 s en los guiones nuevos (editorial, no código).
  - [A] Medir la translucidez en escenas con músculos y nervios.

### Estado tras la iteración 30 (2026-12-02 15:45)
- Hecho: expresión animable por pista y empalme de la cara en el bucle; sombra de contacto con `bedside`; `postureCycle` con `lie` y cama; medida de `visual-check` (se queda en c=1).
- Siguientes:
  - [A] `calfStretch` y demás soportes que leen `posture`/`postureFrom` deben leer también `postureCycle`.
  - [A/G3] Captura del último frame frente al frame 0 en hipo/tripa para validar visualmente el empalme de cara y acción.
  - [B] Expresiones en el muñeco 2D (hoy el esquema las rechaza; sonríe casi siempre, DIRECTOR_LOG 01-12).
  - [G2] Hooks por debajo de 1,5 s en los guiones nuevos (editorial).
  - [A] Medir la translucidez en escenas con músculos y nervios.

### Estado tras la iteración 32 (2026-12-02 18:20, sólo medición)
- Siguientes:
  - [G3] El plano de bucle debe terminar con el entorno/gradación de la escena 1 (fundido de color de fondo en los últimos ~0,5 s) y con el órgano del frame 0 visible si lo había. Medida de éxito: SSIM primer/último frame sin overlays > 0,85 (hoy 0,63–0,65).
  - [G2] Reescribir la primera frase de los 9 guiones que pasan de 1,5 s (editorial; no tocar los ya publicados).
  - [G3] Guiones nuevos de 20–30 s (hoy 3/10).
  - Pendientes de la iteración 30 siguen abiertos (`calfStretch` con `postureCycle`, translucidez con músculos y nervios).

### Estado tras la iteración 33 (2026-12-02 19:20, sólo revisión)
- Cerrado: `calfStretch` y demás soportes con `postureCycle` (ya pasan por `effectivePosture`).
- Siguientes:
  - [G3] Con bucle, la última escena usa el acento de la escena 1 (causa del fondo distinto: `ACCENT[i % n]` en build.mjs:486) y termina con el órgano del frame 0 visible. Éxito: SSIM primer/último > 0,85.
  - [A] Medir la translucidez en escenas con músculos y nervios.

### Estado tras la iteración 34 (2026-12-02 20:25)
- Hecho: G3 bucle con acento y órgano de la escena 1; runner `direction` por huella; walk/run realista con Locomotion en el sitio; braceo 2D con perspectiva.
- Siguientes:
  - [A/cinematografía] `walk` de frente: zancada en profundidad poco visible; dar `facing` ±0,4–0,6 en los beats de caminar sin desalinear los órganos (se colocan en el mundo) o usar un plano de 3/4.
  - [B] Escena 2D de correr: los primeros frames salen con el plano muy cerrado y el órgano cortado (caminata-japonesa 2D, escena 2). Ya pasaba antes de este cambio.
  - [A] `shotCadence` con personajes continuos entre escenas: usa la duración de la Sequence de la entidad, no la de la escena.
  - [C] Runner: si el guion cambia de texto y la voz no está en caché, `direction` guarda la huella nueva sin rehacer, así que conviene avisar de que la voz está obsoleta.
  - [G3] Medir el bucle con el CTA fuera del cálculo (objetivo > 0,85).

### Estado tras la iteración 35 (2026-12-02 21:20)
- Hecho: plano de partida 2D con órgano y locomoción; `shotCadence` con k = 1..4; runner con aviso de voz obsoleta.
- Siguientes:
  - [A] (necesita autorización del usuario para tocar `src/engine/director/**`) `SceneShotProvider frames={end-start}` en `EntityRenderer.tsx`.
  - [A] Arrastrar la fase de la marcha entre escenas de un personaje continuo (sin salto en el corte).
  - [A/cinematografía] `walk` de frente: `facing` ±0,4–0,6 o plano de 3/4.
  - [G3] Medir el bucle con el CTA fuera del cálculo (objetivo > 0,85).

### Estado tras la iteración 36 (2026-12-02 22:40)
- Hecho: `SceneShotProvider` en EntityRenderer y fase de la marcha continua; caminar/correr 3D en 3/4 con órganos girados; bucle con `restPhase` y llegada de cámara antes de la inercia (SSIM 0,99 sin CTA); doble apoyo 2D.
- Siguientes:
  - [G0] Correr 2D: la cadera repunta 2,5 px tras el contacto (el centro de masa debe bajar hasta el apoyo medio).
  - [G3] La caja del CTA cuesta ~0,07 de SSIM en el bucle: fundirla en los últimos 0,3 s si no rompe la legibilidad del cierre (medir la QA).
  - [A] Fase arrastrada con cambio de marcha (run → walk): usar la cadencia real de cada plano previo.
  - [A] Escenas de caminar con órgano son planos de pecho: valorar un plano de cuerpo entero breve antes del acercamiento al órgano.
  - [C] `tools/studio/qa.cjs` sin CLI: añadir `node tools/studio/qa.cjs objective <props> <vcDir>` con plataformas por defecto.

### Estado tras la iteración 37 (2026-12-02 23:30)
- Hecho: fundido del CTA en el bucle (opacity en text); CLI de qa.cjs; plano de cuerpo entero 3D al caminar con órgano; cadera al correr 2D; fase arrastrada por plano y mezcla de acción en el corte.
- Siguientes:
  - [A] Plano entero 3D: el personaje queda en ~40 % del alto con cifra; probar a bajar la cifra durante ese plano o encuadrar con la franja mínima.
  - [A] `locomotion` explícita en planos previos: arrastrar su reloj también (hoy se reinicia por escena).
  - [A] Mezcla de acción en los cortes `type: cut` (hoy sólo con `none`): decidir si un corte con personaje continuo debe empalmar el gesto (corte en acción) y medirlo con capturas.
  - [G3] El frame 0 lleva hookText y subtítulos que el último no tiene (SSIM 0,93): valorar dejar el hookText también en el último 0,3 s o aceptar la diferencia.
  - [C] `run.mjs`: usar la CLI de qa.cjs en los informes y medir el tiempo de captura de QA por escena.

### Estado tras la iteración 38 (2026-12-03 00:40)
- Hecho: `reconcile --all/--dry` y `status` en el runner; plano entero 3D al 55–57 % del alto; corte en acción con `cut`.
- Siguientes:
  - [A] `CartoonCharacter3D`: mezclar también el braceo de la marcha en `blendRig` (tirón de brazos al pasar de run/walk a un gesto) y valorar la mezcla de cuerpo en cartoon (sin cambiar el aspecto por defecto).
  - [A] `locomotion` explícita en planos previos: arrastrar su reloj.
  - [C] Sustituir `captionLines` por una función compartida con SubtitleEngine (hoy es una copia).
  - [G3] hookText/subtítulos del frame 0 frente al último (SSIM 0,93).
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.

### Estado tras la iteración 39 (2026-12-03 01:20)
- Hecho: hookText en el cierre del bucle; agrupación de subtítulos compartida; braceo y cuerpo cartoon en la mezcla de acción.
- Siguientes:
  - [G3] Bucle 2D (SSIM 0,85): el brazo que señala en el último frame; empalmar la pose de cierre con la del frame 0.
  - [G3] Mirar el frame intermedio del cruce hook/CTA (ambos a ~50 %).
  - [A] `locomotion` explícita en planos previos: arrastrar su reloj.
  - [A] walk → point: ventana de mezcla algo mayor para gestos de gran recorrido de mano (medir con locomotion-smoke).
  - [C] Silenciar el aviso `MODULE_TYPELESS_PACKAGE_JSON` de build.mjs sin cambiar el `type` del package.json raíz (p. ej. renombrar el módulo compartido a .mts).
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.

### Estado tras la iteración 40 (2026-12-03 02:40)
- Hecho: `locomotion` explícita arrastra su fase; bucle 2D con mezcla de acciones y `restPhase`; medida de render; aviso de Node silenciado.
- Siguientes:
  - [B] Smoke de `mixPose` 2D (campos ausentes, objeto en mano) y forma de mano interpolada en el fundido (señalar → puño).
  - [C] Render: el 82 % es Remotion; medir tiempo por frame por escena (3D con órganos vs 2D) para ver qué escena encarece y si bajar muestras/sombras en planos lejanos.
  - [G3] Subtítulos del frame 0 frente al último (lo que queda del SSIM 2D/3D).
  - [A] walk → point: ventana de mezcla algo mayor para gestos de gran recorrido de mano.
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.

### Estado tras la iteración 41 (2026-12-03 03:50)
- Hecho: fundido 2D de mano/objeto/cara; perfil trapezoidal y codo por un camino en la mezcla 3D; medida de render por escena.
- Siguientes:
  - [C] Textura del personaje 2D `clean` a 1008×1320 (Character3D.tsx:132) y medir ms/frame y nitidez con visual-check (2D +53 % sobre 3D).
  - [A] Ventana del corte en acción proporcional al recorrido de la mano (Continuity.ts `CUT_ACTION_SECONDS`, hoy 0,2 s; mano 0,22–0,28/frame).
  - [B] Mano `point` del estilo clean (Hand.tsx) legible en planos cerrados; morph de forma de mano en vez de capas cruzadas.
  - [C] Perfilar el coste fijo por frame (2/3 del render): descartar `key={JSON.stringify(config)}` en VideoRenderer.tsx:38.
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.

### Estado tras la iteración 42 (2026-12-03 04:45)
- Hecho: mano `point` 2D legible con cel; ventana del corte proporcional al recorrido; textura 2D clean 1632×2136.
- Siguientes:
  - [C] Mínimo de distancia/tamaño del billboard 2D (o textura según el plano más cerrado de la escena) para no bajar de 1,25× con planos más cerrados.
  - [B] Mano izquierda 2D: luz del cel espejada por `scale(side)`; dirección del índice siguiendo al brazo (hoy siempre hacia arriba).
  - [B] Morph de forma de mano en el fundido 2D (hoy capas cruzadas).
  - [C] Perfilar el coste fijo por frame (2/3 del render): descartar `key={JSON.stringify(config)}` en VideoRenderer.tsx:38.
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.

### Estado tras la iteración 43 (2026-12-03 05:40)
- Hecho: textura 2D por plano (`minCameraDistance`); mano `point` 2D que sigue al antebrazo con luz coherente; perfil del coste fijo (es la captura de Chrome).
- Siguientes:
  - [C] 2D a c=4: separar la textura en capas (cuerpo casi estático + cabeza/boca/manos en otra textura pequeña) o cuantizar la respiración para que el SVG se repita entre frames y no se suba la textura; medir captura ms/frame.
  - [C] Probar en WSL/Linux la captura sin JPEG de Remotion 4.0.546 (en Windows el FFmpeg incluido no la soporta).
  - [B] Morph de forma de mano en el fundido 2D (hoy capas cruzadas, ahora además con giros distintos en `point`).
  - [G4] Orientar el `point` del CTA 2D hacia la caja de texto (hoy arriba-derecha; la caja está arriba-centro).
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.

### Estado tras la iteración 44 (2026-12-03 06:35)
- Hecho: órgano 3D tras el plano entero; mano 2D con morph y `point` hacia el texto; sombra de contacto por pie en el realista.
- Descartado: cuantizar `headTilt` 2D (−4,7 % en el vídeo completo); camiseta roja en el realista (el contraste con los órganos es intencionado).
- Siguientes:
  - [A] Fundido del órgano 3D al entrar tras el plano entero (hoy entra de golpe) o colocarlo de forma que no flote con la cámara alta.
  - [A] Escaleras realistas: el primer pie apoya en el suelo, junto al peldaño (escena 1, frame 001-3).
  - [C] 2D: subir la textura sin pasar por el canvas (ImageBitmap/`texImage2D` directo) y medir ms/frame a c=4.
  - [B] Pasar a `point` 2D un objetivo real de la escena (posición de la caja) a través de Character3D.tsx.
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.

### Estado tras la iteración 45 (2026-12-03 07:55)
- Hecho: fundido de entrada del órgano 3D; pie sobre el peldaño en `climb` realista; lienzo de textura 2D en CPU (−25 % captura).
- Siguientes:
  - [C] Medir el ahorro del lienzo en CPU con textura `clean` (1632–2016 px) y en el render completo a c=4/c=6.
  - [A] Escalera: desfase de fase inicial para que los dos pies empiecen sobre peldaños; despegue del pie sin rozar la arista.
  - [A] Fundido también para órganos que entran en las ramas aside/wow sin plano entero.
  - [B] Pasar a `point` 2D un objetivo real de la escena (posición de la caja) a través de Character3D.tsx.
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.

### Estado tras la iteración 46 (2026-12-03 08:35)
- Hecho:
  - Fundido de los órganos aside/wow en 2D.
  - `point` 2D con `handTarget`.
  - Escalera realista con los dos pies sobre peldaños desde t=0, despegue sin rozar la arista y encuadre que tiene en cuenta la elevación.
  - Hombros 2D relajados al correr.
  - social-management-smoke −58 %.
- Descartado:
  - CTA 2D apuntando al centro de la caja: la mano tapa la cara.
  - Cambiar el corte en acción 2D: es intencionado y evita saltos de 3 veces el paso normal.
- Siguientes:
  - [G4] CTA 2D con objetivo en el lado exterior de la cara (o mano del lado de la caja); requiere aceptar `handTarget` en cartoon2d con cualquier acción (pista talk→point).
  - [A] Escalera realista: no abrir el plano (z 13 → 14,2); bajar el `look`/`dy` en vez de alejar la cámara.
  - [C] Medir el lienzo 2D en CPU con textura `clean` y en el render completo a c=4/c=6.
  - [C] Compartir `STAIR` entre BodyPosture.ts y build.mjs (hoy `CLIMB_RISE` duplica constantes).
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.

### Estado tras la iteración 47 (2026-12-03 09:30)
- Hecho:
  - Escalera realista sin abrir el plano.
  - Caja del CTA 2D corrida hacia la mano.
  - Medida del lienzo 2D en CPU con `clean` (−44 %).
  - Medida del tiempo de los tests.
- Descartado:
  - Apuntar el brazo del CTA 2D al centro de la caja: tapa la cara.
- Siguientes:
  - [G4] Confirmar con captura real de TikTok, Reels y Shorts que el margen derecho de 60 px en la franja alta es seguro; ajustar `studio/safe-zones.json` por franjas (arriba y abajo) en lugar de un único `right`.
  - [C] Medir c=6 frente a c=4 en el vídeo completo, 3 repeticiones, con la máquina libre.
  - [C] `fitStaged`/`projectRect`: menos proyecciones por candidato, con el mismo resultado (benchmark-airfryer, 7,5 s).
  - [C] Test que compruebe que `CLIMB_RISE` (build.mjs) coincide con `STAIR` (BodyPosture.ts) leyendo el TS como texto.
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.

### Estado tras la iteración 48 (2026-12-03 11:40)
- Hecho: `fitStaged` −35 % con salida idéntica; test de constantes build.mjs ↔ TS; medida c=4/c=6 (−8 %, no se cambia).
- Siguientes:
  - [B] Plano aside 2D con varios órganos: el diafragma bajo el corazón se lee como un plato; valorar mostrar sólo el protagonista en el aside o un diafragma más translúcido.
  - [G2] Hook 2D con `climb` en la escena 1: el personaje ocupa ~1/3 del alto entre el hookText y los subtítulos; probar un plano más cerrado sin perder los peldaños.
  - [G4] Confirmar con captura real el margen derecho de 60 px en la franja alta (`studio/safe-zones.json` por franjas).
  - [C] Ejecutar `reconcile caminata-japonesa` (sin --dry) en la sesión principal tras revisarlo.
  - Coordinación: la otra sesión que edita el árbol debería respetar `docs/motor-v2/LOCK`.

### Iteración 49 (2026-12-03)
- Hecho: G8a (hookTiming en QA y runner), G8b (seo.cjs), G8c (informe de métricas 24/72 h con fuente de tráfico).
- Siguientes:
  - [G8] Avisar ya en `build.mjs` (hoy `console.warn`) y en GUIONES.md con la misma regla de `hookTiming`, para que el fallo salga antes de gastar voz. Esperar a que la sesión de músculos haga commit de build.mjs/GUIONES.md.
  - [G8] Test de extremo a extremo de `advance()` con hook tardío: debe volver a `direction`.
  - [G8c] Comprobar `trafficSources` con datos reales en la próxima ejecución de metrics (sólo lectura).

### Estado tras la iteración 50 (2026-12-03 13:40)
- Hecho: test e2e del hook tardío; autoencuadre 16:9 cubierto (26 tests); nervio húmedo verificado por smoke; diafragma legible; captura de QA −21 % y `qa.cjs` sin reescaneo.
- Siguientes:
  - [A] Corazón sobre el centro tendinoso: bajar `heart` (1,78 → 1,66) en `torsoSlots`/`TORSO` **a la vez** que el estómago baja bajo la cúpula (hoy y 1,52 se solaparía 0,15 con el corazón), y que el corazón siga a `breathing` del diafragma cuando aparezcan juntos (track en build.mjs; esperar a que la sesión de músculos haga commit).
  - [B] Diafragma en el aside 2D (≈60 px): sigue leyéndose en parte como disco; probar cámara algo más alta (contrapicado suave) en el aside con varios órganos.
  - [A] Vena malva e impulsos cian apagados en look cinematic (nervio): revisar el etalonaje.
  - [C] Comprobar a 1080 px que las fibras del diafragma no producen moiré en el render final.
  - Pendientes de la iteración 49 que dependen de build.mjs/GUIONES.md (aviso de `hookTiming` en build.mjs) siguen esperando al commit de la otra sesión.

### Estado tras la iteración 51 (2026-12-03 14:55)
- Hecho: G9 (cabeza de una sola malla, cuello y pelo sin sierra); nervio en cinematic; corazón sobre el diafragma; hook estimado antes de la voz; comando de reintento en publicaciones parciales.
- Siguientes:
  - [A] Que el corazón siga la bajada de `breathing` del diafragma cuando aparecen juntos (≈0,067 u de rig, ciclo 4 s): pista en build.mjs (`y −= 0,067·breath(t)`) compatible con `aside`/`wowPulse`, o prop `restsOn` en el motor.
  - [A] Revisar en cinematic etiquetas 3D, flechas, `GlowEffect` y `ShockwaveEffect` tras la inversa de ACES (más vivos); bajar el tope si alguno se quema.
  - [A] Intestinos a y 0,94 (bajo la cadera) y estómago que sobresale de la cúpula estrecha (±0,243): comprobar con pantalón y en 2D.
  - [G9] Línea suave restante en la unión cilindro-esfera del cuello: valorar un cuello esculpido (lathe) unido a la cabeza.
  - [C] Recalibrar `hook-estimate` con más locuciones (falso positivo «ruge la tripa»).
  - [C] Registrar en el ledger una publicación de Instagram hecha a mano (hoy queda `upload_failed`) y que `direction` reconstruya props.json cuando el guion cambió.

### Estado tras la iteración 52 (2026-12-03 15:20)
- Hecho: corazón que sigue `breathing`; cuello realista esculpido; `mark-published` y props rehechos por huella de guion.
- Siguientes:
  - [A] Añadir `breathDrop` (o la regla `followBreath`) al catálogo de la IA (`CapabilityCatalog`/`engine-capabilities.cjs`) o aplicarla en el normalizador para que el director de escritorio también la use.
  - [A] Revisar en cinematic etiquetas 3D, flechas, `GlowEffect` y `ShockwaveEffect` tras la inversa de ACES.
  - [A] Intestinos a y 0,94 y estómago bajo la cúpula estrecha: comprobar con pantalón y en 2D.
  - [G9] Intersección cuello–mandíbula en contrapicado: valorar un faldón del cuello que gire con la cabeza.
  - [C] Probar con un build real (sin voz nueva) que `props.meta.json` se escribe tras `direction`.
  - [C] Recalibrar `hook-estimate` con más locuciones.

### Estado tras la iteración 53 (2026-12-03)
- Hecho: inversa ACES premultiplicada en mezclas; estómago/intestinos bajo la cúpula; `breathDrop` en el catálogo; hook-estimate por tipo de frase.
- Siguientes:
  - [A] Revisar otros aditivos (`BodyEffects3D`, `EffectAnimations`) en cinematic con la inversa premultiplicada.
  - [A] Estómago 2D aún tapa el borde bajo de la cúpula y la parte alta de los intestinos: separar en profundidad (orden de dibujo) los órganos 2D.
  - [A] Colocación de vísceras en el `organAside` 2D y en posturas distintas de «de pie».
  - [G9] Intersección cuello–mandíbula en contrapicado: faldón del cuello que gire con la cabeza.
  - [C] Probar con un build real (sin voz nueva) que `props.meta.json` se escribe tras `direction`.
  - [C] Recalibrar `hook-estimate` cuando haya más afirmaciones medidas.

### Estado tras la iteración 54 (2026-12-03)
- Hecho: cuello realista deformado con la cabeza (G9); orden de vísceras 2D fijado; aditivos cinematic verificados.
- Siguientes:
  - [G9] Captura de cerca de la cara realista hablando en 3/4 y perfil con el cuello nuevo, y con giros > 0,2 rad (`look`/`facing` grandes).
  - [A] Guard estático en un smoke: todo material con blending aditivo o `transparent` en efectos debe llevar `toneMapped={false}`.
  - [A] Solape estómago–intestinos 2D (21–26 %) en planos de órgano aislado (`aside`, `wowPulse`): capturar un caso real.
  - [C] Probar con un build real (sin voz nueva) que `props.meta.json` se escribe tras `direction`.
  - [C] Recalibrar `hook-estimate` cuando haya más afirmaciones medidas.

### Estado tras la iteración 55 (2026-12-03 18:15, franja del director: sólo medición)
- Hecho: G9 verificado con giros grandes y hablando (`capturas/99-cara-giros/`).
- Siguientes (sin cambios respecto a la 54, salvo la captura de G9 ya hecha):
  - [A] Guard estático en un smoke: todo material con blending aditivo o `transparent` en efectos debe llevar `toneMapped={false}`.
  - [A] Solape estómago–intestinos 2D (21–26 %) en planos de órgano aislado (`aside`, `wowPulse`): capturar un caso real.
  - [A] Encuadre de perfil cerrado: que el hombro no tape la barbilla (regla de cámara para `facing` ≥ 1 en primeros planos).
  - [C] Probar con un build real (sin voz nueva) que `props.meta.json` se escribe tras `direction`.
  - [C] Recalibrar `hook-estimate` cuando haya más afirmaciones medidas.

### Estado tras la iteración 56 (2026-12-03 20:30)
- Hecho: aire de mirada en primeros planos de perfil; smoke de aditivos con `toneMapped=false`; test de extremo a extremo del hook tardío.
- Siguientes:
  - [A] Aire de mirada con `facing` animado y con dos actores (hoy no se aplica); radio de cabeza propio del cartoon.
  - [A] Solape estómago–intestinos 2D (21–26 %) en planos de órgano aislado (`aside`, `wowPulse`): capturar un caso real.
  - [C] Probar con un build real (sin voz nueva) que `props.meta.json` se escribe tras `direction`.
  - [C] Recalibrar `hook-estimate` cuando haya más afirmaciones medidas.

### Estado tras la iteración 57 (2026-12-03 21:35)
- Hecho: aire de mirada con facing animado, cartoon y actor cercano; solape 2D medido en caso real (sin defecto); test de `props.meta.json`.
- Siguientes:
  - [A] Elegibilidad del aire de mirada con actor o cámara animados (hoy usa los valores fijos de las props).
  - [A] Contorno o rim de separación del órgano 2D delantero si en otra producción se pierde la silueta (rosa sobre rosa).
  - [C] `--dry` en run.mjs no escribe `props.meta.json`: decidir si debe y cubrirlo.
  - [C] Recalibrar `hook-estimate` cuando haya más afirmaciones medidas.

### Estado tras la iteración 58 (2026-12-03 22:30)
- Hecho: variedad de planos entre beats y walk legible; aire de mirada con cámara/actor animados; `--dry` cubierto por test.
- Siguientes:
  - [B] Medir la variedad de planos en 16:9 (long) y en `climb`; revisar frame a frame los gestos de mano en planos 3/4 (`keepGestures`).
  - [B] Beat que sigue a un hook con órgano o desplazamiento: comparar con la firma sin hook en vez de saltarlo (`shortcut` en `compose()`).
  - [A] Aire de mirada: respetar cortes `step` en la pista de cámara y muestrear `locomotion travel:'forward'`.
  - [A] Contorno del órgano 2D delantero si en otra producción se pierde la silueta.
  - [C] Recalibrar `hook-estimate` cuando haya más afirmaciones medidas.

### Estado tras la iteración 59 (2026-12-03 23:16)
- Hecho: aire de mirada con cortes `step` y `locomotion` forward; beat que sigue al hook comparado con el plano sin hook; manos en 3/4 medidas (sin corte).
- Siguientes:
  - [B] Variedad 16:9: comparar con la pose inicial real de la cámara tras los retoques (caminata-japonesa: todas las escenas con órgano empiezan en el mismo plano).
  - [B] Acercamiento wow al órgano con gesto de manos: cuando `keepGestures` no encuentra plano, acortar el acercamiento o dejar de mantener el gesto (hoy corta 8–25 px sin avisar).
  - [A] Aire de mirada: reloj de locomoción con `startFrame`/`characterClock` y postura animada.
  - [A] Contorno del órgano 2D delantero si en otra producción se pierde la silueta.
  - [C] Recalibrar `hook-estimate` cuando haya más afirmaciones medidas.

### Estado tras la iteración 60 (2026-12-04 00:40)
- Hecho: variedad de planos de partida en 2D y en 16:9 (7 → 0 pares repetidos en 16:9); aire de mirada con `characterClock` y fps.
- Siguientes:
  - [B] En 2D, el plano de partida pequeño desvanece las piernas por debajo de la cintura (caminata 16:9, e2 y e6; ya pasaba en HEAD). Diagnosticar si es niebla, suelo o recorte del personaje plano.
  - [B] Calibrar la nube de brazos de `spatial.cjs` (`bicepsCurl` y gestos) con el render real. Después, retomar el acortamiento del acercamiento wow cuando `keepGestures` no encuentra plano (diseño probado en la iteración 60 y revertido).
  - [B] Vertical 2D: comparar después de `hookFit` en la rama `organAside` (ahogo 2→3, caminata 4→5).
  - [A] Aire de mirada: `appearFrame` y estado `carried` de un actor que continúa desde otra escena.
  - [C] Recalibrar `hook-estimate` cuando haya más afirmaciones medidas.

### Estado tras la iteración 61 (2026-12-04 01:40)
- Hecho: piernas 2D tapadas por el suelo (renderOrder); `keepGestures` con la nube de manos y test de sincronía con el rig; corte por duración estimada según variante.
- Siguientes:
  - [C] Que el director escriba `"variante": "A|B"` en el guion (SKILL del director / GUIONES.md) para que actúe la puerta de duración.
  - [B] Envolvente de gesto dependiente de la fase (reloj `characterClock`) para poder acortar el acercamiento wow sin perder G7.
  - [B] Vertical 2D: comparar después de `hookFit` en la rama `organAside` (ahogo 2→3, caminata 4→5).
  - [A] Aire de mirada: `appearFrame` y estado `carried` de un actor que continúa desde otra escena.
  - [A] Revisar otros translúcidos sin depthWrite que compartan renderOrder 0 con el muñeco 2D (partículas, overlays de órgano).

### Estado tras la iteración 62 (2026-12-04 02:40)
- Hecho: orden de pintado de la sombra de contacto y de los rótulos; aire de mirada con `appearFrame` y continuidad; guionista con `variante` y 55–80 palabras.
- Siguientes:
  - [B] Variedad 2D vertical con órgano: variar el lado del órgano o el ángulo (no la distancia, que `hookFit` fija) en las escenas seguidas (ahogo 2→3, caminata 4→5).
  - [B] Envolvente de gesto dependiente de la fase (`characterClock`) para acortar el acercamiento wow sin perder G7.
  - [A] Aire de mirada: postura efectiva (`postureCycle`) y mezcla de posición al arrancar la escena (`continuousEntities`).
  - [A] Líquidos con renderOrder fijo 2–4: ordenarlos respecto al muñeco 2D por profundidad del objeto.
  - [Usuario] ¿Tope de 30 s por defecto cuando el guion no declara `variante`? Hoy 9/13 guiones lo superan.

### Estado tras la iteración 63 (2026-12-04 03:45)
- Hecho: `exhausted` 2D sin mancuernas; rótulo CTA con alto real y fuera de la cabeza (incluida la vuelta del bucle); variedad 2D vertical por elevación tras `hookFit`.
- Siguientes:
  - [G4] Repasar `keepGestures` tras `ctaClear` cuando adelanta el rótulo (3D: mano del `point` adelantado) y no perder gestos intermedios (ahogo pierde un `thumbsUp`).
  - [B] Exponer en el esquema una prop explícita de objeto de mano (`dumbbells`) para pedirlo en otras acciones.
  - [B] Caminata e5: el pelo roza el rótulo de la cifra durante el acercamiento (ya pasaba): aplicar a `figureCallout` la misma medida real de caja que al CTA.
  - [A] Líquidos con renderOrder fijo 2–4 frente al muñeco 2D.
  - [Usuario] ¿Tope de 30 s por defecto cuando el guion no declara `variante`?

### Estado tras la iteración 64 (2026-12-04 04:25)
- Hecho: gestos conservados tras `ctaClear` y point 3D con mano dentro; caja real de la cifra en 2D vertical; líquidos ordenados por distancia frente al muñeco 2D; título sugerido en `seo`.
- Siguientes:
  - [B] Cifra en 3D: sustituir la franja fija 0,27 por la caja real (≥ 563 px) y medir solapes con la cabeza.
  - [B] Flato e4: el acercamiento acaba 0,5 s antes del final y la cifra pisa el pelo; empezar antes el acercamiento o bajar la cifra cuando no hay hueco.
  - [B] Exponer en el esquema una prop explícita de objeto de mano (`dumbbells`) para pedirlo en otras acciones.
  - [A] perder-grasa 3D: 8 frames de mano cortada en la última escena (previo a ctaClear).
  - [Usuario] ¿Tope de 30 s por defecto cuando el guion no declara `variante`? Reautorizar OAuth (`invalid_grant`).

### Estado tras la iteración 65 (2026-12-04 05:35)
- Hecho: `handProp` en el 2D; aire de mirada con `postureCycle` y `entryMix`; mano dentro del cuadro en la vuelta del bucle; cifra 3D hacia la caja real; acercamiento 2D adelantado cuando no hay hueco.
- Siguientes:
  - [B] Primeros planos de corazón 3D con rótulo de cifra de dos líneas (sentadilla e5, pump e3): acortar el rótulo, permitir que la franja tape el pelo como en 2D o cambiar el límite del órgano (62 % del alto). Hay que medir cuál de las tres opciones conviene.
  - [A] Ajustar el modelo de coronilla 3D en carrera (modelo 542 px frente a 601 px reales en flato e2).
  - [A] `keepGestures` con `lookAt` móvil fuera de `loopBack` (hoy no se analiza).
  - [A] `Continuity.shotGait` con `postureCycle` y el track de `size` (casos raros).
  - [C] Perfilar el coste de `spanOf` (ahora llama a `characterSpan` para todo personaje 3D) en un render real.
  - [Usuario] ¿Tope de 30 s por defecto cuando el guion no declara `variante`? Reautorizar OAuth (`invalid_grant`).

### Estado tras la iteración 66 (2026-12-04 06:40)
- Hecho: cifra 3D sobre el pelo y nunca sobre la cara; coronilla en marcha medida del rig; marcha heredada con `postureCycle`; aviso de Instagram atascado; `spanOf` medido (sin coste).
- Siguientes:
  - [A] `ProfileFraming.placeAt` usa el `size` estático y el rig aplica el track de `size`: medir el aire de mirada con un track de tamaño.
  - [A] La cámara de acercamiento en escenas de carrera sigue usando la coronilla de pie (`gaitCrown` solo se usa en la comprobación de la cifra).
  - [A] `keepGestures` con `lookAt` móvil fuera de `loopBack`.
  - [C] `direction` no rehace props si solo cambia código de `src/` (la huella solo cubre `build.mjs` y las entradas).
  - [Usuario] ¿Tope de 30 s por defecto cuando el guion no declara `variante`? Reautorizar OAuth (`invalid_grant`).

### Estado tras la iteración 67 (2026-12-04 07:30)
- Hecho: aire de mirada con el track de `size`; `gaitPush` en el acercamiento en marcha; huella de `direction` con el cierre de dependencias.
- Siguientes:
  - [A] Plano entero de apertura en marcha (`hookFit` con `hookY`): sigue usando la coronilla de pie; aplicar `gaitPush` o equivalente.
  - [A] `keepGestures` con `lookAt` móvil fuera de `loopBack`.
  - [A] Afinar `GAIT_CROWN` al caminar (es 14–19 px prudente frente al render real).
  - [C] Captura de QA con props recompuestos (copia de escaleras en scratch con build sobre otro outDir) para medir en píxeles los cambios de composición.
  - [Usuario] ¿Tope de 30 s por defecto cuando el guion no declara `variante`? Reautorizar OAuth (`invalid_grant`).

### Estado tras la iteración 68 (2026-12-04 08:40)
- Hecho: `recompose.mjs` (medida en píxeles con el código actual); mancuernas decididas por la acción de destino en el fundido; coronilla del ciclo en `hookFit`/`bandLift`.
- Siguientes:
  - [A] Modelo de la cabeza en la coronilla (casquete en 0,71·head): −14 px frente al render al caminar. Medirlo en píxeles con `recompose.mjs`.
  - [A] `GAIT_CROWN` al correr: 2–3 puntos del ciclo (z 0,239 / dy −0,034 frente a z 0,270 / dy −0,093).
  - [A] `keepGestures` con `lookAt` móvil fuera de `loopBack`.
  - [B] Fundido de opacidad del objeto de mano en el empalme (como `heldObject` con `objectWeight`).
  - [C] Usar `recompose.mjs --capture` en los tests de regresión de composición sobre 2–3 guiones (un antes/después automático).
  - [Usuario] ¿Tope de 30 s por defecto cuando el guion no declara `variante`?
