# Motor v2: bitácora

## 2026-11-30, arranque
- El plan está en PLAN.md.
- Iteraciones cada hora hasta 2026-12-01 07:30, con la tarea programada `motor-v2-ingeniero`.

## 2026-11-30 23:45, iteración 1: luz cinematográfica (`look: 'cinematic'`)
- **Qué:** opción de escena `look: 'cinematic'` (SceneSchema, opcional; sin ella todo sigue igual, el cartoon por defecto de la app no cambia). Activa `src/engine/lighting/CinematicLook.tsx`:
  - rig de tres puntos con luces **direccionales** (clave cálida lateral, relleno frío débil en el lado opuesto, dos contraluces detrás); las `pointLight` de `CinematicLighting` caen con la distancia y el contraluz casi no llegaba al personaje;
  - suelo ciclorama (disco con foco de luz central que se funde con el fondo), para que el personaje apoye en algo en el modo `clean`;
  - viñeta suave en pantalla con el centro intacto.
  - `tools/claude-studio/build.mjs` emite `look: 'cinematic'` en todas las escenas.
- **Por qué:** prioridad 1 del PLAN. En las capturas de partida el personaje flotaba sobre un degradado plano, con luz uniforme y sin volumen.
- **Medida** (escaleras-reto-25-7-2, mismas 35 capturas; pixel-metrics):
  - contraste por escena: 26,8–29,7 antes → 28,3–38,5 después;
  - luminancia media sin cambios relevantes (66–94), sin frames oscuros (darkStart ≥ 0,9);
  - QA objetiva (`tools/studio/qa.cjs`): 40/40 antes y después.
- **Capturas:**
  - antes: `docs/motor-v2/capturas/01-luz-cinematica/antes-*.png`;
  - después: `docs/motor-v2/capturas/01-luz-cinematica/despues-*.png`;
  - en ambos casos, contact sheet y frames 001-3 y 003-3.
- **Pruebas:** `tools/ai/cinematic-look-smoke.ts` (registrado en tools/check.mjs). Resultados: tsc OK, check-desktop 439/439, tools/check.mjs 48/48.
- **Riesgos:**
  - el modelado de volumen sigue siendo modesto: los materiales del personaje son mates y uniformes (siguiente paso);
  - sin sombras reales: el canvas no tiene `shadows` y se mantiene la sombra de contacto;
  - `build.mjs` no entra en el commit porque `tools/claude-studio/` está sin versionar (trabajo ajeno), pero el cambio está en disco.
- **Nota de entorno:** el repo de C: es otro clon sin `docs/motor-v2`; la iteración se hizo en E:. Para el commit se usó un índice temporal sobre HEAD, con sólo estos cambios; el índice con renombrados ajenos no se tocó.

**Resumen:**
1. Mejoró la luz cinematográfica opcional: clave/relleno/contraluz, suelo ciclorama y viñeta; contraste +2 a +10 por escena.
2. QA objetiva 40/40, sin frames oscuros.
3. Siguiente paso: materiales (piel con rim/subsurface falso, tela con sheen) para que la luz nueva dé volumen.

## 2026-12-01 00:30, iteración 2: materiales físicos del personaje realista
- **Qué:** `src/engine/characters/RealisticMaterial.tsx`. Sólo con `appearance.realism: 'realistic'` (el cartoon por defecto sigue con `meshStandardMaterial`), el helper `mat()` de `CartoonCharacter3D` elige la superficie por color:
  - **piel:** `meshPhysicalMaterial` con sheen rojizo y borde fresnel cálido inyectado con `onBeforeCompile` (subsurface falso: la luz "atraviesa" la silueta);
  - **tela y pelo:** sheen tipo terciopelo y borde fresnel débil, para que los pliegues recojan el contraluz del `look: 'cinematic'`;
  - **ojos:** córnea con clearcoat y un brillo especular (catchlight) que desaparece al parpadear.
  - El shader sólo suma luz (no puede oscurecer frames) y no depende del tiempo (determinista); `customProgramCacheKey` por superficie.
- **Por qué:** era el siguiente paso de la iteración 1 (prioridad 2 del PLAN): con materiales mates la luz nueva no daba volumen.
- **Medida** (escaleras-reto-25-7-2, mismas 35 capturas):
  - diferencia real pero **sutil**: frame 003-3 con 10,6 mil píxeles cambiados en más de 8 niveles (media 1,1);
  - pixel-metrics: densidad de bordes +0,001 a +0,005 en 5 de 7 escenas; luminancia y contraste iguales (±0,1); sin frames oscuros;
  - QA objetiva (`tools/studio/qa.cjs`): 40/40 antes y después.
- **Capturas:** `docs/motor-v2/capturas/02-materiales/`:
  - `antes-*.png`, `despues-*.png` (frames 001-3 y 003-3 y contact sheets);
  - `comparativa-*.png` (antes a la izquierda, después a la derecha).
- **Pruebas:** `tools/ai/realistic-material-smoke.ts` (registrado en tools/check.mjs). Resultados: tsc OK, check-desktop 439/439, tools/check.mjs 49/49.
- **Riesgos:**
  - la clasificación de superficie es por color: una camiseta del mismo color que la piel se vería como piel (aceptable, sólo cambia el brillo);
  - `meshPhysicalMaterial` cuesta algo más por frame (sheen y clearcoat); el render de 35 capturas no se notó más lento.
- **Aviso de commits:** el checkpoint `c1d3160` arrastra hunks ajenos ya presentes en `CartoonCharacter3D.tsx` (modo realista, `postureCycle`, `climb`), que dependen de archivos aún sin versionar (`Appearance.ts`, `BodyPosture.ts`, `EntitySchema.ts`, smokes `climb`/`posture-cycle`…). HEAD por sí solo puede no compilar (ya pasaba desde la iteración 1). Lo que está en verde es el árbol de trabajo. Hay que versionar ese trabajo previo en bloque, y debe decidirlo el usuario.
- **Nota:** el efecto es pequeño a la distancia de plano medio. El cuello de botella del realismo ya no es el material sino la **forma**: torso de elipsoides y miembros cilíndricos.

**Resumen:**
1. Mejoró: piel con borde cálido (subsurface falso), tela y pelo con sheen, y ojos con córnea y brillo, sólo en el modo realista.
2. QA objetiva 40/40, sin frames oscuros; cambio visual sutil (≈1 % de píxeles).
3. Siguiente paso: torso esculpido (lathe) y hombros/cuello continuos (PLAN, punto 4), que es lo que más delata el aspecto de muñeco.

## 2026-12-01 01:10, iteración 3: torso esculpido (lathe) del personaje realista
- **Qué:** `src/engine/characters/SculptedTorso.ts` + `CartoonCharacter3D.tsx`. Sólo con `appearance.realism: 'realistic'` (el cartoon por defecto no cambia), el tronco pasa de tres elipsoides más un cilindro abierto a **una sola superficie `LatheGeometry`** con perfil anatómico: cadera → cintura → caja torácica → pecho → hombros redondeados → cerrado en la base del cuello. Profundidad por escala Z (como antes) y respiración por escala Y.
  - Los puntos del perfil se cachean por anchura: la geometría se construye una vez, no en cada frame.
- **Por qué:** siguiente paso de la iteración 2 (PLAN, punto 4). Las costuras entre elipsoides delataban el aspecto de muñeco.
- **Medida** (escaleras-reto-25-7-2, 35 capturas):
  - visual: el pecho ya no muestra las líneas de unión entre volúmenes y la cintura se estrecha (forma en V más limpia); resto de escenas sin regresiones (contact sheet);
  - pixel-metrics: luminancia, contraste y bordes iguales (±0,1), motion ≈ igual (mediana 8,63 → 8,57), sin frames oscuros;
  - QA objetiva (`tools/studio/qa.cjs`): 40/40 antes y después.
- **Capturas:** `docs/motor-v2/capturas/03-torso-esculpido/` (`antes-*` y `despues-*`: contact sheet, frames 003-3 y 004-3).
- **Pruebas:** `tools/ai/sculpted-torso-smoke.ts` (registrado en tools/check.mjs). Resultados: tsc OK, check-desktop PASSED, tools/check.mjs 50/50.
- **Riesgos:**
  - los hombros siguen viéndose cuadrados: la caída la marcan las esferas/tapers del brazo (línea de los brazos), no el tronco;
  - `build.mjs` reescribe `props.json` en `tools/claude-studio/out/escaleras-reto-25-7-2/`, carpeta que tiene ledgers de publicación (no se tocaron ni el vídeo ni los ledgers; es el método de medida del PLAN, pero conviene medir en una copia).
- **Nota de entorno:** como en iteraciones anteriores, el trabajo está en E: (el clon de C: no tiene `docs/motor-v2`).

**Resumen:**
1. Mejoró: tronco realista continuo y esculpido (lathe) sin costuras, con cintura y pecho definidos.
2. QA objetiva 40/40, sin frames oscuros; métricas de píxel sin cambios relevantes.
3. Siguiente paso: hombros/deltoides y trapecio continuos con el tronco (brazo que nace del perfil) y manos con dedos (PLAN, punto 4).

## 2026-12-01 02:10, iteración 4: manos con dedos del personaje realista
- **Qué:** `src/engine/characters/RealisticHand.ts` + `CartoonCharacter3D.tsx`. Sólo con `appearance.realism: 'realistic'` (el cartoon por defecto sigue con su mano esférica), la mano pasa de dos elipsoides (manopla) a **palma + cuatro dedos de dos falanges + pulgar**:
  - orientada por el antebrazo (codo→muñeca), con longitud de mano = 0,7 × antebrazo;
  - flexión relajada (dedos algo curvados hacia la palma) y pulgar en el lado medial;
  - función pura `handShape()`, determinista y sin dependencia del tiempo.
- **Por qué:** siguiente paso de la iteración 3 (PLAN, punto 4). Las manoplas eran lo que más delataba el muñeco en planos medios con gesto.
- **Medida** (escaleras-reto-25-7-2, 35 capturas):
  - visual: las manos se leen como manos (dedos y pulgar visibles) en todas las escenas, también con el brazo levantado; sin regresiones en el contact sheet;
  - pixel-metrics: luminancia y contraste iguales; bordes +0,002 a +0,018 en las escenas con manos; motion mediana 8,57 → 9,07; sin frames oscuros;
  - QA objetiva (`tools/studio/qa.cjs`): 40/40 antes y después.
- **Capturas:** `docs/motor-v2/capturas/04-manos-dedos/` (`antes-*` y `despues-*`: contact sheet, frames 001-3, 004-3 y 005-1; `comparativa-manos.png` antes a la izquierda).
- **Pruebas:** `tools/ai/realistic-hand-smoke.ts` (registrado en tools/check.mjs). Resultados: tsc OK, check-desktop PASSED, tools/check.mjs 51/51.
- **Riesgos:**
  - pose de mano única (relajada): no hay puño, mano abierta ni agarre; con objetos en la mano (botella, mancuerna) los dedos pueden atravesarlos;
  - con el antebrazo apuntando justo hacia arriba el giro de la mano lo fija `setFromUnitVectors` (estable, pero no controlado);
  - +11 mallas por mano; el render de 35 capturas no se notó más lento.
- **Nota de medida:** no se volvió a ejecutar `build.mjs` (no ha cambiado desde la iteración 3, así que `props.json` ya estaba al día); así no se reescribe la carpeta con ledgers de publicación.

**Resumen:**
1. Mejoró: manos realistas con palma, dedos articulados y pulgar en lugar de manoplas (sólo modo realista).
2. QA objetiva 40/40, sin frames oscuros; bordes y movimiento ligeramente al alza.
3. Siguiente paso: poses de mano por acción (puño en flex/bicepsCurl/climb, mano abierta en wave/explain, agarre con objetos) y hombros/deltoides continuos con el tronco.

## 2026-12-01 03:10, iteración 5: agarres de mano por acción (personaje realista)
- **Qué:** `src/engine/characters/RealisticHand.ts` + `CartoonCharacter3D.tsx`. Sólo con `appearance.realism: 'realistic'`, la mano ya no tiene una única pose relajada:
  - `HandGrip`: `relaxed | open | fist | point`, con flexión de falanges, separación de dedos y pulgar propios de cada agarre;
  - `gripFor(action, selected)`, función pura: puño en `run`, `flex`, `bicepsCurl(Fatigue)`, `climb` y `lift` (ambas manos) y en `drink` y `thumbsUp` (mano activa); mano abierta en `celebrate`, `surprised` y `dance` (ambas) y en `explain`, `wave` y `talk` (mano activa); índice extendido con el resto en puño en `point` (mano activa);
  - el resto de acciones sigue con la pose relajada de la iteración 4.
- **Por qué:** era el siguiente paso de la iteración 4. Un gesto de señalar con la mano relajada no se lee como señalar.
- **Medida** (escaleras-reto-25-7-2, 35 capturas en `scratchpad/antes-5` y `despues-5`):
  - visual: en la escena 7 (`point`) el índice queda extendido y el resto de dedos recogidos; en las escenas 4 y 6 (`explain`) la mano activa se abre. Las escenas de andar y de cansancio no cambian, como se esperaba. En la escena 5 (`point`) la mano activa queda fuera de cuadro (encuadre, no mano);
  - píxeles cambiados (más de 8 niveles) en los frames centrales: 001-3: 223, 004-3: 554, 006-3: 328, 007-3: 368, y 0 en el resto. Es un cambio local en la mano;
  - QA objetiva (`tools/studio/qa.cjs`): 40/40 antes y después; sin frames oscuros.
- **Capturas:** `docs/motor-v2/capturas/05-agarres-mano/`:
  - `antes-*` y `despues-*`: contact sheet y frames 004-3 y 007-3;
  - `comparativa-senalar.png`: zoom ×6 de la mano, con el antes a la izquierda;
  - `comparativa-explicar.png`.
- **Pruebas:** `tools/ai/realistic-hand-smoke.ts`, ampliado con el puño recogido, la mano abierta más extendida, el índice extendido con el resto en puño, el alcance de cada agarre y el mapeo de `gripFor`. Resultados: tsc OK, check-desktop PASSED, tools/check.mjs 51/51.
- **Riesgos:**
  - el agarre cambia de golpe al cambiar de acción, sin transición: entre acciones de una misma escena podría verse un salto;
  - con `drink` el puño no se adapta al diámetro de la botella;
  - el pulgar del puño no se ha revisado de cerca con el brazo colgando.
- **Nota de medida:** no se volvió a ejecutar `build.mjs`. El script no ha cambiado desde que se generó `props.json` (23:46, frente a 01:09), y así no se reescribe la carpeta que tiene ledgers.

**Resumen:**
1. Mejoró: manos realistas con agarre por acción (puño, mano abierta e índice al señalar) en lugar de una pose única.
2. QA objetiva 40/40, sin frames oscuros; el cambio se limita a las manos (≤ 554 píxeles por frame).
3. Siguiente paso: hombros/deltoides continuos con el tronco y encuadre que no corte la mano activa en `point` (escena 5); después, transición suave entre agarres.

## 2026-12-01 04:40, iteración 6: trapecio y cuello del personaje realista
- **Qué:** `src/engine/characters/SculptedTorso.ts` + `CartoonCharacter3D.tsx`. Sólo con `appearance.realism: 'realistic'` (el cartoon por defecto no cambia):
  - el perfil del tronco (lathe) ya no se cierra en una meseta horizontal en los hombros: sube estrechándose del hombro al cuello (trapecio), con la parte alta del tronco en 1,07 en lugar de 1,03;
  - la barra que unía cuello y hombro era horizontal (radio 0,10→0,115 a la altura del cuello) y dibujaba una línea de hombros plana; ahora es un trapecio en pendiente (0,06 junto al cuello → 0,10 en el hombro, 0,11 más baja);
  - el cuello pasa de cilindro recto (r 0,10) a tronco de cono que se ensancha en la base (0,125 → 0,092) y nace ligeramente por detrás.
- **Por qué:** era lo que más delataba el muñeco en los planos medios, después de las manos: cuello de tubo sobre una línea de hombros recta (PLAN, punto 4, «cuello y trapecio»).
- **Medida** (escaleras-reto-25-7-2, 35 capturas en `scratchpad/antes-6` y `despues-6a`):
  - visual: en plano medio (004-3) la línea de hombros cae hacia el cuello y el cuello se asienta en el tronco como en un cuello redondo de camiseta; sin regresiones en el contact sheet;
  - pixel-metrics: luminancia, contraste y bordes iguales (±0,1/±0,001), motion mediana 9,03 → 9,00, sin frames oscuros;
  - QA objetiva (`tools/studio/qa.cjs`): 40/40 antes y después.
- **Capturas:** `docs/motor-v2/capturas/06-trapecio-cuello/` (`antes-*` y `despues-*`: contact sheet, frames 001-3 y 004-3; `comparativa-trapecio.png`, antes a la izquierda).
- **Pruebas:** `tools/ai/sculpted-torso-smoke.ts` ampliado (el perfil se estrecha del hombro al cuello y la pendiente del trapecio es plausible). Resultados: tsc OK, check-desktop PASSED, tools/check.mjs 51/51.
- **Riesgos:**
  - el lathe es simétrico: la pendiente del trapecio también aparece por delante (lee como cuello de camiseta, aceptable de frente; en perfil puro no se ha revisado de cerca);
  - con brazos muy levantados la barra del trapecio sigue al hombro y puede verse más inclinada.
- **Nota de medida:** no se volvió a ejecutar `build.mjs` (el script no ha cambiado desde que se generó `props.json`), para no reescribir la carpeta con ledgers. El clon de C: sigue sin `docs/motor-v2`; se trabaja en E:.

**Resumen:**
1. Mejoró: hombros en pendiente hacia el cuello (trapecio) y cuello que se ensancha en la base, en lugar de cuello de tubo sobre hombros planos (sólo modo realista).
2. QA objetiva 40/40, sin frames oscuros; métricas de píxel sin cambios relevantes.
3. Siguiente paso: deltoides continuo con el brazo (quitar la esfera del hombro que se ve como hombrera) y encuadre que no corte la mano activa en `point` (escena 5).

## 2026-12-01 05:20, iteración 7: deltoides continuo con el brazo (personaje realista)
- **Qué:** `src/engine/characters/SculptedTorso.ts` + `CartoonCharacter3D.tsx`. Sólo con `appearance.realism: 'realistic'` (el cartoon por defecto no cambia):
  - se quita la esfera del hombro (radio ≈ 1,2 × el del brazo), que se leía como una hombrera con un escalón al empezar el brazo;
  - en su lugar, `deltoidCap(shoulder, elbow, s)` (función pura): un casquete cónico desde lo alto del hombro hasta el 45 % del brazo, un 6 % más ancho que el brazo en el hombro, que termina justo dentro del brazo (×0,985) para fundirse sin anillo;
  - `UPPER_ARM_RADII` comparte los radios del brazo entre el brazo y el deltoides.
- **Por qué:** era el siguiente paso de la iteración 6; en plano medio el hombro era lo más «muñeco» tras arreglar trapecio y cuello.
- **Medida** (escaleras-reto-25-7-2, 35 capturas en `scratchpad/antes-7` y `despues-7b`; `despues-7` y `despues-7c` son variantes descartadas):
  - visual: el hombro cae en una sola curva del trapecio al brazo, sin hombrera ni escalón. Con el extremo un 5 % más ancho que el brazo se veía un anillo a media altura (descartado); con ×0,93 aparecía una faceta oscura más grande (descartado);
  - pixel-metrics: motion mediana 9,00 → 9,01, peor escena 4,90 → 4,88, sin avisos ni frames oscuros;
  - QA objetiva (`tools/studio/qa.cjs`): 40/40 antes y después.
- **Capturas:** `docs/motor-v2/capturas/07-deltoides/` (`antes-*` y `despues-*`: contact sheet, frames 001-3 y 004-3; `comparativa-hombros.png`: zoom ×3, antes arriba).
- **Pruebas:** `tools/ai/sculpted-torso-smoke.ts` ampliado (deltoides ≤ 8 % más ancho que el brazo, se estrecha hacia el codo, termina a media altura justo dentro del brazo, nace en lo alto del hombro). Resultados: tsc OK, check-desktop 439/439, tools/check.mjs 51/51.
- **Riesgos:**
  - en el lado en sombra queda una leve faceta donde el cono del deltoides y el del brazo tienen distinta pendiente (visible sólo con zoom);
  - con el brazo muy levantado el casquete sigue al húmero; no se ha revisado de cerca en `celebrate`/`wave` alto.
- **Nota de medida:** no se volvió a ejecutar `build.mjs` (script sin cambios desde que se generó `props.json`), para no reescribir la carpeta con ledgers. El clon de C: sigue sin `docs/motor-v2`; se trabaja en E:.

**Resumen:**
1. Mejoró: hombro continuo (deltoides que fluye en el brazo) en lugar de la esfera-hombrera (sólo modo realista).
2. QA objetiva 40/40, sin frames oscuros; métricas de píxel sin cambios relevantes.
3. Siguiente paso: encuadre que no corte la mano activa en `point` (escena 5) y transición suave entre agarres de mano; después, pies con zapatilla modelada.

## 2026-12-01 06:20, iteración 8: fundido entre acciones (brazo y agarre) del personaje realista
- **Qué:** cuando la pista `action` de un personaje cambia de valor dentro de una escena (p. ej. `point` → `talk` con `easing: step`), el brazo y la mano ya no saltan en un frame:
  - `src/engine/director/timeline/PropertyResolver.ts`: `actionBlend(track, t)` (pura) deriva `actionFrom` (acción anterior) y `actionBlend` (0→1, smoothstep) durante `ACTION_BLEND_SECONDS = 0,35 s` tras el cambio; sólo para entidades `character` y sólo si el valor cambia;
  - `EntitySchema.ts`: `actionFrom` (texto corto) y `actionBlend` (0..1) opcionales en `character`; son derivados, no se documentan para la IA;
  - `CartoonCharacter3D.tsx`: con `appearance.realism: 'realistic'`, el objetivo de cada mano se interpola entre el de la acción anterior y el de la nueva y el IK resuelve el brazo, así que recorre un arco natural; el agarre se interpola igual;
  - `RealisticHand.ts`: `handShape(..., grip, from, k)` interpola flexiones, separación y pulgar entre dos agarres (exacto en k=0 y k=1).
  - El cartoon por defecto no cambia (el brazo sólo se funde en modo realista).
- **Por qué:** en escaleras-reto-25-7-2, 5 de 7 escenas cambian de acción a mitad de plano y el brazo se teletransportaba; es el defecto de animación más visible en movimiento (PLAN, punto 6, «transiciones suaves entre acciones»), y era el «siguiente paso» de la iteración 5 (transición entre agarres).
- **Medida** (35 capturas en `scratchpad/antes-8` y `despues-8`, más stills 2, 5 y 8 frames después del cambio en las escenas 3 y 5, con `ACTION_BLEND_SECONDS = 0` como «antes»):
  - visual: antes, el frame siguiente al cambio ya muestra la pose final (salto); después, el brazo pasa por poses intermedias (escena 5: de señalar arriba a mano abierta a la altura del pecho; escena 3: de manos en las rodillas a hablar);
  - contact sheet y pixel-metrics idénticos (motion mediana 9,01, peor 4,88, sin avisos): las capturas al 0/25/50/75/100 % no caen en las ventanas de 0,35 s, por eso hacen falta los stills;
  - QA objetiva (`tools/studio/qa.cjs`): 40/40 antes y después.
- **Capturas:** `docs/motor-v2/capturas/08-fundido-acciones/` (`antes-`/`despues-contact-sheet.png`; `comparativa-escena5.png` y `comparativa-escena3.png`: fila superior antes, inferior después, frames +2, +5 y +8 tras el cambio).
- **Pruebas:** `tools/ai/action-blend-smoke.ts` (nuevo, registrado en `tools/check.mjs`): ventana del fundido, progreso monótono en 0..1, mitad = 0,5, sin fundido si el valor se repite o la entidad no es personaje, props resueltas válidas para el esquema estricto, mano exacta en los extremos y sin saltos entre medias. Resultados: tsc OK, check-desktop PASSED, tools/check.mjs 52/52.
- **Riesgos:**
  - a mitad del fundido `point`→`open` los dedos quedan semiflexionados y separados (≈3 frames; se lee como mano que se abre);
  - la mano interpola en línea recta y el IK la convierte en arco; si ambas poses están a lados opuestos del cuerpo podría cruzar el tronco (no visto en este guion);
  - cambios de acción que también cambian piernas o tronco (p. ej. `run` → `talk`) siguen saltando en las piernas: sólo se funden brazos y manos.
- **Notas:** no se volvió a ejecutar `build.mjs` (script sin cambios desde que se generó `props.json`), para no reescribir la carpeta con ledgers. El clon de C: sigue sin `docs/motor-v2`; se trabaja en E:. El test `studio-capabilities-sync` lee el enum de acciones del texto de `EntitySchema.ts`, así que `actionFrom` se valida como texto corto en vez de reutilizar el enum.

**Resumen:**
1. Mejoró: al cambiar de acción dentro de un plano (5 de 7 escenas del guion de referencia), el brazo y la mano del personaje realista se funden en 0,35 s siguiendo un arco por IK, en lugar de saltar en un frame.
2. QA objetiva 40/40, sin frames oscuros; métricas de píxel sin cambios (los muestreos no caen en las ventanas del fundido).
3. Siguiente paso: fundir también piernas y tronco al cambiar de acción (p. ej. `run` → `talk`), y encuadre que no corte la mano activa en `point` (escena 5); después, pies con zapatilla modelada.

### 2026-12-01 07:10 — iteración no iniciada (fin de ventana)

- La tarea se disparó a las 07:09 y la ventana del encargo termina a las 07:30: no caben los ~45 min de una iteración (medir, implementar, tres puertas en verde, medir y commit). Para no dejar el motor a medias antes de que publique el director (11:00), no se tocó código.
- Estado: último checkpoint `92cd710` (fundido entre acciones de brazo y agarre); árbol de trabajo de E: sin cambios de esta ejecución.

**Resumen:**
1. Mejoró: nada en esta ejecución (sin tiempo dentro de la ventana).
2. QA objetiva: la del último checkpoint, 40/40, sin frames oscuros.
3. Siguiente paso (si se renueva el encargo): fundir piernas y tronco al cambiar de acción (`run` → `talk`) y encuadre que no corte la mano en `point`.

## 2026-12-01 07:40, iteración 9: fundido de piernas y tronco al cambiar de acción
- **Qué:** con `appearance.realism: 'realistic'`, al cambiar la pista `action` (p. ej. `run` → `talk`, `walk` → `idle`) las piernas, la pelvis, la inclinación del tronco, el rebote y la cabeza ya no saltan en un frame:
  - `CartoonCharacter3D.tsx`: `cartoonRig` envuelve al rig puro (`rigAt`); durante los 0,35 s de `actionBlend` calcula también el rig de `actionFrom` y los funde con `blendRig` (exportada, pura). Los brazos y manos siguen fundiéndose por objetivos IK como en la iteración 8;
  - el balanceo de la zancada pasa a ser un número continuo (`legSwing`) en vez de un booleano `walk ? w·0,42 : 0`, así la zancada se cierra poco a poco;
  - `capOf` (rótula) sube a nivel de módulo para recalcularla sobre las piernas fundidas;
  - cartoon por defecto sin cambios (sólo se funde en modo realista); locomoción y halterofilia siguen mandando sobre el rig cuando están activas.
- **Por qué:** pendiente 1 del encargo; tras la iteración 8 era el único salto que quedaba al cambiar de acción.
- **Medida** (mini-composición en scratch con el personaje de escaleras-reto-25-7-2: escena 1 `run`→`talk` y escena 2 `walk`→`idle` a 0,05 s, 5 capturas por escena dentro de la ventana):
  - antes: en `walk`→`idle` la segunda captura ya tiene las piernas rectas (salto);
  - después: la zancada se cierra en 3 capturas (≈0,3 s) en ambas escenas;
  - guion completo (35 capturas): pixel-metrics iguales al checkpoint (motion mediana 9,01, peor 4,88, sin avisos); QA objetiva 40/40.
