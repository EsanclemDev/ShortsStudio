# Rediseño ShortsStudio · Fase 0: auditoría

Fecha: 2026-11-30. Auditoría de **sólo lectura**: no se ejecutó nada que gaste ni publique, y no se leyó `.secrets/**` ni `.env*`.
Cobertura: el motor (`src/engine`), la línea de Claude (`tools/claude-studio`), la publicación (`tools/social`), la app (`desktop/`), la operación (`E:\Operaciones`), las tareas programadas, los agentes y skills, y la raíz del repo.

## 1. Resumen ejecutivo

Hoy conviven **dos fábricas** sobre el mismo motor:

- **La app Electron** (`desktop/orchestrator.cjs`): 10 etapas, una puerta de calidad evaluada por IA (Gemini) y aprendizaje rico, pero monolítica, minificada, atada a Electron y con un solo job a la vez. El usuario ha dejado de usarla para producir.
- **La línea de Claude** (`tools/claude-studio` + `tools/social` + tareas programadas): sencilla, determinista y la que publica a diario. Pero su estado está repartido en ficheros sueltos, sin un modelo de datos común, con el layout hardcodeado y sin las comprobaciones visuales objetivas que sí tiene la app.

El motor es sólido: el esquema Zod es la fuente de verdad, el registro está tipado y el catálogo se genera del esquema.

Los problemas serios están **alrededor** del motor:

1. No hay una entidad «pieza de contenido» con estado.
2. Hay varias fuentes de verdad para canales, layout y ledgers.
3. La observabilidad es débil: las métricas clave están a `null`.
4. La automatización es frágil: locks sin caducidad, dependencia de la app abierta y rutas absolutas.
5. La raíz del repo tiene mucho peso muerto.

**Recomendación para la Fase 1:** construir el estudio profesional sobre la **línea de Claude**, no sobre la app.

- De la app se extrae sólo lo puro y reutilizable: `gate()`, `frame-evidence`, los chequeos deterministas de `quality.cjs`, `render-audit` y `learning.cjs`.
- Se añaden un modelo `ContentJob` con estados, perfiles de canal y zonas seguras de primera clase.

## 2. Lo que funciona y se conserva

| Pieza | Dónde | Por qué vale |
|---|---|---|
| Esquema y registro del motor | `src/engine/director/schemas/*`, `registry/EntityRegistry.tsx` | 25 tipos de entidad y 22 acciones. El registro está tipado `Record<type,…>`: TS impide el desajuste. |
| Catálogo de capacidades | `src/engine/ai/catalog/CapabilityCatalog.ts` | Genera JSON Schema desde el esquema, así que sigue a la fuente por construcción. |
| Composición determinista | `tools/claude-studio/build.mjs` | De guion a props sin IA; reproducible. |
| Render apto para plataformas | `tools/claude-studio/render.mjs` + `desktop/render-audit.cjs` | Normaliza a yuv420p y BT.709, y audita negro y silencio. Arregló el fallo de Instagram. |
| Ledgers de publicación por plataforma | `tools/social/*`, `instagram/cli.mjs`, `tiktok/cli.ts` | Locks `wx`, rechazo si ya existe, máquina de estados en IG, reanudación en IG y TikTok. |
| Puerta pura y evidencia de píxeles | `desktop/production-policy.cjs` (`gate`), `frame-evidence.cjs` | Funciones puras que sólo necesitan FFmpeg; reutilizables sin Electron. |
| Analytics nativos | `desktop/analytics-youtube.ts`, IG insights, `live-analytics.cjs` | Ya obtienen retención media, fuentes de tráfico y watch time de Reels, aunque hoy no llegan a los ledgers de operación. |
| Suites de pruebas | `scripts/check-desktop.cjs` (426 tests), `tools/check.mjs` (47 smokes + tsc) | En verde. |

## 3. Hallazgos por área

### 3.1 Modelo de datos y fuentes de verdad (crítico)

- **No existe un `ContentJob`.** El estado de una pieza se reconstruye a mano a partir de:
  - `scripts/<slug>.json`;
  - `out/<slug>/{props,publication,*-publication,instagram-schedule}.json`;
  - líneas de `CONTENT_LEDGER.jsonl`;
  - `DIRECTOR_LOG.md` y `DIRECTOR_NOTAS.md`.
- **`CONTENT_LEDGER.jsonl` mezcla dos esquemas:**
  - claves en castellano y en inglés, y `pieza` frente a `slug`;
  - valores de texto libre («bandeja», «Reel … via API»);
  - estados que contradicen los `*-publication.json`. Por ejemplo, `corazon-al-subir-escaleras` figura como «programado 22:30», pero se desprogramó.
