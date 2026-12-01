# Rediseño · Fases 5 a 8 (hechas 2026-11-30)

## Fase 5: QA con evidencia
- **La nota visual de `run.mjs score` se compone así:** QA objetiva de `qa.cjs` (40 puntos: negro, zonas seguras, encuadre, legibilidad) más la valoración (60). Se guarda en `qa/visual-objective.json` y `qa/visual-<evaluador>.json`.
- **La nota de guion se da por criterios de `script@1`** con `--criteria`. Si se marca `--critical` (cifra sin fuente o promesa en el CTA), la nota queda en 0. Se guarda en `qa/script-<evaluador>.json`.
- **Tests nuevos:** `desktop/studio-qa.test.cjs`, que cubre las zonas seguras.

## Fase 6: métricas y panel
- **`tools/studio/metrics.mjs`** toma una instantánea por pieza, plataforma y ventana (1 h, 24 h, 7 d y 14 d).
  - Lee las APIs de YouTube e Instagram y no escribe en ellas.
  - Escribe en `STATS_LEDGER.jsonl` y en la ficha.
  - Al llegar a 7 d, la pieza pasa a `measured`.
  - Primera ejecución: 20 instantáneas.
- **`tools/studio/panel.mjs`** genera `studio/panel/{piezas,metricas}.json`.
- **Panel móvil privado:** https://claude.ai/artifact/4rn4ghks3Re9Fgx9xTgLfP. Muestra:
  - una frase resumen;
  - piezas publicadas, vistas de YouTube y likes de Instagram;
  - barras de vistas por pieza;
  - una tabla con el estado de cada pieza por plataforma.
- **Aprendizaje:** el agente `analista-datos` sólo propone reglas con n ≥ 5 en la misma ventana.
- **Pendiente:** TikTok no se mide, porque el scope actual sólo permite subir al inbox.

## Fase 7: el director usa el runner
- Al prompt de `director-cuerpo-en-claro` se ha añadido una sección obligatoria desde el 2026-12-01: `run.mjs` para todas las etapas, y `metrics.mjs`, `panel.mjs` y la subida al panel al final de cada ronda.
- Copia del prompt anterior: `SKILL.md.pre-runner.bak`.

## Fase 8: capacidades y agentes
- **`desktop/studio-capabilities-sync.test.cjs`** comprueba que cada acción de `build.mjs` existe en `EntitySchema` y está documentada en `engine-capabilities.cjs` y en `GUIONES.md`.
  - Encontró un hueco real: la IA de la app no conocía talk, thumbsUp, flex, bicepsCurl, exhausted, celebrate ni drink. Ya están documentadas.
- **Agentes nuevos:** `seo-titulos`, `investigacion-fuentes`, `guion-corto` y `analista-datos`.
- **No hecho:** un `capabilities.json` generado. El test de sincronía cubre el riesgo de desajuste sin añadir otro archivo derivado.

## Pruebas
- check-desktop 437/437, tools/check.mjs 47/47, tsc limpio.
