# Benchmark de calidad multi-tema

## Conjunto fijo

≥ 5 temas que cubran las capacidades, guardados en un fixture versionado (p. ej. `tests/fixtures/benchmark-topics.json`) y nunca referenciados desde el código de producción:

| Dominio | Exige |
|---|---|
| Ejercicio o postura | acción corporal, IK, cuerpo completo |
| Órgano | anatomía, journey, corte |
| Celular o bioquímica | micro, partículas, cambio de escala |
| Nutrición o dosis | objetos, cantidades, comparación |
| Sistema nervioso o sensación | nervio, señal, gesto del presentador |

Duración fija (30 s), misma voz y mismo modelo de voz. **Coste**: cada ejecución completa consume créditos de IA y de voz. Lánzala sólo con autorización explícita; para iterar, reutiliza los guiones y el audio (el orquestador reanuda proyectos existentes) y re-evalúa sólo lo cambiado.

## Comparabilidad

Igual antes y después: modelo de los roles `editorial` y `visual`, política del pool, cobertura, rúbricas y prompts de los evaluadores. `visual-quality.json` y `editorial-report.json` incluyen `model` y `coverage`: compruébalos.

## Métricas por ejecución

editorial, visual, `pass`, nº de críticos, críticos por clase del router, escenas con `MOTION_LOW` o `DARK_START` (`pixel-metrics.mjs`), resultado del job (`review_required`, `quality_blocked`…), iteraciones usadas y presupuesto IA consumido.

## Informe

```
Benchmark <fecha> · motor <commit> · evaluador <modelo>/<cobertura>
| Tema | Edit. antes→después | Visual antes→después | Críticos | Resultado |
Mediana visual: a → b   Peor caso: a → b   Pass rate: x/5 → y/5
Regresiones: …
```

Una mejora cuenta si la mediana sube, el peor caso no baja y no aparecen críticos nuevos. Un tema mejorado con otro empeorado no es una mejora.

La línea base de lo ya producido (sin coste) sale de `scripts/quality-baseline.mjs`.