- **Hay tres definiciones de canal con ids distintos:**
  - `desktop/channels.cjs` (`elcuerpoenclaro`);
  - `.secrets/desktop/channels.json`;
  - `E:\Operaciones\CHANNELS.json` (`el-cuerpo-en-claro`). «Los Obsoletos» no existe en la app.
- **Hay dos raíces de salida:** `out/` (app) y `tools/claude-studio/out/` (Claude). `learning.cjs` y `library()` de la app sólo leen `out/`, así que el aprendizaje social **no ve** lo que publica el director.

### 3.2 Layout y zonas seguras (alto)

- Las mismas zonas están definidas con números distintos en al menos 6 sitios:

  | Sitio | Valores |
  |---|---|
  | `SubtitleEngine.tsx:61` | bottom 350 / top 300 |
  | `HookTextOverlay.tsx:15` | top 220 |
  | `OverlayRenderer.tsx:6` | figureCallout top 620 |
  | `camera-director.cjs:22,145` | SAFE y banda 220+300 |
  | `scene-metrics.cjs:11` | SUBTITLE_BAND .20 |
  | `build.mjs` | subtítulos bottom 480 / 110; cifra top 260 / 1150 |

- **Contradicción:** `DirectorRules.ts` dice «subtítulos arriba por defecto», pero la línea de Claude los pone abajo.
- No hay zonas seguras **por plataforma** (Shorts, Reels y TikTok tapan franjas distintas). Hoy se corrigieron a ojo tras la queja de que «Reels» tapaba la cabecera.

### 3.3 Calidad (alto)

- **La línea de Claude no ejecuta ninguna comprobación visual objetiva**: sólo valida el esquema y audita el render. La nota visual (≥85 u objetivo 90) es una valoración subjetiva del director, sin evidencia guardada ni comparable entre versiones.
- **La nota del guion no tenía puerta** hasta hoy. La prueba de las 22:30 eligió un guion de 65; ya se corrigió en el prompt del director, pero sólo como texto, no como código.
- **Las rúbricas de la app** (`quality.cjs`: 11 dimensiones; `visual-quality.cjs`: 6) dependen de Gemini y CLAUDE.md reconoce que oscilan. Además, están fijadas al dominio «cuerpo humano».

### 3.4 Publicación y automatización (alto)

- **Instagram** no tiene programación nativa: la programación depende de una segunda tarea con `run-due`. Hubo 3 `ProcessingFailedError` con vídeos sin normalizar.
- **TikTok** sólo puede subir a la bandeja. `config()` exige `environment==='sandbox'` y Direct Post no está probado ni auditado.
- **Locks `wx` sin caducidad.** Un proceso muerto deja el lock y bloquea hasta limpieza manual, y hay posibles carreras entre la app, el director y las tareas programadas.
- **No hay un comando para publicar en las 3 plataformas** con reconciliación posterior.
- **Las tareas programadas** dependen de que Claude Code esté abierto y de los permisos por defecto. Usan rutas absolutas y prompts de un solo uso con fechas y slugs fijos.
- **El tope de gasto** se definió por día y se superó (7 locuciones). `COST_LEDGER` registra caracteres, no importes, y sólo de ElevenLabs.

### 3.5 Observabilidad (alto)

- En `STATS_LEDGER` las métricas clave van a `null`: retención, % de deslizamientos y fuente de tráfico principal. Dependen de vidIQ, que se ha quedado sin créditos, mientras la app ya tiene esos datos nativos en SQLite y no se vuelcan.
- No hay coste por pieza ni una vista que una YouTube, Instagram y TikTok del mismo contenido.
- `APRENDIZAJES.md` usa una media de unas 1.400 vistas sin fuente enlazada.

### 3.6 Motor (medio)

- `CharacterAction` (`src/animations/characterAnimations.ts`, rama 2D) tiene 15 acciones frente a las 22 del esquema. Un cast en `EntityRegistry.tsx` oculta el hueco.
- **`engine-capabilities.cjs`** es una tercera capa de catálogo:
  - depende de una instantánea (`manual-context.json`) sin test de sincronía;
  - está modificado y sin commitear;
  - tiene líneas de cientos de caracteres.
- **`cartoon-organ-placement.cjs`** duplica los bounds de los modelos de órganos; un test con regex vigila que coincidan. Además, `build.mjs` descarta los órganos cuando la postura no es `stand`.
- **Fragilidades de `build.mjs`:**
  - `beatTimes` reparte palabras por tokens;
  - `figure.at` y `sfx.word` caen en silencio si no encuentran la palabra;
  - el lipsync no se invalida si cambia la voz;
  - las rutas son específicas de Windows (`.venv/Scripts`, `E:/Operaciones`).