- **Capturas:** `docs/motor-v2/capturas/09-fundido-piernas/` (`antes-run-walk.png`, `despues-run-walk.png`, `despues-contact-sheet.png`).
- **Pruebas:** `tools/ai/action-blend-smoke.ts` ampliado: k=0 son las piernas y la zancada de la acción anterior, k=1 las de la nueva, la zancada se cierra en pasos ≤ 11 %, y el cartoon no cambia. tsc OK, check-desktop 439/439, tools/check.mjs 52/52.
- **Riesgos:** las articulaciones se interpolan en línea recta, así que a mitad de fundido la pierna puede acortarse un poco (≤ 0,35 s, no visible en las capturas); `actionFrom` es texto libre corto y se pasa al rig como acción (una acción desconocida cae en el comportamiento por defecto).

**Resumen:**
1. Mejoró: al cambiar de acción, piernas, tronco, rebote y cabeza del personaje realista se funden en 0,35 s (la zancada se cierra en vez de saltar).
2. QA objetiva 40/40, sin frames oscuros; métricas de píxel sin cambios.
3. Siguiente paso: encuadre que no corte la mano activa en `point` como regla general de cámara.

## 2026-12-01 07:50, iteración 10: el encuadre no corta la mano del gesto (regla general de cámara)
- **Qué:**
  - `desktop/camera-director.cjs`: nueva regla `keepGestures(scene, aspect)`. Para cada personaje cartoon3d reúne la nube de brazos, manos y cabeza de **todas** las acciones de su pista `action` (p. ej. `point` → `talk`) y comprueba cada parada de cámara (posición base y keyframes). Si algo sale del cuadro (margen 6 % a los lados y arriba; abajo libre para cortar a la cintura), primero hace un travelling lateral (cámara y lookAt juntos, ≤ 0,6 u) y sólo después aleja la cámara desde el lookAt lo mínimo (pasos de 4 %, máx. ×1,8). No toca planos detalle (`closeUp`) ni cámaras con pista de lookAt. Es idempotente;
  - `desktop/spatial.cjs`: `actorShape` aplica el alargamiento de piernas del modo realista (×1,45 entre tobillo y cadera; todo lo que está por encima sube 0,3375 u a tamaño 3,4) cuando el personaje está de pie. Antes el chequeo espacial veía el cuerpo realista 0,34 u más bajo de lo que se dibuja. Otras posturas quedan igual (pendiente 8);
  - `tools/claude-studio/build.mjs`: aplica `keepGestures` a cada escena (9:16 y 16:9).
- **Por qué:** pendiente 2 del encargo; en escaleras-reto-25-7-2 la escena 5 (`point`) cortaba la mano en el borde derecho y en la 7 el dedo quedaba pegado al borde.
- **Medida** (props.json copiado a scratch; la regla aplicada a la copia, sin ejecutar `build.mjs` sobre la carpeta con ledgers):
  - correcciones: escena 3 ×1,04 + 0,05 u; escena 4 ×1,08; escena 5 ×1,12 + 0,15 u; escena 7 sólo travelling 0,15 u; escenas 1, 2 y 6 sin cambios;
  - visual: la mano que señala entra entera con el dedo visible en las escenas 5 y 7; el sujeto conserva casi su tamaño y no asoman los pies (una primera versión sólo con dolly llegaba a ×1,28 y dejaba las zapatillas cortadas abajo; se descartó);
  - QA objetiva 40/40; pixel-metrics: motion mediana 9,01 → 8,30, peor escena 4,88 → 5,00, sin avisos.
- **Capturas:** `docs/motor-v2/capturas/10-encuadre-gesto/` (`comparativa.png`: arriba antes, abajo después, escenas 5, 5, 7 y 4; `antes-`/`despues-contact-sheet.png`).
- **Pruebas:** `desktop/camera-subject-framing.test.cjs`: altura del cuerpo realista, pies en el suelo, sentado sin cambios, corrección acotada en un plano cerrado con `point`, idempotencia, plano general y `closeUp` intactos. tsc OK, check-desktop 440/440, tools/check.mjs 52/52.
- **Riesgos:** la mediana de movimiento baja un poco porque el sujeto ocupa algo menos en 4 escenas; la nube de brazos usa el rig compartido (no el brazo realista exacto) y es conservadora; el cambio en `actorShape` también afecta a la medición de encuadre del pipeline de escritorio, pero sólo para personajes con `realism: 'realistic'` (el cartoon por defecto no cambia).

**Resumen:**
1. Mejoró: regla general de cámara que mantiene en cuadro las manos de todas las acciones de la escena (travelling lateral antes que alejar); la mano de `point` ya no se corta.
2. QA objetiva 40/40, sin frames oscuros; métricas de píxel estables (peor escena 5,00).
3. Siguiente paso: pies con zapatilla modelada (suela, puntera, talón) en el modo realista.

## 2026-12-01 08:00, iteración 11: zapatilla modelada y pie apoyado en el suelo (modo realista)
- **Qué:**
  - `src/engine/characters/RealisticShoe.ts` (nuevo, puro): zapatilla de elipsoides en el marco del pie (suela de goma, entresuela blanca, empeine, puntera, contrafuerte de talón, cuello acolchado y tres cordones) y `shoeQuaternion(tobillo, dedo)`, que orienta la zapatilla según el pie (de pie no gira; de rodillas o con la puntera estirada sí);
  - `CartoonCharacter3D.tsx` (sólo `realism: 'realistic'`): dibuja la zapatilla en vez del elipsoide único; los tonos salen del color de zapato (`shoeColor`). La espinilla llega hasta el tobillo (antes terminaba 0,19 u por encima y el pie flotaba separado del pantalón). El cuerpo de pie baja `SOLE_DROP = 0,121` ponderado por `groundK` (continuo en cambios de postura), porque la suela quedaba 0,12 u sobre el suelo;
  - la nueva altura se propaga a `desktop/spatial.cjs` (`actorShape` realista de pie) y al `LIFT` de `tools/claude-studio/build.mjs` (cámara y órganos).
- **Por qué:** pendiente 3 del encargo. Al medir de cerca salieron dos defectos previos más graves que la forma del zapato: el hueco entre pantalón y pie y el pie flotando sobre el suelo.
- **Medida** (composición de scratch: plano bajo de pies de frente, paso de `walk` y plano general; perfil a ras de suelo; guion de referencia con la cámara bajada 0,121 en la copia, como haría el nuevo `LIFT`):
  - antes: elipsoide blanco separado del pantalón y suspendido sobre su sombra; después: zapatilla con suela, puntera y talón, pantalón metido en el cuello y suela plana apoyada;
  - guion completo: QA objetiva 40/40; pixel-metrics motion mediana 8,36, peor 4,96, sin avisos; órganos siguen en el torso.
- **Capturas:** `docs/motor-v2/capturas/11-zapatillas/` (`antes-despues-v1.png`: arriba antes, abajo primera versión con la espinilla corta; `antes-perfil-flotando.png`: perfil con la suela inclinada y flotando antes de corregir el apoyo; `despues-pies.png`: frente, paso, general y perfil finales; `despues-contact-sheet.png`).
- **Pruebas:** `tools/ai/realistic-shoe-smoke.ts` (nuevo, registrado): piezas presentes, suela a −0,09, de pie la suela toca el suelo, sin giro de pie, giro con la puntera atrás. `camera-subject-framing.test.cjs` actualizado a la nueva altura (+0,2165). tsc OK, check-desktop 440/440, tools/check.mjs 53/53.
- **Riesgos:** los vídeos ya montados con el `LIFT` anterior siguen bien (sólo cambia la altura del cuerpo 0,12 u, la cámara queda algo alta) y **la próxima ejecución de `build.mjs` mueve la cámara y los órganos 0,121 u hacia abajo**; en sentadilla, sentado y tumbado `groundK` es 0, así que no se aplica el descenso (pendiente 8 revisará esas posturas).

**Resumen:**
1. Mejoró: zapatilla modelada (suela, puntera, talón, cordones), pantalón unido al pie y suela apoyada en el suelo en el personaje realista.
2. QA objetiva 40/40, sin frames oscuros; métricas de píxel estables.
3. Siguiente paso: cara y actuación (expresiones sutiles, mirada dirigida, micro-movimientos).

## 2026-12-01 08:25, iteración 12: cara y actuación del personaje realista
- **Qué:**
  - `src/engine/characters/RealisticFace.ts` (nuevo, puro y determinista): `faceAct` da apertura de ojos, párpado inferior, mirada, cejas por lado, sonrisa y micro-rotación de cabeza a partir del ánimo, el tiempo y la acción. Parpadeo irregular (cada 2,2–4,6 s, 0,16 s) en vez del periodo fijo de 3,1 s; sacadas cada 1,1–2 s sesgadas hacia donde mira la acción (`point` hacia la mano, `think` arriba, `exhausted` abajo); acentos de habla (cejas y cabeceo) sólo al hablar; deriva lenta de la cabeza;
  - `CartoonCharacter3D.tsx` (sólo `realism: 'realistic'`): ojo adelantado 0,02 u (antes quedaba enterrado en el cráneo y se veía medio cerrado), iris y pupila siguen la mirada, párpado superior según ánimo y parpadeo, párpado inferior al sonreír, cejas que suben/bajan e inclinan por lado (confusión asimétrica), y **boca nueva sobre la mandíbula** (labios, comisuras, cavidad y dientes al abrir); antes la boca realista quedaba dentro del elipsoide de la mandíbula y no se veía. El cartoon por defecto no cambia.
- **Por qué:** pendiente 4 del encargo.
- **Medida** (composición de scratch de primer plano con las escenas 4, 5, 6 y 3 del guion de referencia; stills a 1080 en 5 instantes):
  - antes: boca invisible, ojos pequeños medio tapados y la misma cara en feliz, sorpresa y concentración;
  - después: boca visible y hablando, ojos abiertos en sorpresa, párpado caído y cejas bajas en concentración, cejas asimétricas en confusión, mirada que se desplaza;
  - guion completo (35 capturas, cámara bajada 0,121 como en la iteración 11): QA objetiva 40/40; pixel-metrics motion mediana 9,08 (antes 8,36), peor 4,84, sin avisos.
- **Capturas:** `docs/motor-v2/capturas/12-cara-actuacion/` (`comparativa.png`: arriba antes, abajo después; `despues-contact-sheet.png`).
- **Pruebas:** `tools/ai/realistic-face-smoke.ts` (nuevo, registrado): determinismo, 4–9 parpadeos irregulares en 20 s, apertura sorpresa > neutro > concentrado, cejas, confusión asimétrica, dormido con ojos cerrados, mirada sesgada y acotada, acentos sólo al hablar. tsc OK, check-desktop 440/440, tools/check.mjs 54/54.
- **Riesgos:** el párpado inferior al sonreír se lee algo como una bolsa bajo el ojo; la nariz alargada y la junta de la mandíbula siguen siendo lo menos realista de la cara (siguiente mejora de cara); la mirada no apunta a un objetivo 3D concreto, sólo se sesga por acción.

**Resumen:**
1. Mejoró: el personaje realista tiene boca visible que habla, ojos legibles con parpadeo irregular, mirada dirigida por la acción y cejas/párpados distintos por expresión.
2. QA objetiva 40/40, sin frames oscuros; métricas de píxel estables.
3. Siguiente paso: cámara con inercia y profundidad de campo determinista en planos cerrados.

## 2026-12-01 09:10, iteración 13: subir escaleras de verdad (prioridad del usuario)
- **Qué:**
  - `src/engine/characters/BodyPosture.ts`: nueva `stairStep` (pura y determinista) y constantes `STAIR` (contrahuella 0,2, huella 0,32 en unidades del rig). Es una escalera que baja y retrocede bajo el cuerpo (como una StairMaster, el personaje no se desplaza): el pie de apoyo viaja con su peldaño desde una contrahuella de altura hasta el suelo mientras la pierna se extiende, y el otro pie hace un arco hasta el peldaño siguiente. Rodillas por IK plana de dos huesos (longitudes de hueso conservadas), así que cadera y rodilla se flexionan de verdad (≈ 110° en el peldaño alto) y la inclinación sube a +0,2. Devuelve `stairs:{ground,u}` en la pose;
  - `CartoonCharacter3D.tsx`: con `realism: 'realistic'` la acción `climb` usa `stairStep` y dibuja 5 peldaños procedurales que avanzan con el pie de apoyo; la elevación del cuerpo se calcula desde el tobillo a nivel de suelo (sin rebote al subir). El cartoon por defecto sigue con `climbStep` sin escalones;
  - `tools/claude-studio/build.mjs`: `climb` se encuadra casi de perfil (facing ±1,3); a tres cuartos (0,7) los peldaños, que suben hacia la cámara, tapaban los pies (`descartado-tres-cuartos.png`).
- **Por qué:** prioridad del usuario en PLAN.md: subir escaleras parecía correr en el sitio con las piernas rectas.
- **Medida** (props.json de escaleras-reto-25-7-2 copiado a scratch, escena 1 con `climb`; no se ejecutó `build.mjs` sobre la carpeta con ledgers):
  - antes: sin escalones, la pierna de apoyo siempre recta; después: cada pie apoya en un peldaño, rodilla y cadera flexionadas, se lee como subir;
  - guion completo (35 capturas): QA objetiva 40/40; pixel-metrics motion mediana 8,06, peor 4,95, sin avisos; escena 1 motion 10,88 → 11,74.
- **Capturas:** `docs/motor-v2/capturas/13-escaleras/` (`antes-contact-sheet.png`, `despues-contact-sheet.png`, `despues-perfil-ciclo.png`: perfil puro durante un ciclo, `descartado-tres-cuartos.png`, `despues-guion-contact-sheet.png`).
- **Pruebas:** `tools/ai/climb-smoke.ts` ampliado: el pie de apoyo va exactamente sobre su peldaño, ningún pie bajo el suelo, huesos de longitud constante, rodilla hacia delante, continuidad entre pasos, rodilla doblada < 115°, determinismo. tsc OK, check-desktop sin fallos, tools/check.mjs 54/54.
- **Riesgos:** el guion `escaleras-reto-25-7-2.json` usa `run` en el beat 1 (no `climb`): el vídeo publicado no cambia y para ver escalones el guion debe pedir `climb`; al fundir de `climb` a otra acción los peldaños desaparecen de golpe (las piernas sí se funden); los peldaños que bajan por debajo del suelo se ven como una placa fina; el catálogo de capacidades de la app sigue diciendo que `climb` no dibuja escalones (cierto para el cartoon por defecto).

**Resumen:**
1. Mejoró: el personaje realista sube escalones procedurales con flexión real de cadera y rodilla; ya no parece correr en el sitio.
2. QA objetiva 40/40, sin frames oscuros; métricas de píxel estables.
3. Siguiente paso: cámara con inercia y profundidad de campo determinista en planos cerrados (pendiente 5).

## 2026-12-01 12:20, iteración 14: cámara con inercia y profundidad de campo en planos cerrados (`look: 'cinematic'`)

- **Qué:**
  - `KeyframeEngine.sampleInertial`: suavizado gaussiano centrado (sin retraso respecto a la voz) de los tracks de cámara; nunca cruza un keyframe `step`, así que los cortes siguen siendo cortes. Función pura del tiempo (determinista);
  - `ConfiguredCamera`: con `look: 'cinematic'` la posición usa σ = 0,12 s y el `lookAt` σ = 0,16 s (el operador sigue al sujeto con algo de retraso aparente). Además añade un `EffectComposer` con desenfoque de lente de capa fina enfocado al `lookAt` y el tone mapping ACES del renderer (el composer lo desactiva). `dofStrength(distancia)`: 0 en planos medio y general (≥ 7), sube con el acercamiento hasta 12 px (sin saltos);
  - `src/videos/bridge/lensblur.ts` pasa a `src/engine/effects/lensblur.ts` (lo reutilizan Bridge y el motor). El look por defecto (cartoon de la app) no cambia.
- **Por qué:** pendiente 5 del encargo (PLAN.md, puntos 3 y 7).
- **Medida** (props.json de escaleras-reto-25-7-2 copiado a scratch, sin ejecutar build.mjs):
  - pixel-metrics: brillo medio igual (± 0,6), contraste igual, sin `darkStart` ni avisos; motion mediana 10,61 → 10,24 (cámara más suave);
  - con el fondo de degradado liso el desenfoque apenas se ve; con desenfoque forzado (prueba de un fotograma, revertida) el órgano en foco queda nítido y el cuerpo de detrás se suaviza: el efecto está activo y es determinista (patrón fijo, sin ruido).
  - QA objetiva: 34/40 antes y después. `subjectFraming` se calcula sólo desde props (no depende de este cambio): las escenas 2-5 son los acercamientos al órgano (commit ac0eac8) que dejan la cabeza fuera por arriba a propósito.
- **Capturas:** `docs/motor-v2/capturas/14-camara-inercia-dof/` (`antes/despues-contact-sheet.png`, `antes-despues-primer-plano.png`, `prueba-dof-forzado.png`).
- **Pruebas:** `tools/ai/camera-inertia-smoke.ts` (sin retraso, llega al destino, aceleración más suave que los keyframes, un corte sigue siendo corte, determinismo, DOF sólo en planos cerrados). tsc OK, check-desktop 442/0, tools/check.mjs 55/55.
- **Riesgos:** render algo más lento en look cinematic (dos pasadas de convolución + multisampling 4); la QA objetiva marca 34/40 en este guion por los primeros planos de órgano (regla de encuadre frente a intención del plano: decidir si `framing` debe aceptar planos de órgano); la inercia sólo actúa en cámaras con tracks.

**Resumen:**
1. Mejoró: la cámara cinematográfica acelera y frena con suavidad y los planos cerrados ganan profundidad de campo determinista.
2. Sin frames oscuros ni cambio de brillo; suites en verde.
3. Siguiente paso: personaje 2D profesional (pendiente 6).

## 2026-12-01 13:10, iteración 15: personaje 2D profesional (`appearance.lineStyle: 'clean'`)
- **Qué:**
  - `Character.tsx` / `Hand.tsx`: estilo `clean` (opcional; `sticker` sigue por defecto, la app no cambia): sin halo blanco ni textura de cera, línea de tinta de 7 px, extremidades con piel y contorno (antes palos negros), y **sombreado cel en 2 tonos** para camiseta, pantalón, cabeza, pelo y zapatillas (la forma en tono de sombra violeta al 30 % y encima la misma forma desplazada hacia la luz, recortada a sí misma; general para cualquier forma);
  - `SquashStretch.ts` (nuevo, puro): aplasta al tocar el suelo y estira con la velocidad a partir del bote vertical de la pose (`offsetY`), con área conservada y pies anclados; `Character3D.tsx` lo aplica sólo en `clean` y rasteriza la textura al doble (2016×2640) para que los primeros planos no se pixelen;
  - esquema (`appearance.lineStyle`), catálogo de capacidades y `tools/claude-studio/build.mjs` (el modo 2D usa `clean`, con los mismos planos).
- **Por qué:** pendiente 6 del encargo (PLAN.md punto 8).
- **Medida** (props.json de `escaleras-reto-25-7-2-2d` copiado a scratch y la misma copia con `lineStyle: 'clean'`; sin ejecutar build.mjs):
  - antes: textura de cera que se pixela y titila en los acercamientos, halo blanco grueso, brazos y piernas de palo; después: línea limpia, volumen por sombra en 2 tonos, extremidades con piel;
  - pixel-metrics: motion mediana 29,4 → 23,5 (la cera generaba ruido entre frames), brillo y contraste iguales, mismos avisos `BOTTOM_BUSY` que antes; sin frames oscuros.
  - QA objetiva: 34/40 antes y después (idéntica: `subjectFraming` sólo depende de props; las escenas 2–5 son los acercamientos al órgano que cortan la cabeza, ya anotado en la iteración 14).
- **Capturas:** `docs/motor-v2/capturas/15-2d-profesional/` (`antes/despues-contact-sheet.png`, `antes-despues-primer-plano.png`).
- **Pruebas:** `tools/ai/clean-2d-smoke.ts` (nuevo, registrado): sticker intacto, clean sin cera ni halo, recortes de sombra en las 6 formas, squash < 0,97 y stretch > 1,02 en `run`, acotado, área conservada, determinismo, esquema. tsc OK, check-desktop 442/442, tools/check.mjs 56/56.
- **Riesgos:** rasterizar al doble cuesta más por frame en el 2D limpio; los brazos no llevan sombra propia (sólo contorno); el acercamiento al órgano en 2D sigue cortando la cabeza (el cambio de encuadre `HEAD_TOP` en build.mjs que está sin commitear en el árbol no es de esta iteración y sólo cubre el realista).

**Resumen:**
1. Mejoró: el personaje 2D tiene línea limpia, sombreado en 2 tonos, extremidades con volumen y squash & stretch, nítido en primeros planos.
2. Sin frames oscuros; QA objetiva igual que antes (34/40 por los planos de órgano); suites en verde.
3. Siguiente paso: órganos con material húmedo/translúcido integrado con la luz cinematográfica (pendiente 7).

## 2026-12-01 14:20, iteración 16: órganos húmedos, poses del realista y tests 3× más rápidos (pendientes 7 y 8 + procesos)
- **Qué** (3 subagentes en paralelo, revisados y fusionados por el coordinador):
  - **Órganos húmedos** (`AnatomyMaterial.tsx`, `SceneRenderer.tsx`, `Brain3D.tsx`): con look `cinematic`, `meshPhysicalMaterial` con clearcoat 1 / 0,12, sheen cálido 0,25 y borde fresnel cálido aditivo (subsurface falso, reutiliza `RIM_GLSL`). Sin transmission (pase extra y oscurece con ANGLE). Contexto `WetOrgans` dentro del ThreeCanvas. Sin el look, material idéntico (cartoon de la app intacto);
  - **Realista sentado/sentadilla/tumbado/16:9** (`CartoonCharacter3D.tsx` → `realisticLegs`, `realisticSeatTop`; `RealisticShoe.soleBottom`): la silla flotaba 0,158 (estaba dentro del grupo elevado con la altura del cartoon) → apoyada; hueco asiento–glúteos 0,085 → 0; suelas a 0,12 del suelo al sentarse y en sentadilla → 0 (el descuento de suela sólo se aplicaba de pie); tronco tumbado 0,025 → 0. En 16:9 el encuadre estaba bien; la hoja de contactos salía deformada (`visual-check.mjs`, celdas con el aspecto real);
  - **Procesos**: `mechanism-staging.componentWorldPoints` recalculaba las esquinas de cada pieza cientos de veces por escena → caché por contenido (`partCorners`). Benchmark de la freidora 72 s → 21 s con props/video/shots idénticos byte a byte; **check-desktop 97 s → 31 s**. `tools/studio/run.mjs`: `publish` registra el resultado por plataforma (`stages.publish.status: partial`, `pending`, `errors`), la ficha pasa a `scheduled` aunque falle Instagram, el reintento sólo repite lo pendiente y `reconcile` saca de `seo` una ficha con ledgers (fallo del DIRECTOR_LOG 11:40). Test `desktop/studio-publish.test.cjs` (sin red, 8 ms).
  - Además se commiteó aparte el trabajo del director de las 11:40 que estaba sin commit (`organPush` con `HEAD_TOP` y repetición de capturas en el runner).
- **Medida** (props.json de escaleras-reto-25-7-2 copiado a scratch; no se ejecutó build.mjs): 35/35 capturas en 38 s; brillo por escena igual (± 0,1), bordes +0,003 en las escenas con órganos, sin frames oscuros. QA objetiva 34/40, igual que antes: `subjectFraming` sale de las props antiguas (acercamientos al órgano anteriores a `HEAD_TOP`); las fichas nuevas ya se construyen con la regla nueva.
- **Capturas:** `docs/motor-v2/capturas/16-organos-humedos/`, `docs/motor-v2/capturas/17-realista-poses/` (antes/después 9:16 y 16:9, zoom de apoyos, props y generador).
- **Pruebas:** `tools/ai/organ-wet-material-smoke.ts` y `tools/ai/realistic-poses-smoke.ts` (nuevos, registrados), `desktop/studio-publish.test.cjs`. tsc OK (14 s), check-desktop 443/443 (31 s), tools/check.mjs 58/58 (131 s).
- **Riesgos:** medida de órganos a escala 1/3 (sin render completo); músculos y nervios siguen con su material; arrodillado realista con la rodilla flotando ~0,12 y `benchSupine` baja ~0,12 (en curso en la iteración 17); la caché de esquinas se invalida por contenido (JSON de las piezas), así que una pieza mutada en sitio también se recalcula.

**Resumen:**
1. Mejoró: órganos con aspecto húmedo en el look cinematográfico, el realista apoya bien sentado, en sentadilla y tumbado, y la publicación parcial ya no atasca la ficha.
2. check-desktop 3× más rápido (97 → 31 s) con salida idéntica; suites en verde y sin frames oscuros.
3. Siguiente: smokes en paralelo, rodilla y banco del realista, y acercamiento al órgano sin cortar la cabeza también en 2D.

## 2026-12-01 14:35, iteración 17: smokes en paralelo, rodilla y banco del realista, y acercamiento 2D sin cortar la cabeza
- **Qué** (3 subagentes en paralelo):
  - **Procesos** (`tools/check.mjs`): los pasos (tsc + 57 smokes) se ejecutan con concurrencia `max(2, hilos − 2)`, `--jobs N` para ajustarla (`--jobs 1` = serie); salida por paso, resumen y `out/checks/latest.json` iguales; `--fail-fast` deja de lanzar pasos y espera a los que están en curso. Ningún smoke escribe en rutas fijas compartidas (se revisó uno a uno), así que ninguno va forzado en serie;
  - **Realista arrodillado y banco** (`CartoonCharacter3D.realisticLegs`): en posturas de rodilla el apoyo pasa de la suela a la rótula; la tibia pivota con el pie hasta que la punta toca el suelo (ángulo de tobillo conservado). Con el tronco apoyado (banco o tumbado) el cuerpo baja la diferencia de espesor de espalda realista y los pies se recolocan en el suelo con IK de dos huesos; el banco se compensa como la silla;
  - **2D** (`build.mjs` → `HEAD_2D`, `organPush`): la regla de coronilla dentro del plano se aplica también al muñeco 2D; la franja superior puede tapar el pelo pero no la cara, y la coronilla debe caber también tras el último acercamiento lento. El realista sale idéntico byte a byte (dos guiones regenerados).
- **Medida:**
  - tools/check.mjs **131 s → 32 s** (58/58); check-desktop 31 s (444/444); tsc OK;
  - arrodillado: rótula +0,117 → 0; `hipFlexorStretch`: rodilla +0,129 y pie delantero +0,236 → 0 y 0; press de banca: banco flotando +0,097 y hueco espalda–banco ~0,08 → apoyados. Cartoon idéntico (cmp de frames);
  - 2D (escaleras-reto-25-7-2 en 2D, props regeneradas en scratch con `compose()` y captions en caché): QA objetiva **34 → 40/40** (`subjectFraming` 4 → 10). El órgano ocupa menos (16–19 % → 11–12 % del alto), a cambio de ver cara y órgano a la vez;
  - realista (props antiguas de escaleras-reto-25-7-2): 35/35 capturas en 39 s, sin frames oscuros; 34/40 sin cambios (props anteriores a la regla de encuadre).
- **Capturas:** `docs/motor-v2/capturas/18-realista-rodilla-banco/` (zoom antes/después de arrodillado, banco y flexor), `docs/motor-v2/capturas/19-2d-organo-cabeza/`.
- **Pruebas:** `realistic-poses-smoke` ampliado (rótula y punta en el suelo fotograma a fotograma, espalda sobre el banco, longitudes exactas), `organ-push-framing.test.cjs` con caso 2D.
- **Riesgos:** check.mjs en paralelo usa ~10 procesos tsx + tsc (con otros agentes cargando la máquina, bajar con `--jobs`); `lie` realista también baja ~0,08 (sin captura con cama); en 2D el órgano del acercamiento es más pequeño y la base del diafragma roza los subtítulos; `HEAD_2D` depende de la caja que estima la QA (`spatial.actorShape`).

