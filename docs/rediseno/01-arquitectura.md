# Rediseño ShortsStudio · Fase 1: arquitectura

Fecha: 2026-11-30. Basado en [00-auditoria.md](00-auditoria.md).

**Decisiones del usuario (2026-11-30):**
- Base del estudio: **la línea de Claude**.
- Panel: **abrible en el móvil**.
- Evaluador visual: **Claude**, con **Gemini** como respaldo cuando Claude no esté disponible.
- Limpieza de la raíz: **aprobada**. Se mueven los archivos, no se borran.
- Métricas: **volcar los analytics nativos** y **completar con vidIQ** cuando haya créditos.

## 1. Principios

1. **Una pieza, una ficha.** Todo contenido es un `ContentJob` con estado explícito. Lo demás (ledgers, panel, aprendizaje) se **deriva** de las fichas.
2. **Por etapas, reanudable e idempotente.** Cada etapa:
   - declara sus entradas, salidas, coste y huella (hash de entradas);
   - si la huella no cambió y la salida existe, no se repite;
   - nunca se paga dos veces ni se publica dos veces.
3. **Una fuente de verdad por concepto:**
   - canal → `studio/channels/<id>.json`;
   - zonas seguras → `studio/safe-zones.json`;
   - rúbricas → `studio/rubrics/*.json`;
   - capacidades → esquema Zod y catálogo generado.
4. **Puertas con evidencia.** Toda nota guarda su evidencia: frames, contact sheet, métricas de píxeles y fuentes. Sólo se comparan notas tomadas con la misma rúbrica, la misma versión y el mismo evaluador.
5. **Node puro, sin Electron.** Lo reutilizable de `desktop/` se usa como librería; la app queda como heredada.
6. **Cambios aditivos.** El director diario sigue funcionando en cada fase y migra al final.

## 2. Vista general

```mermaid
flowchart LR
  subgraph Datos["studio/ (fuente de verdad)"]
    CH[channels/*.json] --- SZ[safe-zones.json] --- RB[rubrics/*.json]
  end
  subgraph Job["jobs/&lt;jobId&gt;/ (una carpeta por pieza)"]
    J[job.json · estado + historial] --> A[artefactos por etapa]
  end
  DIR[Director<br/>tarea programada] -->|crea / avanza| RUN[studio runner<br/>node tools/studio/run.mjs]
  RUN --> Job
  RUN -->|usa| ENG[Motor Remotion<br/>build.mjs · render.mjs]
  RUN -->|usa| QA[QA: frame-evidence · scene-metrics<br/>+ rúbrica Claude/Gemini]
  RUN -->|usa| PUB[tools/social<br/>YT · IG · TikTok]
  MET[Collector de métricas<br/>nativo + vidIQ] --> Job
  Job --> IDX[índice derivado<br/>studio/index.json]
  IDX --> PANEL[Panel móvil<br/>Artifact privado]
  IDX --> LEARN[Aprendizaje<br/>reglas versionadas]
  LEARN --> DIR
```

## 3. Modelo de datos

### 3.1 `ContentJob`: `jobs/<jobId>/job.json`

`jobId` = `<channel>-<yyyymmdd>-<slug>`. Por ejemplo, `cuerpo-20261201-reto-25-7-2`.

```jsonc
{
  "schemaVersion": 1,
  "jobId": "cuerpo-20261201-reto-25-7-2",
  "channel": "el-cuerpo-en-claro",
  "format": "short",                  // short | long
  "slug": "reto-25-7-2",
  "origin": { "kind": "viral", "ref": "https://…", "why": "…" },
  "state": "visual_qa",               // ver §4
  "stages": {                         // una entrada por etapa ejecutada
    "script": { "status": "done", "fingerprint": "sha256…", "output": "script.json",
                 "score": { "value": 88, "rubric": "script@1", "evaluator": "claude", "evidence": "script-review.json" },
                 "cost": { "eur": 0, "provider": null }, "by": "subagent:sonnet", "at": "…" },
    "voice":  { "status": "done", "fingerprint": "…", "cost": { "eur": 0.14, "provider": "elevenlabs", "units": 480 } }
  },
  "publications": {                   // punteros a los ledgers por plataforma (que siguen siendo la verdad de cada plataforma)
    "youtube":   { "ledger": "youtube-publication.json", "id": "9QXbl4yKBMY", "state": "scheduled", "at": "…" },
    "instagram": { "ledger": "instagram-publication.json", "state": "queued" },
    "tiktok":    { "ledger": "tiktok-publication.json", "state": "inbox" }
  },
  "metrics": { "24h": {…}, "7d": {…}, "14d": {…} },
  "history": [ { "at": "…", "from": "render", "to": "audit", "by": "director", "note": "…" } ]
}
```

