# Inventario de packs de agentes y skills (2026-11-28)

Clones `git clone --depth 1` en el scratchpad temporal de la sesión (fuera del repo), sin submódulos, hooks desactivados, symlinks desactivados. No se ejecutó ningún código de las fuentes. No se copió texto literal: todo el contenido instalado es una redacción propia adaptada a three 0.178 / R3F 9 / Remotion 4.0.546 deterministas, con atribución.

## Fuentes

| Fuente | Commit | Fecha commit | Licencia | Revisado | Uso |
|---|---|---|---|---|---|
| Impertio-Studio/Three.js-Claude-Skill-Package | 6c190f0db95d6e4b77d7843d181c6d3325c09d0e | 2026-03-30 | MIT (OpenAEC Foundation) | shaders, lighting, shadows, performance | conocimiento adaptado → `shadows-supplement.md`, `shaders-materials` |
| discover-dmc/motionstack | fe95c1d8f2cb88e1da363256785c42bcdab043f5 | 2026-07-12 | MIT | índice de skills | omitido: GSAP, anime.js, Barba, Lottie, A-Frame, Babylon, Blender (frameworks redundantes o assets externos) |
| skinnye/3d-web-pack | cabd2213daf6cbcc4a6d371d20dfdba0329cee49 | 2026-06-14 | MIT | shader-artist, webgl-perf-auditor, motion-choreographer | base conceptual de los 3 agentes nuevos; originales descartados por usar `useFrame`, drei, leva, WebSearch y escritura amplia |
| wshobson/agents | c96b5f6552dba32e4492307493ee613581430715 | 2026-11-24 | MIT | sólo inventario (≈795 md) | omitido: depuración/revisión/prompts/tests ya cubiertos por `pruebas-regresion`, `ingenieria-prompts`, `validacion-releases` y skills built-in `code-review` |
| frankxai/awesome-motion-design-agent-skills | 43da953479e25ee9bc0f755ecfa9bba8f32f5baf | 2026-11-28 | CC0 1.0 | motion-director, web-motion-auditor | ideas → `motion-direction-supplement.md`, `motion-audit-supplement.md`; `remotion-video-agent` omitido (cubierto por remotion-*) |
| shiroo81/orchestration-playwright-agents | 7f4a6b918af424dd341b37539cb9cf954ae25c6c | 2026-11-03 | **sin licencia** | sólo estructura | no se copió texto; `electron-e2e-testing` redactado desde conocimiento propio/documentación oficial de Playwright |

Revisión de seguridad: no se copiaron hooks, MCP, settings, scripts, binarios, dependencias ni symlinks. Se descartaron instrucciones de WebSearch/WebFetch libres, `npx`, instalación de paquetes y escritura sin límites.

## Instalado (nuevo)

| Ruta | Tipo | Capacidad | Permisos |
|---|---|---|---|
| `.agents/skills/shaders-materials/` (+2 references) | skill | ShaderMaterial/onBeforeCompile deterministas, recetario de efectos | — |
| `.agents/skills/webgl-render-profiling/` (+1 reference) | skill | perfilado del render offline | — |
| `.agents/skills/electron-e2e-testing/` (+1 reference) | skill | E2E Electron con Playwright (propuesta; `@playwright/test` no instalado) | — |
| `.claude/agents/shader-material-specialist.md` | agente | revisor de shaders | Read, Grep, Glob, Skill, Context7 |
| `.claude/agents/webgl-performance-auditor.md` | agente | auditor de rendimiento | Read, Grep, Glob, Bash, Skill, Playwright (lectura) |
| `.claude/agents/electron-e2e-engineer.md` | agente | diseño E2E | Read, Grep, Glob, Skill, Playwright snapshot, Context7 |

`.claude/skills` es enlace a `.agents/skills`: las skills se crearon una sola vez en `.agents/skills`.

## Ampliado (suplementos identificados, sin sobrescribir)

| Skill | Archivo nuevo | Cambio en SKILL.md |
|---|---|---|
| threejs-r3f | `references/shadows-supplement.md` | sección "Suplemento" añadida al final |
| procedural-animation | `references/motion-direction-supplement.md` | sección "Suplemento" añadida al final |
| visual-quality | `references/motion-audit-supplement.md` | sección "Suplemento" añadida al final |