**Resumen:**
1. Mejoró: la suite de smokes tarda 4× menos, el realista apoya la rodilla y la espalda donde toca, y el 2D ya no corta la cabeza al acercarse al órgano (QA 40/40).
2. Suites en verde, sin frames oscuros, cartoon de la app idéntico.
3. Siguiente: órgano más grande en los acercamientos 2D, material húmedo en músculos y nervios, y reutilizar el bundle de Remotion en las capturas de QA.

## 2026-12-01 15:05, iteración 18: músculos y nervios húmedos, caché del bundle de QA y un intento descartado en 2D
- **Qué:**
  - **Músculos y nervios** (`RigMuscle3D`, `PeripheralNerve3D` → `AnatomyMaterial`): la misma regla de material húmedo que los órganos en el look `cinematic`; el nervio con `coat 0,5` (vaina más mate). `AnatomyMaterial` admite `emissive`, `coat` y `side` opcionales, compatibles;
  - **Capturas de QA** (`tools/ai/bundle-cache.mjs`, `visual-check.mjs`, `review-batch/session.mjs` con `serveUrl` y `concurrency` opcionales): el bundle se cachea en `node_modules/.cache/shortsstudio-bundle/<huella>` (ruta + tamaño + mtime de src/, public/, config y package*; conserva 3). Test `desktop/bundle-cache.test.cjs`.
  - **Descartado:** agrandar el órgano 2D durante el acercamiento (`growFlatOrgans`). Llegaba al 16–17 % del alto pero la tráquea entraba en la boca y el corazón tapaba el labio; con el techo bajo la barbilla (57 % del alto) y los subtítulos al 66 % sólo caben ~9 %, así que el órgano no crece sin tapar la cara. Revertido; capturas en `docs/motor-v2/capturas/21-descartado-2d-organo-grande/`. Para agrandarlo hay que cambiar el plano (órgano a un lado de la cara o subtítulos más bajos en esos planos), no la escala.
- **Medida:**
  - look por defecto: músculo y nervio sin diferencia visible (PSNR 92 y 99 dB); cinematic: el nervio cambia de forma visible (23 dB), el músculo poco (58 dB, queda pequeño en `xray`); brillo medio y fracción de negro iguales;
  - capturas de QA: el bundle son ~4,5 s y la captura ~1 s/frame (un `renderStill` con página nueva por frame); 39,8 s → 35 s en caliente. Capturar con 2–4 páginas a la vez baja a 22–27 s, pero hay frames que difieren en ±1 de luma: queda opcional (`VISUAL_CHECK_CONCURRENCY`), por defecto en serie;
  - escaleras-reto-25-7-2 (realista, props antiguas): 35/35 capturas en 34 s, sin frames oscuros, 34/40 como antes; 2D con props regeneradas en scratch: 40/40.
- **Capturas:** `docs/motor-v2/capturas/20-musculos-nervios-humedos/`, `docs/motor-v2/capturas/21-descartado-2d-organo-grande/`.
- **Pruebas:** `organ-wet-material-smoke` ampliado (músculo y nervio idénticos sin el look, clearcoat 1 y 0,5 con él), `bundle-cache.test.cjs`. tsc OK, check-desktop 445/445 (30 s), tools/check.mjs 58/58 (29 s).
- **Riesgos:** la huella del bundle usa mtime (un `touch` fuerza un bundle de más; dependencias sólo vía package-lock); la vena del nervio vira un poco a malva en cinematic; los músculos del personaje realista también se ven húmedos en cinematic.

**Resumen:**
1. Mejoró: músculos y nervios integrados con la luz cinematográfica como los órganos, y las capturas de QA reutilizan el bundle.
2. Se descartó agrandar el órgano en el acercamiento 2D porque tapaba la cara; suites en verde y sin frames oscuros.
3. Siguiente: capturar la QA con una sola página (`renderFrames` o una página reutilizada) para bajar de 1 s/frame, y un plano 2D con el órgano a un lado de la cara.

## Iteración 19 (2026-12-01, 15:09–): procesos 2-4× más rápidos, acento por escena, realista tumbado y pelvis esculpida
- **Qué:**
  - **Captura de QA** (`review-batch/session.mjs` → `shootAll`): `renderFrames` con lista de frames en una sola página (antes un `renderStill` con página nueva por frame). Test `desktop/review-session.test.cjs`.
  - **Bug del motor encontrado al reutilizar la página:** `CinematicWorld` y `CinematicFloor` creaban un objeto `uniforms` nuevo al cambiar el acento y three no lo relee en un material ya compilado → en el render secuencial (el vídeo final) el fondo y el suelo de todas las escenas arrastraban el acento de la escena 1 (comprobado en un frame del `video.master.mp4` publicado). Arreglo: `key` derivada de los colores. Auditoría de todo `src/`: no hay más casos; test estático `desktop/shader-uniforms-key.test.cjs`. **A partir de ahora cada escena se ve con su acento**: cambio visible respecto a lo publicado.
  - **mechanism-staging/scene-metrics:** caché de esquinas por identidad (WeakMap) validada por campos geométricos, senos/cosenos precalculados por transformación y vectores 3D sin closures.
  - **Render del director** (`tools/claude-studio/render.mjs`): `--concurrency=4`.
  - **camera-director en 16:9:** la banda de títulos se medía con 1080 de ancho fijo (un título ocupaba el 64 % del cuadro horizontal) y el margen de botones de Shorts se aplicaba también en horizontal (sujeto desplazado). Ahora depende del aspecto; 9:16 idéntico en 33 vídeos. Test `desktop/camera-director-aspect.test.cjs`.
  - **Realista tumbado:** cama procedural (colchón, base, almohada), tronco a la altura del colchón y piernas largas sin atravesarlo; **pelvis esculpida** (lathe elíptico que continúa el torso y gira con la postura): sin escalón cintura-cadera ni bloque al tumbarse. Cartoon idéntico byte a byte.
  - **2D:** plano con el órgano ampliado junto a la cara (`organAside`, ~20 % del alto, sin tapar cara ni subtítulos). **Opcional** (`organLayout: 'aside'` en el guion) porque la mano del gesto puede pisar el órgano y se corta el brazo del lado de la cara; en corrección.
- **Medida:**
  - captura QA de escaleras (35 frames, bundle en caché): 35,5 s → 8,1 s; frames 32/35 idénticos byte a byte, el resto ±1 de luma;
  - benchmark freidora: ~20 s → 6,8 s, props/video/shots idénticos byte a byte;
  - render final de escaleras: 74 s → 43–45 s (PSNR 52 dB frente a c=2, auditoría `issues: []`); c=6 bajó a 37,6 dB sin causa conocida y c=8 es más lento;
  - check-desktop 30 s → 17 s (456/456); tools/check.mjs 58/58 en 41 s con la máquina cargada; tsc OK;
  - QA objetiva escaleras (props antiguas): 34/40 como antes (framing de escenas 2–5, conocido); 2D aside: 40/40 en 3 guiones.
- **Capturas:** `docs/motor-v2/capturas/22-qa-una-pagina-acento/`, `23-realista-tumbado-cama/`, `24-2d-organo-junto-cara/`, `25-realista-pelvis-esculpida/`.
- **Riesgos:** el acento por escena cambia el aspecto respecto a vídeos ya publicados; c=4 usa más GPU (volver a 2 si hay pérdidas de contexto WebGL); el único vídeo 16:9 (`30-minutos-corriendo`) saldría con otra cámara si se reencuadra; la pelvis gira con `pose.lean` (no con `extraLean`/twist); `RealisticMaterial` podría arrastrar el `kind` si una parte cambia de tipo sin remontarse (no visto).

**Resumen:**
1. Mejoró: QA 4,4× más rápida, render 40 % más rápido, benchmark 3× más rápido y tests en la mitad; y se arregló un bug real (el acento de la escena 1 se arrastraba en el vídeo final).
2. Realista tumbado sobre una cama y pelvis esculpida; 16:9 bien encuadrado; plano 2D de órgano grande disponible como opción.
3. Siguiente: activar `organAside` por defecto en 2D cuando no pise la mano ni corte el brazo; investigar por qué c=6 pierde PSNR (posible estado entre frames).

### Iteración 19, segunda parte (15:40–16:10)
- **Muñeco 2D con un frame de retraso** (`Character3D.tsx`): la textura SVG se pinta en un `onload` asíncrono y `invalidate()` no repinta con `frameloop: "never"` → cada frame mostraba la pose del anterior (invisible en vídeo, pero la QA en una página capturaba la pose de la muestra previa: «surprised» en vez de reposo). Ahora `advance()`. Tripa 25/25 y escaleras 32/35 idénticos byte a byte frente a `renderStill` (resto ±1 de luma). Captura 4,2 s frente a 21–28 s. Test estático en `desktop/review-session.test.cjs`.
- **Pelvis realista que sigue al tronco** (inclinación de gestos, rueda sobre el apoyo, gira con las caderas al andar) y **músculos anclados a la pelvis** (glúteo mayor, recto femoral, isquiotibiales y aductores con `onPelvis`); cartoon idéntico. Capturas en `25-realista-pelvis-esculpida/waist-before-after.png` y `26-gluteo-con-pelvis/`.
- **`organAside` 2D** al ~20 % del alto en 27/32 escenas (gesto antes del acercamiento, plano hasta 1,25×, banda del hook, cerebro que brota al nombrarse). Sigue **opcional** (`organLayout: 'aside'`); el subagente recomienda activarlo por defecto tras revisar un render completo.
- `RealisticMaterial` con `key={kind}` (caso raro de shader obsoleto).
- **Descartado:** render del director por API con bundle cacheado (sólo ~5 s de 45). **Aclarado:** el «c=6 a 37,6 dB» era código distinto entre renders (otros commits a mitad de medida); con el mismo código c=2 y c=6 difieren lo mismo que dos renders c=2 (~64–66 dB mínimo). Se mantiene c=4.
- **Pruebas:** tsc OK, check-desktop 462/462, tools/check.mjs 58/58.
- **Ojo:** al capturar desde E: Remotion descargó por su cuenta Chrome Headless Shell (131 MB, binario oficial que usa Remotion). Los vídeos 2D ya publicados llevaban el retraso de un frame en el muñeco.
- Siguiente: revisar un render 2D completo con `organLayout: 'aside'` y decidir si pasa a ser el valor por defecto; `gestureHand`/amplitud para cartoon2d en `src/` para que la mano se aparte sin pasar a reposo.

## Iteración 20 (2026-12-01, 16:09–): procesos más rápidos, 2D con órgano al lado por defecto, realista sin segundo glúteo y medida de cabeza realista corregida
- **Qué (un commit por mejora, 6 subagentes en tandas de 3):**
  - **[C] Suites:** sintaxis de check-desktop en paralelo, smokes con `node --import tsx` en vez de `npx --yes tsx`, los lentos primero en el pool, tsc incremental (caché en `node_modules/.cache/tsc`). Los dos stills de determinismo de `mechanism-smoke` en paralelo se **revirtieron**: con el bundle sin caché los dos procesos chocan en la caché de rspack (`State lock mismatch`, visto en la verificación final).
  - **[C] mechanism-staging:** puntos en mundo cacheados por firma de transformación y geometría validada una vez por medición (`withCornerSession`); salida del benchmark idéntica (sha256 de props/video/shots).
  - **[C] Runner (`tools/studio/run.mjs`):** captura de QA y render se saltan si props, voz, script y código (HEAD + diff) no cambiaron (`<out>/.runner-cache.json`; el render sólo se cachea si pasó la auditoría y el mp4 sigue igual). Test `desktop/studio-runner-cache.test.cjs`.
  - **[B] `organAside` por defecto en 2D vertical** (`organLayout: 'center'` lo desactiva): órgano ≥ 18 % del alto en 27/32 escenas (2/32 en el pecho), 0 caras tapadas, 40/40 en 8 guiones.
  - **[B] Pelo bajo la caja de cifra en 2D:** la franja llega al borde real de la caja (número + rótulo), se protege la punta del pelo (`hairTop`) y el plano abierto sube cámara y mirada (`bandLift`). 27/48 escenas con cifra corregidas; 66/66 sin cifra idénticas.
  - **[A] Realista:** la raíz del muslo gira con la pelvis y no sobresale de la concha (sin «segundo glúteo» en hinge 6,2 cm, sentadilla 2,7 cm, correr 1,6 cm); fondo de la pelvis en superelipse (sin esquina en hinge); con piernas musculadas la raíz avanza en vez de encoger (sin «cuello»); espalda 12 % más profunda con musculatura del tronco y apoyo en banco/cama por el punto más bajo real (el deltoides ya no se hunde en la tabla). Revisión musculada de silla, sentadilla, gestos, cama y brazos en banco sin defectos; smoke de regresión. Cartoon idéntico byte a byte en todos.
  - **[A] Medida de la cabeza realista** (`desktop/spatial.cjs → realisticHeadBox`): el modelo espacial usaba la caja del cráneo cartoon desplazada por las piernas ×1,45 (coronilla 3,63 frente a ~2,89 real) → «cabeza cortada» falsa en todo primer plano de pecho realista. Afecta a QA y autoencuadre sólo con `realism: 'realistic'`. Dos aserciones de `camera-subject-framing.test.cjs` codificaban el error y se reescribieron (tronco +0,2165 en vez de cabeza).
  - **[A] Tráquea** (`Lungs3D`): af05b54 la había alargado a y=2,925 pero todas las colocaciones usan la caja de pulmones hasta 2,4 → tapaba nariz y boca del realista en primeros planos. Ahora acaba en `TRACHEA_TOP = 2.4`; test `desktop/organ-placement-sync.test.cjs`.
  - **[A/B] Hook que no pisa la frente:** en el acercamiento al órgano (`organPush`, 3D y 2D center) mientras el hook sigue en pantalla, la franja superior pasa a ser el borde real del hook (`hookBand`, por líneas estimadas) y el tope incluye las manos alzadas de la acción (`spatial.actorAt`); 2D aside usa también `hookBand`. Sólo cambia la escena 1 cuando hook y acercamiento coinciden; resto idéntico; 40/40 en 9 capturas.
  - **Investigado sin cambios:** el no determinismo de locomoción (PSNR 96–102 dB entre renders) es del GPU/ANGLE: mismo hash de escena (matrices, materiales, geometría) en cada ejecución y PNG distintos sólo en bordes de las rayas transparentes de `GaitGround`; con SwiftShader idénticos. Comparar renders de locomoción con tolerancia (±1 nivel). `verifyProps` ya usaba `process.execPath` (0,77 s).
- **Medida:**
  - check-desktop 17 → 11 s (469 tests); tools/check.mjs 28 → 15–17 s (58); tsc 14 → 10 s; benchmark freidora `build()` 6,7 → 4,5 s.
  - Runner: una reanudación con las mismas entradas se ahorra la captura (~2 min) y el render (1–2 min) según los tiempos del DIRECTOR_LOG (estimado, no medido con una ficha real).
  - QA objetiva: escaleras 34 → 40/40 (también con las props antiguas copiadas: el fallo era de medida); sentadilla 36 → 40, corazón 32 → 40, hipo 32 → 40; los 9 guiones con subjectFraming 10/10.
- **Capturas:** `docs/motor-v2/capturas/27-2d-aside-defecto/` … `35-hook-sin-pisar/`.
- **Verificación final:** check-desktop 471/471 (8 s con caché caliente), tsc OK (12 s), tools/check.mjs 58/58 (18 s).
- **Riesgos:** en la escena 1 con hook largo el plano cerrado queda más abierto (proteína 3D casi plano general); los planos de partida durante el hook y las escenas 1 sin órgano (`shot()`) no tienen la regla; los 2D nuevos se verán distintos de los publicados (órgano al lado; plano más alto con cifra); en `center` con cifra el corazón baja a ~8 % del alto; las líneas del rótulo de la cifra se estiman por caracteres (`shortcut`); la caché del runner ignora archivos sin seguir en git; la tráquea toca justo la mandíbula del realista (sin margen si sube ORGAN_DY); `componentWorldPoints` devuelve arrays congelados; el lint (`npm run lint`) da 47 problemas preexistentes, ninguno en archivos tocados hoy.


**Resumen:**
1. Mejoró: suites ~35 % más rápidas, benchmark de la freidora 6,7 → 4,5 s y el runner ya no repite captura ni render al reanudar; QA objetiva 40/40 en los guiones que daban 32–36 (fallo de medida de la cabeza realista).
2. 2D con el órgano grande al lado por defecto, sin pelo bajo la cifra ni cara bajo el hook; realista sin segundo glúteo, con glúteo redondo, banco musculado correcto y tráquea bajo la barbilla.
3. Siguiente: regla del hook también en planos de partida y escenas sin órgano; `keepGestures` con pista de `lookAt` (manos que rozan el borde lateral); stills de mechanism-smoke en paralelo con bundle compartido.

## Iteración 21 (2026-12-01 17:09–17:25, ventana corta)
- **Cambios:**
  - **[C] mechanism-smoke** (`tools/ai/mechanism-smoke.ts`): empaqueta una vez con `bundle-cache.mjs` y renderiza los dos stills de determinismo con `renderStill` en paralelo sobre el mismo `serveUrl` (sin carrera de rspack). 14 → 3,6 s en caliente; 13,5 s con caché fría. Hashes idénticos en 4 ejecuciones.
  - **[A/B] Banda del hook en la escena 1** (`tools/claude-studio/build.mjs`): en escenas sin órgano con `shot()`, mientras se ve el hook la cámara retrocede por su eje (`hookFit`) lo justo para que coronilla y manos (`handPoints`) queden bajo `hookBand` y los pies sobre la franja de subtítulos (`subTop`, 2 líneas estimadas: `shortcut`); al acabar el hook vuelve al plano original en 0,6 s (`hookReturn`, `sampleKeys`). Plano medio: sólo sube. Plano de partida con órgano: sube a la banda (`bandLift` con puntos). Escenas 2+ y 16:9 idénticas.
  - Primer intento descartado (visto en captura): subir la cámara sin alejar → pies tras los subtítulos; segundo: alejar toda la escena → personaje pequeño tras el hook.
- **Medida:** escaleras-reto-25-7-2 recompuesto en scratch con `compose()` y captions en caché (sin voz, sin build.mjs sobre la carpeta con ledgers): sólo cambia `scene-1` en 3D (2D idéntico en este guion). QA objetiva 40/40 antes y después; 35/35 capturas en 9–13 s. Capturas: `docs/motor-v2/capturas/36-hook-plano-partida/`.
- **Pruebas:** `desktop/organ-push-framing.test.cjs` (hook de 5 y 6 líneas × 3D/2D × 6 acciones, pies sobre subtítulos, vuelta exacta al plano sin hook tras hookEnd+0,6 s). check-desktop 473/473, tsc OK, tools/check.mjs 58/58.
- **Riesgos:** con hook largo el personaje ocupa ~23 % del alto durante el hook y la vuelta (z≈17 → 7 en 0,6 s) es un empuje rápido; si la escena 1 acaba antes de hookEnd+0,6 s se queda alejada; hasta ~60 keyframes de cámara más en la escena 1. Sin cambios en `tools/studio/run.mjs`/`studio-runner-cache.test.cjs` (había cambios sin commit de otra sesión; no se tocaron).

**Resumen:**
1. mechanism-smoke 14 → 3,6 s con salida idéntica.
2. La escena 1 ya no pisa la cabeza con el hook ni tapa los pies con subtítulos; después recupera su plano.
3. Siguiente: `keepGestures` con pista `lookAt`; empuje de vuelta más suave si el salto de distancia es grande; medir c=6 vs c=4.

## Iteración 22 (2026-12-01 23:05–23:30, ejecución manual pedida por el usuario, G0)
- **Diagnóstico (antes, 10 frames por ciclo, `capturas/37-marcha-2d-frontal/antes-*`):** el muñeco 2D está de frente pero caminar/correr giraban las piernas en el plano de la imagen: piernas en tijera lateral (los pies patinaban de lado ~±40 px), rodillas que se doblaban hacia fuera, al caminar ningún pie se levantaba y el bote subía con las piernas abiertas (al revés que en la marcha real, donde la cadera está más baja en el doble apoyo); al correr, `rotation: 8` ladeaba todo el cuerpo de lado (no es inclinación hacia delante), sin fase de vuelo real y con los antebrazos cruzados.
- **Cambio (regla general, todas las escenas 2D con `walk`/`run`):**
  - `Character.tsx`: props sagitales `left/rightHipFlex`, `left/rightKneeFlex`, `left/rightArmSwing`, `left/rightElbowFlex` que la vista frontal ve escorzadas (segmento·cos ángulo), y `hipDrop` (desplaza el `viewBox`). Con todo a 0 el SVG es idéntico (asertado).
  - `frontalGait.ts`: curvas de cadera/rodilla por fase (caminar 1,0 s, apoyo 60 %; correr 0,66 s, apoyo 35 %, ~30 % de vuelo), interpolación coseno con bucle exacto; la cadera baja exactamente lo que se acorta la pierna más larga en apoyo (el pie de apoyo no se mueve), vuelo parabólico entre despegue y contacto; brazos en oposición con codo a ~90° al correr.
  - `characterAnimations.ts`: `walk`/`run` usan la marcha; `offsetY` y `rotation` a 0; `bounce()` (offsetY + 2,5·hipDrop) alimenta el squash & stretch de `Character3D`.
  - Rodilla de balanceo al caminar exagerada (75° frente a ~60°) para que se lea de frente.
- **Medida:** pie lateral 0 px de deslizamiento (antes ±40); pie de balanceo sube >35 px al caminar y >70 px al correr; ambos pies en el aire >8 px en vuelo. QA objetiva 40/40 sobre copia de las props de `caminata-japonesa-2d` (40/40 capturas, 53 s). check-desktop OK (14 s), tools/check.mjs 60/60 (29 s), tsc OK.
- **Pruebas:** `tools/ai/frontal-gait-smoke.ts` (registrado en `tools/check.mjs`); `clean-2d-smoke` usa `bounce()`.
- **Riesgos:** el braceo al caminar se ve poco de frente; la inclinación del tronco al correr no existe en vista frontal; al final del apoyo el talón se despega unos px (intencionado); `ARM_2D.walk/run` de build.mjs queda conservador. Los vídeos 2D nuevos con walk/run se verán distintos de los publicados.

**Resumen:**
1. Caminar y correr 2D ya no patinan ni hacen tijera: pie de apoyo fijo, rodilla que sube en el balanceo, bote en la fase correcta y vuelo al correr.
2. Capacidad general con smoke; sin cambios en 3D ni en la app.
3. Siguiente: braceo más legible y vista 3/4 del muñeco 2D para la inclinación; luego G1 y G2.

## 2026-12-02 10:15 · Iteración 23 (franja del director 10:00–11:30: sólo medición y revisión)
- Sin cambios de código: la publicación de las 11:00 está en curso de preparación. No había render activo ni LOCK.
- **Árbol sucio ajeno**: `EditorialChips.tsx` (`figureFontSize`), `tools/studio/run.mjs` (outDir `-2d` y render con esa carpeta), `tools/check.mjs` (+`figure-fit-smoke`), `desktop/studio-runner-cache.test.cjs` y `tools/ai/figure-fit-smoke.ts` sin seguimiento. Son del director (franja de la tarde del 01-12, ya verificados por él: check.mjs 59/59). No se tocan ni se hace commit de ellos aquí; conviene que el director los confirme para no mezclarlos con commits del motor.
- **G6 (medida)**: los dos últimos mp4 tienen el mismo encode (H.264 High L4.0, 1080×1920, 30/1 fps, yuv420p, AAC 48 kHz estéreo 128k, faststart, ~2,9 Mb/s). `proteina-cuanta-sirve` falló en IG (contenedor IN_PROGRESS >13 min) y `caminata-japonesa-2d` falló en la subida pero el contenedor quedó FINISHED y se publicó con `resume`. Conclusión: el encode no explica el fallo; es procesamiento intermitente de Meta. Único hallazgo de encode: GOP de hasta 8,3 s (keyint 250 por defecto de x264); Meta recomienda GOP cerrado de 2–5 s.
- **Resumen:**
  1. Ventana del director: sólo revisión; nada roto ni cambiado en el motor.
  2. G6: encode correcto; el fallo de IG es intermitente y el arreglo útil es de flujo (sondear contenedor y `resume` automático) más GOP de 2 s.
  3. Siguiente iteración (fuera de franja): G6 en código, luego G1 y G2.

## 2026-12-02 10:30 · Iteración 24 (franja del director 10:00–11:30: sólo medición y revisión)
- Sin cambios de código ni de `GUIONES.md` (el director la usa para la publicación de las 11:00). Sin renders activos; LOCK escrito y borrado.
- **G5 (análisis)**: `docs/motor-v2/G5-temas-instagram.md`. Cruce de STATS_LEDGER con los guiones publicados: los Reels de 76/53/43/43 likes (sacudida hípnica, temblor en flexiones, bostezo contagioso, flato) abren con una sensación involuntaria que el espectador ha sentido; los de 3–8 (café, energética, chicle) explican qué hace una sustancia. Duración (17–41 s) y longitud de la primera frase no separan. Matiza APRENDIZAJES («deporte») para Instagram: pesa el «me ha pasado».
- **Resumen:**
  1. Ventana del director: sólo análisis; motor intacto.
  2. G5: regla de tema propuesta (sensación involuntaria vivida, pregunta en segunda persona sobre la sensación), con muestra de 11 Reels.
  3. Siguiente (fuera de franja): pasar la regla a GUIONES.md, G6 en código (GOP 2 s + sondeo/resume del contenedor IG), G1 y G2.

## 2026-12-02 10:35 · Iteración 25 (franja del director 10:00–11:30: sólo revisión)
- Sin cambios de código. Sin renders activos (sólo procesos de Playwright MCP). LOCK escrito y borrado.
- **G1 (diseño)**: el scope `yt-analytics.readonly` ya está concedido, así que retención media, % visto, compartidos y suscriptores se pueden medir sin pedir permisos; Instagram tiene ya un sondeo de insights (`discover.mjs`) que se puede llevar a `cli.mjs stats`. Plan concreto en PLAN.md («Diseño de G1»), con ventana nueva de 72 h y `null` (no 0) cuando Analytics aún no tiene datos.
- **Resumen:**
  1. Ventana del director: sólo revisión; motor intacto.
  2. G1 queda diseñado y sin bloqueo de OAuth para YouTube; IG depende de si el token tiene `instagram_manage_insights` (no se pide).
  3. Siguiente (fuera de franja): implementar G1 en tres pasos, luego G6 en código y G2.

## 2026-12-02 11:10 · Iteración 26 (franja del director 10:00–11:30: sólo revisión)
- Sin cambios de código ni de `GUIONES.md`. Sin renders activos (sólo procesos de Playwright MCP). LOCK escrito y borrado.
- **Diseño de G2/G3/G4/G7** sobre `compose()` en PLAN.md: órgano visible en el frame 0 y nunca `idle` al empezar (G2); última escena que vuelve a la pose de cámara inicial para el bucle y GUIONES a 20–30 s (G3); `point` + entidad `text` «Envíaselo a…» al cierre (G4); acercamiento extremo al órgano en la escena central (G7). Falta un modelo interior de órganos para el «zoom al interior» real.
- **Resumen:**
  1. Ventana del director: sólo revisión; motor intacto.
  2. G2/G3/G4/G7 quedan diseñados con su test y orden de trabajo.
  3. Siguiente (fuera de franja, desde las 11:30): G6 en código, G1, y después G2+G4 en `compose()`.

