# ShortsStudio — shorts-engine

Motor de generación autónoma de vídeos verticales educativos (1080×1920, salud/cuerpo humano) con Remotion 4 + React Three Fiber, y una app de escritorio Electron que orquesta investigación → guion → voz → dirección visual → evaluación → render → publicación.

Idioma de trabajo: español (UI, prompts, mensajes de error, informes). Código e identificadores en inglés.

## Objetivo del producto

Introducir un tema, pulsar **Generar**, y obtener un vídeo listo para revisión humana sin intervención manual. El motor debe crear por sí mismo componentes 3D nuevos, animaciones, acciones corporales, escenas, estructuras anatómicas, cámaras y efectos, y evaluar y corregir sus propias deficiencias.

- **Estado actual**: la nota visual suele quedar entre 45 y 66; la editorial ronda 80–85. Sólo una producción reciente ha pasado la puerta (editorial 85 / visual 90).
- **Objetivo mínimo**: ≥ 85/100 editorial **y** ≥ 85/100 visual, con **cero defectos críticos** (`desktop/production-policy.cjs` → `gate()`).
- El flujo termina siempre en `review_required`: **nunca publica automáticamente**.

## Reglas obligatorias (no negociables)

1. **No usar assets externos.** Ni modelos, texturas, imágenes, fuentes ni audio descargados. Todo lo visual es procedural: primitivas R3F, `Component3DSchema` (geometrías `sphere|box|cylinder|capsule|torus|organic|extrusion|tube|mesh`) o el servicio constructivo.
2. **No programar soluciones para un único vídeo.** Nada de `if (topic === ...)`, IDs de producción, ni fixtures específicos en código de producción. Las mejoras deben ser capacidades generales del motor (nuevas acciones, geometrías, reglas de cámara, reparadores) reutilizables por cualquier tema.
3. **No manipular puntuaciones ni relajar validaciones.** No tocar umbrales (85), pesos de rúbricas, `gate()`, `visualCandidate()`, la normalización de respuestas de evaluadores, ni filtrar issues críticos para “aprobar”. Si un test falla, se arregla la causa, no el test.
4. **No eliminar proyectos, estadísticas ni aprendizaje.** Nunca borrar `out/`, `.secrets/desktop/**` (sqlite, `autonomy-learning`, `director-learning`, `technical-learning`, `research`, `production-jobs`, historiales), `quality-history/`, `backups/` ni ledgers `*-publication.json`. Los backups son la vía de deshacer.

Además: no leer ni exponer `.secrets/social/**` (tokens OAuth) ni `.env*`. No ejecutar los `install-*.cjs` de la raíz (instaladores de parches históricos que sobrescriben archivos).

## Comandos

| Tarea | Comando |
|---|---|
| Remotion Studio | `npm run dev` |
| App de escritorio | `npm run desktop` (Electron, `desktop/main.cjs`) |
| Verificación rápida (sintaxis + 200 tests desktop + visual self-test) | `node scripts/check-desktop.cjs --local-only` |
| Verificación completa (+ `tsc --noEmit`) | `npm run verify` |
| Suite de humo del motor (TS + 29 smokes) → `out/checks/latest.json` | `node tools/check.mjs [--fail-fast]` |
| Un test concreto | `node --test desktop/visual-defect-router.test.cjs` |
| Lint + tipos | `npm run lint` |
| Captura de QA visual (5 frames/escena + contact sheet) | `node tools/ai/visual-check.mjs <props.json> <outDir>` |
| Render final | lo lanza `desktop/render.cjs`: `remotion render src/index.ts ConfigurableVideo --props … --concurrency=2` |
| Aplicar parche manual | `npx tsx tools/manual/apply-patch.ts <patch.json> out/<id>` |
| Audio/lipsync (Python en `.venv`) | `npm run lipsync`, `npm run generate:sfx`, `npm run generate:music` |

Node ≥ 22 (instalado 24.x). Windows + Git Bash/PowerShell. FFmpeg en PATH es obligatorio para auditoría de render y evidencia de píxeles.

## Arquitectura

