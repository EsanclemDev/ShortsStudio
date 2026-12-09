# ENGINE_PROGRESS

Diario de la misión del motor profesional. Cada entrada recoge lo que se ha hecho, cómo se ha verificado, las decisiones tomadas y el siguiente paso exacto.

## Baseline (2026-11-29)

- `npx tsc --noEmit`: OK.
- `node scripts/check-desktop.cjs --local-only`: 383/383.
- `node tools/check.mjs`: 44/44 (último pase, agentes de mecanismo).
- Producciones reales mechanism3d (freidora, con el mismo evaluador `gemini-flash-lite-latest`):
  - `out/desktop-0da4022a…`: editorial 87, visual 63, 0 críticos. No aparece el aparato.
  - `out/desktop-af5830d5…`: editorial 85, visual 56, 3 críticos. El aparato aparece en las 7 escenas, pero las escenas 5 y 6 salen planas u oscuras y falta el presentador.
- Demostraciones en seco (sin IA), tras los arreglos de staging (`out/mech-dryrun2/vc2/contact-sheet.png`):
  - Ninguna escena oscura (luminancia media 88–97).
  - El aparato sigue pareciendo un conjunto de cajas.

## Ya hecho antes de la misión (2026-11-28/29)

- `MechanismRig` (corte, giro, calor, `colorShift`) y entidad `airflow`.
- `mechanism-subject`, `mechanism-assembly` (fallback con primitivas), `mechanism-direction` (validador del sujeto) y `mechanism-staging` (cámara fuera de bounds, detalle, contraste, escala de partículas).
- Router `mechanism`.
- Personaje: cabeza más pequeña, músculos con definición, torso con cintura, materiales recreados al cambiar la transparencia (arreglo del parpadeo).
- Programación nativa de YouTube (`publishAt`).
- Guardián de hooks (`.claude/hooks/guard.cjs`).

## Sesiones

### 2026-11-29: fase A

- [x] Auditoría y creación de `docs/ENGINE_ROADMAP.md` y de este archivo.
- [x] Benchmark de la freidora en `tools/benchmarks/airfryer/`.
  - Comandos: `node tools/benchmarks/airfryer/build.mjs`, luego `node tools/benchmarks/airfryer/run.mjs [--render]`. El test es `desktop/benchmark-airfryer.test.cjs`.
  - El código lo escribió Codex. Su sandbox da `spawn EPERM` en Windows, así que la ejecución y la verificación las hizo Claude.
  - **Baseline B0** (`out/bench/airfryer-2026-11-29T03-18-14-691Z-JRKBS5/`): 0/30 capturas negras; mediana de motion 7,97; peor 1,69. Hay 2 avisos de MOTION_LOW, en exterior y en resultado.
  - Defectos visibles en el contact sheet:
    - el panel negro de la carcasa flota sobre el interior cuando se abre el corte;
    - las patatas atraviesan la carcasa en el plano final;
    - la escala salta entre las escenas 3 y 4;
    - la cesta es opaca;
    - el alimento son bloques y la carcasa, un cilindro liso;
    - el exterior es estático.
- [x] Benchmark de anatomía en `tools/benchmarks/anatomy/`.
  - Comandos: `build.mjs`, luego `run.mjs`. El test es `desktop/benchmark-anatomy.test.cjs`. La medición es común a los dos benchmarks, en `tools/benchmarks/shared.mjs`.
  - Lo escribió Codex y lo ejecutó Claude.
  - **Baseline A0** (`out/bench/anatomy-2026-11-29T03-22-05-901Z-syDczD/`): 0/25 capturas negras; mediana de motion 2,97; 0 avisos.
  - Defectos visibles:
    - en el estiramiento con esqueleto en rayos X, la cabeza se ve oscura y desplazada sobre el tronco;
    - las escenas de pie apenas se mueven (motion 2–3).
- [x] Métricas deterministas por escena: luminancia, darkStart, motion, contraste, bordes, ocupación de la banda inferior y capturas negras (`shared.mjs` + pixel-metrics).
- [ ] Pendiente en la fase D: medir el solapamiento de textos y subtítulos con el objeto y las entidades fuera de cámara.

**Incidencia:** el agente de calidad geométrica (fase B) se cortó por el límite de 5 h de uso, que se restablece a las 04:10. No dejó cambios a medias: tsc OK, 383/383.

**Siguiente paso exacto:** fase B sobre el benchmark, corrigiendo los defectos de B0 de forma general. Medir con `run.mjs` frente a B0. Después, el benchmark de anatomía.

