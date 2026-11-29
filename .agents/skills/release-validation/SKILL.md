---
name: release-validation
description: Validación de releases de ShortsStudio. Puerta ordenada (sintaxis, 194 tests desktop, tsc, smokes, lint, determinismo, render real con auditoría FFmpeg, QA visual, Studio con Playwright, Electron manual), auditoría automática del diff contra las reglas obligatorias (assets externos, código por vídeo, validaciones relajadas, borrado de datos, secretos) y formato de veredicto GO/NO-GO. Úsala antes de dar por buena una rama, versión o parche.
---

# Validación de releases

## Puerta (en orden; un bloqueo detiene la release)

| # | Paso | Comando | Bloquea si |
|---|---|---|---|
| 1 | Auditoría de reglas | `node .claude/skills/release-validation/scripts/audit-rules.mjs [base=main]` | sale con código 1 |
| 2 | Sintaxis y tests desktop | `node scripts/check-desktop.cjs --local-only` | algún fallo, o menos tests que en la base sin justificación |
| 3 | Tipos | `npx tsc --noEmit --pretty false` | cualquier error |
| 4 | Motor | `node tools/check.mjs` → `out/checks/latest.json` | `failed > 0` |
| 5 | Lint | `npm run lint` | errores |
| 6 | Render real | `npx remotion render src/index.ts ConfigurableVideo <scratch>/release.mp4` + `ffmpeg -i … -vf blackdetect=d=0.1:pix_th=0.07 -af silencedetect=n=-50dB:d=1 -f null -` | negro inicial o intervalo negro, sin audio |
| 7 | QA visual | `node tools/ai/visual-check.mjs <props> <scratch>/vq` + `visual-quality/scripts/pixel-metrics.mjs` | `PIXEL_BLACK`/`DARK_START` nuevos |
| 8 | Studio (si cambió `src/`) | `npm run dev` + Playwright, sin errores en la consola | errores de Zod o WebGL |
| 9 | Electron (si cambió `desktop/`) | pedir al usuario `npm run desktop` | no arranca |
| 10 | Calidad (si la release lo afirma) | benchmark de `regression-testing` | mediana o peor caso por debajo de lo afirmado |

Las salidas van siempre al scratchpad, nunca sobre una producción de `out/`. Los pasos 6–8 no consumen IA. El 10 sí: requiere autorización.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Qué revisa la auditoría de reglas y cómo interpretar cada hallazgo | `references/rules-audit.md` |
| Plantilla de veredicto y criterios de GO / NO-GO | `references/verdict.md` |

El rol de validador sin edición lo cubre el agente `validacion-releases`.