```
src/                     Motor Remotion (TypeScript, R3F)
  Root.tsx               Composiciones; la de producción es "ConfigurableVideo" → VideoRenderer (props = video.json)
  engine/director/       Núcleo declarativo: video.json → escenas → entidades
    schemas/             Zod: VideoSchema, SceneSchema, EntitySchema (props por tipo), AnimationSchema (tracks/keyframes)
    registry/EntityRegistry.tsx   type → componente React (capa world|screen)
    renderers/           SceneRenderer, EntityRenderer, ConfiguredCamera, OverlayRenderer
    timeline/            TimelineEngine, KeyframeEngine, PropertyResolver, Continuity
    composition/         SceneComposer, SpatialRelations, DeterministicRepair
    VideoValidator.ts    Validación previa a render (escenas absolutas, entidades relativas a escena)
  engine/components/     Componentes generados por IA: ComponentSchema (Component3D, máx. 64 partes), Builder, Normalizer, SpatialBounds, AnimationBuilder
  engine/characters/     Character3D (2D/billboard), CartoonCharacter3D (articulado), ArticulatedPose (IK 2 huesos), Hand
  engine/anatomy/        AnatomyOrgan + models/{Brain,Heart,Lungs,Stomach,Kidneys,Intestines}3D, AnatomicalJourney, AnatomicalPlacement
  engine/microscopic/    MicroObject (cell, redBloodCell, atp…), MuscleEnergyScene, OsmosisScene
  engine/{objects,liquids,particles,effects,lighting,environments,camera,transitions,subtitles,audio}
  engine/ai/             Prompts, providers (Compatible/Mock), servicios (ScriptGenerator, VisualDirector, VisualReviewer, QualityPipeline, QualityPatchEngine, VideoNormalizer), creative/ (CreativeIntelligence, VisualBeatCompiler, RepairPlaybook), catalog/ (CapabilityCatalog, DirectorRules)
  videos/                Demos y producciones históricas hechas a mano (referencia, no plantilla)

desktop/                 App Electron (CommonJS minificado en líneas largas; leer con grep/head -c)
  main.cjs, preload.cjs, *-ui.js, index.html   Shell, IPC y UI
  orchestrator.cjs       Producción autónoma: 10 etapas (ver abajo)
  director.cjs, video-generator.cjs            Generación/importación de video.json con IA
  editorial.cjs + quality.cjs + editorial-specification.txt   Evaluación editorial (rúbrica ponderada)
  visual-quality.cjs + frame-evidence.cjs      Evaluación visual multimodal + evidencia de píxeles FFmpeg
  visual-defect-router.cjs, visual-optimize.cjs, local-visual-repair.cjs, spatial(-repair).cjs   Corrección visual
  construction-*.cjs     Servicio constructivo: diseña, compila, renderiza y evalúa recursos procedurales nuevos (IK, restricciones, ángulos, encuadre, integridad)
  camera-director.cjs    Autoencuadre determinista de sujetos (cameraPlans)
  production-policy.cjs  Puerta de calidad y detección de defectos
  autonomy-learning.cjs, autonomy-recovery.cjs, learning.cjs, director-learning.cjs, technical-learning.cjs, live-analytics.cjs   Aprendizaje y recuperación
  ai-pool.cjs, ai-transport.cjs, ai-budget.cjs, provider-health.cjs   Pool de proveedores IA por rol, presupuesto y salud
  render.cjs, render-audit.cjs                 Render CLI aislado + auditoría FFmpeg (negro, silencio, sin audio)
  publisher.cjs, analytics*.cjs/ts             YouTube / Instagram / TikTok
  *.test.cjs             Tests node:test (los recoge scripts/check-desktop.cjs automáticamente)

tools/
  ai/                    CLIs y *-smoke.ts del motor (tools/check.mjs los ejecuta)
  ai/visual-check.mjs    Captura determinista de frames y contact-sheet para QA visual
  manual/                Parches manuales, construction-lab.cjs, fixtures de poses (squat/pushup)
  social/, audio/, transcription/
scripts/check-desktop.cjs   Puerta de verificación local
review-fix/check.cjs     ⚠ Dependencia en tiempo de ejecución de visual-quality.cjs (verifyProps). No mover ni borrar.
assets/components/<id>/  Catálogo de componentes procedurales generados (JSON). No son assets externos.
```

Los paquetes de parches ya aplicados, los instaladores `install-*.cjs`, los backups `.quality-gate-*`, los tarballs y los README antiguos se movieron a `archive/` el 2026-11-30 (ver `archive/README.md`). No editarlos, ejecutarlos ni borrarlos. El código vivo está en `src/`, `desktop/`, `tools/`, `scripts/`, `review-fix/` y `review-batch/`. El rediseño del estudio está en `docs/rediseno/`.