### 2026-11-29: fase B (calidad geométrica de aparatos)

- `mechanism-assembly.cjs`:
  - Carcasa de electrodoméstico:
    - cuerpo troncocónico blanco satinado con chaflanes (toros), tapa negra brillante, junta del cajón y asa tubular;
    - 4 patas;
    - panel con pantalla, botón de acento e indicador.
  - Ventilador de 6 aspas con rejilla y resistencia en espiral (`tube`) con brillo.
  - Cesta perforada: fondo, 3 anillos y 8 varillas.
  - Alimento en 8 bastones con variación sembrada determinista y `colorShift` en todos ellos.
  - `check()` valida `tube` y la contención alimento ⊂ soporte (`foodContained`).
- `mechanism-staging.cjs`, todo general:
  - las piezas `control-*` se cortan con la carcasa;
  - el soporte se abre en planos generales cuando la escena habla del alimento o hay flujo;
  - el foco de detalle usa la unión del grupo de piezas;
  - escala continua del mismo objeto entre escenas y distancia continua en los planos generales;
  - órbita lenta con dolly en 3 keyframes, más amplia sin efectos;
  - las primitivas que atraviesan el objeto se sacan por delante;
  - el presentador se coloca junto al objeto y el objeto se escala hasta ocupar ≥ 35 % del alto del encuadre.
- Benchmark: `build.mjs` registra una versión nueva del componente si el ensamblado cambia (el registro es inmutable) y coloca la ración final en un montón compacto.
- **B1** (`out/bench/airfryer-2026-11-29T03-23-36-187Z-rFN11y/`) frente a B0:

  | Métrica | B0 | B1 |
  |---|---|---|
  | Capturas negras | 0/30 | 0/30 |
  | Mediana de motion | 7,97 | 9,57 |
  | Peor motion | 1,69 | 2,51 |
  | MOTION_LOW | 2 | 0 |
  | BOTTOM_BUSY | 0 | 2 (resistencia y circulación) |

  - Contact sheet:
    - la carcasa ya parece un electrodoméstico;
    - el panel ya no flota;
    - la cesta es de rejilla y las patatas son bastones que se doran;
    - las patatas ya no atraviesan la carcasa.
- Verificación: `mechanism-*` 34/34, check-desktop OK, `tsc` OK, `tools/check.mjs` 44/44.
- **Siguiente paso:**
  - BOTTOM_BUSY: subir el `lookAt` en los planos de detalle para liberar la banda de subtítulos.
  - Ración final: elevarla a una bandeja o plato delante del aparato, que hoy queda baja y pequeña.
  - Revisar el salto de encuadre en el primer frame de «circulacion».
  - Añadir las plantillas de forma a `MECHANISM_CAPABILITY`/DirectorRules para el servicio constructivo (pendiente: cambia la clave de caché de los prompts).
  - Benchmark de anatomía.

### 2026-11-29: fase C (cámara, zonas seguras, cierre y rayos X)

- **Salto en el primer frame** (`src/engine/director/timeline/Continuity.ts`): `continuousCamera` sólo mezcla con la cámara de la escena anterior si es una continuación real (`cameraContinuable`: Δdistancia ≤ 6 %, Δmira ≤ 5 %, Δposición ≤ 10 %). Si el cambio es grande, la escena arranca ya en su propio encuadre (corte), sin el «pop» de 0,45 s. Smoke `tools/ai/camera-continuity-smoke.ts`.
- **BOTTOM_BUSY en detalle** (`desktop/mechanism-staging.cjs`): `clearBottom` primero baja la mira (el sujeto sube en cuadro) mientras el foco y el objeto no entren en la banda superior de texto y, si no basta, aleja la cámara (máx. ×1,8). Se aplica al keyframe cercano y al lejano.
- **Ración final** (`serve`): las primitivas sueltas por delante y por debajo del objeto se sirven sobre una bandeja procedural apoyada en su base y se escalan (máx. ×4) hasta ≥ 8 % del alto. La bandeja entra en el encuadre del plano general. Es idempotente.
- **Ocupación del autoencuadre** (`desktop/camera-occupancy.test.cjs`): proyecta los bounds reales del rig (`world()`) con la cámara de `frameExercise` y los compara con el modelo. No se reproduce el desajuste ×3,4 en la ruta de ejercicios: modelo y rig coinciden (0,95–1,01 en la mayoría; 0,6–0,7 en seatedForwardFold/benchPress y 1,33 en overheadPress). Render real de una sentadilla (size 3,1): el personaje ocupa el 48 % del alto del cuadro, frente al 54 % que predice el modelo. El test protege ambas cosas: la ocupación real es ≥ 30 % y se desvía < 35 % del modelo.
- **Rayos X del esqueleto** (`CartoonCharacter3D.tsx`): con `skeleton: 'xray'` la cabeza también es translúcida (piel 0,55 y pelo 0,18). Ya no tapa el raquis en la flexión.
- **B1 → B2** (airfryer, `out/bench/airfryer-2026-11-29T03-34-58-147Z-VH9oZP/vc/contact-sheet.png`):

  | Métrica | B1 | B2 |
  |---|---|---|
  | Capturas negras | 0/30 | 0/30 |
  | BOTTOM_BUSY | 2 | 0 |
  | Mediana de motion | 9,57 | 5,51 (el salto de encuadre del primer frame inflaba la cifra) |
  | Peor motion | 2,51 | 2,51 |
  | Avisos | 2 | 0 |

  - La ración aparece en bandeja, legible y apoyada.
  - El primer frame de «circulacion» ya no salta.