## 2026-12-02 12:09–12:50 · Iteración 27 (fuera de franja: G6, G1, G3, G2, G4, G7, G0)
- Sin renders activos al empezar; LOCK escrito y borrado. Cinco commits, cada uno con suites en verde: check-desktop 495/495 (10 s), tsc OK (19 s), tools/check.mjs 60/60 (19 s).
- **G6** (`render.mjs`): GOP cerrado de 2 s (`-r 30 -g 60 -keyint_min 60 -sc_threshold 0`). Medido con ffprobe sobre una prueba: keyframes en 0/2/4/6/8 s, High, 30/1. **Runner**: el reintento de una publicación parcial ya no se queda sin hacer nada cuando existe el ledger de Instagram: si hay contenedor, `resume` y, si está en ERROR/EXPIRED, `retry` (nunca un `publish` nuevo). Era el fallo repetido de la ficha que quedaba en `seo`/`scheduled` con `upload_failed`. Test en `studio-publish.test.cjs`.
- **G1** (`metrics.mjs`): nueva ventana de 72 h y campos `avgViewPct`, `avgViewSec`, `shares` y `subsGained` (YouTube Analytics, `tools/social/yt-analytics.ts`, sin scopes nuevos). Instagram añade `reach`, `views`, `shares`, `saved` y `avgWatchMs` (`cli.mjs stats` → `insights`). Si falta un dato se guarda `null`, nunca 0. Test `studio-metrics.test.cjs`. **Para el usuario:** los insights de IG requieren `instagram_manage_insights`; no se ha pedido. Si falta, `insightsError` lo dirá. Las APIs reales no se han probado.
- **G3** (`GUIONES.md` y `compose()`): guiones de 20–30 s (55–80 palabras), con el hook terminado antes de 1,5 s y una última frase que enlaza con la primera. `loopBack()`: en sus últimos 0,6 s, la última escena vuelve a la pose de cámara del frame 0. Si la mano que señala no cabe en esa pose, se prioriza la mano (pequeño salto en el bucle). Para desactivarlo, `loop:false`. Capturas en `capturas/28-g3-bucle/`.
- **G2** (`compose()`): en la escena 1 con órgano, el órgano está desde el frame 0 y el plano arranca ya cerrado (`closeStart`). Sin órgano, nunca empieza en `idle` y la cámara se mueve desde el primer frame. Avisa si la primera frase acaba después de 1,5 s (hoy salta en todos los guiones: hipo 1,92 s y escaleras 7,44 s).
- **G4** (`compose()`): la última escena acaba en `point` con el texto «Envíaselo a quien lo necesite» (`script.shareTo` lo cambia; `cta:false` lo quita). `qa.cjs` revisa también las entidades `text` en las zonas seguras.
- **keepGestures**: una pista de `lookAt` constante ya no desactiva la regla (pendiente del PLAN). Con eso, la escena 1 de hipo deja de cortar las manos de `surprised`, a cambio de un plano algo más abierto (×1,48). Capturas en `capturas/27-g2-g4-hook-cierre/`.
- **G7** (`compose()`): en la escena central (o en la intermedia con órgano más cercana), acercamiento y pulso ×1,3 del órgano durante unos 2,2 s, sincronizado con la cifra. Para desactivarlo, `wow:false`. En 3D el plano apenas se cierra, porque lo limita la coronilla. En 2D el plano se **abre** (z 4,8 → 6,3) para que el pico quepa sin pisar la cara. Funciona, pero no es el «plano más cerrado» del diseño. Capturas en `capturas/29-g7-wow/`.
- **G0** (marcha 2D): el braceo se lee de frente. Diferencia de altura entre muñecas: al caminar 21 → 81 px; al correr 85 → 122 px. Al correr, el tronco se inclina 14° (la cabeza baja 48 px). El pie de apoyo sigue en 0 px y el bucle es exacto. Capturas en `capturas/27-braceo-2d/`.
- **QA objetiva** (compose con captions en caché, sin voz): 40/40 en hipo 3D, tripa 3D, escaleras 2D y caminata 2D.
- **Riesgos:** el texto del CTA es blanco y sin caja, y se lee algo pequeño. En 3D el bucle no es exacto cuando hay plano cerrado de órgano y además se señala. Los hombros encogidos al correr no están hechos (habría que tocar `Character.tsx`). El `chrome-headless-shell` falló en el subagente de G0 (capturó con Edge), pero `visual-check` funcionó aquí.

**Resumen:**
1. Crecimiento: hook desde el frame 0, cierre que invita a compartir, bucle, momento wow y guiones de 20–30 s, todo como reglas de `compose()` con test.
2. Medida y fiabilidad: métricas de retención y compartidos a 1/24/72 h, GOP de 2 s y reanudación automática de Instagram.
3. Siguiente: el plano wow en 2D más cerrado (órgano al lado sin abrir el plano), una caja o un tamaño mayor para el texto del CTA y acortar los hooks de los guiones a menos de 1,5 s.

## 2026-12-02 13:09–13:51 · Iteración 28 (fuera de franja: G4, G0, G7 2D, pendientes 7 y 8)
- Sin renders activos al empezar; LOCK escrito y borrado. Cinco commits; al final, con todo junto: check-desktop 496/496 (11,5 s), tsc OK (11,9 s), tools/check.mjs 60/60 (15,4 s). QA objetiva 40/40 en tripa 3D, hipo 3D, escaleras 2D, caminata 2D y caminata cinematic.
- **G4** (`a39c04f`): la entidad `text` admite un `box` opcional, que dibuja una caja oscura con borde de color. Sin `box` se ve igual que antes. El CTA sube de 64 a 84 px, lleva caja amarilla y `ctaBand` cuenta el relleno. Capturas en `capturas/38-cta-legible/`.
- **G0** (`e07feaa`): cintura escapular 2D viva. El hombro adelantado se protrae y sube, y el de atrás se retrae (contra-rotación respecto a la pelvis). Diferencia de altura entre hombros: de 0 a 4,9 px al caminar y de 0 a 12,3 px al correr. `RUN.period` pasa a 2/3 s, que son 20/40 frames exactos, y la respiración va ligada a la zancada: el bucle cierra exacto. El rebote ya cumplía las fases y ahora lo vigila el smoke. Capturas en `capturas/40-hombros-carrera-2d/`.
- **G7 2D** (`bb554da`): el wow 2D ya no abre el plano (z 6,18 → 4,67 en escaleras y 5,98 → 4,67 en caminata). `organAside` admite `maxH` y el pico se calcula contra FACE_2D. Para que quepa el pulso ×1,3, el órgano en reposo queda en el 16–17 % del alto, frente al ~20 % anterior. `ARM_2D` cubre ahora las manos con los hombros nuevos (walk 410 → 391, run 367 → 323). Las props 3D salen idénticas byte a byte. Capturas en `capturas/41-wow-2d-cerrado/`.
- **Pendiente 8** (`cabdbff`): la silla flotante ya no se reproduce. Sentado, sentadilla y tumbado tienen hueco 0 en 9:16 y en 16:9. El fallo real estaba en sentarse en el suelo: la pelvis flotaba 0,196 u y los talones 0,143 u, y ahora ambos quedan a 0. Lo arregla `realisticLegPass`, que comparten el renderer y los smokes. Capturas en `capturas/42-realista-poses/`.
- **Pendiente 7** (`bdb7d73`): translucidez falsa en los órganos con look cinematic. Hay contraluz en los bordes y luz que entra en la sombra con tinte de sangre, ambas por cada luz direccional. Sólo suma luz: el brillo sube entre +0,14 y +0,23 y no aparecen frames oscuros. Render 0,24 → 0,25 s/frame, dentro del ruido. El cartoon no cambia. Capturas en `capturas/39-organos-humedos/`.
- **Riesgos:** en el wow 2D el órgano en reposo es algo más pequeño y el pico roza el pelo. Al bajar al suelo, durante unos 3 frames la pierna puede quedar hasta 0,006 u bajo el suelo. Músculos y nervios también reciben la translucidez, pero no se ha medido. Los subagentes compartían el scratch y se borraron archivos entre ellos: en adelante, cada uno debe usar su propia subcarpeta.

**Resumen:**
1. Crecimiento: CTA legible con caja y wow 2D más cerrado, sin pisar la cara.
2. Motor: hombros 2D vivos con bucle exacto, realista apoyado en el suelo y órganos translúcidos ligados a la luz.
3. Siguiente: la cama presente desde el inicio al tumbarse, `actorShape` para el realista sentado, hooks de menos de 1,5 s y el bucle exacto en 3D al señalar.

## 2026-12-02 14:09–14:35 · Iteración 29 (fuera de franja: cama, bucle 3D, actorShape, carrera 2D, caché del bundle)
- Sin renders activos al empezar; LOCK escrito y borrado. Cinco commits de código. Al final, con todo junto: check-desktop 500/500 (10,3 s), tsc OK (13,8 s), tools/check.mjs 60/60 (17,2 s). QA objetiva 40/40 en hipo 3D, tripa 3D, escaleras 2D y caminata 2D (compose sin voz + visual-check de los cuatro en 53 s).
- **Cama desde el frame 0** (`6fa7717`): en el realista que pasa de pie a tumbado (o al revés) la cama está opaca y fija desde el inicio, sin fundido. Para que las piernas no atraviesen el colchón, el cuerpo de pie espera junto a la cama (`bedside`) y sólo se desplaza a ella entre el 65 % y el 90 % de la transición, cuando las piernas ya superan el colchón; los pies no patinan. Tumbado, la pose final es idéntica a la anterior. Smoke `realistic-poses-smoke` en los dos sentidos. Capturas en `capturas/43-cama-desde-inicio/`.
- **G3 bucle exacto en 3D al señalar** (`21f30fc`): si la mano que señala no cabe en la pose del frame 0, el brazo vuelve a reposo justo antes de los últimos 0,6 s y la cámara acaba exacta en el frame 0 (diferencia del último keyframe 0,100 → 0,000 en hipo y tripa; 0 frames con la mano fuera). Señala ~1,55 s en vez de 2,5 s. En 2D no cambia nada. Capturas en `capturas/44-bucle-3d-point/`.
- **actorShape por postura** (`6e41258`): el modelo espacial ya conoce `lie`, `hinge` y los estiramientos, y une las posturas de `postureCycle` y de los tracks de postura. De pie sale idéntico.
- **G0 carrera 2D** (`83761bf`): hombros elevados de forma sostenida al correr (+4,0 px sobre caminar, antes +1,05) y codo más cerca de 90° (rango 54–126° → 70–110°). Caminar idéntico (200 poses comparadas). Capturas en `capturas/45-hombros-carrera-tension/`.
- **[C] caché del bundle** (`6eef327`): dos subagentes rompieron la caché compartida al capturar a la vez (carpeta con `index.html` sin `bundle.js`). Ahora cada proceso empaqueta en una carpeta temporal y la publica con un rename atómico, y una caché sin `bundle.js` se rehace. Tests de carrera en `bundle-cache.test.cjs`.
- **Segunda ronda (14:23–14:35):** `0816277` el modelo espacial incluye la cama y el cuerpo de pie a su lado (`bedside`), así que el autoencuadre ya no corta cuerpo ni cama (en la prueba, 1 crítico de cabeza cortada → 0; 594 combinaciones sin cama salen idénticas a HEAD). Capturas en `capturas/46-encuadre-bedside/`. `8fe2e03` el bucle empalma también la acción: en los últimos 0,35 s el personaje vuelve a la acción del frame 0 (hipo y tripa: `surprised`) si no es locomoción y la mano cabe; escaleras 2D sin cambios (`climb`). Capturas en `capturas/47-bucle-pose/`. Verificación final: check-desktop 502/502, tsc OK, check.mjs 60/60, QA 40/40 en los cuatro vídeos.
- **Riesgos:** la sombra de contacto del cuerpo de pie junto a la cama sigue en `position` (habría que moverla con `sideX` dentro de `CartoonCharacter3D`). Las constantes de la cama están duplicadas en `spatial.cjs` (con comentario a su origen). `postureCycle` con `lie` sigue sin cama. En el bucle, la expresión no empalma (no es animable por pista). Los hooks de los guiones siguen > 1,5 s (hipo 1,92 s, escaleras 7,44 s, caminata 6,88 s).

**Resumen:**
1. Crecimiento: el bucle 3D cierra exacto aunque el cierre señale.
2. Motor: cama presente desde el inicio, modelo espacial por postura y carrera 2D con hombros y codos más creíbles.
3. Procesos: la caché del bundle ya aguanta capturas en paralelo. Siguiente: sombra de contacto con `bedside`, expresión animable para empalmar la cara en el bucle y hooks < 1,5 s.

## 2026-12-02 15:09–15:45 · Iteración 30 (fuera de franja: cara en el bucle, sombra junto a la cama, ciclo con cama, tiempo de captura)
- Sin renders activos al empezar (sólo procesos de Playwright MCP); LOCK escrito y borrado. Un commit de código (`6a8c1fc`). Con todo junto: check-desktop 503/503, tsc OK, tools/check.mjs 60/60. QA objetiva 40/40 en hipo 3D, tripa 3D y caminata 2D (compose sin voz con captions en caché + visual-check).
- **Expresión animable por pista (G3/A)**: una pista `expression` en el personaje cartoon3d hace un fundido de 0,35 s (`expressionFrom`/`expressionBlend`, análogos a `actionFrom`/`actionBlend`); la cara realista interpola cejas, párpados, sonrisa y ojos. `loopBack()` la usa: la última escena acaba con la cara del frame 0. Hipo real: frame 0 `surprised`, última escena `happy` → pista que vuelve a `surprised` en 3,97 s. Diferencia de parámetros faciales último frame/frame 0: 1,40 → 0; salto máximo por frame 0,2 (sin fundido sería 1,40). En 2D no se emite (el esquema no admite expresión). Tests: `studio-compose-hook.test.cjs` y `action-blend-smoke`.
- **Sombra de contacto con `bedside`**: el personaje cartoon3d dibuja su propia sombra, desplazada con el mismo `sideX` que el cuerpo (`EntityRenderer` ya no la dibuja para cartoon3d; 2D igual que antes). Antes quedaba hasta 1,24 u lejos de los pies, bajo la cama; ahora coincide con el cuerpo. Mismo tamaño y opacidad.
- **`postureCycle` con `lie`**: `realisticLegPass` resuelve el ciclo como `rigAt` (to → posture, from → postureFrom): cama desde el frame 0, cuerpo junto a ella y piernas que no atraviesan el colchón también en ciclos (antes, sin cama en todo el ciclo). Smoke `realistic-poses-smoke` ampliado (ciclos stand↔lie, lie↔stand, sit↔lie; sombra = origen del cuerpo con 5 giros × 2 tamaños). Capturas en `capturas/48-sombra-bedside-ciclo/` (sólo después; el antes está medido).
- **[C] Tiempo de captura de QA (medida, sin cambio)**: `visual-check` (35 frames, bundle en caché) tarda ~10 s a c=1: ~5,5 s de stills y ~4,5 s de arranque, `selectComposition`, evidencia de píxeles y contact sheet (ffmpeg ~0,4 s). c=4 baja a ~8 s, pero sus píxeles difieren de c=1, y c=6/8 ni siquiera son reproducibles entre ejecuciones: se mantiene c=1 por comparabilidad. El coste grande es el bundle en frío (72 s), ya cacheado por huella.
- **Riesgos:** el fundido de cara sólo se ha comprobado numéricamente (sin captura del último frame). `calfStretch` sigue sin leer `postureCycle`. Dos subagentes editaron `CartoonCharacter3D.tsx` a la vez; el diff final se revisó y las suites pasan, pero conviene asignar archivos disjuntos.

**Resumen:**
1. Crecimiento: el bucle 3D empalma ya cámara, acción y cara.
2. Motor: sombra que acompaña al cuerpo junto a la cama y ciclos de tumbarse con cama.
3. Procesos: la captura de QA está ya en su mínimo determinista (~10 s); subir concurrencia rompería la comparabilidad.

## Iteración 31 — 2026-12-02 (17:53–18:15, cierre de la iteración interrumpida de las 15:21)

- La iteración de las 15:21 dejó sin commit (editado 15:22–15:26, LOCK caducado) la **expresión en el personaje 2D**: el esquema ya admite `expression`/`expressionFrom`/`expressionBlend` en `cartoon2d`; `Character.tsx` dibuja cejas, ojos y boca por expresión (añade `confused`) con fundido; sin expresión explícita la cara la deriva la acción (sonrisa abierta sólo en `wave/dance/thumbsUp/flex/celebrate`, el resto neutra; antes siempre `happy`). `compose()` pasa la expresión del guion al 2D y `loopBack()` empalma también la cara en 2D.
- Esta ejecución empezó a las 17:53 (ventana de director desde las 18:00), así que sólo **verificó** ese diff: tsc OK (69 s), check-desktop 503/503 (11 s), tools/check.mjs 59/60 → 60/60 tras repetir, QA objetiva 40/40 en escaleras 2D, caminata 2D e hipo 3D (compose sin voz + visual-check). Capturas en `capturas/49-expresion-2d/` (sólo después).
- **[C] Flake de `bundle-cache.mjs`**: `mechanism-smoke` falló con ENOENT porque la poda hacía `statSync` sobre una temporal de otro proceso que desaparecía entre `readdir` y `stat` (smokes en paralelo). Ahora ignora las entradas que ya no existen. Repetido: OK.
- Ojo: las props guardadas de `escaleras-reto-25-7-2` dan 36/40 (encuadre 6) porque son de un compose antiguo; recompuestas dan 40/40. Para medir, recomponer siempre.

**Resumen:**
1. Crecimiento/2D: el muñeco 2D ya actúa con la cara (sorpresa, esfuerzo, duda, alegría) y el bucle empalma la cara.
2. Procesos: eliminado un fallo intermitente de la caché de bundle en smokes paralelos.
3. Sin cambios nuevos de motor en la ventana del director; siguiente: pendiente 7 (órganos húmedos/translúcidos) y 8 (realista sentado/tumbado/16:9).

## Iteración 32 — 2026-12-02 (18:08–18:20, ventana del director: sólo medición)

- Sin renders activos (sólo Playwright MCP); LOCK escrito y borrado. Sin cambios de código por la ventana de las 19:00.
- **[G3] Empalme del bucle medido** (hipo y tripa 3D, compose sin voz con captions en caché + visual-check, 16 s y 7 s): QA objetiva 40/40 en ambos. Pose, brazos y encuadre del último frame coinciden con el frame 0, pero SSIM primer/último frame = 0,65 (hipo) y 0,63 (tripa). Lo que rompe el bucle: **el fondo** (ámbar cálido en la escena 1, violeta en la última) y **el órgano** (visible al inicio, ausente al final). El CTA y los subtítulos son esperables. Capturas lado a lado en `capturas/50-medida-bucle/`.
- **[G2/G3] Auditoría de los 10 guiones** (compose de todos): 9/10 tienen la primera frase por encima de 1,5 s (1,92–7,44 s; sólo tripa cumple) y sólo 3/10 duran 20–30 s (hipo 21,1, tripa 21,1, corazón 22,3; el resto 34–137 s). El motor ya avisa; el fallo es editorial (guiones antiguos), no de `compose()`.

**Resumen:**
1. El bucle 3D empalma pose y encuadre, pero no el fondo ni el órgano: siguiente mejora de G3.
2. Hooks y duración: la regla está en el motor; falta aplicarla en los guiones (9/10 incumplen el hook).
3. Sin cambios de motor en la ventana del director.

## Iteración 33 — 2026-12-02 (19:08–19:20, ventana del director: sólo revisión)

- Sin renders activos (ningún proceso remotion/build.mjs); LOCK escrito y borrado. Sin cambios de código por la ventana de las 19:00.
- **Revisión `postureCycle`**: el pendiente de la iteración 30 ya está cerrado (commit da8ed5d): `calfWall`, `realisticLegPass` y `rigAt` pasan todos por `effectivePosture`, y `desktop/spatial.cjs` incluye `postureCycle.from/to`. Se retira del plan.
- **[G3] Causa del fondo distinto en el bucle**: `compose()` asigna `accent: ACCENT[i % ACCENT.length]` (build.mjs:486), así que la última escena casi nunca tiene el acento de la primera. Arreglo propuesto (mínimo y general): con bucle activo, la última escena usa `ACCENT[0]`, o un fundido de acento en los últimos ~0,5 s si el renderer lo admite. Medida de éxito ya fijada: SSIM primer/último frame sin overlays > 0,85.

**Resumen:**
1. Revisión sin código por la ventana del director.
2. `postureCycle` en soportes: ya hecho; plan corregido.
3. G3: localizada la causa del cambio de fondo en el bucle; listo para implementar fuera de ventana.

## Iteración 34 — 2026-12-02 (20:08–20:25)

- Sin renders activos; LOCK escrito y borrado. Se encontró sin commit el cambio del director de las 19:20 (`beat.muscles` y repeticiones sostenidas de `bicepsCurl`, ya verificado por él): commit c226c3d.
- **[G3] Bucle que empalma entorno y órgano** (`loopBack` en build.mjs): el último plano usa el acento de la escena 1 (entorno y luz; antes `ACCENT[i % n]` cambiaba el fondo) y, si no tiene órgano propio y la postura coincide, el órgano del frame 0 vuelve con un fundido en los últimos 0,6 s. Medido con compose sin voz + visual-check, sin subtítulos: SSIM entre el primer y el último frame en hipo 0,67 → 0,79 y en tripa 0,67 → 0,78. Lo que queda es la caja del CTA, que se espera. Tests en `studio-compose-hook.test.cjs`. Capturas en `capturas/52-bucle-acento/`.
- **[C] Runner** (`tools/studio/run.mjs`, etapa `direction`): rehace props.json si cambia la huella de guion + build.mjs + voz y la voz está en caché, sin pasos manuales como el del DIRECTOR_LOG de las 19:20. Nunca gasta voz. Las fichas sin huella sólo la guardan. Test en `studio-runner-cache.test.cjs`.
- **[A] `walk`/`run` del realista** (subagente opus): sin `locomotion` explícita usan el ciclo de `Locomotion` en el sitio (rodilla en el balanceo, pie bloqueado, braceo contralateral, peso lateral). `shotCadence` elige una cadencia natural cuya fase no se repite en los cuartos del plano: antes el ciclo de 1,09 s coincidía con el muestreo de la QA y los 5 frames salían iguales. Movimiento: run-full 1,81 → 3,1; walk-full 1,82 → 1,96 (de frente la zancada va en profundidad y cuenta poco). `action-blend-smoke` mide ahora la zancada entre tobillos porque `legSwing` vale 0 por diseño. Capturas en `capturas/51-walk-3d/`.
- **[G0] Braceo 2D** (subagente opus): la mano adelantada sale mayor por perspectiva (`handDepth`), cruza hacia la línea media y el codo va más flexionado al correr. Escala de las manos adelantada/atrasada: 1,21/0,87 al caminar (antes 1/1). Smoke nuevo `arm-swing-2d-smoke`. `ARM_2D.walk` pasa de 391 a 386; no se ajustó al alcance medido porque el plano se cerraba y cortaba los pies. Capturas en `capturas/53-braceo-2d/`.
- Verificación: tsc OK; check-desktop 509/509 (11 s); tools/check.mjs 61/61 (28 s); QA objetiva 40/40 en hipo 3D, escaleras y caminata 2D, todos recompuestos sin voz.

**Resumen:**
1. Crecimiento: el bucle ya vuelve al mismo fondo y al mismo órgano (SSIM 0,67 → 0,79).
2. Motor: el realista camina y corre con un ciclo biomecánico legible en la QA, y el 2D bracea de frente.
3. Procesos: el runner rehace las props solo cuando cambian el guion o la composición.

## Iteración 35 — 2026-12-02 (21:08–21:20)

- Sin renders activos; LOCK escrito y borrado. Tres subagentes en paralelo sobre archivos disjuntos.
- **[B] Plano de partida 2D con órgano** (`9c52ebd`, build.mjs rama `organAside`): el plano pecho-cabeza fijo dejaba el órgano en reposo bajo los subtítulos y, al correr o caminar, los pies fuera de cuadro; además el plano final (abierto por `ASIDE_OPEN`) quedaba más abierto que el de partida y la cámara se alejaba. Ahora, antes de `t0`, `hookFit` retrocede la cámara lo justo para que el órgano quede ≤ 0,62 y, si hay locomoción, los pies ≤ `subTop`, con el pelo bajo la franja. No se aplica a la escena 1. Caminata 2D, escena 2: órgano 0,72 → 0,36; pies 1,16 → 0,67; la cámara ahora se acerca (7,95 → 7,43). QA objetiva 40/40 antes y después (también flato 2D 40/40). Test en `studio-compose-hook.test.cjs` (falla con HEAD). Capturas en `capturas/54-correr-2d-plano/`.
- **[A] `shotCadence`** (`29a2d27`): maximiza el menor desfase entre las 5 vistas de QA (k = 1..4 cuartos; antes sólo k = 1, cuyo óptimo de medio ciclo repetía la pose en 0/50/100 %). El reloj del personaje mide el plano desde su escena (`SceneShot.tsx`, contexto nuevo). Distancia mínima entre poses QA (rodillas/tobillos): p. ej. walk en escena de 5 s 0,016 → 0,182; run 0,131 → 0,245. Smoke `locomotion-smoke` ampliado (personaje continuo en 2 escenas). **Queda incompleto:** falta envolver `entry.render(...)` con `<SceneShotProvider frames={end-start}>` en `src/engine/director/renderers/EntityRenderer.tsx`; el subagente no tenía permiso para editar `src/engine/director/**` y no lo he hecho yo en su lugar: pendiente de que el usuario lo autorice. Mientras tanto sólo la última escena de un tramo continuo usa su propia duración (el resto, como antes).
- **[C] Runner** (`0996815`): si el guion cambió y la voz ya no está en caché, `direction` se detiene con un aviso en español y no guarda la huella nueva (antes seguía en silencio con voz obsoleta). Test en `studio-runner-cache.test.cjs`.
- Verificación: tsc OK (11 s); check-desktop 510/510; tools/check.mjs 61/61 (14 s).
- Riesgos: el plano de partida 2D al correr es de cuerpo entero (~30 % del alto) hasta el acercamiento; la cadencia de walk/run implícito cambia ligeramente también en personajes no continuos; el salto de fase en los cortes de un personaje continuo sigue (la fase se reinicia por escena).

**Resumen:**
1. 2D: las escenas de correr/caminar ya no arrancan con el órgano y los pies cortados.
2. 3D: los 5 frames de QA de caminar/correr muestran fases distintas (falta una línea en EntityRenderer, pendiente de autorización).
3. Procesos: el runner avisa de voz obsoleta en vez de dirigir con ella.

## Iteración 36 — 2026-12-02 (22:08–22:40)

- Sin renders activos; LOCK escrito y borrado. Cuatro subagentes (3 en paralelo como máximo) sobre archivos disjuntos; yo integré el cableado de `src/engine/director/**` (la carta blanca del 2026-12-01 cubre renderizadores y esquemas, así que el pendiente «necesita autorización» de la iteración 35 queda resuelto).
- **[A] Fase de la marcha continua entre escenas** (`12a946a`): `EntityRenderer` envuelve el personaje con `SceneShotProvider frames={end-start} before={…}`; `characterSpan` (Continuity.ts) devuelve los planos previos del tramo y `characterClock` integra la fase con la cadencia de cada plano. Salto de pose en el corte (rodillas/tobillos): walk 0,185 → 0,082 y run 0,385 → 0,100, por debajo del paso normal entre frames (0,105/0,121). Smokes `locomotion-smoke` y `timeline-boundary-smoke`.
- **[A] Caminar/correr 3D en 3/4 también con órgano** (`c5fef9e`, build.mjs): `facing = 0,5·lado libre` (vertical: izquierda; 16:9: derecha); los órganos y el centro de `organPush` giran con el cuerpo alrededor de la raíz, también la copia del bucle. QA 40/40 antes y después; movimiento mediano 12,08 → 13,02. Test `desktop/studio-compose-gait.test.cjs`. Capturas en `capturas/55-caminar-3-4/`.
- **[G3] El bucle cierra** (`c87bfa1`): medida previa sin la caja del CTA 0,91–0,94 (`capturas/56-bucle-sin-cta/`). Dos causas del personaje desplazado 5–16 px: (1) el micro-movimiento de reposo (rebote, respiración, cabeza, mirada, yaw) con otra fase en el último frame; (2) la inercia de la cámara cinematográfica (gaussiana σ 0,12–0,16 s) se quedaba corta porque la llegada terminaba en `d`. Arreglo: prop animable `restPhase` (0–1) que lleva el reposo a su fase de t=0, rampa en los últimos 0,6 s de `loopBack`; y la cámara llega 0,33 s antes del último frame y se queda quieta. SSIM primer/último sin CTA, hipo: 0,917 → 0,988 (tripa medida por el subagente: 0,913 → 0,996). Sin `restPhase` el rig es idéntico (deepEqual en `action-blend-smoke`).
- **[G0] Doble apoyo al caminar en 2D** (`62d49e2`): la pierna de atrás, escorzada al final del apoyo, quedaba corta y el pie flotaba 6–27 px (0/30 frames con doble apoyo: parecía un saltito). Ahora la punta sigue en el suelo con flexión plantar (`toeReach`, zapatilla escalada en vertical, ≤ 9°). Doble apoyo 0 → 9/30 frames (~29 %); correr sin cambios (vuelo intacto). Smoke `frontal-gait-smoke`. Capturas en `capturas/57-ciclo-2d/`.
- Verificación: tsc OK; check-desktop 514/514; tools/check.mjs 61/61; QA objetiva 40/40 en hipo 3D y caminata 2D recompuestos sin voz.
- Riesgos: en vertical todas las escenas de caminar miran a la izquierda (ya no alternan); la fase arrastrada usa la cadencia nominal de la marcha actual (pasar de run a walk no es exacto); en 2D la zapatilla de atrás se ve algo más alta ~4 frames por paso; queda un repunte de 2,5 px de la cadera tras el contacto al correr en 2D.