### Pipeline autónomo (`desktop/orchestrator.cjs`)

`Investigación → Guion → Audio → Preparación → Dirección visual → Evaluación editorial → Optimización → Revisión visual → Render y auditoría → Metadatos`

- Investigación: Europe PMC, caché 7 días en `.secrets/desktop/research/<id>.json`. Sin fuentes ⇒ `research_blocked` (no se escribe guion sin evidencia).
- Optimización editorial: hasta 5 iteraciones (2 si ya está en 80–84 con revisión visual) mientras editorial < 85 y quede presupuesto.
- Revisión visual: obligatoria para aprobar. Hasta 5 iteraciones con estrategias `targeted → restructure → regenerate → components → rethink` (`autonomy-learning.cjs`).
- Un candidato sólo se acepta si es **comparable** (mismo modelo y cobertura) y mejora (`policy.visualCandidate`). Si no mejora se conserva el original.
- Render: se bloquea con `AUDIO_MISSING`, `BLACK_INITIAL_FRAMES`, `BLACK_INTERVAL` o auditoría no disponible.
- Resultados posibles: `review_required`, `quality_blocked`, `research_blocked`, `provider_blocked`, `failed`.
- Errores temporales del proveedor (408/429/5xx, `AI_JSON_INVALID`, red) se reintentan hasta 3 veces (`autonomy-recovery.cjs`). El resto se registra como intento rechazado.

### Contrato de datos de una producción (`out/desktop-<projectId>-<uuid>/`)

`director-input.json` (narración, bloques, captions) · `video.json` / `props.json` (composición) · `editorial-report.json` · `visual-quality.json` + `visual-quality-<uuid>/` (frames, contact-sheet.png, report) · `quality-gate.json` · `render-audit.json` · `quality-history/` · `backups/<uuid>` · `video.mp4` · `*-publication.json` (si existe, la producción es **inmutable**).

### Rúbricas

- **Editorial** (`quality.cjs` → `rubric`): hook 15, narrative 15, semantic 15, composition 10, pace 10, continuity 10, scienceAnimation 5, audio 5, captions 5, science 5, identity 5.
- **Visual** (`visual-quality.cjs` → `weights`): narrative 25, composition 25, dynamism 15, aesthetics 15, continuity 10, legibility 10. Se evalúa sobre 5 frames por escena (0, 25, 50, 75, 100 %) en un contact sheet. `frame-evidence.cjs` añade defectos críticos objetivos `PIXEL_BLACK` y `PIXEL_DARK_START`.
- Router de defectos (`visual-defect-router.cjs`): `camera | anatomy | motion | composition | scene`. Enruta siempre desde la revisión **aceptada actual**, nunca desde el feedback de un candidato rechazado.

## Decisiones técnicas

- **Render determinista**: toda animación depende de `useCurrentFrame()`. Prohibido `useFrame()` de R3F, `Math.random()`, `Date.now()` o estado temporal en componentes (ver `ParticleRandom.ts` para aleatoriedad con semilla). `ThreeCanvas` exige `width`/`height`. `<Sequence>` dentro de `ThreeCanvas` debe llevar `layout="none"`.
- `remotion.config.ts`: Rspack, `setChromiumOpenGlRenderer("angle")`, frames JPEG. El config **no aplica** a las APIs Node (`renderMedia`, `renderFrames`…): ahí hay que pasar `chromiumOptions: {gl: "angle"}`. Hoy el render usa la CLI, así que sí aplica.
- Esquemas Zod `strictObject`: cualquier prop desconocida invalida la entidad. Para ampliar capacidades se amplía el esquema **y** el registro **y** el catálogo (`CapabilityCatalog`/`engine-capabilities.cjs`) para que la IA las conozca.
- Tiempos: escenas en segundos absolutos; `start/end` de entidades y keyframes relativos a la escena (`video-generator.cjs → normalizeIntervals`).
- Actuación articulada (`reach`, `tickle`, `think`, `explain`, `facing`, `expression`, `handTarget`…) requiere `visualStyle: 'cartoon3d'` (superRefine en `EntitySchema`).
- Recursos nuevos: la IA declara `constructionRequests` (máx. 2 por corrección) y el servicio constructivo los diseña, compila, renderiza y evalúa. No se integra nada que no apruebe (`construction-service.cjs`).
- Cachés por huella SHA-256 (composición + modelo + política + rúbrica). Si cambias un prompt o rúbrica, la clave de caché cambia y las evaluaciones antiguas dejan de ser comparables. Eso es intencionado.
- Proveedores IA por rol (`script, ideas, review, editorial, optimizer, visual, composition`) configurados en `.secrets/desktop/ai-pool.json`. Gemini es el proveedor principal (API compatible OpenAI). Voz: ElevenLabs. Transcripción: Whisper en `.venv`.