- **A0 → A1** (anatomía, `out/bench/anatomy-2026-11-29T03-36-41-617Z-nGIc70/vc/contact-sheet.png`): 0/25 capturas negras en ambos y sin avisos. Mediana de motion 2,97 → 2,97. En el estiramiento, la columna se ve a través de la cabeza.
- Verificación: check-desktop 402/402, `tsc` OK, `tools/check.mjs` 45/45.
- **Siguiente paso:**
  - «resistencia» aún se considera continuación de «corte» y mezcla el encuadre durante 0,45 s; valorar un dolly motivado más largo.
  - En «evaporacion-dorado», la tapa sigue rozando la banda del título.
  - Con rayos X, la cabeza translúcida de espaldas se ve gris: falta un cráneo en `XraySkeleton`.
  - El ×3,4 sigue sin reproducirse: buscarlo en `frameSubjects`/`spatial.actorFraming` con un caso real.

### 2026-11-29: fase D (métricas de staging deterministas y ocupación del sujeto)

- **Métricas sin IA** (`desktop/scene-metrics.cjs`): proyectan los bounds del sujeto principal con la cámara del render (KeyframeEngine + mezcla de Continuity, FOV vertical 40°) en las 5 muestras de cada escena. Miden la ocupación (alto y ancho), el recorte y el sujeto fuera de cuadro, el solape con el título y con la banda de subtítulos (20 % inferior), el «pop» del arranque y la cobertura del protagonista. Lo que no se puede medir (cámara procedural o escena sin sujeto 3D) queda marcado como «no evaluado». Son diagnósticas: no tocan `gate()` ni las rúbricas.
- **Causa raíz del sujeto pequeño**: `localBox` de `mechanism-staging.cjs` trataba toda pieza rotada como esfera. Por ejemplo, un toro tumbado de radio 1,08 inflaba el alto ×1,8. Ahora se muestrea la superficie real de cada geometría (box, cylinder, capsule, torus, tube, mesh, extrusion, organic) y se sigue la cadena de padres. El corte de `MechanismRig` también se tiene en cuenta. Resultado: la ocupación medida coincide con los píxeles de B2 (exterior: 0,32 medido frente a ~0,31 en el frame).
- **Reparador general** (`desktop/subject-occupancy.cjs`, se invoca desde `stage()` → `fitStaged`):
  - `fitOccupancy` ajusta la distancia y centra el sujeto en vertical y horizontal entre la banda del título y la de subtítulos. Objetivo: 45–65 % en planos generales y 55–80 % en detalle, limitado por el espacio libre. Respeta `cameraOutside`. No toca los planos que ya cumplen, así que es idempotente.
  - `chainCameras`: si una escena es continuación de la anterior, arranca exactamente en su encuadre final y llega al suyo con un dolly o tilt motivado. Sustituye la mezcla de 0,45 s («pop» de «resistencia»).