### 3.7 App de escritorio (medio, contexto)

- `orchestrator.cjs` ocupa 23 KB en 40 líneas minificadas.
- No hay checkpoint por etapa: reanudar consiste en relanzar con idempotencia por artefactos.
- Corre un solo job a la vez y está atado a Electron.
- Hay cuatro sistemas de aprendizaje separados (social, autonomía, técnico, director) más el de construcción, sin integración.
- El estado operativo vive dentro de `.secrets/desktop/`, mezclando secretos con datos.

### 3.8 Agentes y skills (medio)

- Hay 19 agentes y 34 skills, con buena cobertura técnica (anatomía, biomecánica, cinematografía, QA visual, pruebas).
- **Huecos para un estudio de contenido:**
  - SEO, títulos y hashtags;
  - datos y analytics (sólo hay un monitor de lectura);
  - investigación y verificación de fuentes;
  - guion corto y hooks (cubierto a medias);
  - publicación y calendario.

### 3.9 Peso muerto en la raíz (bajo, alto riesgo de confusión)

- 29 `install-*.cjs` y unas 25 carpetas de parches ya aplicados, todos versionados.
- Tarballs y logs sueltos y 5 READMEs obsoletos.
- `out/` ocupa 1,3 GB (ignorado).
- **Riesgo:** un agente o una persona puede editar la copia equivocada. Ya existe `scripts/archive-old-patches.cjs`.
- CLAUDE.md prohíbe borrarlos: hay que **archivarlos**, no eliminarlos, y sólo con tu permiso.

## 4. Duplicidades concretas (línea de Claude frente a la app)

| Función | Línea de Claude | App | Propuesta |
|---|---|---|---|
| Orquestación | Prompt del director más scripts | `orchestrator.cjs` | Un runner `ContentJob` en Node puro, sin Electron |
| Voz y coste | Caché propia y `COST_LEDGER.jsonl` | `ai-budget.cjs` y ledger propio | Un servicio de coste único con importes |
| Composición | `build.mjs` (manual) | `video-generator.cjs` y `director.cjs` (IA) | Mantener `build.mjs` y extraer el layout a zonas seguras |
| Cámara | `shot()` manual | `camera-director.cjs` (`safeFit`) | Reutilizar `safeFit` en build |
| QA visual | Subjetiva | `visual-quality.cjs`, `scene-metrics.cjs`, `frame-evidence.cjs` | Métricas objetivas compartidas más una rúbrica guardada |
| Aprendizaje | `APRENDIZAJES.md` (texto) | `learning.cjs` (sólo lee `out/`) | Un único aprendizaje que lea todas las raíces |

## 5. Riesgos priorizados

1. **Modelo de datos inexistente y ledgers incoherentes**: impide medir, reanudar y aprender.
2. **Zonas seguras dispersas**: errores visibles en las plataformas, como el texto tapado por «Reels».
3. **Calidad sin evidencia objetiva** en la línea que publica: notas no comparables.
4. **Observabilidad a `null`**: el bucle de aprendizaje no puede concluir nada.
5. **Automatización frágil**: locks huérfanos, dependencia de que la app esté abierta, permisos y rutas fijas.
6. **Control de gasto débil**: tope superado y sin importes.
7. **Tres fuentes de verdad de canal.**
8. **Peso muerto en la raíz**: confusión al editar.

## 6. Decisiones que necesito de ti antes de la Fase 1

1. **Base del estudio**: ¿construimos sobre la **línea de Claude** (recomendado) y tratamos la app como heredada, de la que sólo extraemos piezas puras? ¿O quieres que la app siga siendo la interfaz principal?
2. **Panel**: ¿un **Artifact** publicado y privado, que puedes abrir desde el móvil? ¿O una página local en el repo?
3. **Evaluador visual**: ¿métricas objetivas más la valoración de Claude (sin coste de Gemini)? ¿O mantener también Gemini como segundo evaluador?
4. **Limpieza de la raíz**: ¿autorizas **mover** (no borrar) los `install-*.cjs`, las carpetas de parches, los tarballs y los READMEs viejos a `archive/` con `scripts/archive-old-patches.cjs`?
5. **Métricas**: ¿volcamos a los ledgers de operación los analytics nativos de YouTube e Instagram que ya tiene la app (sin vidIQ)? Requiere usar las credenciales existentes desde un script; yo no las leo.

**Siguiente paso:** con tus respuestas escribo `docs/rediseno/01-arquitectura.md`: `ContentJob` y máquina de estados, perfiles de canal, contrato por etapa, rúbricas, zonas seguras, panel y plan de migración sin parar el director diario.