**Resumen:**
1. Crecimiento: el bucle ya cierra casi exacto (SSIM 0,99 sin el CTA).
2. Motor: la marcha 3D no salta en los cortes y se ve de 3/4; el 2D camina con doble apoyo.
3. Procesos: pendiente de autorización de la iteración 35 resuelto e integrado.

## Iteración 37 — 2026-12-02 (23:08–23:25)

- Sin renders activos; LOCK escrito y borrado. Tres subagentes en paralelo sobre archivos disjuntos + uno de capturas.
- **[C] CLI de la QA objetiva** (`16b0062`): `node tools/studio/qa.cjs objective <props.json> <vc-dir> [plataformas]` imprime el desglose y sale con 1 si no es 40/40 (antes había que escribir un `node -e`).
- **[A] Plano de cuerpo entero al caminar/correr en 3D con órgano** (`35051dc`, build.mjs): salvo la escena 1 (G2), abre con `hookFit` (pies sobre los subtítulos, coronilla bajo la franja) ~1 s o hasta el acercamiento al órgano; final de escena intacto (G3/G4). Caminata 3D, escenas 2 y 6: pies en el primer frame 1,21 (fuera de cuadro) → 0,665. QA 40/40 antes y después. Test `studio-compose-fullbody.test.cjs`. Capturas en `capturas/59-plano-entero-caminar/`.
- **[G0] Correr 2D sin repunte de cadera** (`e2cdc30`, frontalGait.ts): la clave de rodilla en el contacto la dejaba quieta y la pierna crecía en vertical al empezar el apoyo (+2,54 px; ~6 px con el rebote). `sample()` ahora es cíclica entre la última y la primera clave y la rodilla aterriza flexionándose. Contacto → apoyo medio: baja sin repuntar, 8,7 → 11,2 px. Caminar idéntico. Smoke `frontal-gait-smoke`.
- **[A] Fase arrastrada con la cadencia de cada plano previo** (`eddff24`): `characterSpan.before` lleva la marcha de cada plano (`shotGait`) y `continuousEntities` mezcla la acción en el corte (≤ 0,35 s, sólo transición `none`). Salto en el corte run → walk 0,327 → 0,100 y walk → run 0,288 → 0,100 (paso normal 0,12). Smoke `locomotion-smoke`.
- **[G3] El CTA se funde al final del bucle** (`ae43fb4`): `text` gana `opacity` animable (esquema + `TextOverlay`); con bucle, el CTA pasa de 1 a 0 en los últimos 0,3 s (claves relativas a la entidad) y sigue pleno ≥ 1,5 s (hipo: 2,2 s). El subagente lo resolvió con un corte (`end`) porque no podía tocar `src/`; lo cambié por el fundido. SSIM frame 0/último, hipo 3D: 0,905 → 0,926; el resto de la diferencia es el `hookText` y los subtítulos del frame 0 (franja alta 0,78 → 0,84). Test `studio-compose-loop-cta.test.cjs`. Capturas en `capturas/61-cta-bucle/`.
- **Capturas de verificación**: `capturas/58-cadera-correr-2d/` (antes/después; el plano de pecho no deja ver la cadera, así que la mejora sólo está medida en el smoke) y `capturas/60-mezcla-corte/`: con `transition: none` la mezcla run → surprised es limpia en 0,35 s; **con `cut` (lo que usan las producciones) no se activa**: sigue habiendo salto de gesto en el corte (la fase sí se arrastra).
- Verificación: tsc OK; check-desktop 521/521; tools/check.mjs 61/61; QA objetiva 40/40 (hipo 3D).
- Riesgos: la mezcla de acción en el corte actúa también entre gestos (talk → explain: los brazos se funden en 0,35 s en vez de saltar); el plano entero 3D deja al personaje en ~40 % del alto por la franja de la cifra; un plano previo con `locomotion` explícita no suma fase (atajo anotado).

**Resumen:**
1. 3D: las escenas de caminar/correr enseñan las piernas antes de acercarse al órgano.
2. Animación: correr 2D con el centro de masa bien y sin salto de pose al pasar de correr a caminar entre escenas.
3. Crecimiento y procesos: el CTA se funde para cerrar el bucle; la QA objetiva tiene CLI con código de salida.

## Iteración 38 — 2026-12-03 (00:09–00:40)

- Sin renders activos; LOCK escrito y borrado. Tres subagentes en paralelo sobre archivos disjuntos.
- **[C] Runner concilia publicaciones** (`b5ba508`, run.mjs): `reconcile <id>|--all [--dry]` y `status` (marca «⚠ desalineada»). El `mediaId` de Instagram cuenta como publicado (como `cli.mjs`), un `partial` cuyas plataformas pendientes ya constan en ledger pasa a `done`, y `publish` concilia antes de actuar (si todo consta publicado, se niega; si la ficha quedó en `seo` con algún ledger, sólo publica lo que falta). Sólo lee ledgers. `--all --dry` hoy: sólo `caminata-japonesa` cambiaría (cierra su `partial` de Instagram, ya publicado con resume). Test `studio-runner-reconcile.test.cjs`.
- **[A] Plano entero 3D más grande** (`8db365f`, build.mjs): la franja de la cifra/CTA sólo se reserva si ya está en pantalla durante el plano entero; si no, franja mínima 0,12. Los pies se colocan sobre las líneas reales de subtítulos de ese tramo (`captionLines`, 24 px de aire). Caminata 3D, escenas 2 y 6: alto del personaje 38,6 % / 39,8 % → 54,5 % / 57,2 %; resto del vídeo idéntico. QA 40/40 antes y después. Capturas en `capturas/63-plano-entero-cifra/`.
- **[A] Corte en acción** (Continuity.ts): con `type: 'cut'` y personaje continuo, la actuación sale del gesto anterior en 0,2 s (medido: < 0,15 s se nota el salto; > 0,25 s parece cámara lenta); cámara, posición y tamaño abren ya en el plano nuevo. Salto máximo por frame: talk→explain 0,574 → 0,138, point→talk 0,664 → 0,214, think→wave 0,531 → 0,121. Marcha sin cambios. QA 40/40 (hipo recompuesto). Smoke `locomotion-smoke`. Capturas en `capturas/62-corte-en-accion/`.
- Verificación final: tsc OK (10 s); check-desktop 528/528 (9 s); tools/check.mjs 61/61 (13 s).
- Riesgos: la mezcla de cuerpo en el corte sólo actúa con `realism: 'realistic'` (en cartoon sólo se funde el agarre); desde walk/run el braceo no se mezcla (tirón de brazos 0,34–0,46 en el primer frame); el frame 0 % de cada escena en la hoja de contactos muestra el gesto anterior; `captionLines` copia la agrupación de SubtitleEngine y la coronilla queda a 0,12 (justo bajo la franja tapada).

**Resumen:**
1. Procesos: el runner ya no deja fichas desalineadas tras recuperar una publicación fuera de él.
2. 3D: el plano entero al caminar enseña al personaje ~45 % más grande.
3. Actuación: los cortes con personaje continuo empalman el gesto (corte en acción).

## Iteración 39 — 2026-12-03 (01:09–01:20)

- Sin renders activos; LOCK escrito y borrado. Tres subagentes en paralelo (dos sobre build.mjs en zonas disjuntas).
- **[G3] El hookText vuelve al cerrar el bucle** (`1fb4c06`): `hookText.loopIn` (opcional en VideoSchema; HookTextOverlay entra con el mismo easeInOut que la salida del CTA y acaba a escala 1,08 como en el frame 0). compose() lo pone sólo con bucle, en los últimos 0,3 s. SSIM frame 0 / último: hipo 3D 0,892 → 0,972; caminata 2D 0,731 → 0,853 (queda el brazo que señala y los subtítulos del frame 0). Frame 0 idéntico. QA 40/40 antes y después. Test `studio-compose-loop-cta.test.cjs`. Capturas en `capturas/64-hook-bucle/`.
- **[C] Agrupación de subtítulos compartida** (mismo commit): `src/engine/subtitles/subtitleGroups.ts` (`groupSubtitleWords`), usada por SubtitleParser y por `captionLines` en build.mjs (import del .ts con type stripping de Node). Las constantes de ancho siguen en build.mjs (atajo anotado). Test `subtitle-groups.test.cjs` contra la implementación anterior en todos los captions en caché.
- **[A] Braceo en el corte en acción** (`c116d8d`, CartoonCharacter3D.tsx): `blendRig` mezcla hombro, mano y flexión del codo de las dos poses resueltas y vuelve a resolver el IK (longitudes conservadas); sirve para el braceo de Locomotion. Se quita la condición `realistic`: el cartoon también funde piernas, tronco y cabeza dentro de la ventana; fuera, rig bit a bit idéntico (972 rigs contra HEAD, aspecto por defecto intacto). Tirón de brazos walk/run → talk/explain: realista 0,36/0,46 → 0,11–0,16; cartoon 0,63–1,04 → 0,16–0,18. `action-blend-smoke` pasa de «cartoon sin cambios» a «cartoon se funde» (cambio de comportamiento buscado, no relajación). Caso nuevo en `locomotion-smoke`.
- Verificación: tsc OK; check-desktop 531/531; tools/check.mjs 61/61; QA objetiva hipo recompuesto con el braceo: sale 0 (40/40), captura 25 frames en 23 s.
- Riesgos: a mitad del fundido final se ven hook y CTA a ~50 %; walk → point sigue con pico 0,25–0,50 dentro de la ventana (velocidad propia del gesto) y un giro de codo realista a mitad; en cartoon la mezcla actúa también en cambios de acción dentro de una escena; build.mjs avisa `MODULE_TYPELESS_PACKAGE_JSON` al importar el .ts (Node ≥ 22.18).

**Resumen:**
1. Crecimiento: el bucle vertical cierra casi exacto también con el hook (SSIM 0,97 en 3D).
2. Actuación: sin tirón de brazos al pasar de caminar/correr a hablar, en realista y en cartoon.
3. Procesos: una sola fuente para agrupar subtítulos.

## Iteración 40 — 2026-12-03 (02:09–02:40)

- Sin renders activos; LOCK escrito y borrado. Tres subagentes en paralelo sobre archivos disjuntos.
- **[A] Fase de una `locomotion` explícita arrastrada al corte** (`ffebd11`, Continuity.ts + CartoonCharacter3D.tsx): `shotGait` devuelve la `locomotion` del plano previo y `characterClock` la propaga; el plano siguiente parte de la fase final de ese reloj (cadencia, `start`, `slowMotion`). Salto de rodillas/tobillos en el corte (paso normal 0,10–0,12): walk 0,212 → 0,075; run con slowMotion 0,264 → 0,080; jog → run 0,490 → 0,148. Caso nuevo en `locomotion-smoke`.
- **[G3] Bucle 2D** (`0f642ca`): el personaje `cartoon2d` (Character3D.tsx) acepta `actionFrom/actionBlend` (antes los ignoraba: saltaba entre acciones) y `restPhase`; `loopBack()` permite recuperar walk/run en 2D y pone `restPhase` a cualquier personaje. SSIM frame 0 / último (remotion still, resolución completa), caminata 2D: 0,898 → 0,971; franja del cuerpo 0,833 → 0,950. El CTA sigue pleno 2,1 s señalando. QA 40/40 antes y después. Test nuevo «G3+G4 2d» en `studio-compose-loop-cta.test.cjs` (falla con HEAD); `studio-compose-hook.test.cjs` exigía «el 2D no lleva restPhase» y ahora exige lo mismo que el 3D (cambio buscado). Capturas en `capturas/65-bucle-2d/`. (El 0,853 de la iteración 39 se midió de otra forma; la base comparable es 0,898.)
- **[C] Render** (sin cambios): vídeo completo de escaleras (1076 frames) ≈ 63 s, de ellos 52 s Remotion y 11 s ffmpeg. `--concurrency` 2/4/6/8 dentro del ruido (12 CPU). `-preset veryfast` ahorraría 4,5 s (−8 % total, SSIM 0,997, perfil High): por debajo del umbral del 15 %, no se toca el encode que usa Instagram.
- **[C]** build.mjs silencia sólo el aviso `MODULE_TYPELESS_PACKAGE_JSON` al importar el .ts compartido.
- Verificación: tsc OK (10 s); check-desktop en verde; tools/check.mjs 61/61.
- Riesgos: todo vídeo 2D con varias acciones funde ahora los cambios en 0,35 s (antes saltaba); la forma de la mano y el objeto cambian a mitad del fundido; `mixPose` interpola campos ausentes desde 0 (atajo anotado) y no tiene smoke propio; jog → run queda en 0,148 (cambio de forma de zancada sin mezcla).

**Resumen:**
1. Crecimiento: el bucle 2D cierra casi como el 3D (SSIM 0,97).
2. Motor: sin salto de piernas al cortar desde una locomoción explícita; el 2D ya funde acciones.
3. Procesos: el render está dominado por Remotion (52 de 63 s); el encode no compensa tocarlo.

## Iteración 41 — 2026-12-03 (03:09–03:50)

- Sin renders activos; LOCK escrito y borrado. Tres subagentes en paralelo sobre archivos disjuntos (2D, 3D articulado, medida).
- **[B] Fundido 2D de mano, objeto y cara** (`17aa27a`, Character.tsx + Character3D.tsx): `mixPose` toma los defaults reales de `Character` (`CHARACTER_DEFAULTS`) para campos ausentes; la mano saliente y la entrante se pintan en capas cruzadas (`crossFade`, nunca semitransparente a la vez), el objeto entra/sale con opacidad y escala 0,6→1, y la cara reutiliza `expressionFrom`. Salto máximo por paso dk=0,01: forma de mano 1,0 → 0,02; objeto 1,0 → 0,01; `objectOffsetY` 30 px → 0,15 px. Fuera del fundido, pose idéntica. Smoke `mix-pose-2d-smoke` (falla con HEAD). Capturas en `capturas/66-fundido-mano-2d/`.
- **[A] Gestos de gran recorrido** (`02ea956`, CartoonCharacter3D.tsx `blendRig`): los brazos usan `armK` (perfil de velocidad trapezoidal con la misma aceleración máxima que smoothstep: pico 1,5 → 1,27 × la media) y el codo gira por un único camino (la flexión acompaña a la línea del brazo; se elige la vuelta que deja el codo abajo y hacia fuera). Codo walk→point realista en el corte 0,497 → 0,244; idle→point en pista 0,453 → 0,152; mano −10/15 %. Fuera de la ventana, 2040 rigs idénticos a HEAD. Casos nuevos en `locomotion-smoke` y `action-blend-smoke`. Capturas en `capturas/67-gesto-largo/`.
- **[C] Render por escena** (sin cambios de código; `medidas/render-por-escena.md`): coste casi plano entre escenas (3D 37–49 ms/frame, 2D 58–75); órganos y callouts < 2 %. Un tercio del coste es por píxel y dos tercios fijo por frame. El 2D cuesta +53 % sobre el 3D: candidato, la textura del personaje `clean` de 2016×2640 repintada cada frame (Character3D.tsx:132). c=4/6 frente a c=2: −33/−39 % (claude-studio ya usa c=4; la app de escritorio sigue en c=2 y no se toca).
- Verificación: tsc OK (20 s); check-desktop 532/532 (13 s); tools/check.mjs 62/62 (48 s, con la máquina cargada). QA objetiva: caminata 2D 40/40; escaleras 3D 36/40 (encuadre escenas 3–5) **igual con HEAD**: es su props publicado, compuesto con un build.mjs anterior, no regresión.
- Riesgos: a mitad del fundido 2D se ven dos formas de mano opacas superpuestas (no es morph); la mano `point` del estilo clean puede leerse como otro dedo en planos cerrados (Hand.tsx); en el corte la mano sigue a 0,22–0,28 por frame (la ventana de 0,2 s la fija Continuity.ts); el codo realista gira ~190° en walk→point; `dumbbells`/`bottleOpen` siguen cambiando a mitad.

**Resumen:**
1. 2D: los cambios de acción ya no hacen saltar la mano ni el objeto.
2. 3D: sin vuelta brusca de codo al señalar desde la marcha.
3. Procesos: el render no tiene escena culpable; el 2D es más caro por la textura del personaje.

## Iteración 42 — 2026-12-03 (04:09–04:45)

- Sin renders activos; LOCK escrito y borrado. Tres subagentes en paralelo sobre archivos disjuntos (Hand.tsx, Continuity/blendRig, Character3D.tsx).
- **[B/G4] Mano `point` 2D legible** (`d07813f`, Hand.tsx): la forma antigua (un dedo vertical centrado sobre un bloque, sin nudillos ni pulgar) se leía como el gesto del dedo corazón. Ahora el índice va en el borde del puño, sobresale 60 px sobre tres nudillos escalonados, con pliegues y pulgar recogido; las manos `clean` llevan el cel en 2 tonos del resto del personaje (clipPath con `useId`). En `sticker` (por defecto) sólo cambia `point`. Smoke `clean-2d-smoke` ampliado (falla con HEAD). Capturas en `capturas/70-mano-point-2d/` (también reducida a 60×75 px: se lee).
- **[A] Ventana del corte en acción proporcional** (`048f1ad`, Continuity.ts + blendRig): `cutSeconds` resuelve los dos rigs en el frame del corte y usa `clamp(recorrido/3, 0,2, 0,35)` s (nunca más de media escena; sólo `cartoon3d`). El sentido de giro del codo se decide sobre una referencia fija para que la ventana larga no lo invierta. Mano por frame: walk→point 0,258/0,270 → 0,173/0,165; run→point 0,222/0,277 → 0,164/0,169; idle→point 0,253 → 0,152; talk→explain y think→wave siguen en 0,2 s, idénticos. 2560 rigs fuera de la mezcla idénticos a HEAD. `locomotion-smoke` endurecido (mano ≤ 0,18, antes 0,28; codo ≤ 0,2) y caso de proporcionalidad.
- **[C] Textura 2D clean 2016×2640 → 1632×2136** (`dd41289`, Character3D.tsx): 1,26× el alto en pantalla del plano más cerrado (antes 1,56×, sobraba). −17/−22 % ms/frame en las escenas 2D clean (proporción medida con la máquina cargada; alternando variantes, 3–6 repeticiones). SSIM 0,9995 / PSNR 47 dB en el plano más cerrado. Cartoon por defecto (1008×1320) intacto. Capturas en `capturas/68-textura-2d/`.
- Verificación: tsc OK (11 s); check-desktop en verde; tools/check.mjs 62/62. QA objetiva con escaleras recompuesto en scratch (`compose()` + captions en caché, sin voz): 2D 40/40 (captura 10 s), 3D 40/40. Las props publicadas de escaleras 2D dan 34/40 por `subjectFraming`, igual que antes (props antiguas).
- Riesgos: la mano señala siempre hacia arriba en pantalla (la dirección la da el brazo); la luz del cel de la mano izquierda queda espejada; los pares medios (walk→talk cartoon, talk→point) pasan de 0,2 a 0,22–0,24 s; Continuity resuelve 2 rigs más por personaje en los 0,35 s tras un corte; con un plano 2D más cerrado que el de escaleras, la textura de 1632 quedaría por debajo de 1,25×.

**Resumen:**
1. Crecimiento (G4): el gesto de señalar del cierre 2D ya no se puede leer como un gesto obsceno.
2. 3D: los gestos largos tras un corte ya no saltan (mano ≤ 0,17 por frame).
3. Procesos: el 2D clean renderiza ~20 % más rápido sin pérdida visible.

## Iteración 43 — 2026-12-03 (05:09–05:40)

- Sin renders activos; LOCK escrito y borrado. Cuatro subagentes (tres en paralelo y un cuarto de medida al quedar hueco) sobre archivos disjuntos.
- **[C] Textura 2D clean según el plano más cerrado** (`1512c3e`): `cleanTextureSize(size, minCameraDistance)` en Character3D.tsx elige entre 3 escalones fijos (1344×1760, 1632×2136, 2016×2640) el menor con alto ≥ 1,25× el alto en pantalla (FOV 40°). compose() rellena `minCameraDistance` por escena (mínimo sobre los keyframes de posición de la cámara, tras `loopBack`) sólo en 2D; nuevo campo opcional en el esquema del personaje. Escaleras 2D recompuesto: escenas 1–2 bajan a 1344, 4–5 suben a 2016 (antes quedaban a 0,85× del alto en pantalla). Tiempo de captura igual (9,3–9,6 s), SSIM ≥ 0,9997 por frame, QA 40/40. Test `studio-compose-texture.test.cjs`, smoke `clean-texture-smoke`. Capturas en `capturas/72-textura-2d-plano/`.
- **[B/G4] Mano `point` 2D que sigue al antebrazo** (`936735e`, Character.tsx + Hand.tsx): `pointWrist` gira la mano hacia el antebrazo con la muñeca limitada a 60° (con el brazo alto sigue apuntando arriba; con el antebrazo hacia cámara, vertical). La luz del cel se calcula deshaciendo giro y espejo: ambas manos iluminadas desde arriba-izquierda (antes la izquierda, desde la derecha). Ángulo índice-antebrazo en el CTA 103° → 60°. QA escaleras 2D 40/40; el dedo no sale del encuadre. `clean-2d-smoke` ampliado (falla con HEAD). Capturas en `capturas/71-mano-2d-luz-direccion/`.
- **[C] Coste fijo por frame** (sin cambios de código; `medidas/coste-fijo-frame.md`): el JS de línea de tiempo/continuidad/subtítulos es 0,1 ms/frame (0,25 %); `key={JSON.stringify(config)}` sólo corre al montar. El coste fijo es la captura de Chrome (`Page.captureScreenshot`, ~59 ms fijos a c=1); escena vacía cuesta lo mismo. Ningún flag de la CLI ahorra ≥ 15 % sin cambiar la imagen (png +54 %, vulkan +12 %, 2 procesos × c3 −11 %). El 2D escala peor con la concurrencia (captura 222–232 ms a c=4 frente a 93 en 3D): la textura del personaje se sube en cada frame porque el SVG cambia siempre (respiración, boca).
- Verificación: tsc OK; check-desktop en verde; tools/check.mjs 63/63.
- Riesgos: `minCameraDistance` sólo mira keyframes (no puntos intermedios de la interpolación; atajo anotado) y supone 1080×1920; el CTA 2D señala ahora en diagonal arriba-derecha (cambio visible en todos los cierres 2D); en el fundido de `point` a otro gesto las dos capas tienen giros distintos; un subagente dejó posiblemente un `chrome-headless-shell` huérfano (no se pudo cerrar con taskkill: revisar en la sesión principal).

**Resumen:**
1. 2D: la textura del personaje se ajusta al plano (nítida de cerca, ligera de lejos).
2. Crecimiento (G4): el dedo del cierre 2D señala siguiendo el brazo, con luz coherente.
3. Procesos: el render está limitado por la captura de Chrome, no por el motor; sin flag que lo arregle.

## Iteración 44 — 2026-12-03 (06:09–06:35)

- Sin renders activos (un `chrome-headless-shell` huérfano de la iteración 43, que hace una captura estática; no es un render). LOCK escrito y borrado. Dos tandas de subagentes sobre archivos disjuntos.
- **[A] Órgano que flotaba en el plano entero 3D** (`4d412e1`, build.mjs): en el plano entero de apertura de las escenas con desplazamiento (`walk`/`run`/`climb`), el órgano, que está por delante del pecho, aparecía a 0,3 s junto al cuello por paralaje. Ahora entra cuando la cámara llega al plano siguiente (`fullShotEnd`). En escaleras recompuesto, escena 2: los pulmones pasan de entrar a 0,3 s a entrar a 2,22 s. QA 40/40 → 40/40. Test `studio-organ-fullshot.test.cjs`. Capturas en `capturas/74-organo-plano-entero/`. Las props publicadas de escaleras dan 36/40 porque se compusieron con un build.mjs anterior; no es una regresión.
- **[B/G4] Mano 2D con morph y `point` hacia el texto** (`d86a522`, Hand.tsx + Character.tsx + `ARM_2D.point`):
  - En el fundido entre gestos se dibuja una sola mano: cada forma es un contorno de 96 puntos y se interpola. Antes eran dos capas opacas con giros distintos.
  - El `point` 2D orienta antebrazo (70 %) y muñeca (≤ 60°) hacia la franja de texto sobre la cabeza, donde van el CTA, la cifra y el hook. Ángulo entre el índice y la caja: 73° → < 1° (geometría SVG).
  - QA 40/40. Smokes `clean-2d-smoke` (falla con HEAD) y `mix-pose-2d-smoke`. Capturas en `capturas/73-mano-2d-morph-cta/`.
- **[A] Sombra de contacto por pie** (`f9fe9b1`, CartoonCharacter3D.tsx + RealisticShoe.ts): sólo en el personaje realista sobre suelo plano. Reutiliza `ContactShadow`, que se apaga y se agranda al levantar el pie. No se aplica en escaleras ni tumbado (atajo anotado). Smoke `foot-shadow-smoke`. Capturas en `capturas/75-sombra-contacto/`. El efecto es sutil, con opacidad 0,55.
- **Descartado [C] Cuantizar `headTilt` 2D** para reutilizar la textura: −11/−12 % en escenas `idle`/`flex`, pero −4,7 % en el vídeo completo (ruido), porque `walk`/`run`/`talk` mueven el SVG en cada frame. Revertido; parche guardado en el scratch de la sesión. La textura ya sólo se resubía cuando cambia el SVG (`useLayoutEffect [svg]`). Lo que queda es el propio camino de subida (SVG → canvas → `texImage2D`).
- **Descartado [A] Camiseta roja en el realista:** el modo realista cambia el rojo pedido por azul (`MUSCLE_CONTRAST_SHIRT`, Appearance.ts) a propósito, para que los órganos y músculos rojos del pecho se vean. No es un defecto. Revertido.
- Verificación: tsc OK; check-desktop en verde; tools/check.mjs 64/64.
- Riesgos:
  - El órgano 3D entra de golpe al final del acercamiento, y si la voz lo nombra durante el plano entero ya no se ve en ese momento.
  - Todos los `point` 2D apuntan ahora arriba, hacia la franja de texto, no sólo el del CTA.
  - La forma intermedia de la mano es algo amorfa a mitad del fundido.
  - No se ha comprobado nada en 16:9.

**Resumen:**
1. 3D: el órgano ya no flota junto al cuello en los planos enteros y los pies tienen sombra de contacto.
2. Crecimiento (G4): el dedo del cierre 2D señala la caja «Envíaselo a…» y el cambio de gesto es una sola mano.
3. Procesos: la reutilización de textura 2D no compensa (< 5 % en el vídeo completo); se descarta.