## Errores conocidos y recurrentes

La lista completa (defectos visuales que más bajan la nota y fallos técnicos) está en `.claude/skills/autonomous-generation/references/known-errors.md`. Léela antes de diagnosticar una producción.

Los más importantes: acción pedida no ejecutada, personaje estático, primer frame oscuro (`PIXEL_DARK_START`/`PIXEL_BLACK`), oclusión, `STYLE_2D` y, en `mechanism3d`, objeto protagonista ausente.

## Cómo trabajar aquí

- Antes de tocar el motor, ejecuta `node scripts/check-desktop.cjs --local-only` (debe quedar 200/200) y, si cambias TS, `npx tsc --noEmit`.
- Toda capacidad nueva va acompañada de un test `desktop/*.test.cjs` o un `tools/ai/*-smoke.ts` registrado en `tools/check.mjs`.
- Mide antes y después con el mismo modelo evaluador y la misma cobertura. Una mejora no comparable no cuenta.
- Usa **Context7** (`/websites/remotion_dev`, R3F, three, zod) para confirmar las APIs antes de usarlas. Remotion está fijado en 4.0.546, three en 0.178, zod en 4.
- Usa los skills `remotion-*` para preview, render y captions.
- Usa **Playwright MCP** para inspeccionar Remotion Studio (`npm run dev`, http://localhost:3000), los `report.html` de `visual-quality-*/` y los contact sheets.
- Agentes especializados en `.claude/agents/`: definen el rol, los límites y qué skills cargar. Para el ciclo editorial (plan semanal, preparar vídeo, revisar, preparar publicación, rendimiento, siguiente acción) usa `content-manager`; para la UI de escritorio, `interfaz-escritorio`.
- Skills del proyecto en `.claude/skills/`, que es un enlace a `.agents/skills/`: guardan el conocimiento técnico con carga progresiva (`SKILL.md` corto → `references/` → `scripts/`):
  `shortsstudio-architecture`, `procedural-geometry`, `threejs-r3f`, `procedural-animation`, `inverse-kinematics`, `biomechanics`, `human-anatomy`, `scientific-visualization`, `cinematography`, `visual-storytelling`, `gemini-prompt-engineering`, `autonomous-generation`, `visual-quality`, `regression-testing`, `short-form-content`, `release-validation`.
- Herramientas sin coste (sólo lectura):
  - `node .claude/skills/regression-testing/scripts/quality-baseline.mjs`: notas de todas las producciones.
  - `node .claude/skills/visual-quality/scripts/pixel-metrics.mjs <visual-quality-uuid>`: métricas objetivas por escena.
  - `node .claude/skills/release-validation/scripts/audit-rules.mjs [base]`: auditoría de las reglas obligatorias sobre el diff.
- No lances producciones ni evaluaciones reales (consumen créditos de IA o de voz) sin autorización explícita.

## Delegación en Codex (ChatGPT Pro)

Codex CLI está instalado (`codex`, sesión con la cuenta de ChatGPT del usuario). Sirve para ahorrar tokens en tareas mecánicas y bien acotadas: tests, smokes, refactors, capacidades pequeñas con especificación clara y revisiones de diff. Sus reglas están en `AGENTS.md`. Config en `~/.codex/config.toml`: proyecto de confianza, `sandbox_mode = "workspace-write"` y `[windows] sandbox = "unelevated"` (sin esto, en Windows queda en sólo lectura y no puede ni leer archivos).

- Lanzar: `codex exec "<tarea con alcance, archivos permitidos y criterio de hecho>"`.
- No delegar: diagnóstico, coordinación, nada que toque la puerta de calidad, prompts de evaluadores ni reglas del proyecto.
- Revisar siempre el resultado (`git diff`, tests) antes de darlo por bueno. Las IA del motor (Gemini) no usan Codex.
