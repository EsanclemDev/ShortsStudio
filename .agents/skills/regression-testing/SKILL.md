---
name: regression-testing
description: Pruebas de regresión de ShortsStudio. Suites reales (check-desktop con 194 tests node:test, tools/check.mjs con TS + 28 smokes, tsc, lint), patrones para escribir tests deterministas de esquemas, poses, IK, cámara, reparadores y render, pruebas de determinismo de frames, y benchmark multi-tema de calidad con línea base comparable. Úsala al añadir cualquier capacidad, antes de afirmar una mejora de calidad o al investigar una regresión.
---

# Pruebas de regresión

## Suites

| Comando | Qué cubre | Coste |
|---|---|---|
| `node scripts/check-desktop.cjs --local-only` | `node --check` de `desktop/*`, todos los `desktop/*.test.cjs` (se recogen solos) y `visual-check --self-test` | ~1 min, sin red |
| `npm run verify` | lo anterior + `tsc --noEmit` | |
| `node tools/check.mjs [--fail-fast]` | TS + smokes registrados en el array `tests` (hay que añadirlos a mano) → `out/checks/latest.json` | algunos minutos, sin red (MockProvider) |
| `npm run lint` | eslint `src` + tsc | |

Línea base de calidad de las producciones existentes (sólo lectura, sin IA):
```
node .claude/skills/regression-testing/scripts/quality-baseline.mjs [--since 2026-11-01] [--json salida.json]
```

## Reglas

- No se debilitan tests (ni `skip`, ni tolerancias más laxas, ni aserciones borradas).
- Sin red ni proveedores reales: `MockProvider`, inyección de `execute`/`launch`/`sleep`, y `fs.mkdtemp` para los datos.
- Probar la capacidad general con ≥ 2 casos distintos, nunca sólo el vídeo que la motivó.
- Los fixtures nuevos van en `tests/fixtures/` o `tools/manual/fixtures/`, no en `out/`.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Plantillas de tests por tipo de capacidad | `references/test-patterns.md` |
| Protocolo de benchmark multi-tema y formato de resultados | `references/quality-benchmark.md` |

## Benchmark fijo multi-tema (sin IA para medir)

- Temas: `tools/manual/benchmark/topics.json` (5 fijos: movimiento/deporte, anatomía interna, microscópico, cotidiano, mito). Tiene formato de cola headless; **lanzarlo gasta créditos** y requiere autorización. No cambies los temas entre mediciones.
- Medición (sólo lectura, FFmpeg en PATH):
  ```
  node tools/manual/benchmark/measure.mjs out/<id> [out/<id> …] [--all] [--json out/checks/benchmark-<fecha>.json] [--static-threshold 3]
  ```
  Por producción: notas editorial/visual existentes, críticos totales y por router (`visual-defect-router.classify`), segundos con personaje/escena estática (diferencia media de luminancia < umbral entre los 5 frames por escena de `visual-quality-*/frames`), movimiento medio por escena, luminancia del primer frame, palabras/s (narración de `director-input.json` / duración), y flags `hookText`, subtítulos `top`, SFX, `locomotion`. Imprime tabla y opcionalmente JSON.
- Comparar antes/después sólo con el mismo evaluador (`evaluator`) y cobertura (`coverage`) del JSON. El movimiento es un proxy de píxeles (incluye cámara), no sustituye la revisión visual.