## Iteración 45 — 2026-12-03 (07:09–07:55)

- No había renders activos. Seguía vivo el `chrome-headless-shell` huérfano de la iteración 43. Escribí el LOCK al empezar y lo borré al terminar. Trabajaron tres subagentes en paralelo sobre archivos distintos.
- **[A] Fundido de entrada del órgano 3D** (`c4b2726`, build.mjs):
  - Qué cambia: tras el plano entero de apertura, el órgano entra con opacidad 0 → 1 en `ORGAN_FADE` = 0,35 s con `easeOut`. Antes entraba de golpe.
  - El pulso wow conserva la pista de opacidad.
  - Medida: en la escena 2 de escaleras recompuesto, a 0,05 s de la entrada el pulmón se ve translúcido y a los 3,4 s queda igual que antes.
  - QA 40/40 → 40/40. Test `studio-organ-fullshot.test.cjs` ampliado (falla con el código anterior). Capturas en `capturas/76-organo-fundido/`.
- **[A] Pie de apoyo sobre el peldaño en `climb` realista** (`f52cbec`, BodyPosture.ts + CartoonCharacter3D.tsx):
  - Causa 1: la escalera se anclaba al tobillo animado, así que quedaba adelantada unas 0,35 unidades y se deslizaba con el ciclo. Ahora se ancla al tobillo en reposo (`stairs.z`).
  - Causa 2: el pie bajaba con la punta 50° hacia abajo. Ahora conserva la inclinación de reposo.
  - Cambio adicional: en el balanceo el pie primero sube y luego avanza.
  - La geometría de los peldaños sale de una única función, `stairTreads()`.
  - Medida: la suela de apoyo pasa de estar 0,10 hundida en el peldaño a un error ≤ 0,004 en todo el ciclo. El pie trasero ya no queda bajo el suelo.
  - El modo cartoon no cambia. Smoke `climb-smoke` ampliado (falla con HEAD). QA 40/40. Capturas en `capturas/77-pie-escalera/`.
- **[C] Lienzo de la textura 2D en CPU** (`3eb450d`, Character3D.tsx):
  - Cambio: una línea, `getContext('2d', { willReadFrequently: true })`.
  - Por qué: el lienzo acelerado por GPU rasterizaba el SVG y lo copiaba a WebGL fuera de las medidas JS, con unos 70 ms/frame por pestaña.
  - Medida en la escena 1 de escaleras 2D (frames 0–149, c=4, 3 repeticiones alternadas): la ventana de captura baja de 10,7 s a 7,9–8,0 s (−25 %) y el comando completo, −17 %.
  - Imagen: SSIM 0,99973 (mínimo 0,99966). Las diferencias están sólo en el antialiasing del personaje.
  - Descartado `createImageBitmap(Blob SVG)`, porque Chrome no decodifica SVG así. Subir el `<img>` directamente da el mismo tiempo y los mismos píxeles, pero toca más código.
  - QA del escaleras 2D recompuesto: 40/40, captura completa en 16,7 s. Tiempos y mapa de diferencias en `capturas/78-textura-2d-cpu/`.
- Verificación: tsc OK; check-desktop en verde; tools/check.mjs 64/64.
- Riesgos:
  - El órgano a media opacidad deja ver el torso durante 0,35 s.
  - En la escalera, el pie trasero empieza en el suelo y el que avanza roza la arista del peldaño unos 0,1 s (solape ≤ 0,065).
  - Las capturas 2D dejan de coincidir bit a bit con las anteriores.
  - No se midió el estilo `clean` (1632×2136) ni el MP4 final.

**Resumen:**
1. 3D: el órgano aparece con fundido y el pie apoya de verdad sobre el peldaño al subir escaleras.
2. Procesos: la captura 2D es un 25 % más rápida con un cambio de una línea.
3. Sin regresiones: QA 40/40 en 2D y 3D, 64/64 smokes.

## Iteración 46 — 2026-12-03 (08:09–)

- No había renders activos. Escribí el LOCK al empezar. Trabajan subagentes en paralelo sobre archivos distintos.
- **[A] Fundido de los órganos que entran en las ramas aside/wow 2D** (`6ffc975`, build.mjs):
  - Qué cambia: los órganos que aparecen a mitad de escena en 2D vertical reciben la misma pista de opacidad que en 3D (0 → op en `ORGAN_FADE`, `easeOut`).
  - La rama wow conserva la pista al reasignar position/scale.
  - Los órganos visibles desde el frame 0 no cambian.
  - Test nuevo `studio-organ-fade.test.cjs`, que falla sin el cambio.
- **[B] `point` 2D hacia un objetivo real** (`c454b0b`, Character.tsx, Character3D.tsx, EntitySchema, catálogo):
  - Qué cambia: `handTarget` ya vale en cartoon2d con `action: 'point'`. Se proyecta al SVG (`pointTargetSvg`) y el brazo se resuelve con límites de hombro (−30°..200°), codo (0–145°) y muñeca (±60°).
  - Sin objetivo, el SVG sale con el mismo sha256 que antes.
  - Smoke `point2d-target-smoke`: objetivo a la derecha 90,0°; abajo-izquierda −124,2° frente a −124,2° pedidos.
  - Capturas en `capturas/81-point2d-objetivo/`.
  - Atajo: la proyección ignora la z y el giro del billboard.
- **[A] Escalera realista desde t=0** (`3147b46`, BodyPosture.ts, CartoonCharacter3D.tsx, build.mjs):
  - Qué cambia: la escalera sube un peldaño (`STAIR.base`), así el pie trasero arranca de un escalón. El pie de vuelo retrocede un 10 % más rápido hasta pasar la arista.
  - Medida: la suela trasera en t=0 pasa de 0,000 (en el suelo) a 0,290 (sobre el peldaño). El peor solape contra la arista baja de +0,065 a −0,0002 en 2200 muestras.
  - Regresión que salió y se corrigió: la cabeza quedaba tapada por el hook. compose() suma ahora `CLIMB_RISE` a `dy` y a la coronilla en `hookFit`. Coste: cámara de z 13,0 a 14,2, así que el personaje sale algo menor.
  - Smoke `climb-smoke` ampliado. Capturas en `capturas/79-escalera-fase/`.
  - Atajo: `CLIMB_RISE` duplica las constantes de `STAIR` (como `LIFT`).
- Verificación de la primera tanda:
  - tsc OK; check-desktop en verde; tools/check.mjs 65/65.
  - QA objetiva con escaleras recompuesto en scratch (sin voz): 3D 40/40 (captura 8 s) y 2D 40/40 (9 s).
- **[C] social-management-smoke de 3,6 s a 1,5 s** (`cba1a33`, tools/social/manage.ts):
  - Causa: `./auth` (googleapis) se importaba al cargar el módulo.
  - Cambio: ahora se importa dentro de `manage()`, sin cambiar el comportamiento.
  - mechanism-smoke tarda 4,4 s aislado (los 12 s de `latest.json` eran contención o bundle en frío). El único coste es el `renderStill` de determinismo; no se toca.
- **[B/G0] Hombros 2D relajados al correr** (`872e574`, frontalGait.ts, Character3D.tsx):
  - Medida de la distancia hombro–oreja: correr pasa de 137,1 px (mínimo 131,1) a 157,7 px (mínimo 154,3); en reposo es 155,3.
  - Causa: la inclinación del tronco escorzaba también el cuello y la cabeza, y `RUN` elevaba los hombros (raise +3, shrug 10).
  - Cambio: ahora la inclinación se dibuja en tres tramos (piernas, tronco escorzado, cabeza erguida que sólo baja), con raise −3, shrug 4 y twist 7.
  - walk e idle dan el mismo sha256 que antes. Smoke `frontal-gait-smoke` actualizado.
  - QA del escaleras 2D recompuesto: 40/40.
  - Capturas en `capturas/83-hombros-correr-2d/`.
  - Riesgo: la inclinación al correr se lee algo menos (la cabeza baja 29 px en vez de 48) y el SVG dibuja el cuerpo tres veces.
- **Descartado [G4] CTA 2D apuntando al centro de la caja** (`handTarget` calculado en compose()):
  - Medida: el error del índice bajaba de unos 10° a 0°, con QA 40/40.
  - Por qué se descarta: en el frame la mano cruza delante de la cara y tapa el ojo, lo que es peor que el `point` por defecto.
  - Además exigía aceptar `handTarget` en cartoon2d con cualquier acción, porque la pista talk→point valida cada keyframe por separado.
  - Revertido. El parche está en el scratch de la sesión (`g4/g4-cta-aim.patch`).
  - Para retomarlo: limitar el objetivo al lado exterior de la cara, o señalar con la mano del lado de la caja.
- **Diagnóstico sin cambio [B] «pose de run en los primeros frames de walk 2D»:**
  - No es un fallo. Es el corte en acción de `Continuity` (`CUT_ACTION_SECONDS` = 0,2 s, smoothstep).
  - Medida: sin la mezcla, el corte salta 95–112 (unas 3 veces el paso normal de run, 32,7); con ella, el máximo es 27,8.
  - Se mantiene. Evidencia en `capturas/84-pose-entre-escenas/`.
- Verificación final:
  - tsc OK; check-desktop en verde; tools/check.mjs 65/65.
  - QA objetiva 40/40 en el escaleras recompuesto: 3D y 2D, con los hombros y el fundido aside ya integrados.
- Riesgos:
  - El plano de escalera realista se abre (z 13 → 14,2).
  - La inclinación 2D al correr se lee algo menos.
  - El `point` 2D con objetivo ignora la z del billboard.
  - No se midió 16:9 ni el MP4 final.

**Resumen:**
1. 3D: los dos pies van sobre peldaños desde t=0 y los órganos 2D que entran a mitad de escena lo hacen con fundido.
2. 2D: los hombros quedan relajados al correr y el `point` admite un objetivo real (`handTarget`); se descartó usarlo en el CTA porque la mano tapaba la cara.
3. Procesos: social-management-smoke tarda 1,5 s en vez de 3,6 s; QA 40/40 y 65/65 smokes.

## Iteración 47 — 2026-12-03 (09:09–09:30)

- No había renders del director activos; sólo quedaba un `chrome-headless-shell` huérfano de captura estática. Escribí el LOCK al empezar. Hubo 4 subagentes, como mucho 3 a la vez.
- **[A] Escalera realista sin abrir el plano** (`3212ebd`, build.mjs y tests):
  - Causa: desde la iteración 46 la cabeza y las manos subían `CLIMB_RISE`, pero `hookFit` seguía recibiendo los pies en el suelo (`-LIFT`). Esa altura de más alejaba la cámara.
  - Cambio, regla para cualquier elevación `rise`: los pies que recibe `hookFit` pasan a ser `rise - LIFT`. Así `bandLift` sube el encuadre en vez de retroceder. Se aplica en el plano entero con órgano y en el plano con hook sin órgano. En 2D `rise` vale 0.
  - Medida en el escaleras recompuesto (scratch, sin voz): la cámara pasa de z 14,20 a 13,00 y `lookAt.y` de 1,631 a 1,772. Los pies quedan 0,010 por encima de los subtítulos.
  - Test nuevo «3D climb con hook» en `studio-compose-hook.test.cjs`, que falla sin el cambio. `organ-push-framing.test.cjs` usa ahora la suela real sobre el peldaño, lo que hace la comprobación más estricta.
  - QA 40/40 antes y después. Capturas en `capturas/85-escalera-plano/`.
- **[G4] Apuntar con el brazo al centro de la caja del CTA 2D: descartado otra vez** (`f7596d2`, sólo capturas en `capturas/86-cta-2d-objetivo/`):
  - Con el brazo entero, la muñeca queda delante del ojo.
  - Girando sólo la muñeca, el dedo toca la mejilla.
  - Con 15 px de holgura sólo se ganan 2°.
  - Conclusión: con la caja centrada no hay solución por el lado del brazo.
- **[G4] Caja del CTA 2D corrida hacia la mano que señala** (`849a156`, build.mjs y `studio-compose-cta-side.test.cjs`):
  - Qué cambia, sólo en 2D vertical: la caja se desplaza `covered.right − CTA_SIDE` (100 px) a la derecha con el mismo ancho, así el texto se parte igual.
  - Error del índice respecto al centro de la caja, medido en el frame: de 13,7° a 3,6°. En la fila del centro de la caja, el rayo pasa de caer a 131 px del centro a caer a 31 px.
  - QA 40/40 antes y después. Capturas en `capturas/87-cta-2d-caja/`.
  - **Para el usuario:** el borde derecho de la caja queda a 60 px en la franja alta. Eso contradice `studio/safe-zones.json`, que reserva 140–160 px a la derecha en toda la altura (son valores iniciales). Se supone que la columna de iconos de TikTok, Reels y Shorts sólo tapa la mitad baja. Conviene confirmarlo con una captura real; si no se cumple, se revierte `849a156`.
- **[C] Lienzo 2D en CPU con textura `clean`** (sólo medida; 300 frames, 2 repeticiones):
  - A c=4, `clean` pasa de 40,4 s a 22,8 s (−44 %) y `normal` de 32,4 s a 23,9 s (−26 %).
  - c=6 frente a c=4 gana entre un 9 % y un 21 %, con una dispersión de 1–3 s.
  - No se cambia la concurrencia por defecto: para decidirlo haría falta medir el vídeo completo con la máquina libre.
- **[C] Tiempo de los tests** (sólo medida): `check-desktop --local-only` tarda unos 10–12 s con 540 tests.
  - La ruta crítica es `benchmark-airfryer.test.cjs` (7,5 s), que dedica 4 s a `build()` y 1 s al `verifyProps` de tsx.
  - No hay sleeps ni trabajo repetido. Reordenar los archivos sólo gana un 6 %, dentro del ruido.
  - No se toca nada.
  - Posible mejora futura: reducir proyecciones en `fitStaged`/`projectRect` comprobando que el resultado sea idéntico.
- Verificación final: tsc OK; check-desktop 540/540; tools/check.mjs 65/65.
- No se unificó `STAIR` entre BodyPosture.ts y build.mjs: build.mjs es Node puro y no puede importar el TS. Sigue la duplicación de `CLIMB_RISE`.

**Resumen:**
1. 3D: el plano de escalera ya no se abre (cámara de z 14,2 a 13,0) y el personaje sale más grande.
2. 2D: el CTA queda donde señala la mano (error de ~14° a ~4°), sin que el brazo cruce la cara; falta confirmar el margen derecho con una captura real.
3. Procesos: el lienzo en CPU rinde un −44 % en `clean`. Los tests ya están en su suelo práctico (~10 s).

## Iteración 48 — 2026-12-03 (11:09–11:40)

- Empezó dentro de la franja del director (10:00–11:30): hasta las 11:30 sólo medición. No había renders del director activos. Escribí el LOCK al empezar. Hubo 2 subagentes.
- **Aviso:** desde las 11:20 otra sesión edita el mismo árbol (`swell` de músculos: MuscleRig.ts, RigMuscle3D.tsx, CartoonCharacter3D.tsx, EntitySchema.ts, build.mjs, GUIONES.md…). Ignoró el LOCK o no lo comprueba. Esos cambios no entran en mis commits; las suites se pasaron con ellos presentes y quedaron en verde.
- **[C] Render c=4 frente a c=6** (sólo medida, vídeo completo de escaleras, 1076 frames, 3 repeticiones alternas, bundle caliente): c=4 54,0 ± 1,8 s; c=6 49,8 ± 1,6 s (−8 %). La primera pasada de c=4 (85 s) incluía reempaquetar el bundle y se descarta. Por debajo del umbral del 15 %: no se cambia `--concurrency=4` de render.mjs.
- **[C] `fitStaged` sin trabajo repetido** (`120fb2d`, subagente opus; scene-metrics.cjs, subject-occupancy.cjs, mechanism-staging.cjs):
  - Perfil: `pickSubject` recalculaba en cada medición los puntos de todas las entidades (1,3 s de 3,6 s), la caché de esquinas se validaba en cada medición y `cameraOutside` recalculaba las esquinas locales.
  - Cambio: el sujeto se elige una vez por escena (`pick`), todo `fitOccupancy` va en una sola `withCornerSession` y `cameraOutside` usa las esquinas de la caché.
  - `benchmark-airfryer.test.cjs`: 4,6 → 3,0 s (−35 %); `build()` 3,6 → 2,0 s. props.json, video.json, shots.json y components/ idénticos byte a byte. check-desktop total ≈ 7,5 s (antes 10–12 s).
  - QA objetiva del props de escaleras: salida idéntica byte a byte con el scene-metrics de HEAD y con el nuevo (36/40 en el props publicado, que es anterior al compose actual; no lo cambia esta iteración).
- **[C] Test de constantes duplicadas** (`120fb2d`, `desktop/studio-constants-sync.test.cjs`): lee Appearance.ts, RealisticShoe.ts y BodyPosture.ts como texto y exige que `REALISTIC_LEG_SCALE`, `LIFT` (SOLE_DROP) y `CLIMB_RISE` (STAIR.rise·base) de build.mjs coincidan.
- Revisión de la hoja 2D de escaleras: en la escena 3 el diafragma sale como una cúpula rosa bajo el corazón en el plano aside y parece un plato. No se toca todavía (es correcto anatómicamente); anotado en el plan.
- Verificación: tsc OK; check-desktop verde (542 tests); tools/check.mjs 65/65; captura 35/35.

**Resumen:**
1. Procesos: check-desktop baja a ~7,5 s gracias a `fitStaged` sin trabajo repetido (−35 % en su ruta crítica, salida idéntica).
2. Render: c=6 sólo gana un 8 %; se queda c=4.
3. Hay otra sesión editando el árbol a la vez (músculos `swell`); sus cambios quedan sin commit para su dueño.

## Iteración 49 — 2026-12-03 (12:09–12:40)

- Fuera de la franja del director; sin renders del director activos. LOCK escrito al empezar. 3 subagentes (sonnet) en paralelo sobre G8 (auditoría `E:/Operaciones/informes/2026-12-03-auditoria-youtube.md`). La otra sesión de músculos (`swell`) sigue con cambios sin commit en el árbol; no entran en mi commit.
- **[G8a] Hook ≤ 1,5 s en la QA** (`41a4fdc`): `qa.cjs → hookTiming(video)` lee las palabras con tiempos (`subtitles.words` o `public/<subtitles.src>`) y toma el fin de la frase que acaba en `?` entre las dos primeras (si no, la primera). `objective()` lo devuelve en `checks.hookTiming` (no puntúa: la rúbrica 40 no cambia). El CLI sale con 1 si falla. En `run.mjs`, si falla, `visual_qa` queda `failed` y la ficha vuelve a `direction` (como la auditoría), así que no se puede puntuar ni publicar.
  - Medida sobre los props publicados: escaleras 6,08 s, corazón-escaleras 2,40 s, flato 1,56 s, hipo 1,92 s. **Los 4 fallan.** A partir de ahora el director tendrá que escribir una primera frase-pregunta corta (≤ ~6 palabras).
- **[G8b] SEO** (`tools/studio/seo.cjs`, test `studio-seo.test.cjs`): `seoCheck(pub)` es pura. Quita los hashtags del título y los pasa a la descripción, y recorta la descripción a 3 hashtags únicos (reescritura con copia `.bak-<ts>`). Exige que el título sea una pregunta en 2ª persona (pronombre tú/te/tu… o verbo -as/-es al inicio de la pregunta). Si no cumple, `seo` no se marca hecho y no se publica.
  - Medida sobre los 8 `publication.json`: sólo pasa «¿Cuánta proteína necesitas…?». 7 de 8 tienen hashtags de más.
- **[G8c] Métricas** (`metrics.mjs`, `yt-analytics.ts`): segunda consulta de YouTube Analytics con `dimensions: insightTrafficSourceType`, que devuelve `trafficSources` o `null` si falla. `report()` escribe `E:/Operaciones/informes/AAAA-MM-DD-metricas-shorts.md` cuando entran filas de 24 h o 72 h de YouTube: vistas, % visto, duración, fuente principal con su %, likes y compartidos, más Instagram. Si el archivo del día ya existe, añade una sección. No necesita permiso OAuth nuevo (`yt-analytics.readonly`). No se ha probado contra la API real.
- Verificación: check-desktop 551/551 (7,9 s); tsc OK; tools/check.mjs 65/65. No hay cambio visual en esta iteración, así que no se repite la captura ni la QA 40/40.

**Resumen:**
1. G8 hecho: la QA bloquea los hooks tardíos y la fase seo bloquea títulos que no son pregunta en 2ª persona (los hashtags se corrigen solos).
2. Las métricas a 24/72 h generan un informe con la fuente de tráfico por Short.
3. Aviso: con las reglas nuevas no pasaría ninguno de los vídeos actuales; el próximo guion del director debe abrir con una pregunta corta.

## Iteración 50 — 2026-12-03 (13:09–)

- Fuera de franja; sin renders del director activos. LOCK escrito al empezar. La sesión de músculos (`swell`) sigue con cambios sin commit (build.mjs, GUIONES.md, MuscleRig.ts, RigMuscle3D.tsx, CartoonCharacter3D.tsx, EntitySchema.ts, DirectorRules.ts, engine-capabilities.cjs); no entran en mis commits y las suites se pasaron con ellos presentes.
- **[G8] Test de extremo a extremo del hook tardío** (`807547c`, `desktop/studio-runner-hook.test.cjs`, 0,5 s): ficha en `direction` con voz hecha y `run` falso para visual-check. Pregunta que acaba a 3 s → vuelve a `direction` con `visual_qa` `failed`; a 1,2 s → se queda en `visual_qa` (`pending_judgement`).
- **[A] Autoencuadre 16:9** (`807547c`, `desktop/camera-director-landscape.test.cjs`, 26 tests): humanoide y objeto ancho, planos medium/detail, fija/pushIn/pullOut, con y sin título. En 16:9 todo queda dentro del cuadro, de la zona segura y fuera de las bandas; ocupación idéntica a 9:16 (0,818 fija medium, 0,918 detail; peor fotograma pushIn 0,699/0,798). Sin fallo en la ruta de producción. Se blinda `frameScene`: `height` por defecto sale de `frameSize(aspect)` (antes 1920 fijo; en 9:16 no cambia nada).
- **[A] Nervio húmedo**: ya estaba hecho (`2cb5c10`, `AnatomyMaterial coat=.5`). El smoke `organ-wet-material-smoke` ahora comprueba que `PeripheralNerve3D` usa ese material y no uno propio. Capturas look default vs cinematic en `capturas/63-nervio-humedo/`. Dudas: la vena vira a malva y los impulsos cian se apagan en cinematic (probable etalonaje).
- **[A/B] Diafragma legible** (`860fe33`, `Diaphragm3D.tsx`, smoke `diaphragm-structure-smoke`): color por vértice con centro tendinoso trilobulado claro, 40 bandas de fibra radiales, silla central más marcada (0,18 → 0,30), cúpula derecha algo más alta y borde costal fino. Mismo `AnatomyMaterial` (sigue húmedo en cinematic) y mismos límites. En 3D ya no parece un plato; en el aside 2D (≈60 px) mejora pero aún se lee en parte como disco. Capturas en `capturas/64-diafragma-legible/`. QA objetiva igual antes y después (3D 36, 2D 34: props publicados anteriores al compose actual).
- **[C] Captura de QA −21 %** (`860fe33`): `frame-evidence.scanAsync` (hasta 4 FFmpeg a la vez, filas en orden) y contact sheet en paralelo en `visual-check.mjs`. Escaleras, 35 frames, en caliente: 8,91 ± 0,20 s → 7,06 ± 0,18 s (n=6, alternando). Frames, contact sheet y `pixelEvidence` idénticos byte a byte. No se activa concurrencia de Chromium (±1 de luma, rompe el determinismo). Además `qa.cjs` reutiliza `report.pixelEvidence` en lugar de reescanear (los informes antiguos sin filas se reescanean): `objective` baja a ~0,1 s (antes ~2,4 s de escaneo, estimado por el perfil, no medido aparte).
- Verificación: check-desktop 581/581; tsc OK; tools/check.mjs 66/66.
- **Descartado: corazón apoyado en el diafragma.** El hueco en reposo (3D) es de 0,114 u: el slot `heart` (y 1,78) es anterior al diafragma nuevo. Bajarlo a 1,66 en `torsoSlots`/`TORSO` lo deja en 0,006, pero entonces corazón y estómago se solapan 0,15 en las escenas que muestran ambos sin diafragma (antes 0,03). Se revierte para no arriesgar el vídeo de las 19:00. La separación visible en el primer plano viene sobre todo de `breathing` (cúpula −40 % y −0,12): el corazón no baja con el centro tendinoso. En 2D (`FLAT` de build.mjs) en reposo ya apoya. Capturas del intento, fuera del repo.

**Resumen:**
1. Procesos: la captura de QA baja un 21 % (8,9 → 7,1 s) y `qa.cjs objective` ya no reescanea los frames; la salida es idéntica byte a byte.
2. Calidad: el diafragma se lee como músculo con tendón central (en 3D ya no parece un plato); el autoencuadre 16:9 queda cubierto por tests, sin fallos.
3. G8 cerrado con un test de extremo a extremo; el apoyo corazón-diafragma queda pendiente porque exige recolocar el estómago y acoplar la respiración.

## Iteración 51 — 2026-12-03 (14:09–14:55)

- Fuera de franja; sin renders del director activos. LOCK escrito al empezar. Los cambios sin commit de la capacidad `swell` (director, franja de las 11:20, ya verificados y publicados en pump-biceps) se commitean aparte (`aee5d18`) para desbloquear build.mjs y GUIONES.md.
- **[G9] Cara partida a la altura de la boca** (`81f72b0` + `f40a602`, `RealisticHead.ts`, smoke `realistic-head-smoke`). Causa: la cabeza realista eran dos elipsoides (cráneo y mandíbula) que se cortaban en y ≈ −0,26, justo encima de los labios; la arista de intersección con normales distintas se leía como una rendija horizontal en todas las vistas. No era la boca ni z-fighting. Ahora es una sola malla: esfera 64×48 deformada por la unión suave (norma p=24) de ambos elipsoides desde un origen interior, vértices de la costura UV soldados y normales continuas. Curvatura del perfil entre nariz y barbilla 51,6 → 8,8; la cabeza engorda ≤ 0,03 u; los labios asoman 0,027 u (apoyados, sin flotar). El cartoon por defecto no cambia. Capturas de frente, 3/4 y perfil, en reposo y hablando: `capturas/89-cara-sin-costura/`.
- **[G9] Sierra en cuello y nacimiento del pelo** (`ab006ea`, smoke `body-seam-smoke`). No eran sombras (el canvas no activa shadow maps): el cilindro del `taper` (20 segmentos) y su esfera de remate (28×20, sin rotar) no compartían vértices; y pelo/cejas/barba a 28×20 cortaban la cabeza en ángulo rasante. Taper a 28 segmentos con el remate girado igual, y detalles de cabeza realistas a 64×48 (~30 k triángulos más, despreciable). `capturas/90-sombra-cuello/`.
- **[A] Nervio en look cinematic** (`d416871`). Dos causas: el brillo húmedo rosado (`sheenColor`) viraba a malva los tejidos fríos → `wetSheenColor(base)` toma el tono del tejido frío y saturado (cálidos y neutros idénticos); y el ACES de `LensPost` se aplicaba también a materiales `toneMapped=false` → `effects/postToneMapping.ts` les aplica la inversa de ACES con tope 0,9 sólo en renderers con ACES en post. Vena: tono 236 (malva) → 222 (azul, default 212); impulsos: luma 144 → 195 (default 196). Look default idéntico píxel a píxel. Escaleras (cinematic) sin quemados, QA objetiva 36 igual. `capturas/88-nervio-cinematic/`. Riesgo: en cinematic, etiquetas 3D, flechas y glows `toneMapped=false` salen con su color de autor (más vivos); sólo revisado en nervio y escaleras.
- **[A] Corazón sobre el diafragma** (`f016038`, smoke `torso-organ-stack-smoke`). Tabla de huecos del torso (TS y CJS sincronizados): corazón y 1,78 → 1,65; estómago a la izquierda y bajo la cúpula (1,52 → 1,36, x 0,13 → 0,2); riñones 1,42 → 1,30; intestinos 1,24 → 1,11 (alto 0,40 → 0,34). Hueco ápice–cúpula 0,133 → 0,003; ningún solape por pares crece (corazón–estómago 0,03 → 0, pulmones–estómago 0,12 → 0). `capturas/91-corazon-diafragma/`. Las producciones ya compuestas no cambian hasta recomponerse.
- **[G8/C] Hook estimado antes de gastar voz** (`03f7af1`, `tools/studio/hook-estimate.cjs`, test `hook-estimate.test.cjs`): 0,09 s/letra (12 locuciones reales: media 0,075, rango 0,069–0,092; dígito = 5 letras). Corta la etapa `voice` de run.mjs y `voice()` de build.mjs antes de ElevenLabs, diciendo cuántas palabras sobran. Estimado/real: escaleras 7,02/6,08, corazón 3,15/2,40, flato 1,53/1,56, hipo 2,07/1,92 (los 4 fallan). Falso positivo conocido: «ruge la tripa» (1,36 s reales → 1,71 estimado). Regla en GUIONES.md.
- **[C] Publicación parcial** (`03f7af1`, test en `studio-publish.test.cjs`): `nextAction(job)`; `status` muestra `⏳ pendiente: <plataformas> → <comando>` y el error de parcial imprime el comando exacto; `publish` guarda `when` para reintentar con el mismo `--at`/`--now` (antes el reintento a ciegas podía publicar ya algo programado). Ahorra 2 pasos manuales por fallo parcial.
- Incidente: un subagente hizo `git stash` en el árbol compartido para medir y el commit de G9 salió sin dos archivos; se restauró y se completó en `f40a602`. Regla para próximas iteraciones: los subagentes no usan comandos git que cambien árbol o índice.
- Verificación final: tools/check.mjs 69/69 (incluye tsc), check-desktop 586/586; QA objetiva escaleras 36/40 antes y después (los 4 puntos son el hook tardío ya conocido de esos props).