- `job.json` se escribe de forma atómica (`.tmp` + rename) con un lock que caduca (ver §7).
- **Los `*-publication.json` actuales no cambian de formato.** `job.json` sólo los referencia y su estado se reconcilia leyéndolos.

### 3.2 Perfil de canal: `studio/channels/<id>.json`

Es la fuente única. Sustituye a `E:\Operaciones\CHANNELS.json` (que pasa a ser una vista generada) y a la parte editorial de `desktop/channels.cjs` (que se queda para la app heredada, con un test de sincronía).

```jsonc
{
  "id": "el-cuerpo-en-claro", "legacyIds": ["elcuerpoenclaro"],
  "style": "cartoon3d", "voice": { "provider": "elevenlabs", "id": "VOICE_MATEO", "model": "eleven_v4" },
  "editorial": "tools/claude-studio/GUIONES.md",
  "onScreen": ["character", "anatomy"],               // regla «sólo personaje y órganos»
  "formats": { "short": { "aspect": "9:16", "platforms": ["youtube", "instagram", "tiktok"], "duration": [25, 40] },
               "long":  { "aspect": "16:9", "platforms": ["youtube"], "duration": [120, 180] } },
  "schedule": { "short": ["11:00", "19:00"], "tz": "Europe/Madrid" },
  "gates": { "script": { "min": 85, "target": 90 }, "visual": { "min": 85, "target": 90 } },
  "budget": { "voicesPerRun": 2, "eurPerDay": 2.0 }
}
```

### 3.3 Zonas seguras: `studio/safe-zones.json`

Son píxeles sobre 1080×1920 (o 1920×1080) que **no** deben contener texto ni la cara del sujeto, por plataforma. Para varias plataformas se usa la **unión** de sus zonas.

```jsonc
{ "9:16": { "youtube":   { "top": 220, "bottom": 400, "right": 140 },
            "instagram": { "top": 220, "bottom": 460, "right": 140 },
            "tiktok":    { "top": 200, "bottom": 480, "right": 160 } },
  "16:9": { "youtube":   { "top": 60,  "bottom": 120, "right": 60 } } }
```

Los valores iniciales salen de lo comprobado hoy (la cabecera tapada por «Reels» y los subtítulos subidos a 480). Se ajustan en la Fase 3 con capturas.

- Una función pura `layout(aspect, platforms)` devuelve las posiciones de subtítulos, hook, figureCallout y la caja del sujeto.
- La consumen **`build.mjs`**, **`SubtitleEngine`/`HookTextOverlay`/`OverlayRenderer`** (sus valores por defecto) y **`camera-director`/`scene-metrics`**.
- Así desaparecen los 6 conjuntos de números mágicos. `DirectorRules.ts` se alinea con la misma fuente.

### 3.4 Índice derivado: `studio/index.json`

Lo regenera `tools/studio/index.mjs` leyendo todas las `jobs/*/job.json`, junto con las raíces heredadas `out/` y `tools/claude-studio/out/`, adaptadas como jobs de sólo lectura.

**Alimenta:**
- el panel;
- el aprendizaje;
- las vistas compatibles `CONTENT_LEDGER.jsonl` y `CHANNELS.json` en `E:\Operaciones`, que se **generan** y se dejan de escribir a mano. Los ledgers históricos se conservan intactos en `E:\Operaciones\archivo\`.

## 4. Máquina de estados

```
idea → research → script → script_review ─(<85)→ script (reescribir)
                                  └─(≥85)→ voice → direction → visual_qa ─(<85)→ direction (mejorar / crear capacidad)
                                                                  └─(≥85)→ render → audit ─(issues)→ direction
                                                                                      └─(ok)→ seo → scheduled → published → measured(24h,7d,14d)