- **Historial**: cada ejecución de benchmark añade una línea a `out/bench/history.jsonl` con `renderHash` (SHA-256 de props), el motor (HEAD + hash del `git diff --stat`), las capturas negras, el motion, la ocupación, la cobertura y los avisos. `metrics.json` incluye `staging` completo.
- **Tests**: `desktop/scene-metrics.test.cjs`, 7 casos sintéticos: ocupación analítica de un cubo, fuera de cuadro, recorte, título, subtítulos, cobertura y «no evaluado», toro ajustado, ajuste e idempotencia, y encadenado sin «pop».
- **B2 → B3** (airfryer, `out/bench/airfryer-2026-11-29T03-55-43-321Z-li3mI4/`):

  | Escena | B2 ocupación | B3 ocupación |
  |---|---|---|
  | exterior (general) | 0,32 | 0,46 |
  | corte (general) | 0,32 | 0,50 |
  | resistencia (detalle) | 0,32 | 0,58 |
  | circulacion (general) | 0,29 | 0,50 |
  | evaporacion-dorado (detalle) | 0,50 + 8 % de invasión del título | 0,58, sin invasión |
  | resultado (general) | 0,30 | 0,46 |

  - Capturas negras: 0/30 → 0/30.
  - Avisos de staging: 6 → 0.
  - Avisos de píxeles: 0 → 0.
  - Mediana de motion: 5,51 → 7,5.
- **A1 → A2** (anatomía, `out/bench/anatomy-2026-11-29T03-56-14-285Z-E7dbdL/`): props idénticos, 0/25 capturas negras y cobertura 1,0. Diagnóstico nuevo: el presentador de cuerpo entero ocupa 0,65–0,70 y entra 13–16 % en la banda de subtítulos reservada (SUBJECT_LARGE y SUBTITLE_OVERLAP).
- Verificación: check-desktop 409/409, `tsc` OK, `tools/check.mjs` 45/45.
- **Siguiente paso:**
  - Aplicar el mismo ajuste de ocupación y bandas a los planos con presentador: `camera-director.frameExercise` debe respetar la banda de subtítulos.
  - Objetos anchos: en vertical, el ancho limita la ocupación a ~0,5. Valorar una rotación de 3/4 que reduzca el ancho aparente.
  - Exponer los avisos de `scene-metrics` al router de defectos como evidencia objetiva.

### 2026-11-29: fase E (integridad + entorno)

Producción real mechanism3d `out/desktop-4ef3d9bb…-ec44710a…`: editorial 85, visual 70, 1 crítico (escena 9, 84 % negra).

- **A) Integridad de la evidencia en pantalla.**
  - Origen: el orquestador investigaba en Europe PMC aunque el canal declare `researchProviders: []`. Entre las fuentes estaba un estudio sobre posesión del aparato en hogares de Estambul. El guion lo copió en `script.study` y `figure-direction.withScript` lo convirtió en `auto-study-*`. La cifra «−23 % eficiencia» la escribió el director IA como `figureCallout` y no aparece en ninguna fuente pertinente.
  - `desktop/evidence-integrity.cjs` (nuevo, determinista): un `studyChip` o `figureCallout` que contenga números sólo se conserva si el canal usa investigación (con `researchProviders` y sin estilo `mechanism3d`), si existe evidencia de **ese** proyecto (`.secrets/desktop/research/<projectId>.json`) y si todos sus números aparecen literalmente (los porcentajes con su unidad) en una misma fuente pertinente al tema (`research.relevance ≥ 0,75`). Los rótulos sin cifras no se tocan. Cada chip eliminado se registra con su motivo (`CHANNEL_WITHOUT_RESEARCH`, `NO_PROJECT_EVIDENCE`, `NO_PERTINENT_SOURCE`, `SOURCE_NOT_PERTINENT`, `FIGURE_NOT_IN_EVIDENCE`, `STUDY_NOT_IN_EVIDENCE`) en `<producción>/evidence-integrity.json`.
  - Se invoca desde `figure-direction.direct` siempre que haya carpeta de producción o evidencia explícita, de modo que cubre tanto los chips automáticos como los del director IA.
  - `orchestrator.cjs`, etapa 0: los canales sin investigación no consultan Europe PMC (`status: not_applicable`). No se borra ninguna caché.
  - En el resto de producciones de salud, sólo se rechazan 3 chips, y sus cifras (+3,45 cm, −0,25 cm y −8 %) no aparecen en la evidencia.
