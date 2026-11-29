# Hoja de ruta hacia ≥ 85 / 85 sin críticos

Priorizada por el impacto en los defectos observados en `out/*/visual-quality.json` (acción ausente, personaje estático, inicio oscuro, oclusión, anatomía genérica, estilo 2D, composición abstracta) y por el coste. Cada punto es **general**: mejora cualquier tema.

| # | Capacidad | Ataca | Skill de referencia | Coste |
|---|---|---|---|---|
| 1 | Métricas visuales objetivas (movimiento, ocupación, oclusión, contraste, zona segura) en preflight y post-captura | estático, oclusión, ilegible; diagnóstico sin IA | `visual-quality` | bajo |
| 2 | Acciones posturales del personaje: `sit`, `standUp`, `crossLegs`, `squat`, `liftFromFloor`, `touchBodyPart{target}` con IK y límites angulares | acción ausente (crítico más frecuente) | `biomechanics`, `inverse-kinematics` | medio |
| 3 | Capas de gesto (`gestures[]` sobre la acción base) + mirada (`lookAt` de la cabeza) | presentador estático, identity | `procedural-animation` §5, `inverse-kinematics` §4 | medio |
| 4 | Beat secundario automático (cámara + gesto en keywords) cuando la métrica de movimiento es baja | dynamism, pace | `autonomous-generation/localized-repair` §2 | bajo |
| 5 | Anchors entre entidades (`handTarget:{entity, anchor}`) | beber, sostener, señalar con precisión | `inverse-kinematics` §6 | medio |
| 6 | Vistas seccionadas con plano de recorte animado + tapas | anatomía genérica, “no se ve el interior” | `threejs-r3f/clipping-sections`, `human-anatomy/section-views` | medio |
| 7 | Anatomía vinculada al rig (`attach` a las articulaciones del host) | músculo o nervio desconectado del movimiento | `human-anatomy/joint-linked-anatomy` | alto |
| 8 | Partículas por trayectoria (`motion:'path'`) y absorción | flujos abstractos sin conducto | `scientific-visualization/particles-simulation` | bajo |
| 9 | Operadores geométricos `lathe`, `sweep`, `mirror`, `repeat` | objetos y órganos de baja calidad, presupuesto de partes | `procedural-geometry/future-operators` | medio |
| 10 | Raíles de cámara y autoencuadre por beat | variedad de planos, encuadre durante la acción | `cinematography/dynamic-cameras` | medio |
| 11 | Entornos procedurales con semilla (gramática + scatter) | composición abstracta y vacía | `cinematography/lighting-environments` | medio |
| 12 | `json_schema` + generación por escena + storyboard en dos pasos | rechazos por validación, truncado | `gemini-prompt-engineering` | bajo |
| 13 | `capabilityGaps` agregados entre producciones → backlog del motor | priorización basada en datos | `gemini-prompt-engineering/prompt-patterns` §4 | bajo |
| 14 | Benchmark multi-tema fijo + baseline por versión | demostrar la mejora sin autoengaño | `regression-testing` | bajo |

## Secuencia recomendada

1 → 14 → 2 → 4 → 3 → 6 → 8 → 12 → 5 → 10 → 9 → 11 → 7 → 13. Primero medir (1, 14); después resolver el crítico dominante (2); luego dinamismo barato (4, 3); a continuación, la profundidad científica (6, 8). Las piezas grandes (7, 11) van cuando la base es estable.

## Criterio de éxito por paso

En el benchmark de ≥ 5 temas, con el mismo evaluador y la misma cobertura: la mediana visual sube, el peor caso no baja, los críticos de la clase atacada disminuyen ≥ 50 % y ninguna suite empeora.