**Resumen:**
1. G9 resuelto: la cara realista ya no se ve partida (una sola malla de cráneo y mandíbula) y el cuello y el pelo no tienen dientes de sierra.
2. 3D: el nervio conserva el azul y los impulsos cian en look cinematic; el corazón se apoya en el diafragma con el estómago debajo.
3. Procesos: el hook largo se detecta antes de pagar la voz y las publicaciones parciales dicen el comando exacto para reintentar.

## Iteración 52 — 2026-12-03 (15:09–15:20)

- Fuera de franja; sin renders del director activos. LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos y sin comandos git de escritura (regla de la iteración 51 respetada).
- **[A] Corazón que respira con el diafragma** (`3a1a142`, smoke `heart-breath-follow-smoke`). `breathPhase(t)` se comparte desde `AnatomyAnimations.ts`; prop nueva `breathDrop` en `anatomy`, multiplicada por la escala viva (compatible con `aside` y `wowPulse`); `followBreath(entities)` en `cartoon-organ-placement.cjs` la fija en `compose()` cuando hay diafragma con `breathing` (constante 0,396 medida con la geometría). Hueco ápice–cúpula máximo en el ciclo: 0,084 → 0,012 u (0,0155 con wow ×1,3). `capturas/92-corazon-respira/`. Atajo: el corazón asume mismo inicio y velocidad 1 que el diafragma (así lo genera build.mjs); la prop no está en el catálogo de la IA de escritorio.
- **[G9] Cuello esculpido** (`26f5319`, `body-seam-smoke` ampliado). El anillo bajo la mandíbula venía de normales distintas (8,4°) entre el cilindro estrechado y su esfera de remate. Sólo en realista, el cuello es un `LatheGeometry` de reloj de arena (smoothstep, pendiente cero en los extremos, casquetes incluidos, memoizado): normales coincidentes 8,4° → 0°, giro entre anillos ≤ 9°. Cartoon idéntico byte a byte (20 PNG). `capturas/93-cuello-esculpido/`. Queda la intersección cuello–mandíbula, que se lee como borde natural (algo más en contrapicado).
- **[C] Publicación manual y props obsoletos** (`2af4dbe`, test `studio-mark-published.test.cjs`). `run.mjs mark-published <id> --platform … --url https://…` añade a `manual-publications.json` (nunca toca ledgers), valida host y que la plataforma no esté ya publicada; `reconcile` lo lee y `publish` salta esas plataformas (evita un `resume` duplicado en IG). `direction` guarda `props.meta.json` con el SHA-256 del guion y rehace props si cambió (sin voz en caché se detiene sin gastar). Fichas heredadas sin meta no se rehacen la primera vez. Ahorra el arreglo manual de la ficha atascada en `seo`.
- Verificación: tools/check.mjs 70/70 (incluye tsc), check-desktop 588/588, QA objetiva escaleras 36/40 igual que antes (hook tardío conocido); captura de QA 8,6 s.

**Resumen:**
1. 3D: el corazón ya no flota al inspirar; sigue al diafragma (hueco 0,084 → 0,012 u).
2. G9: el cuello realista es una sola superficie sin anillo bajo la mandíbula; el cartoon no cambia.
3. Procesos: las publicaciones hechas a mano se registran con un comando y los props se rehacen solos si cambia el guion.

## Iteración 53 — 2026-12-03 (16:09–16:22)

- Fuera de franja; sin renders del director activos (sólo un chrome-headless huérfano de las 05:12). LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos y sin git de escritura.
- **[A] Cinematic: fundidos y halos sin viraje** (`053c287`, `postToneMapping.ts`, smoke `organ-wet-material-smoke` ampliado). No había quemado (0 % de píxeles casi blancos en halos), pero ACES no es lineal: `a·inversa(c)` hacía que los fundidos y los halos aditivos (GlowEffect, ShockwaveEffect) viraran de cian a azul intenso/violeta. Los materiales mezclados (transparentes o aditivos) invierten el color premultiplicado `inversa(c·a)/a`, exacto sobre fondo oscuro; los opacos no cambian. Glow #38bdf8 en el borde: tono 217° → 199° (autor 199°); centro con canal ≥ 250: 28,8 % → 0 %. Look por defecto idéntico. `capturas/94-cinematic-efectos/`. Riesgo: glows apilados con algo menos de saturación en el centro (0,57 → 0,44); aproximado sobre fondos claros.
- **[A] Vísceras bajo la cúpula** (`6deb11e`, test `cartoon-organ-placement.test.cjs`). Estómago `[.2,1.36,.34,.28]` → `[.115,1.36,.34,.24]` en `TORSO`/`torsoSlots` (sincronizados) y `FLAT.stomach` 2D → `[.59,.68,.36,.22]`; intestinos base 0,94 → 0,99. Estómago fuera del ancho de la cúpula: 12,7/32,5/5,1 % (realista/cartoon/2D) → 0 %; intestinos sobre la entrepierna cartoon: −12 → +3 px. Corazón y `followBreath` intactos. `capturas/95-visceras-cupula/`. Riesgo: estómago −14 % (3D) / −21 % (2D) en planos generales; márgenes estómago–riñones justos (0,188 de 0,19).
- **[A/C] Catálogo y hook** (`9f97dd7`). `breathDrop` en `engine-capabilities.cjs` (test de sincronía). `hook-estimate`: preguntas 0,075 s/letra, afirmaciones 0,09. Con 12 locuciones: falsos positivos 1 → 0 («ruge la tripa» 1,71 → 1,43), hooks largos que pasan 0 → 0. Atajo: sólo 4 afirmaciones medidas.
- Verificación: check-desktop 591/591, tools/check.mjs 70/70 (incluye tsc), QA objetiva escaleras 36/40 igual que antes (hook tardío conocido), captura de QA 8,0 s.

**Resumen:**
1. Cinematic: halos y fundidos conservan el color de autor (sin viraje a violeta).
2. Anatomía: el estómago ya no sobresale de la cúpula y los intestinos no caen sobre la entrepierna, en 3D y 2D.
3. Procesos: el estimador del hook ya no rechaza preguntas cortas válidas y la IA de escritorio conoce `breathDrop`.

## Iteración 54 — 2026-12-03 (17:09–17:22)

- Fuera de franja; sin renders del director activos. LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos y sin git de escritura.
- **[G9] Cuello que sigue a la cabeza** (`e7bcddd`, `body-seam-smoke` ampliado). El torno del cuello se ensancha 0,03 u bajo la mandíbula y su parte alta se deforma con la rotación de la cabeza (`neckSkinWeight`, `skinNeckGeometry`, `neckHeadMotion` en `RealisticHead.ts`; geometría por personaje con `useRef`, liberada al desmontar, determinista). Ángulo de la unión cuello–mandíbula (adulto): 71–74° → 26,7° en reposo, inclinada ±0,2 y ladeada, sin variación al girar (sólo ensanchar daba 39–42°). Cartoon: código sin cambios. `capturas/96-faldon-cuello/` (el «antes» es el «después» de la 93). Riesgos: ~2.000 vértices recalculados por render; mezcla lineal validada hasta ~0,2 rad.
- **[A] Orden de vísceras 2D** (`570dbdb`, test `flat-organ-order.test.cjs`). El orden ya era anatómico (cara delantera: cúpula 0,282 > estómago 0,177 > intestinos 0,130); se fija con test. Píxeles tapados: cúpula 0–2,2 %, estómago 10,6–15,6 % (hiato), intestinos 21–26 % (solape real de posiciones de la 53). Dos alternativas descartadas con capturas en `capturas/97-orden-organos-2d/`.
- **[A] Aditivos en cinematic**: ya cubiertos por `keepDisplayReferred` (BodyEffects3D, EffectAnimations, PeripheralNerve3D, etiquetas, flechas). Tono autor/antes/ahora: halo impacto 22/7/22°, sprite 209/223/209°. Sin cambio de código; evidencia en `capturas/98-aditivos-cinematic/tono.txt`.
- Verificación: check-desktop 592/592 (7 s), tools/check.mjs 70/70 (15 s), QA objetiva escaleras 36/40 igual que antes (hook tardío conocido), captura de QA 7 s → 8 s.

**Resumen:**
1. G9: la unión cuello–mandíbula realista ya no forma esquina al girar o inclinar la cabeza (74° → 27°).
2. 2D: el orden de profundidad de las vísceras queda fijado por test; no había fallo en el arnés estático.
3. Cinematic: todos los efectos aditivos conservan el tono de autor; no hacía falta cambio.

## Iteración 55 — 2026-12-03 (18:09–18:15)

- **Dentro de la franja del director (18:00–19:30)**: sólo medición y revisión, sin cambios de código. No había renders activos (sólo los procesos de Playwright MCP). LOCK escrito al empezar.
- **[G9] Cara realista con giros grandes y hablando** (`capturas/99-cara-giros/`, 25 frames en 5 s de captura): `talk` con `mouthOpen` 0,8 en 3/4 (`facing` 0,6), `think` en 3/4, `laugh` de perfil (1,2), `surprised` en 3/4 inverso (−0,6) y `explain` en contrapicado. No aparece la costura horizontal a la altura de la boca en ningún frame y la unión cuello–mandíbula no forma esquina ni con los giros de cabeza de `think`/`laugh`. G9 se da por cerrado visualmente.
- Observaciones (no son fallos): `laugh` y `surprised` salen con la boca cerrada porque los props fijan `expression: neutral`. La camiseta sale azul aunque se pide roja: es la regla `isReddish → MUSCLE_CONTRAST_SHIRT` de `Appearance.ts`. El hombro tapa la barbilla en el perfil de `laugh` a esa distancia: es encuadre, no geometría.
- Tiempos de referencia: check-desktop 7 s (local), tools/check.mjs 70/70 en 14 s.

**Resumen:**
1. Iteración de sólo medición por la franja del director de las 19:00.
2. G9 verificado con giros > 0,2 rad y hablando: sin costura en la cara ni esquina en el cuello.
3. Suites en verde y sin regresión de tiempo (7 s y 14 s).

## Iteración 56 — 2026-12-03 (20:09–20:30)

- Fuera de franja; sin renders del director activos (sólo un chrome-headless huérfano de las 5:12 y Playwright MCP). LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos y sin git de escritura.
- **[A] Aire de mirada en perfil** (`3de965f`, smoke `profile-framing-smoke`). Lo pedido (que el hombro no tape la barbilla) no se reproduce: hay unos 285 px de hueco, también en contrapicado y con facing −1,4. El defecto real era otro: la cámara apuntaba al cráneo y la cara quedaba pegada al borde hacia el que mira. Nueva regla pura `src/engine/camera/ProfileFraming.ts`, aplicada en `Continuity.cameraAt`/`continuousCamera`. Se aplica con un único actor `cartoon3d`, |sin facing| ≥ sin 0,9, facing sin pista y cámara a menos de 0,6·size. Desplaza en lateral posición y lookAt 0,6 × radio frontal de la cabeza, sin cambiar ángulo ni distancia. Borde de la cara (x/ancho): 0,817 → 0,644 (laugh 1,2), 0,828 → 0,644 (contrapicado), 0,128 → 0,344 (facing −1,4). Planos frontales y en 3/4 salen idénticos. `capturas/100-perfil-barbilla/`. Riesgos: cambia el render de primeros planos de perfil ya escritos; en cartoon el desplazamiento se queda algo corto; en planos muy cerrados la nuca se acerca al borde contrario.
- **[A] Guard de aditivos** (`d4eca2b`, smoke `additive-tonemap-smoke`): todos los materiales con `AdditiveBlending` deben llevar `toneMapped=false`. Hoy hay 7 referencias y todas cumplen; el smoke lo fija y tarda 1,4 s.
- **[G8] Test de extremo a extremo** (`16dc401`, `desktop/studio-hook-late.test.cjs`). `advance()` con la pregunta que acaba en 1,6 s: la ficha vuelve a `direction`, también releída de disco. `visual_qa` queda `failed` con `hookTiming`, no se crean `render`/`audit`/`seo` y sólo se ejecuta la captura falsa. El control a 1,2 s se queda en `visual_qa` como `pending_judgement`. Complementa a `studio-runner-hook.test.cjs`.
- Verificación: check-desktop 594/594 (7 s), tools/check.mjs 72/72 (15 s), QA objetiva escaleras 36/40 igual que antes (hook tardío conocido), captura de QA 6,8 s → 6,8 s, contact sheet de escaleras idéntico byte a byte.

**Resumen:**
1. Cámara: en los primeros planos de perfil la cara gana aire hacia donde mira, como regla general.
2. Cinematic: un smoke impide volver a meter aditivos con tone mapping.
3. G8: el hook tardío queda cubierto por un test de extremo a extremo del runner.

## Iteración 57 — 2026-12-03 (21:09–21:35)

- Fuera de franja; sin renders del director activos (sólo el chrome-headless huérfano de las 5:12 y Playwright MCP). LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos y sin git de escritura.
- **[A] Aire de mirada con facing animado** (`3023d6d`, `profile-framing-smoke` ampliado). `profileLead(scene,t)` muestrea la pista `facing` con `sampleTrack` y `Continuity` pasa el tiempo en cada frame. Rampa suave entre facing 0,8 y 0,9 rad (el 3/4 ≤ π/4 queda intacto) y suavizado gaussiano σ 0,15 s sólo si `facing` está animado: salto máximo 0,031 → 0,0079 u/frame. Frente de cara por estilo (`FACE_FRONT`: realista `SKULL.radii[2]`, cartoon 0,555 = punta de la nariz; el cartoon ya no se quedaba corto, cambia ~1 %). Con dos actores se aplica al más cercano si el otro está a ≥ 2·0,6·size. Giro realista: borde de la cara 294 → 235 px (aire 65 → 124 px de 360). Frontal de control idéntico byte a byte. `capturas/101-perfil-animado/`. Riesgos: en planos muy cerrados la nuca toca el borde contrario (ya aceptado en la 56); un `facing` con easing `step` entra en ~0,3 s; la elegibilidad usa posición y cámara fijas (`shortcut` anotado).
- **[A] Solape estómago–intestinos 2D en `aside` real** (sin cambio, `811b2d4`). Caso real con `compose()` en memoria (guion `por-que-ruge-la-tripa`, estilo 2d, escenas `aside`/`wowPulse`, sin voz ni escritura en out/): el estómago tapa 24–27 % de los intestinos (esquina del colon transverso), se distingue por tono, forma y brillo y se lee bien. `capturas/102-visceras-2d-aside/`. Opción futura si hiciera falta: contorno del órgano delantero.
- **[C] Test de `props.meta.json`** (`fbada87`, `desktop/studio-props-meta.test.cjs`, 0,22 s): la meta se escribe tras `direction` con la huella del guion; mismo guion no rehace; guion cambiado con voz en caché rehace y actualiza; props heredadas sólo guardan meta; narración cambiada sin voz bloquea `direction` sin build. No había fallo en `run.mjs`.
- Verificación: check-desktop 595/595 (7 s), tools/check.mjs 72/72 (15 s), tsc 11 s, QA objetiva escaleras 36/40 igual que antes (hook tardío conocido, 6,08 s), captura de QA 8 s.

**Resumen:**
1. Cámara: el aire de mirada de perfil también funciona en giros animados, sin saltos, y con un compañero lejano.
2. 2D: el solape de vísceras en planos de órgano aislado se midió en un caso real y se lee bien.
3. Procesos: la huella del guion en `props.meta.json` queda cubierta por test.

## Iteración 58 — 2026-12-03 (22:09–22:30)

- Fuera de franja; sin renders del director activos (sólo el chrome-headless huérfano de las 5:12 y Playwright MCP). LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos y sin git de escritura.
- **[B/A] Variedad de planos y walk legible** (`e2eccef`, `build.mjs`, test `desktop/studio-shot-variety.test.cjs`, regla en GUIONES.md). Defectos reales del director: «planos medios muy parecidos entre beats» (pump-biceps) y «el walk del beat 4 casi no se lee» (perder-grasa-bascula). `shotSig`/`sameShot` comparan la pose de cámara respecto al personaje (|Δd| < 15 %, |Δaz| < 20°, |Δel| < 8°). Si un beat repite el anterior, `varyShot` prueba un 3/4 de ~26° hacia el otro lado, luego hacia el mismo, luego americano y luego medio corto (en 2D sólo cambia el tamaño). En desplazamiento sólo hay giro alrededor del eje que pasa por los pies, y con órgano el plano entero dura ≥ 1,6 s (`FULL_HOLD`). Pares de planos casi idénticos (palabras reales, sin voz nueva): pump-biceps 7 → 0, perder-grasa-bascula 5 → 0; pies visibles en el walk del beat 4: 19 % → 43 % del beat. De paso se arregla un props inválido en HEAD (keyframes repetidos del órgano cuando el wow cae en un beat de desplazamiento). `capturas/103-variedad-planos/`. Riesgos: cambian los planos de guiones ya escritos (más 3/4); el beat que sigue a un hook con órgano o desplazamiento no se compara (`shortcut`); 16:9 y climb sin medir.
- **[A] Aire de mirada con cámara o actor animados** (`63b655f`, `ProfileFraming.ts`, `profile-framing-smoke` ampliado). La elegibilidad se evalúa con cámara, actores y facing muestreados en t. El umbral de distancia pasa a ser una rampa (aire completo hasta 0,6·size, nada desde 0,8·size), y la regla del compañero también. Dolly 2 → 0,4·size: antes 0 en todo el plano (la regla no se activaba), ahora 0 → 0,098 u con salto máx. 0,0084 u/frame; aire en el último frame 55 → 121 px. Actor que se acerca caminando: antes aire constante aunque estaba lejos, ahora entra suave (0,0067 u/frame). En 7.392 combinaciones a ≤ 0,6·size el resultado es idéntico a HEAD. `capturas/104-perfil-camara-animada/`. Riesgos: planos estáticos en la banda 0,6–0,8·size reciben ahora aire parcial; el gaussiano no respeta cortes `step` dentro de la pista de cámara; `locomotion travel:'forward'` y `size` animado no se muestrean.
- **[C] `--dry` y `props.meta.json`** (`5d52c29`, test en `studio-props-meta.test.cjs`). La conducta ya era correcta: con `--dry` no se escribe la meta ni se construye, y la ejecución real posterior reconstruye y actualiza la huella. Queda fijado por test; sin cambio en `run.mjs`.
- Verificación: check-desktop en verde (7,5 s), tools/check.mjs 72/72 (14,8 s, incluye tsc), QA objetiva escaleras 36/40 igual que antes (hook tardío conocido de las props publicadas), captura de QA 6,7 s.

**Resumen:**
1. Planos: dos beats seguidos ya no repiten el mismo plano y el walk se ve de cuerpo entero antes del acercamiento al órgano.
2. Cámara: el aire de mirada de perfil funciona también con dolly y con el actor en movimiento, sin saltos.
3. Procesos: `--dry` queda cubierto por test (no deja meta engañosa).

## Iteración 59 — 2026-12-03 (23:09–23:16)

- Fuera de franja; sin renders del director activos. LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos y sin git de escritura.
- **[A] Aire de mirada con cortes `step` y avance de `locomotion`** (`a9da72e`, `ProfileFraming.ts`, `profile-framing-smoke` ampliado). La ventana del gaussiano ya no cruza un keyframe `step` de la cámara (`position`/`lookAt`) ni de `facing`/`position` de los actores. Es el mismo criterio que `sampleInertial`. Plano general → primer plano con corte a 1,25 s: antes se filtraban 0,042 u de aire antes del corte y el salto se difuminaba (0,0135 u); ahora 0 antes y el aire completo (0,098 u) cae justo en el corte. La raíz del actor suma ahora `locomotionState(...).travel` con `travel:'forward'` (la misma función que usa el rig): un corredor que sale de un primer plano pasa de un aire fijo de 0,098 a una bajada continua 0,098 → 0 (máx. 0,008 u/frame). Los casos anteriores dan las mismas cifras. Riesgos: el reloj de locomoción es `t − start` (ignora `startFrame`); una postura animada por pista no se lee; al acabar la locomoción el actor vuelve a su sitio (es cosa del rig).
- **[B] Variedad de planos tras el hook** (`24e248a`, `build.mjs`, caso nuevo en `studio-shot-variety.test.cjs`). `compose()` construye la escena del hook también sin hookText (`beatScene(beat, i, 0)`) y el beat siguiente se compara con esa firma: se quita el `shortcut`. «La escena sin hook no cambia con el hook» sigue pasando (`organ-push-framing`). Pares casi idénticos en 12 guiones con palabras sintéticas: vertical 6 → 4 (hipo 1→2 y ruge-la-tripa 1→2 corregidos), 16:9 5 → 5 (sin hook), climb 1 → 1. Restos: corazón-escaleras y proteína 1→2 (el hook aleja el plano 1 hasta parecerse al 2; sin dependencia del hook no se puede corregir) y caminata-japonesa: en 16:9 todas las escenas con órgano empiezan en el mismo plano, porque la comprobación compara `wide` antes de los retoques de cámara. Riesgo: la escena con hook se compone dos veces y cambian algunos beats de guiones ya escritos.
- **[B] Manos en planos 3/4** (sólo medición, `capturas/105-manos-3-4/`). En 9 escenas 3/4 con gesto de pump-biceps y perder-grasa-bascula la mano se ve entera; celebrate queda a ~20 px del borde. El único corte está en el acercamiento wow al órgano (pump e2, último frame: −8/−25 px). `keepGestures` (`camera-director.cjs:175`) devuelve `null` sin avisar cuando ni con dolly 1,8 ni con truck ±0,6 cabe la mano.
- Verificación: check-desktop 602/602 (7 s), tools/check.mjs 72/72 (15 s, incluye tsc), QA objetiva escaleras 36/40 igual que antes (hook tardío conocido), captura de QA 7 s → 7 s. El contact sheet sólo difiere en un frame, con PSNR 73,6 dB (ruido de ±1 de luma).

**Resumen:**
1. Cámara: el aire de mirada salta con los cortes duros y sigue al personaje cuando avanza corriendo o caminando.
2. Planos: el beat que sigue al hook ya no repite el plano (vertical 6 → 4 pares repetidos).
3. Manos: los planos 3/4 no cortan la mano; el único corte, en el acercamiento wow, queda localizado.

## Iteración 60 — 2026-12-04 (00:09–00:40)

- Fuera de franja. Al empezar no había renders del director activos: sólo quedaban procesos huérfanos de chrome-headless de las 05:12 del día 3. LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos.
- **[B] Variedad de planos de partida en 2D y en 16:9** (`397dfc3`, `build.mjs`, caso nuevo en `studio-shot-variety.test.cjs`). La causa real no eran los retoques de cámara, como anotaba la iteración 59. La comprobación del plano de partida llevaba `!flat`, así que en 2D nunca se hacía. Ahora usa el `varyShot` existente con el ajuste de facing. En 3D prueba un 3/4 alterno; en 2D sólo cambia el tamaño (plano americano o medio corto). Pares de planos casi idénticos en 13 guiones con palabras sintéticas: 16:9 7 → 0, vertical 6 → 4, climb 6 → 4. Medí caminata-japonesa en 16:9 sin voz contra HEAD (`capturas/106-variedad-16-9/`): no corta cabezas y además corrige dos arranques en los que el personaje salía pequeño y con las piernas desvanecidas (escenas 3 y 5), así como el plano final diminuto.
- **[A] Aire de mirada con el reloj real del rig** (`668bb59`, `ProfileFraming.ts`, `Continuity.ts`, `profile-framing-smoke`). El avance de `locomotion` se calcula ahora con `characterClock` (respeta `startFrame`), y `Continuity` le pasa `video.fps`. Prueba con un corredor con `startFrame` = 2 s: antes perdía el aire de golpe en 1,5–2,4 s (0), ahora mantiene 0,098 hasta que el rig avanza. Con `startFrame` = 0 nada cambia. Riesgo: no replica `appearFrame` ni el estado `carried` de un actor que continúa desde otra escena.
- **[B] Acercamiento wow con gesto: probado y DESCARTADO.** Se probó acortar el dolly cuando la mano no cabe (`keepGestures` → `shortenApproach`) y luego se revirtió. La causa del `null` es que el plano wow lleva un `lookAt` que viaja hacia el órgano. Pero el modelo de brazos de `spatial.cjs` coloca la mano de `bicepsCurl` en x ≈ ±0,9, con −597 px de corte, cuando en el render real sólo sale entre 25 y 75 px. Con ese modelo, el acercamiento de pump-biceps se quedaba en un 9 % (z final 2,63 → 5,17) y se perdía el momento wow (G7). Primero hay que calibrar la nube de brazos con el render.
- Verificación: check-desktop en verde (7 s); tools/check.mjs 72/72 (36 s, incluye tsc); QA objetiva de escaleras 36/40 igual que antes (el hook tardío conocido); captura de QA 8 s.
- Defecto previo visto en la captura (también en HEAD): en 2D, el plano de partida pequeño de algunas escenas con órgano (caminata e2 y e6) desvanece las piernas por debajo de la cintura.

**Resumen:**
1. Planos: en 2D y en 16:9, las escenas con órgano seguidas ya no empiezan en el mismo plano (16:9: de 7 pares repetidos a 0).
2. Cámara: el aire de mirada usa el mismo reloj que el rig (`startFrame`, fps).
3. El acortamiento del acercamiento wow se descarta hasta calibrar el modelo de brazos de `spatial.cjs`.

## Iteración 61 — 2026-12-04 (01:09–01:40)