- **B) Escena oscura.**
  - Causa: en las escenas con presentador, el paso 3a de `mechanism-staging` multiplicaba la escala del objeto sin cota. En vertical el encuadre conjunto lo limita el ancho, así que la fracción no converge. Resultado: escala de 1,2 a 9,33, presentador diminuto y cámara a d≈100. Eso deja la cámara fuera de la esfera atmosférica de `CinematicWorld` (radio 60), donde sólo se ve el color de fondo `#041522`.
  - Arreglos generales:
    - crecimiento de escala acotado a ×1,6 y parada si la fracción no mejora;
    - `insideWorld()` acerca a la mira toda posición de cámara fuera del radio seguro (51);
    - `scene-metrics` añade `outsideWorld` y el aviso `CAMERA_OUTSIDE_WORLD`;
    - `subject-occupancy.fitOccupancy` acepta `subjects`. En las escenas con presentador mide el objeto, centra sólo en vertical, exige que el presentador siga entero en cuadro y nunca saca la cámara del mundo. `fitStaged` lo aplica ahora también a esas escenas.
  - Demostración en seco `out/mech-dryrun4/` (a partir de `props.original.json`; la escena 9 parte de la escala que dio la IA; `node <scratch>/dryrun4.cjs`, luego `visual-check` → `vc/`):

    | Escena 9 | Antes | Después |
    |---|---|---|
    | Luminancia media | 21 (VERY_DARK_FRAME) | 88,6 |
    | Ocupación del objeto | 0,30 | 0,38 |
    | Cámara fuera del mundo | 5/5 | 0/5 |
    | Escala | 9,33 | 1,92 |

    pixel-metrics: 0 escenas con avisos (antes 3). Los 5 chips sin respaldo se eliminan.
- Tests nuevos:
  - `desktop/evidence-integrity.test.cjs` (5);
  - `mechanism-staging.test.cjs`, +2 (escala acotada y cámara dentro del mundo, e `insideWorld`);
  - `figure-direction.test.cjs`: la prueba de propagación desde `script.json` aporta ahora evidencia que respalda las cifras.
- Verificación: check-desktop 416/416, `tsc` OK y `tools/check.mjs` 45/45. Benchmarks: airfryer 0/30 negras y anatomy 0/25 negras, con la misma ocupación que B3/A2.
- **Siguiente paso:**
  - Las escenas 2 a 7 siguen con SUBTITLE_OVERLAP en esta producción. Ajustar la banda en `fitOccupancy` para los planos con corte.
  - Llevar el presentador a una escala relativa al objeto, para que no quede diminuto junto a aparatos grandes.

## 2026-11-29 · Puertas de aceptación (sin créditos)

- **Proyectos anteriores:** los 29 `out/*/video.json` validan con el `VideoSchema` actual (29/0).
- **Benchmarks con render y auditoría FFmpeg:** freidora `out/bench/airfryer-2026-11-29T10-55-19-829Z-hGKhgJ/airfryer.mp4` y anatomía `out/bench/anatomy-2026-11-29T10-56-53-599Z-6xnERA/anatomy.mp4`: 30,016 s, 1080×1920, 30 fps, audio presente, sin negro inicial ni intervalos negros.
- **Anatomía usa el autoencuadre de producción:** `tools/benchmarks/anatomy/build.mjs` aplica `camera-director.frameActors`, como `video-generator.cjs`. Sentadilla y estiramiento pasan a encuadre de ejercicio; sus avisos `SUBTITLE_OVERLAP`/`SUBJECT_LARGE` desaparecen (`anatomy-…10-57-05-173Z-akt66g`).
- **`scene-metrics`, presentador:** los subtítulos sólo cuentan como solapamiento si tapan la cara; las piernas bajo la franja son un plano medio válido, igual que `spatial.actorFraming`. La ocupación grande de un presentador ya no avisa; la pequeña sí. Test nuevo en `desktop/scene-metrics.test.cjs`.
- **Suites:** check-desktop 417/417, `tools/check.mjs` 45/45, tsc OK.
- **Pendiente de estas puertas:** comparar píxel a píxel un proyecto antiguo con su render previo (sólo se ha validado el esquema). Rollback de la optimización con el benchmark.
- **Siguiente:** fuentes técnicas de ingeniería para el canal de objetos (`desktop/research.cjs`).

## 2026-12-09 · Hook V4.1 (curiosidad visual y retención)

- Reglas en `tools/claude-studio/GUIONES.md`. Rúbrica `studio/rubrics/hook@1.json`. Validador `tools/studio/hook.cjs` y `score <id> hook` en el runner. Puerta QA_PENDING antes de la voz para los guiones con campos V4.1. Tests en `desktop/studio-hook-v41.test.cjs`; check-desktop 643/643.
- Piloto mudo con «agujetas», A frente a B: 52,0 y 58,5 (revisión de fotogramas). Fallan por revelación prematura en el texto y porque el primer fotograma es estático. Informe en `docs/hook-v41/INFORME.md`. Consumo de API: 0.
- Añadido `preroll` al personaje 3D: en el beat 0, el toque, la hinchazón y los músculos ya están activos en el primer fotograma. Smoke `preroll-smoke`; tsc OK, check-desktop 643/643 y tools/check.mjs 75/75.
