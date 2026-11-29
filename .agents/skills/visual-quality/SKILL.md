---
name: visual-quality
description: Evaluación visual objetiva y revisión de calidad en ShortsStudio. Captura de frames (visual-check.mjs), contact sheet, evidencia de píxeles (PIXEL_BLACK, PIXEL_DARK_START), métricas objetivas reproducibles (luminancia, contraste, movimiento entre frames, densidad de bordes, ocupación de la zona de subtítulos), protocolo de revisión por escena y diseño de métricas nuevas. Úsala para medir una producción sin gastar IA, validar una corrección visual o proponer comprobaciones deterministas.
---

# Calidad visual

## Lo que existe

- **Captura**: `node tools/ai/visual-check.mjs <props.json> <outDir>` → `frames/NNN-k.png` (escena NNN, k = 1..5 en 0/25/50/75/100 %), `contact-sheet.png`, `report.html`, `visual-report.json {frames[{scene, frame, time, file, status}], pixelEvidence}`.
- **Píxeles** (`desktop/frame-evidence.cjs`): gris 96×160, 84 % superior. `PIXEL_BLACK` si ≥ 98 % de píxeles ≤ 18 y p90 ≤ 18. `PIXEL_DARK_START` si el primer frame tiene una media < 55 % de la mediana de la escena y un p90 < 68 % (y la escena no es oscura: mediana ≥ 20 y p90 ≥ 45).
- **Revisión IA** (`visual-quality.cjs`, rol `visual`): pesos narrative 25, composition 25, dynamism 15, aesthetics 15, continuity 10, legibility 10.
- **Puerta**: visual ≥ 85 y sin críticos.

## Métricas objetivas sin IA (script incluido)

```
node .claude/skills/visual-quality/scripts/pixel-metrics.mjs <carpeta visual-quality-uuid> [--json salida.json]
```
Por frame: `mean`, `p10`, `p90`, `contrast` (desviación típica), `edges` (densidad de bordes), `bottomEdges` (bordes en el 16 % inferior). Por escena: `motion` (diferencia absoluta media entre frames consecutivos), `contrastMin`, avisos heurísticos. **Es diagnóstico**: no altera ninguna nota, ni sustituye ni modifica `frame-evidence.cjs`. Requiere FFmpeg en el PATH.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Definición, umbrales orientativos y limitaciones de cada métrica | `references/objective-metrics.md` |
| Protocolo de revisión por escena y formato del informe | `references/review-protocol.md` |
| Métricas a incorporar al motor (oclusión, ocupación, legibilidad, continuidad) | `references/metrics-roadmap.md` |

Para inspección en vivo con Playwright, sigue `threejs-r3f/references/performance-debug.md`. El rol de auditor (sin editar) lo cubre el agente `evaluacion-visual`.

## Suplemento (2026-11-28)

| Necesidad | Archivo |
|---|---|
| Lista de auditoría de movimiento por escena (propósito, dinamismo, estado final, continuidad) | `references/motion-audit-supplement.md` |
