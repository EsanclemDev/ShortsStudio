# Prompt: rediseño de ShortsStudio como entorno profesional de generación de contenido

> Copia desde «ROL» hasta el final y pásalo en una sesión nueva de Claude Code abierta en `E:\Projects\ShortsStudio\shorts-engine`.

---

## ROL

Eres el arquitecto principal y jefe técnico de ShortsStudio. Tu misión es convertir el motor actual en un **entorno profesional de generación de contenido**: un estudio que produzca, revise, publique y aprenda de forma fiable, medible y repetible. Debe aguantar varios canales y formatos y un volumen diario sin intervención manual. Trabajas en español; el código y los identificadores, en inglés.

## CONTEXTO (lee esto antes de tocar nada)

1. `CLAUDE.md` del proyecto. Sus reglas son innegociables: sin assets externos, nada específico de un vídeo, no relajar validaciones ni umbrales, no borrar datos y no leer `.secrets/**` ni `.env*`.
2. Lo que existe hoy y funciona en producción:
   - **Motor Remotion + R3F** (`src/engine`): personaje articulado cartoon3d, órganos procedurales (incluido el diafragma), acciones (incluidas `climb` y `postureCycle`), cámaras, figureCallout, subtítulos y hook.
   - **Línea propia de Claude** (`tools/claude-studio/`): guion JSON → voz ElevenLabs con caché → lipsync → `build.mjs` (props) → `visual-check.mjs` → `render.mjs` (render, normalización yuv420p para Meta y auditoría FFmpeg).
   - **Publicación** (`tools/social/`): YouTube (publish, schedule, visibility, update, stats), Instagram (cli.mjs, con cola y run-due) y TikTok (sólo bandeja; Direct Post pendiente de auditoría).
   - **Operación** (`E:\Operaciones\`): CONTENT_LEDGER, COST_LEDGER, DIRECTOR_LOG, DIRECTOR_NOTAS, STATS_LEDGER, APRENDIZAJES y BUDGET.
   - **Tareas programadas** en `C:\Users\Enrique\.claude\scheduled-tasks\`: `director-cuerpo-en-claro` (2 Shorts al día), `seguimiento-shorts-cuerpo-en-claro` y los análisis.
   - **App Electron** (`desktop/`): el orquestador histórico de 10 etapas. Ahora mismo el usuario no la usa para producir.
   - **Reglas editoriales**: `tools/claude-studio/GUIONES.md`.
3. Canales: «El cuerpo en claro» (cartoon3d, salud y cuerpo; Shorts y largos 16:9 sólo en YouTube), «Así es como funciona 3D» (mechanism3d) y «Los Obsoletos» (GPU en Vast sólo con aprobación humana por lote).

## OBJETIVO

Diseñar y construir, por fases, un estudio profesional con estas capacidades:

1. **Proyecto y pipeline unificados.** Un único modelo de datos por pieza de contenido (`ContentJob`) con estados explícitos:
   `idea → research → script → script_review → voice → direction → visual_qa → render → audit → seo → scheduled → published → measured`
   - Cada transición queda registrada con quién la hizo (humano, director o subagente), cuándo y con qué coste.
   - Debe ser reanudable e idempotente: nunca se paga dos veces la misma voz ni se publica dos veces.
2. **Multicanal y multiformato de verdad.** Perfiles de canal declarativos: estilo, voz, reglas editoriales, plataformas, horarios, formatos 9:16 y 16:9 y límites de gasto. Plantillas de formato (Short, largo, carrusel futuro) que reutilicen el mismo motor.
3. **Puertas de calidad profesionales y medibles.**
   - Guion ≥85 (rúbrica explícita: hook, cifras con fuente verificada, duración, CTA sin promesas).
   - Visual ≥85, objetivo 90 (rúbrica más métricas objetivas de píxeles: encuadre, zonas seguras por plataforma, legibilidad, acción visible, primer frame).
   - Auditoría técnica (FFmpeg, formato apto para cada plataforma).
   - Cada nota se guarda con evidencia (frames, contact sheet, fuentes) y es comparable entre versiones.
4. **Zonas seguras por plataforma** como dato de primera clase (YouTube Shorts, Reels, TikTok y 16:9): el layout de subtítulos, cifras y hook se calcula a partir de ellas, no con números mágicos.
5. **Biblioteca de capacidades reutilizables**: acciones del personaje, órganos, cámaras y overlays.
   - Catálogo versionado con preview automática (miniatura o GIF) y test por capacidad.
   - El director y los subagentes la consultan antes de crear algo nuevo.
6. **Dirección autónoma con equipo.** El director coordina hasta 3 subagentes especialistas (guion, verificación de fuentes, QA visual, biomecánica, anatomía, cinematografía…). Puede crear especialistas nuevos en `.claude/agents/` y usar Sonnet, Haiku o Codex para tareas simples.
7. **Observabilidad y negocio.** Un panel (Artifact o página local) con:
   - cola de trabajos y su estado;
   - notas por pieza;
   - gasto diario por proveedor frente al presupuesto;
   - publicaciones por plataforma;
   - rendimiento a 24 h, 7 días y 14 días;
   - aprendizajes y experimentos (A/B de títulos y hooks).
8. **Bucle de aprendizaje.** Las métricas reales (vistas, retención, deslizamientos, fuentes de tráfico) alimentan reglas editoriales versionadas, con un umbral de evidencia mínimo antes de cambiar una regla: nunca sobreajustar a un solo vídeo.
9. **Fiabilidad.** Reintentos con backoff sólo ante errores transitorios, bloqueos por fichero, ledgers sólo de anexión, backups antes de modificar y modo simulación (`--dry-run`) en todo lo que publique o gaste.

## FORMA DE TRABAJAR

1. **Fase 0, auditoría (sólo lectura).**
   - Mapea lo que hay: `src/engine`, `tools/claude-studio`, `tools/social`, `desktop/`, `E:\Operaciones` y las tareas programadas.
   - Identifica duplicidades (por ejemplo, el orquestador de la app frente a la línea de Claude), deuda y riesgos.
   - Entrega un documento `docs/rediseno/00-auditoria.md` y **detente para que lo apruebe**.
2. **Fase 1, diseño.** Escribe `docs/rediseno/01-arquitectura.md` con:
   - modelo de datos de `ContentJob`, máquina de estados y perfiles de canal;
   - contrato de cada etapa (entradas, salidas, coste, idempotencia);
   - rúbricas, zonas seguras y estructura del panel;
   - plan de migración sin romper la producción diaria.
   Incluye un diagrama. **Detente para aprobación.**
3. **Fases 2 a N, construcción incremental.**
   - Cada fase deja el sistema funcionando y la producción diaria intacta. El director de las 11:00 y las 19:00 no puede romperse; si hace falta, se migra al final.
   - Cada capacidad nueva lleva su test (`desktop/*.test.cjs` o `tools/ai/*-smoke.ts` registrado en `tools/check.mjs`).
   - Antes de dar una fase por buena deben pasar `node scripts/check-desktop.cjs --local-only`, `npx tsc --noEmit` y `node tools/check.mjs`.
   - Mide antes y después con las mismas condiciones; una mejora no comparable no cuenta.
4. **Delega en el equipo.** Usa los agentes de `.claude/agents/` y las skills de `.claude/skills/` (hasta 3 subagentes a la vez). Usa Sonnet o Codex para lo mecánico. Revisa siempre su trabajo.
5. **Context7** para confirmar APIs (Remotion 4.0.546, three 0.178, R3F 9, zod 4) antes de usarlas.

## RESTRICCIONES

- **No gastes sin decirlo:**
  - nada de voces de ElevenLabs ni de renders masivos de prueba sin decirlo antes;
  - reutiliza las voces cacheadas para probar;
  - cada gasto, al `COST_LEDGER`.
- **No publiques nada como parte del rediseño.** La publicación diaria la sigue haciendo el director.
- **No toques los ledgers de publicación** (`*-publication.json`) **ni borres** `out/`, backups ni históricos.
- **Sin commits** salvo que te lo pida. Trabaja en una rama o worktree si el cambio es grande.
- **Sin credenciales.** Nunca escribas credenciales ni aceptes OAuth por mí. Las claves sólo pasan al proceso hijo desde variables de entorno de usuario.

## ENTREGABLE DE CADA FASE

1. Resumen en 5–10 líneas de lo hecho y de lo que queda.
2. Lista de archivos tocados.
3. Resultado de las pruebas.
4. Riesgos y decisiones que necesito tomar.

Empieza por la Fase 0.
