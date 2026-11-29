# Reparación localizada de escenas

Principio: **cambia lo mínimo que resuelve el defecto** y deja intactas las escenas que puntúan bien (`visualCandidate` penaliza que una escena no tocada pierda más de 5 puntos).

## Herramientas existentes (de menor a mayor intervención)

| Nivel | Herramienta | Alcance |
|---|---|---|
| 0 | `local-visual-repair.cjs` | transición `fade/wipe` → `cut` en las escenas afectadas |
| 1 | `DeterministicRepair.repairComposition` | encuadre, tamaño del sujeto, propagación de vestimenta y reubicación de entidades relacionadas (`SpatialRelations.relocate`) |
| 1 | `spatial-repair.cjs` | correcciones a partir de `SPATIAL_*` |
| 1 | `camera-director.cjs` | cámara estática calculada sobre los bounds del foco |
| 2 | `optimizer` con estrategia `targeted` | props concretas de los issues |
| 3 | `operation-executor.cjs` (`add-entity`, `add-component`, `replace-component`, `create-animation`) | estructural, dentro de una escena |
| 4 | `restructure` / `regenerate` | escena completa, conservando la narración y los tiempos |
| 5 | `components` / `constructionRequests` | recurso nuevo (≤ 2 por corrección) |

## Contrato de un parche local

- Sólo las escenas con defectos (por `id`); `start/end` intactos; audio y captions intactos.
- Las entidades conservan el `id` cuando se modifican (la continuidad y el `characterSpan` dependen de ello).
- Cada cambio, trazable a un issue: `{issue, scene, change}` en el registro del intento.
- El preflight normal (Zod, validador, espacial) es obligatorio antes de evaluar.

## Técnicas a incorporar

1. **Reparación por entidad con máscara de cambios**: el optimizador declara `touch:[{scene, entity, props[]}]` y el ejecutor rechaza los cambios fuera de la máscara. Garantiza la localidad.
2. **Reparación determinista de dinamismo**: si una escena es estática (métrica de movimiento baja, ver `visual-quality`), insertar automáticamente un beat secundario: push-in lento de cámara + un gesto del presentador en la keyword más cercana. Es general y sin IA.
3. **Reparación determinista de oclusión de cara**: proyectar los bounds de la cabeza y de los demás sujetos; si intersecan, desplazar el sujeto no humano al tercio opuesto (`SpatialRelations`) y recalcular la cámara.
4. **Reparación de “acción ausente”**: cuando el revisor marca motion + acción solicitada, buscar en el catálogo una acción o receta aprobada equivalente (`construction-learning.retrieve`) antes de pedir una nueva.
5. **Candidatos múltiples por escena** (2–3 variantes baratas deterministas) evaluados con métricas objetivas antes de gastar una evaluación IA.
6. **Bisección de regresiones**: si un parche con N cambios empeora, aplicar mitades para aislar el cambio culpable (sin IA, sólo con métricas objetivas y preflight).