## Solapamientos

- Iluminación de escena y entornos: ya en `cinematography/references/lighting-environments.md` y `threejs-r3f/references/materials-lighting.md` → no se creó skill de iluminación.
- Presupuestos de rendimiento: `threejs-r3f/references/performance-debug.md` (referenciado, no duplicado).
- Coreografía de cámara: `cinematography/references/dynamic-cameras.md`.

## Validación

- Frontmatter `---`/`name`/`description` presente en los 6 SKILL.md tocados y en los 17 agentes; nombres únicos (sin duplicados).
- Rutas `references/*.md` de los SKILL.md nuevos/ampliados resuelven (las referencias cruzadas a `threejs-r3f/references/performance-debug.md` existen).
- La sesión ya lista `shaders-materials`, `webgl-render-profiling` y `electron-e2e-testing` como skills disponibles.
- Pendiente (usuario): `/agents` para ver los 3 agentes nuevos (puede requerir reiniciar Claude Code).
- No se tocaron `src/`, `desktop/`, permisos ni configuración. No se ejecutaron tests (no hubo cambios de código).

## Segunda pasada (límite de número levantado por el usuario)

Añadido: `.agents/skills/threejs-math-3d/SKILL.md`. Caso de uso: slerp para rotaciones de cámara y articulaciones, órbitas esféricas en `camera-director`, y proyección mundo→pantalla para detectar órganos sobre la cara o en la zona de subtítulos (defecto recurrente 4). Antes sólo había una mención suelta a quaterniones en las skills.

Descartados tras revisar de nuevo: postprocesado de threejs-pack y 3d-web-pack (ya en `threejs-r3f`); raycaster, controls, loaders, XR, WebGPU, audio, IFC y física (sin uso en render offline o con assets externos); threejs-architect, r3f-engineer y asset-pipeline-engineer (cubiertos o basados en modelos GLTF); motion-choreographer (cubierto por `cinematography` y el suplemento de movimiento); wshobson debugging/unit-testing/typescript/llm-application-dev/content-marketing/seo (cubiertos por `pruebas-regresion`, `ingenieria-prompts`, `content-manager`, `short-form-content` y `code-review`); el resto de motionstack (frameworks web). Validación: frontmatter correcto y nombre único.

## Tercera pasada

| Fuente | Commit | Fecha | Licencia | Resultado |
|---|---|---|---|---|
| ScrapeCreators/social-media-research-skills | 64ba7b4dea71e130d2712ffb6c1c1024b3b7c4b2 | 2026-08-26 | MIT | **no instalado**: las 13 skills requieren `SCRAPECREATORS_API_KEY` y llamadas a `api.scrapecreators.com` (servicio de pago por créditos). Aportaría: minería de comentarios, posts atípicos (outliers) y transcripciones de competidores de salud. Alternativa gratuita ya disponible: `contenido-vertical-retencion` con analytics propios + `social-media-skills:viral-reverse-engineering`/`competitor-analysis` |
| coreyhaines31/marketingskills | 2bf95edb4ebd37198ab7fd18b99ba95c2145ec64 | 2026-11-26 | MIT | **no instalado**: orientado a SaaS (CRO, pricing, paywalls, SEO, emails, ventas). `social`, `video`, `content-strategy`, `marketing-psychology` solapan con `short-form-content`, `content-manager` y social-media-skills (hook-writer, reels-script, youtube-shorts, content-pillars…); `video` empuja a Veo/Sora/HeyGen (pago/assets externos) |
| Remocn/remocn | f6aee745ecebfbcb3f0448e43f59b596db784073 | 2026-11-28 | MIT | **ampliado** `visual-storytelling` con `references/kinetic-type-supplement.md` (redacción propia, sin código). Descartado el código: fuentes de Google, shaders/plantillas de producto SaaS, alias internos |

Componentes que convendría reimplementar en `src/engine/subtitles` / overlays (propuesta, no implementada; `SubtitleTypes.ts` ya tiene karaoke, highlight y pop): caja de resaltado deslizante entre palabras, atenuación de lo ya dicho, contador numérico tabular, barra/anillo de progreso. Cada uno requeriría esquema Zod + registro + catálogo + smoke test.