- Fuera de franja. Sin renders del director (sólo los chrome-headless huérfanos del día 3). LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos y sin git de escritura.
- **[B] Piernas del muñeco 2D que desaparecían** (`8882ab2`, `CinematicLook.tsx`, `cinematic-look-smoke`). Causa: el suelo ciclorama (`CinematicFloor`, translúcido, sin depthWrite) y el plano del muñeco 2D compartían `renderOrder` 0; three los ordenaba por distancia y en planos de partida pequeños (cámara casi horizontal) pintaba el suelo encima de las piernas. El suelo pasa a `FLOOR_RENDER_ORDER = −1`. Caminata-japonesa 16:9 2D: píxeles del pantalón en 002-1/002-2/006-1/006-2: 0 → ~1.550; los otros 36 frames idénticos (Δ ≤ 0,05). `capturas/107-piernas-2d/`.
- **[B] Nube de brazos calibrada** (`cfed6bf`, `spatial.cjs`, `camera-director.cjs`, test `arm-model-calibration.test.cjs`). La copia de `armTarget/solveArm` ya coincidía con el rig: el «−597 px» era el codo del curl (x ±0,89), porque `keepGestures` medía toda la nube `upper`. Nueva parte `gesture` (cabeza, tronco y manos; en realista, con la punta de los dedos). Añadidos `climb` (antes caía en idle, hasta 0,58 u de error) y la oscilación de `tickle/selfTickle`. El test importa `ArticulatedPose.ts` y falla si el rig cambia. Exceso de la mano a 2,25 u: bicepsCurl +452 → +66 px, flex +182 → −17, celebrate +114 → −4, laugh +603 → +139. El acortamiento del acercamiento wow sigue descartado: aun calibrado conservaría sólo el 45 % del dolly porque la envolvente no depende de la fase del gesto.
- **[C] Duración de la locución antes de la voz** (`f76ea9d`, `hook-estimate.cjs → estimateDuration`, `run.mjs`, `build.mjs`, test ampliado). 0,082 s/letra calibrado con 13 locuciones reales: error medio −0,7 %, abs. 2,8 %, rango −7,8…+4,0 %. Corta si supera el máximo de la variante (A 30 s, B 20 s) +5 %; ahogo (B, 55 palabras, 23,9 s reales) se habría bloqueado. Sólo actúa si el guion declara `"variante"` (hoy sólo está en CONTENT_LEDGER): el director debe escribirla.
- Verificación: check-desktop 607/607 (7,1 s), tools/check.mjs 72/72 (14,5 s, incluye tsc), QA objetiva escaleras 36/40 igual que antes (hook tardío conocido), captura de QA 6,8 s.

**Resumen:**
1. 2D: las piernas del muñeco ya no desaparecen en los planos lejanos (orden de pintado del suelo).
2. Cámara: el encuadre de gestos protege la mano, no el codo; el modelo de brazos está atado al rig por test.
3. Procesos: un guion demasiado largo para su variante se para antes de gastar voz.

## Iteración 62 — 2026-12-04 (02:09–02:40)

- Fuera de franja. Sin renders del director (sólo los chrome-headless huérfanos del día 3). LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos y sin git de escritura.
- **[A] Translúcidos frente al muñeco 2D** (`8a8b7e9`, `CinematicLook.tsx`, `ContactShadow.tsx`, `AnatomyLabel.tsx`, `cinematic-look-smoke`). Revisados todos los materiales `transparent`/`depthWrite:false` de `src/engine`. Sólo dos tenían riesgo real: `ContactShadow` (con cámara baja three la pintaba encima de los pies del muñeco 2D) → `GROUND_DECAL_RENDER_ORDER = −0,5`, entre el suelo (−1) y el personaje; y el sprite y el conector de `AnatomyLabel` → `OVERLAY_RENDER_ORDER = 20`, siempre delante. Medida en 2D (escaleras-2d recortada): con la cámara original, 7 px distintos en un frame; con la cámara baja (y = 0,15), 30 px en la franja de los pies. `capturas/109-translucidos-2d/`. Sin cambios en partículas ni en órganos con alpha < 1, porque no tienen un orden único correcto. Los líquidos (renderOrder 2–4 fijo) siguen pintándose sobre el muñeco aunque estén detrás.
- **[A] Aire de mirada con el tramo continuo del rig** (`dadb6d3`, `ProfileFraming.ts`, `Continuity.ts`, `CartoonCharacter3D.tsx → gaitTime`, `profile-framing-smoke`). Causa: la cámara usaba `appear = 0`. El rig vive en un Sequence que empieza en el primer frame del tramo continuo, así que con `appearFrame`/continuidad y `startFrame` > 0 la cámara y el rig se desfasaban. Ahora se usa el `appear` de `EntityRenderer` y la fase arrastrada sale de la misma función pura que el rig. Corredor con `appearFrame` 60 y `startFrame` 75: en f74 el aire bajaba de 0,098 → 0 (antes seguía completo con el corredor ya fuera). Sin continuidad, idéntico frame a frame.
- **[C] Guionista alineado con GUIONES.md** (`236a5c7`, `.claude/agents/guion-corto.md`). Pedía 70–110 palabras, frente a las 55–80 de GUIONES.md. Por eso 9 de 13 guiones superan los 30 s (escaleras 35 s, proteína 40 s). Ahora pide declarar `"variante"` para que actúe la puerta de duración antes de la voz. **Descartado:** aplicar un tope de 30 s por defecto cuando falta `variante`. Bloquearía el formato largo (30-minutos-corriendo, 140 s; caminata 16:9, 46 s) y la práctica actual del director. Lo decide el usuario.
- **[B] Variedad de planos 2D tras `hookFit`: probado y DESCARTADO** (parche guardado en el scratch; capturas de evidencia en `capturas/108-variedad-2d-hookfit/`). El cambio comparaba con el plano ya retocado por `hookFit` (vertical 4 → 2 pares repetidos). Pero en 2D vertical `hookFit` lleva todos los candidatos a la misma distancia mínima, así que la única forma de variar es abrir el plano: el personaje quedaba en ~35 % del alto con medio cuadro de suelo vacío durante 0,4–1,35 s (defecto «sujeto pequeño»). Repetir el plano es menos malo. Alternativa: variar el ángulo o el lado (3/4, órgano al otro lado) en lugar de la distancia.
- Verificación: check-desktop 607/607 (7 s), tools/check.mjs 72/72 (15 s, incluye tsc), QA objetiva de escaleras 36/40 igual que antes (el hook tardío conocido), captura de QA 7 s → 7 s; 34 de 36 imágenes idénticas byte a byte (005-2 con ruido de luma).

**Resumen:**
1. 2D: la sombra de contacto y los rótulos tienen un orden de pintado fijo respecto al muñeco plano.
2. Cámara: el aire de mirada sigue al rig también con actores que aparecen tarde o continúan desde otra escena.
3. Procesos: el guionista ya no pide guiones de 35–40 s; la variedad 2D por distancia se descarta porque empequeñece al personaje.

## Iteración 63 — 2026-12-04 (03:09–03:45)

- Fuera de franja. Sin renders del director (sólo los chrome-headless huérfanos del día 3). LOCK escrito al empezar. Tres subagentes en paralelo; dos de ellos compartieron `tools/claude-studio/build.mjs` en zonas distintas (se verificó todo junto).
- **[B] `exhausted` 2D sin mancuernas** (`a159f43`, `characterAnimations.ts`, `clean-2d-smoke`). Defecto del director (ahogo, 2026-12-03): `exhausted` devolvía `dumbbells: true`, copiado de `bicepsCurl`. Las mancuernas quedan sólo en `bicepsCurl`/`bicepsCurlFatigue`; el smoke comprueba exhausted/idle/talk/walk/run sin ellas. El 3D no tiene esa lógica. `capturas/110-exhausted-2d/`.
- **[G4] Rótulo de compartir fuera de la cabeza** (`b7b5b48`, `build.mjs → ctaBottom, ctaClear, CTA_GAP`, 5 tests en `studio-compose-hook.test.cjs`). Tres causas: en 2D se medía la frente y no el pelo (82 u de SVG); el alto de la caja se estimaba con 1,2·fontSize y Arial 900 ocupa 1,41 (4 líneas: 739 → 780 px reales); y la vuelta del bucle G3 subía la cabeza con el rótulo opaco (≈ −240 px). `ctaClear` proyecta cabeza y manos frame a frame con la cámara final (±0,33 s por el suavizado) y muestra el rótulo en el último tramo libre con 2 s legibles, adelantando el `point`. Distancia caja–cabeza en ahogo 2D: −132 → +30 px; 3D perder-grasa +234, pump-biceps +246. Ningún guion con captions queda con < 1,5 s legibles. `capturas/111-cta-cabeza/`. Shortcut: tras adelantar el rótulo no se repasa `keepGestures` (medido sólo en 2D).
- **[B] Variedad 2D vertical tras `hookFit`** (`b7b5b48`, `build.mjs → VARY_EL, tilt`, test en `studio-shot-variety.test.cjs`). El lado del órgano ya alternaba y el 3/4 no cambia nada en 2D (billboard + suelo circular), así que se cambia la elevación ±10° a la misma distancia, con hookFit repetido; se rechaza si aleja > 2 % o la cámara baja del suelo. Pares repetidos (13 guiones, sin voz): vertical2d 16 → 7, vertical 4 → 2, climb 4 → 2, 16:9 0 → 0. El personaje mide lo mismo (246 → 246 px; 338 → 344). Variedad visible moderada: cambia el horizonte. `capturas/112-variedad-2d-lado/`.
- Verificación: check-desktop 613/613 (10,1 s), tools/check.mjs 72/72 (14,1 s, incluye tsc), QA objetiva de escaleras 36/40 igual que antes (props ya compuestos; subjectFraming e3–e5 y hook tardío conocidos), captura de QA 7,1 s (igual).

**Resumen:**
1. 2D: el personaje agotado ya no sale con mancuernas en vídeos que no son de pesas.
2. G4: el rótulo «Envíaselo a…» deja siempre aire sobre el pelo, también durante la vuelta del bucle.
3. 2D: las escenas seguidas con órgano ya no empiezan con el mismo plano (picado/contrapicado).

## Iteración 64 — 2026-12-04 (04:09–04:25)

- Fuera de franja. Sin renders del director (sólo los chrome-headless huérfanos del día 3). LOCK escrito al empezar. Tres subagentes en paralelo con archivos disjuntos y sin git de escritura.
- **[G4] Gestos tras `ctaClear`** (`7da103c`, `build.mjs → clearFrames`, `camera-director.cjs → keepGestures(…, cutOnly)`, test `desktop/studio-figure-clear.test.cjs`). Al adelantar el `point` los gestos intermedios ya no se borran: se aplazan hasta que el CTA deja de leerse (≥ 1 s de point) y se conservan si les quedan ≥ 0,6 s y la mano cabe. En 3D el `point` adelantado entra en el primer frame en que su mano cabe con la cámara final. Recuperados: ahogo 2D `thumbsUp@3,97`, caminata 2D `thumbsUp@5,27`, corazón y flato 2D `idle`, flato 3D `talk`. Frames con mano cortada en la última escena (13 guiones × 2D/3D): 0 igual que antes (perder-grasa 3D, 8 frames, ya existía y no lo causa ctaClear). `capturas/113-gestos-tras-cta/`.
- **[B] Caja real de la cifra** (mismo commit, `figureBand`, `figureClear`). Medido en Chromium: el rótulo sale en Arial Black, 56 px por línea (no 46); la caja del número mide 1,026·big + 40. En 2D vertical, si el pelo entra en la franja con la cámara final, la cifra aparece en el primer frame libre (si quedara < 0,8 s no se mueve y avisa `cifra scene-N`). Caminata e5: aire pelo–caja −181 → +24 px (la cifra entra 0,73 s después). 9 guiones 2D con cifra (31 escenas): escenas con el pelo sobre la caja 9 → 1 (flato e4, −332 px, avisa). `capturas/114-callout-caja/`. Riesgos: la cifra entra 0,4–1,15 s después de su palabra en 10 escenas; el 3D usa una franja fija de 0,27 menor que la caja real (sin medir); tolerancia de 2 px retrasa el CTA 1 frame en 4 guiones.
- **[A] Líquidos frente al muñeco 2D** (`4551d2d`, `src/engine/liquids/LiquidSort.ts`, `LiquidVolume/Container/Ripple`, smoke `liquid-order-smoke`). Causa: renderOrder fijo (1/3/4) hacía que three los pintara después del muñeco 2D (renderOrder 0, sin depthWrite) aunque estuvieran detrás. Ahora todas las piezas comparten un ancla de ordenación (esfera en el origen del grupo, desplazamiento en la geometría): empatan en profundidad, conservan el orden interno por montaje y el líquido se ordena por distancia frente al personaje. 2D + líquido detrás: desaparece la franja de superficie sobre la camiseta (1.113 px); delante, 3D cartoon y sin personaje: sin cambios (Δ ≤ 1). Determinista. `capturas/115-liquidos-2d/`. Riesgos: `LiquidRipple` con cámara bajo el agua quedaría tras el vaso; el líquido del contenedor arranca en y = 0 (sólo demo); sin frustum culling en esas mallas.
- **[C] Título sugerido en la etapa `seo`** (`dbd9dbc`, `tools/studio/seo.cjs → suggestTitle`, `run.mjs`, test en `studio-seo.test.cjs`). DIRECTOR_LOG 1–3 dic: el título se escribió a mano en 5 de 6 franjas (vidIQ sin créditos) y en 3 no era pregunta en 2ª persona. Al parar en `seo`, el runner propone la primera pregunta en 2ª persona de las dos primeras frases de la locución. No escribe archivos ni cambia `seoCheck`. Otros fallos repetidos (token OAuth `invalid_grant`, `ProcessingFailedError` de Meta) necesitan al usuario o la plataforma.
- Verificación: check-desktop en verde (10,2 s), tools/check.mjs 73/73 (14,3 s, incluye tsc), QA objetiva escaleras 36/40 igual que antes (hook tardío conocido), captura de QA 6,8 s.

**Resumen:**
1. G4: adelantar el «Envíaselo a…» ya no borra gestos intermedios ni corta la mano del point en 3D.
2. 2D: la cifra y el líquido ya no se pintan sobre el personaje (caja real medida; líquidos ordenados por distancia).
3. Procesos: la etapa `seo` propone un título válido desde el hook.

## Iteración 65 — 2026-12-04 (05:09–05:35)

- Fuera de franja. Sin renders del director: solo quedan los chrome-headless huérfanos del día 3, sin proceso remotion ni build.mjs padre. LOCK escrito al empezar. Cuatro subagentes. Dos de ellos tocaron `build.mjs` en funciones distintas (`loopBack` y la cifra), así que se verificaron juntos y van en un solo commit.
- **[B] `handProp` (`dumbbells` | `none`)** (`6a70667`, `EntitySchema.ts`, `Character3D.tsx → withHandProp`, catálogo `DirectorRules.ts` y `engine-capabilities.cjs`, ampliación de `clean-2d-smoke`).
  - Sirve para pedir o quitar las mancuernas del personaje 2D en cualquier acción. Si no se declara, se mantiene el comportamiento por acción.
  - En `cartoon3d` el esquema la acepta pero no hace nada, porque el 3D no tiene mancuernas por acción. Así consta en el catálogo.
- **[A] Aire de mirada con la postura efectiva y con la mezcla de entrada** (`bcf5a07`, `ProfileFraming.ts`, `Continuity.ts → entryMix` y `ENTRY_SECONDS`, `profile-framing-smoke`).
  - Causa 1: `profileLead` leía `posture` y el rig lee `effectivePosture`. Con un ciclo de pie ↔ sentadilla, la cámara perdía el aire desde f45 con el actor quieto. En el caso inverso, mantenía el aire completo con el actor ya fuera.
  - Causa 2: al entrar en una escena con continuidad, la cámara usaba la posición final. Con un salto de 3 o más unidades se desplazaba 179 px desde el f0. Ahora el f0 queda en 0 px y el desplazamiento crece sin retrocesos.
  - Sin ciclo ni continuidad, el resultado es idéntico frame a frame (3.600 frames comparados).
- **[A] Mano en la vuelta del bucle** (`e3c93b8`, `build.mjs → loopBack`, test nuevo `desktop/studio-loop-hand.test.cjs`).
  - Causa: `loopBack` solo comprobaba la pose final, y la mano se salía del cuadro durante el giro intermedio (`position` y `lookAt` se interpolan por separado). Además, el brazo empezaba a ir a reposo con la cámara ya girando.
  - Ahora se comprueba la mano frame a frame durante todo el giro y el brazo empieza a ir a reposo en `c0t − REST`.
  - Frames cortados en la última escena (3D): perder-grasa 9 → 0. Contando los fundidos, ahogo, caminata, corazón e hipo pasan de 5–7 a 0. El alejamiento es del 0 %.
  - Coste: el `point` final dura unos 0,36 s menos en esos 5 guiones (el mínimo queda en 1,19 s).
  - Capturas en `capturas/117-mano-ultima-escena/`.
- **[B] Cifra 3D con la caja real y adelanto del acercamiento** (`e3c93b8`, `build.mjs → figureSpan`, `FIG_PUSH_END`, `beatScene(…, early)`, `figHead` en 3D; test `desktop/studio-figure-3d.test.cjs`).
  - En 3D, la franja de la cifra baja de 0,27 hacia la caja real mientras la cámara no se aleje más del 2 % (alejamiento máximo usado: 1,8 %). Con la coronilla 3D registrada, `figureClear` aplaza la cifra o avisa.
  - Flato e2 y escaleras e2: solape de 68 → −19 px (la cifra entra con el plano cerrado). Perder-grasa e3: 8 → −4 px. Otras 12 escenas mejoran entre 5 y 10 px y siguen avisando.
  - Flato e4 en 2D: si no hay hueco, el acercamiento empieza antes (`FIG_PUSH_END`). El solape pasa de 356 a 0 px y desaparece el aviso. Las demás escenas 2D no cambian.
  - Capturas en `capturas/116-cifra-3d/`.
  - Pendiente: en los primeros planos de corazón 3D con rótulo de dos líneas (sentadilla e5, pump e3), la caja real exigiría alejar entre un 17 % y un 20 %.
- Verificación: check-desktop 622/622 (10 s), tools/check.mjs 73/73 (15 s, incluye tsc). La QA objetiva de escaleras da 36/40, igual que antes (props ya compuestos; el hook tardío ya era conocido). La captura de QA tarda 7 s, como antes.

**Resumen:**
1. 3D: la mano del cierre ya no sale del cuadro en la vuelta del bucle, y la cifra respeta la caja real cuando no hay que alejarse más del 2 %.
2. Cámara: el aire de mirada sigue la postura efectiva y entra suave con continuidad.
3. 2D: `handProp` permite pedir o quitar las mancuernas, y la cifra de flato e4 ya no pisa el pelo.

## Iteración 66 — 2026-12-04 (06:09–06:40)

- Fuera de franja. Sin renders del director: solo quedan los chrome-headless huérfanos del día 3. LOCK escrito al empezar. Tres subagentes con archivos distintos (`build.mjs`, `Continuity.ts`, `tools/studio/run.mjs`).
- **[B] Cifra sobre primeros planos 3D** (`cb706b4`, `build.mjs → HAIR_3D`, `HAIR_FAR`, opción `minH` de `organPush`, `figureClear` con cejas; tests en `desktop/studio-figure-3d.test.cjs`).
  - Con rótulo de dos líneas, la caja real exigía alejar la cámara un 20–23 %. Se midieron tres opciones (sentadilla e5 / pump e3): (a) rótulo en una línea, +11 % / +9 % y no cabe (34–36 caracteres frente a 30); (b) franja sobre el pelo, +5 % / +2,6 %; (c) órgano hasta el 70 %, +18 % / +16 %. Se elige (b).
  - Regla: en 3D la franja puede tapar el pelo, pero nunca la cara (límite en las cejas, alejamiento máximo del 6 %), igual que en 2D.
  - Resultado: sentadilla e5, cara de +3 a −15 px (aleja 3,7 %); ahogo e3, de +20 a −64 px; perder-grasa e4, de +17 a −38 px. Desaparecen 13 avisos y ninguna escena empeora. 2D sin cambios.
  - Capturas en `capturas/118-cifra-corazon-3d/`.
- **[A] Coronilla en marcha** (`cb706b4`, `GAIT_CROWN`, `gaitCrown()`): punto más alto y adelantado del ciclo, medido en el rig real. Error frente al render: correr (flato e2) −24 → −19 px; caminar (escaleras e2) +10 (optimista) → −14 px (prudente).
- **[A] Marcha heredada con `postureCycle`** (`d1abe59`, `Continuity.ts → shotGait`, smoke `continuity-gait-carry-smoke`). `shotGait` descartaba cualquier plano con ciclo de postura, aunque el rig camina con `locomotion` si la postura efectiva es `stand`. Salto de pierna en el corte: 0,149 → 0,058, el mismo valor que el control sin ciclo. Escaleras (1.076 frames) y sentadilla con ciclo (1.095) dan una cámara idéntica. El track de `size` no causaba fallo.
- **[C] Coste de `spanOf`**: 0,08 ms/frame (0,03 % de un frame), así que no se memoiza.
- **[C] Instagram con contenedor atascado** (`b4198f2`, `run.mjs → nextAction().warning`, test en `studio-publish.test.cjs`). El `ProcessingFailedError` aparece 4 veces en 3 jornadas del DIRECTOR_LOG, y el reintento podía duplicar un Reel ya publicado a mano. `publish` y `status` avisan ahora de que hay que registrarlo con `mark-published` antes de reintentar.
- Verificación: check-desktop 624/624 (10,5 s); tools/check.mjs 74/74 (14,2 s, incluye tsc). La QA objetiva de escaleras da 36/40, igual que antes (props ya compuestos, con el hook tardío conocido). La captura de QA tarda 6,7 s.

**Resumen:**
1. 3D: la cifra de dos líneas ya no obliga a alejar el primer plano; tapa el pelo, nunca la cara.
2. Continuidad: la marcha se hereda en el corte también con ciclo de postura.
3. Procesos: aviso para no duplicar el Reel cuando Instagram queda atascado.

## Iteración 67 — 2026-12-04 (07:09–07:30)

- Fuera de franja. Sin renders del director: solo quedan los chrome-headless huérfanos del día 3. LOCK escrito al empezar. Tres subagentes con archivos distintos (`ProfileFraming.ts`, `build.mjs`, `tools/studio/run.mjs`).
- **[A] Aire de mirada con el track de `size`** (`103cc22`, `ProfileFraming.ts → placeAt`, `profile-framing-smoke`).
  - Causa: `placeAt` leía `props.size`, que es estático, mientras que el rig aplica el track de `size`. Ese tamaño entra en el alcance del primer plano y en la magnitud del desplazamiento.
  - Ahora `placeAt` muestrea el track antes de la mezcla de entrada (en el mismo orden que el rig), y el track cuenta como animado para el suavizado.
  - Desvío en un perfil cerrado: crece 52,7 → 1,2 px; encoge 51,9 → 1,2 px; pulso 42,0 → 1,3 px.
  - Sin track, la salida es idéntica en 906 muestras de 6 escenas.
- **[A] Acercamiento en marcha** (`5ab3524`, `build.mjs → gaitPush` en `push` y `hair`, test `desktop/studio-gait-push.test.cjs`).
  - En el plano cerrado 3D con correr o caminar, la pose final se comprueba con `gaitCrown`. Si la coronilla del ciclo (o las cejas, cuando la cifra tapa el pelo) entra en la franja, la cámara se aleja o sube lo justo. Nunca se acerca.
  - Escaleras e2 y caminata e6 pasan de −4 a +1 px; caminata e1 (hook) pasa de −5 a +1 px, con un alejamiento del 1,1 % (e8 lo hereda por el bucle).
  - Al correr no había déficit. Se descartó usar `gaitCrown` directamente en `organPush` porque acercaba la cámara al correr.
  - De 55 escenas 3D, solo cambian esas 6.
- **[C] La huella de `direction` cubre el código de composición** (`411e96e`, `tools/studio/code-deps.cjs → depsFingerprint`, test `desktop/studio-direction-fingerprint.test.cjs`).
  - Antes, la huella solo cubría `build.mjs`. Ahora sigue sus imports, sus `require` y las rutas literales: son 37 archivos de `src/`, `desktop/` y `tools/`.
  - Coste: unos 14 ms (antes, menos de 1 ms).
  - Una ficha en `direction` con la voz en caché rehace sus props si cambia `src/`. Sin la voz en caché, se para como antes y no gasta.
- Verificación: check-desktop 627/627 (10 s); tools/check.mjs 74/74 (15 s, incluye tsc). La QA objetiva de escaleras da 36/40 antes y después: son props ya compuestos y el hook tardío ya era conocido. La captura de QA tarda 6 s.
- Sin capturas nuevas: los props de escaleras ya están compuestos y no ejercitan los tres cambios. La medida es geométrica (px proyectados), en los tests.

**Resumen:**
1. Cámara: el aire de mirada sigue el tamaño animado del personaje.
2. 3D: en el acercamiento al caminar, la coronilla ya no entra en la franja de la cifra ni del hook.
3. Procesos: un cambio en `src/` hace rehacer las props en `direction`.

## Iteración 68 — 2026-12-04 (08:09–08:40)

- Fuera de franja. Sin renders del director: solo quedan los chrome-headless huérfanos del día 3, sin proceso remotion ni build.mjs padre. LOCK escrito al empezar. Tres subagentes con archivos distintos (`build.mjs`, `src/engine/characters/`, `tools/studio/`).
- **[C] `tools/studio/recompose.mjs`** (`b7551e2`, test `desktop/studio-recompose.test.cjs`). `node tools/studio/recompose.mjs <slug> <outDir> [--capture] [--2d]` recompone `props.json` con el `compose()` del `build.mjs` actual y, con `--capture`, lanza visual-check.
  - Se niega si `outDir` está en `tools/claude-studio/out/`, en el audio del guion o contiene `*publication.json`, y si la voz en caché falta o no corresponde al texto del guion. Nunca llama a ElevenLabs.
  - Escaleras: build 0,2 s y captura 6,3–7,4 s (35 frames). Por fin se pueden medir en píxeles los cambios de composición sin tocar producciones publicadas.
- **[B] Sin mancuernas a medio fundido** (`c1edc7f`, `Character3D.tsx → mixPose`, `clean-2d-smoke` ampliado). La pose de `exhausted` ya estaba limpia desde la iteración 63. Las mancuernas venían de la mezcla entre acciones: `mixPose` copiaba los booleanos con `k < 0,5 ? a : b`, así que en un empalme `bicepsCurl → exhausted` seguían en la mano media transición. Ahora el objeto de mano lo decide la acción de destino (`handProp` sigue mandando). Cambian 268 de 230.400 px, que son justo las mancuernas. Capturas en `capturas/119-exhausted-sin-mancuernas/`. Riesgo: desaparecen de golpe y no con un fundido de opacidad.
- **[A] Coronilla del ciclo en el plano entero** (`78a9949`, `build.mjs → hookY`, test `desktop/studio-gait-push.test.cjs`). `hookFit`/`bandLift` usaban la coronilla de pie al correr o caminar. Ahora toman también `gaitCrown` y, como usan el máximo, sólo alejan o suben.
  - Ahogo e3 −11,9 → +1,7 px; caminata e2 −10,8 → +1,7 y e6 −14,7 → +1,7; perder-grasa e4 −9,2 → +0,6; escaleras e2 −8,8 → 0. Alejamiento del 0,7–1,4 %. Las 104 escenas sin marcha quedan idénticas.
  - `GAIT_CROWN` al caminar no se toca: en el rig, la altura y el adelanto máximos caen en el mismo punto del ciclo, así que la tabla es exacta. Los −14 px frente al render vienen del modelo de la cabeza (casquete en 0,71·head).
  - Captura de escaleras recompuesta en `capturas/120-coronilla-marcha-plano-entero/`.
- Verificación: check-desktop 632/632 (10,1 s); tools/check.mjs 74/74 (12,5 s, incluye tsc). La QA objetiva de escaleras, recompuesta por primera vez con el código actual, da 40/40; el `hookTiming` falla, pero es el hook tardío conocido de esa locución (6,08 s).

**Resumen:**
1. Procesos: `recompose.mjs` permite medir en píxeles cualquier cambio de composición sin voz ni riesgo para lo publicado.
2. 2D: las mancuernas ya no se arrastran en el fundido hacia acciones que no las usan.
3. 3D: en el plano entero, la coronilla del ciclo al correr o caminar ya no entra en la franja del hook o de la cifra.