Estados terminales: measured · blocked(<motivo>) · cancelled
```

- **`script_review` y `visual_qa` exigen nota ≥ min.** Mientras la nota quede por debajo del objetivo, el director itera sin límite. Sólo publica entre min y objetivo si ya agotó las mejoras razonables, y lo anota.
- **`voice` es la etapa de pago.** Sólo se entra con guion ≥85, y como mucho una locución por versión de texto (huella = texto + voz + modelo).
- **`published` exige** que todas las plataformas del formato estén en `published` o en un estado aceptado (TikTok `inbox`). Si no, queda `partial` con el motivo.

## 5. Contrato de las etapas

Cada etapa es un módulo `tools/studio/stages/<name>.mjs` que exporta lo siguiente:

```js
export default { name, inputs(job) /* → rutas y valores para la huella */, async run(job, ctx) /* → { output, score?, cost? } */,
                 done(job) /* → salida existente y válida */, costly: bool, publishes: bool }
```

`ctx` aporta el perfil de canal, `layout()`, el logger, el ledger de costes y `dryRun`.

**Reglas comunes:**
- Si `costly` o `publishes` es cierto, la etapa respeta `--dry-run` y el presupuesto del canal.
- `publishes` nunca reintenta a ciegas: primero reconcilia con el ledger de la plataforma.

| Etapa | Reutiliza | Salida | Coste |
|---|---|---|---|
| research | WebSearch o subagente, vidIQ si hay créditos | `research.json` (viral, fuentes) | vidIQ |
| script | subagente sonnet con GUIONES.md | `script.json` | 0 |
| script_review | rúbrica `script@1` (Claude, o Gemini de respaldo) | `script-review.json` | 0 / Gemini |
| voice | `build.mjs → voice()` (caché) | `voice.mp3`, `captions.json`, `lipsync.json` (con huella) | ElevenLabs |
| direction | `build.mjs → compose()` + `layout()` + `camera-director.safeFit` | `props.json` | 0 |
| visual_qa | `visual-check.mjs` + `frame-evidence` + `scene-metrics` + rúbrica `visual@1` | `qa/` (contact sheet, métricas, nota) | 0 / Gemini |
| render | `render.mjs` | `video.mp4` (+ master) | 0 |
| audit | `render-audit.cjs` + comprobación de `pix_fmt` | `render-audit.json` | 0 |
| seo | vidIQ `score_title` si hay créditos; si no, rúbrica `title@1` | `publication.json` | vidIQ |
| schedule/publish | `tools/social/*` (YT schedule, cola IG, bandeja TikTok) | `*-publication.json` | 0 |
| measure | collector (§8) | `metrics/*.json` | vidIQ opcional |

## 6. Rúbricas: `studio/rubrics/`

- **`script@1` (/100):**

  | Criterio | Puntos |
  |---|---|
  | Hook que toca al espectador y engancha con el origen | 25 |
  | ≥3 cifras con fuente verificada | 25 |
  | Duración 25–40 s (70–110 palabras) | 10 |
  | Mecanismo o metáfora y segunda capa | 15 |
  | Matiz honesto | 10 |
  | CTA sin promesas | 10 |
  | Ritmo de una idea por frase | 5 |

  Fallo crítico, que deja la nota en 0: una cifra sin fuente o una promesa en el CTA.
- **`visual@1` (/100), con una parte objetiva calculada (40) y otra valorada (60):**
  - Objetiva (`frame-evidence` + `scene-metrics` + `layout`):

    | Criterio | Puntos |
    |---|---|
    | Sin negro ni primer frame oscuro | 10 |
    | Texto fuera de las zonas seguras | 10 |
    | Sujeto dentro de su caja, sin recortes de cabeza | 10 |
    | Legibilidad de subtítulos y cifras (contraste y tamaño) | 10 |

  - Valorada por Claude, o por Gemini si Claude no está disponible:

    | Criterio | Puntos |
    |---|---|
    | La acción pedida es visible | 15 |
    | Órgano o mecanismo claro | 15 |
    | Correspondencia narración–imagen | 15 |
    | Dinamismo y estética | 15 |

- **Evidencia guardada:** cada evaluación guarda `{ rubric, version, evaluator, model, inputs fingerprint, per-criterion, evidence paths }`. Sólo se comparan evaluaciones con la misma rúbrica, la misma versión y el mismo evaluador.
- **Gemini de respaldo:** reutiliza `desktop/ai-pool.cjs` (rol `visual`) **sin leer el fichero de configuración desde Claude**: lo invoca un script como proceso hijo. Se marca `evaluator: "gemini"` y no se compara con notas de Claude.
- Estas rúbricas son las de la línea de Claude. **No tocan** las rúbricas, umbrales ni `gate()` de la app (regla 3 de CLAUDE.md).

## 7. Fiabilidad

- **Locks con caducidad.** `<file>.lock` guarda `{ pid, host, at, ttl }`. Un lock vencido cuyo PID ya no existe se recupera y se registra en el historial. Se aplica a `job.json`; los ledgers de `tools/social` reciben el mismo cambio, con su test.
- **Reintentos** sólo ante errores transitorios (408, 429, 5xx, red): backoff 2–8–30 s, como máximo 3.
- **Backups** de `job.json` antes de cada transición en `jobs/<id>/history/`. Nunca se borra nada.
- **Rutas portables.** `E:\Operaciones` y `.venv` pasan por variables (`STUDIO_OPS_DIR`, `STUDIO_PYTHON`) con los valores actuales por defecto.
- **Presupuesto:** `cost.mjs` escribe importes (EUR estimados por proveedor y unidad) y la etapa de pago consulta `budget` antes de ejecutar.

## 8. Métricas y aprendizaje

- **Collector:** `tools/studio/metrics.mjs <jobId|all>`.
  - YouTube: reutiliza `desktop/analytics-youtube.ts` (views, averageViewPercentage, averageViewDuration, trafficSources…) y, como respaldo, `tools/social/stats.ts`.
  - Instagram: insights (reach, saved, shares, `ig_reels_avg_watch_time`).
  - TikTok: `list`.
  - vidIQ: **sólo si hay créditos**, para completar campos vacíos. Si no hay, se marca `vidiq: "sin_creditos"`; nunca bloquea.
  - Las credenciales las usan los propios scripts, como hoy. Claude no las lee.
- **Ventanas:** 24 h, 7 días y 14 días por pieza, en `jobs/<id>/metrics/`.
- **Aprendizaje:** `tools/studio/learn.mjs` amplía `desktop/learning.cjs` para que lea el índice (todas las raíces).
  - Propone cambios a las reglas sólo con evidencia mínima: n ≥ 5 piezas comparables y un efecto consistente.
  - Las reglas quedan versionadas en `studio/rules/<canal>@<n>.json` y GUIONES.md cita la versión.
  - Los experimentos de título y hook se registran como `experiment` en la ficha.

## 9. Panel móvil

- Es un **Artifact privado**. Lo publica y actualiza el propio estudio con `tools/studio/panel.mjs`, que genera el HTML desde `studio/index.json`; la tarea de seguimiento lo publica de nuevo.
- Se abre desde la app de Claude en el móvil.
- **Vistas:**
  - **Hoy:** cola de jobs y su estado, con notas.
  - **Publicados:** estado por plataforma y métricas a 24 h, 7 días y 14 días.
  - **Gasto:** gasto diario y mensual por proveedor frente al presupuesto.
  - **Aprendizajes y experimentos.**
  - **Capacidades:** catálogo con miniaturas.
- Es sólo lectura. Sin credenciales ni enlaces que publiquen.

## 10. Biblioteca de capacidades

- `tools/studio/capabilities.mjs` genera `studio/capabilities.json` desde `CapabilityCatalog` (esquema): acciones, posturas, órganos, cámaras y overlays, cada uno con su test y una miniatura renderizada con un `visual-check` mínimo.
- **Test de sincronía** que falla si:
  - `engine-capabilities.cjs`, `characterAnimations.ts` o `GUIONES.md` mencionan algo que no está en el esquema;
  - o falta algo nuevo, como pasó con `climb`.
- El director consulta este JSON antes de crear una capacidad y registra las nuevas en él.

## 11. Agentes nuevos (`.claude/agents/`)

Son los huecos de la auditoría:

| Agente | Función |
|---|---|
| `seo-titulos` | Títulos, tags y hashtags; vidIQ si hay créditos |
| `investigacion-fuentes` | Encuentra y verifica cifras; devuelve la frase literal de la fuente |
| `guion-corto` | Guion con la rúbrica `script@1` y la fórmula viral |
| `analista-datos` | Lee métricas, propone experimentos y reglas con umbral de evidencia |

El director puede crear más, como ya permite su prompt.

## 12. Plan de migración (fases de construcción)

Cada fase deja todo funcionando, pasa `check-desktop`, `tsc` y `tools/check.mjs`, y no rompe al director de las 11:00 y las 19:00.

| Fase | Contenido | Toca al director |
|---|---|---|
| **2. Limpieza y cimientos** | Mover a `archive/` (aprobado) los `install-*.cjs`, las carpetas de parches no usadas en tiempo de ejecución (se comprueban con grep; `review-fix` y `review-batch` **se quedan**), tarballs, logs y READMEs viejos. Crear `studio/` con canales, zonas seguras y rúbricas. Añadir `layout()`, locks con caducidad y `cost.mjs`, todo con tests. | No |
| **3. Zonas seguras en el motor** | `build.mjs` y los valores por defecto de los overlays usan `layout()`; `camera-director` y `scene-metrics` también. Capturas de verificación por plataforma con las voces cacheadas, sin gasto. | Indirecto (mejor layout) |
| **4. ContentJob y runner** | `tools/studio/run.mjs` con las etapas de §5 y `--dry-run`. Adaptador de sólo lectura para las raíces heredadas. Índice derivado y vistas compatibles en `E:\Operaciones`. | No |
| **5. QA con evidencia** | `visual@1` con la parte objetiva (frame-evidence y scene-metrics) más la valoración de Claude o Gemini; `script@1`. Evidencia guardada. | No |
| **6. Métricas y panel** | Collector nativo + vidIQ, ventanas 24 h, 7 días y 14 días, panel móvil (Artifact) y aprendizaje con umbral. | No |
| **7. Migrar al director** | El prompt del director pasa a usar `run.mjs`: crea el job, avanza estados y publica por etapas. Una ejecución supervisada antes de dejarlo solo. | **Sí** (con prueba) |
| **8. Capacidades y agentes** | Catálogo con miniaturas, test de sincronía, los 4 agentes nuevos. | No |

## 13. Riesgos del plan

- **Fase 2, mover parches:** algún módulo vivo podría importarlos. Mitigación: grep de cada carpeta en `src/`, `desktop/`, `tools/`, `scripts/` y `review-fix/` antes de moverla, y ejecutar las suites completas después.
- **Zonas seguras:** cambian el aspecto de todos los vídeos. Mitigación: capturas antes y después con las mismas voces, y revisión.
- **Gemini de respaldo:** necesita `ai-pool`, que lee configuración en `.secrets`. Se invoca como proceso hijo sin que Claude la lea.
- **Panel como Artifact:** depende de que una sesión de Claude lo publique de nuevo; no es «en vivo» de verdad. Se acepta.

## 14. Decisiones pendientes

1. ¿Te valen los **valores iniciales de las zonas seguras** (§3.3) para empezar, aunque se ajusten en la Fase 3?
2. ¿**Presupuesto diario** del canal? Propongo 2 € al día de ElevenLabs y como mucho 2 voces por ejecución.
3. ¿Arranco la **Fase 2 (limpieza y cimientos)**?
