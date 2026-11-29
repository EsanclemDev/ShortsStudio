# ShortsStudio: hoja de ruta del motor profesional

Misión: `C:\Users\Enrique\Downloads\ShortsStudio_Mision_Motor_Profesional.md`, aceptada el 2026-11-29. Las reglas de `CLAUDE.md` y `AGENTS.md` siguen vigentes.

## Flujo real (auditado)

`tema → investigación (Europe PMC, desktop/research.cjs; sin fuentes técnicas para ingeniería) → guion (ScriptGenerator.ts) → voz (ElevenLabs, audio.cjs) → video.json (director.cjs + video-generator.cjs + mechanism-*/camera-director) → validación Zod (VideoValidator.ts, review-fix/check.cjs) → evaluación editorial (quality.cjs) → optimización → revisión visual (visual-quality.cjs + frame-evidence.cjs) → render CLI (render.cjs) → auditoría FFmpeg (render-audit.cjs) → metadatos → review_required → publicación (publisher.cjs, calendario con publishAt de YouTube)`.

## Estado de partida (2026-11-29)

| Área | Ya existe | Carencia principal |
|---|---|---|
| Esquemas y contratos | Zod strictObject, catálogo de capacidades, `generated` (Component3D ≤ 64 partes) | Sin versión ni migraciones de video.json; sin registro de assets con pivotes, anclajes ni licencias |
| Runtime 3D | Determinista por frame, `RenderLayers`, `MechanismRig` (corte, giro, calor, cambio de color), `Airflow3D` | Formas de aparato pobres (cajas); sin vista explotada; sin etiquetas ancladas al objeto |
| Cámara | camera-director (autoencuadre), mechanism-staging (cámara fuera de bounds, detalle) | Ocupación real ≠ calculada (bug conocido de 3,4); sin continuidad espacial entre escenas |
| Personaje | cartoon3d articulado, posturas, músculos con definición | — |
| QA | Evaluador visual IA, PIXEL_BLACK/DARK, auditoría FFmpeg, pixel-metrics | Sin métricas deterministas de safe area, entidades fuera de cámara ni continuidad por secuencia |
| Investigación | Europe PMC | Bloquea temas técnicos (sin fuentes de ingeniería) |
| Benchmarks | Ninguno reproducible sin API | **Falta el benchmark de la freidora (§10) y el de anatomía** |
| Formatos | Vertical 1080×1920 | Largo 16:9 sólo como prototipo FFmpeg (`tools/longform/`) |

## Fases (reordenadas por dependencia real)

1. **A. Baseline y benchmarks** (primero, porque sin caso reproducible no se puede medir nada).
   - `tools/benchmarks/`: freidora (30 s, mechanism3d) y anatomía (proyecto existente), con audio fixture, sin API.
   - Métricas deterministas por escena y documentación de comandos.
2. **B. Calidad de objetos mecánicos.**
   - Formas ricas (carcasa redondeada, cesta perforada, aspas, resistencia en espiral, alimento en varias piezas).
   - Vista explotada y etiquetas ancladas.
   - Materiales PBR de electrodoméstico e iluminación de estudio.
3. **C. Cámara y continuidad.**
   - Arreglar la ocupación real del encuadre.
   - Continuidad del mismo objeto entre escenas (sin saltos de escala ni material).
   - Transiciones motivadas.
4. **D. QA determinista.**
   - Safe area de textos y subtítulos sobre el objeto, entidades fuera de cámara y cobertura.
   - Dinamismo medido por secuencia.
   - Historial por renderHash.
5. **E. Contratos y migraciones.**
   - `schemaVersion` con migraciones probadas.
   - Registro de assets (pivotes, anclajes, licencias).
6. **F. Investigación técnica.** Fuentes de ingeniería para temas no biomédicos, separando hechos de hipótesis.
7. **G. UX y analítica.**
   - Progreso real por etapa y preview por escena.
   - Métricas normalizadas por plataforma y ventana, con tamaño muestral visible.

## Puertas de aceptación

Las de la misión (§11):
- Los proyectos anteriores siguen funcionando.
- Los dos benchmarks compilan.
- Timeline determinista.
- Sin frames negros.
- Optimización con rollback.
- Sin secretos expuestos ni publicación accidental.

No se declara «calidad profesional» sin cumplirlas.
