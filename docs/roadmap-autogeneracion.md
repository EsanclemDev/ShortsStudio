# Roadmap de autogeneración: puerta estable y audiencia (2026-11-28)

Auditoría de sólo lectura. No se lanzaron producciones ni evaluaciones. Fuentes: `quality-baseline.mjs`, `out/desktop-*/quality-gate.json` y `visual-quality.json`, `docs/rebuild/*.md`, `video_metrics` (sqlite en sólo lectura).

## 1. Estado actual

| Capacidad | Estado |
|---|---|
| Pipeline de 10 etapas con `review_required` y sin publicar solo | hecho |
| Puerta 85/85/0 críticos (`production-policy.cjs`) | hecho, no se toca |
| Posturas nativas (sit, sitCrossLegs, squat, kneel) y `bodyTouch` | hecho |
| Locomoción (`Locomotion.ts`, prop `locomotion`, inferencia de la marcha en `posture-intent.cjs`, regla gait→motion en el router) | hecho; **sin verificar en un vídeo real de la app**: la producción 38221a17 es anterior |
| Cámara con pies y suelo en cuadro cuando hay locomoción | parcial (nota del agente 3: las cámaras recortan los pies) |
| `travel:"forward"` con cámara follow | falta |
| Subtítulos arriba, 1–3 palabras y palabra clave | hecho; sin verificar en métricas |
| `hookText`, SFX, final en bucle, portada (`retention-finish.cjs`) | hecho; sin verificar en métricas |
| `topic-potential.cjs` (puntuación del tema) | hecho; sin conectar a la selección de temas ni validar contra las vistas |
| Primer frame en acción (reparador de la escena 1) | falta (agente 2, punto 2) |
| Reparador anti-estático >2 s | falta (agente 2, punto 5) |
| Indicador de datos vivos (meter ligado a keyframes) | falta o sin comprobar |
| Entorno procedural por defecto con acento por tema | falta |
| Voz a 1,1 y ritmo de 3,3 palabras/s en el guion | hecho; sin verificar (la referencia va a ~3,5 palabras/s) |
| YouTube programado 24 h después de Instagram | hecho; sin efecto medible todavía |
| Estabilidad del evaluador (varianza medida) | **falta**: no hay repeticiones de una misma evaluación |
| Benchmark de 3–5 temas fijos con línea base congelada | falta |
| Tumbarse, sujetar objetos, caminar a un destino | falta |

## 2. Causas principales

### Por qué no pasa la puerta

| # | Causa | Evidencia | Confianza |
|---|---|---|---|
| G1 | La acción que pide la narración no se ejecuta: el personaje está quieto o hace un gesto genérico. Es la clase **motion**: 5 de los 8 críticos. | 38221a17: 4 críticos motion («de pie estático», «mano en la barbilla en vez de pies golpeando»), visual 63. fcc54231: visual 45. | alta |
| G2 | El visual se queda entre 76 y 83 aunque no haya críticos: dinamismo y narrativa visual en 40–50 por escena. | eb61f1d5 83/81, 01942763 88/76, 15064284 86/81, 0dfd25c4 84/57 | alta |
| G3 | La nota del evaluador oscila. La editorial va de 85 a 92 con cambios mínimos y el modelo es `gemini-flash-lite-latest`. Con ese ruido, un 85 no es estable. | baseline: un solo modelo; editorial con temperature distinta según el rol; visual con 0.2 | media |
| G4 | La editorial roza el umbral (mediana 85). Con una de cada dos tiradas se queda en 83–84. | baseline: 81, 82, 83, 83, 84 | alta |
| G5 | Escena o composición: oclusión, sujeto pequeño, pies recortados. | 16ded5d3 composition:1, fcc54231 scene:1 y anatomy:1, nota del agente 3 sobre los pies | media |

Pasan la puerta 2 de 12 producciones: 381fde4a (85/90) y 9d880ba1 (88/89, dirigida por Claude). Mediana: 85 editorial y 81 visual.

### Por qué no crece la audiencia

| # | Causa | Evidencia (`video_metrics`) | Confianza |
|---|---|---|---|
| A1 | Casi nadie comparte: 0–4 veces por vídeo, aunque compartir es lo que abre la distribución fuera de los seguidores. | Instagram: el máximo es 4 compartidos (compañero 100 kg, 1.666 vistas) | alta |
| A2 | Los ganchos «¿Sabías…?» o en tono de mito funcionan peor que los de 2.ª persona con una situación vivida. | «¿Sabías…?» 29–160 vistas; «Tu compañero levanta 100 kg», «Un kilo más», «¿Te pasa esto cuando entrenas?» 1.393–1.666 | media-alta (n pequeño) |
| A3 | Retención baja: 6–14 s de media y un 35–60 % de abandono al principio. Los primeros segundos no enganchan (voz lenta, frame estático). | skipRate 31,7 en el mejor vídeo y 61,4 en el peor | media |
| A4 | YouTube Shorts está casi en 0 (0–31 vistas), salvo dos casos de 1.300–2.000. Puede deberse a la plantilla repetida, a publicar en paralelo o al título. | youtube 24/11: 1.976; resto ≤31 | media-baja |
| A5 | Todos los vídeos usan la misma plantilla visual (presentador y fondo), así que se reconocen como repetidos. | diagnóstico previo; entorno sin variar por tema | media |

## 3. Roadmap

Prioridad = impacto / esfuerzo. Todas las mejoras son generales (sin condicionales por tema) y se demuestran con el mismo evaluador y la misma cobertura.

### Fase 0: medir y estabilizar (antes de cualquier mejora)

| Ítem | Problema | Cambio general | Impacto | Esf. | Riesgo | Métrica | Dep. |
|---|---|---|---|---|---|---|---|
| 0.1 Varianza del evaluador | No sabemos si +3 puntos es una mejora o ruido (G3) | Script de herramientas que reevalúa N=3 veces el mismo `props.json` con la caché desactivada sólo en el benchmark; guarda la media y la desviación en `quality-history/` | alto: hace comparables todas las fases | S | coste de IA | σ editorial y σ visual por producción; una mejora sólo cuenta si Δ > 2σ | — |
| 0.2 Benchmark fijo de 5 temas | No hay un antes y un después comparable | Lista de 5 temas (carrera/locomoción, postura sentada, órgano interno, proceso micro, hábito cotidiano) en `tools/benchmark/topics.json`, más un runner que sólo evalúa los props ya generados | alto | S | ninguno | media y mínimo de las notas; críticos por clase | 0.1 |
| 0.3 Evaluación determinista de la editorial | La oscilación entre 85 y 92 | Fijar temperature 0 y seed para los roles evaluadores (no para los generadores). La huella de caché cambia, y eso es intencionado. **No** se tocan la rúbrica ni los pesos | medio-alto | S | invalida las comparaciones viejas: hay que medir otra vez la línea base | σ de 0.1 antes y después | 0.1 |
| 0.4 Métricas sin IA en la línea base | El dinamismo se juzga sólo con IA | Añadir a `quality-baseline` el movimiento entre frames y el «tiempo máximo estático» por escena (`pixel-metrics.mjs`) | medio | S | ninguno | correlación con la categoría dynamism | — |
| 0.5 Panel de audiencia por patrón | El aprendizaje no separa el tipo de gancho | Etiquetar el tipo de gancho (2.ª persona, «¿Sabías?», mito o paradoja) en `learning.cjs` y medir vistas, compartidos/1.000 y skipRate por etiqueta | alto para A1–A2 | S | sobreajuste con n<20 | mediana de vistas por etiqueta | — |

### Fase 1: quick wins

| Ítem | Problema | Cambio general | Impacto | Esf. | Riesgo | Métrica | Dep. |
|---|---|---|---|---|---|---|---|
| 1.1 Verificar la locomoción en la app | G1: «no corre» | Pasar el benchmark de carrera por la app completa; comprobar que `posture-intent` infiere la marcha **en la generación inicial** (no sólo en la reparación) | alto | S | créditos | críticos motion = 0 en el tema de carrera | 0.2 |
| 1.2 Encuadre con pies y suelo | G5: pies recortados | `camera-director.cjs`: si hay `locomotion` o una `posture` de piernas, el bbox incluye los pies y y=0 (usar `rigPointWorld`) | medio | S | planos más abiertos | composition y críticos de recorte | 1.1 |
| 1.3 Reparador anti-estático | G2: dinamismo 50 | Paso determinista en `local-visual-repair.cjs` o `retention-direction.cjs`: si un personaje lleva >2 s sin track, se le inserta un gesto, un `bodyTouch` o un cambio de postura coherente con el verbo de la narración (vocabulario de `posture-intent`) | alto | M | gestos incoherentes | segundos estáticos sin IA y dynamism | 0.4 |
| 1.4 Primer frame en acción | A3 y G2 | El reparador de la escena 1 hace que en el frame 0 haya movimiento, `hookText` y el sujeto grande. Ya está planificado por el agente 2 | alto en retención | S | ninguno | skipRate; PIXEL_DARK_START = 0 | — |
| 1.5 Guion: gancho en 2.ª persona y CTA de compartir concreto | A1, A2, G4 | Ya está en `ScriptPrompt.ts`. Falta verificarlo y añadir una autocomprobación determinista en `ScriptGenerator` (rechazar «¿Sabías», exigir «tú/tu» en las primeras 8 palabras y un destinatario concreto en el CTA), con reintento | alto | S | guiones que se parezcan | % de guiones que cumplen; compartidos/1.000 | 0.5 |
| 1.6 Ritmo de la voz | A3 | Medir las palabras/s reales en los timestamps; objetivo 3,4–3,6 (la referencia está en ~3,5). Sin silencios >0,4 s salvo antes de la pregunta clave | medio | S | inteligibilidad | palabras/s y averageSeconds | — |

### Fase 2: capacidades

| Ítem | Problema | Cambio general | Impacto | Esf. | Riesgo | Métrica | Dep. |
|---|---|---|---|---|---|---|---|
| 2.1 Cámara follow y travel | La carrera real se queda «en el sitio» | `ConfiguredCamera` en modo follow sobre la raíz del personaje, más fondo con parallax procedural | medio | M | mareo, recortes | dynamism en los temas de movimiento | 1.2 |
| 2.2 Acciones que faltan: tumbarse, sujetar un objeto, caminar a un destino | G1 en temas nuevos | Ampliar `BodyPosture` (lie), IK de mano a objeto con un ancla, `locomotion.target`; esquema, registro y catálogo | alto | L | regresiones de pose | críticos motion en el benchmark | 0.2 |
| 2.3 Indicador de datos vivos | G2 y semantic | Entidad meter/contador ligada a keyframes y sincronizada con las cifras de la narración | medio | M | saturar el plano | narrative visual | — |
| 2.4 Entorno por tema sembrado | A5 y aesthetics | Paleta y entorno elegidos por hash del tema entre N presets procedurales; continuidad entre escenas con `unifyEnvironments` | medio | M | incoherencia | aesthetics; repetición percibida | — |
| 2.5 Anatomía vinculada al rig | anatomy (fcc54231) | Nervios y músculos con origen e inserción en los puntos del rig, más vista seccionada | medio | L | coste de render | críticos anatomy | — |
| 2.6 Variación de formato | A4 y A5 | 3 plantillas narrativas generales (paradoja→mecanismo, situación→porqué, mito→prueba) elegidas por el tipo de gancho | medio | M | — | vistas por plantilla | 0.5 |

### Fase 3: aprendizaje y escala

| Ítem | Problema | Cambio general | Impacto | Esf. | Riesgo | Métrica | Dep. |
|---|---|---|---|---|---|---|---|
| 3.1 `topic-potential` calibrado | Se eligen temas de poco interés | Ajustar los pesos con las vistas reales (regresión simple con n≥30) y usar la puntuación para ordenar las ideas | alto | M | sobreajuste | correlación entre la puntuación y las vistas a 7 días | 0.5 |
| 3.2 Bucle de aprendizaje de defectos a capacidades | Los defectos se repiten | `autonomy-learning` agrega los críticos por clase y verbo; si un verbo falla en ≥2 temas, abre automáticamente una `constructionRequest` general | alto | M | ruido | críticos repetidos por verbo | 0.2 |
| 3.3 Estrategia por plataforma | YouTube a 0 | Título y portada propios para YouTube, retraso de 24 h y medición de la fuente de tráfico (shortsFeedViews) | medio | S | — | vistas YT a 48 h | — |
| 3.4 Ensayo A/B de ganchos | A2 | Dos variantes del gancho para el mismo tema, publicadas con al menos una semana de separación (no en paralelo) | medio | S | confusión | skipRate | 0.5 |

## 4. Experimentos con presupuesto

Requieren autorización explícita del usuario. Las estimaciones son orientativas.

| Exp. | Qué | Presupuesto | Criterio de éxito |
|---|---|---|---|
| E1 Varianza | 3 reevaluaciones × 3 producciones (editorial y visual) | ~18 llamadas Gemini, 0 caracteres de voz | σ medida; si σ>2, aplicar 0.3 y repetir (+18 llamadas) hasta σ≤1,5 |
| E2 Locomoción real | 1 producción completa del tema de carrera desde la app | ~25–40 llamadas, ~600 caracteres de voz | 0 críticos motion y visual ≥85 |
| E3 Benchmark de 5 temas | 5 producciones con el motor tras la Fase 1 | ~150–200 llamadas, ~3.000 caracteres | ≥4/5 pasan 85/85/0; mediana visual ≥87 |
| E4 Gancho | 4 vídeos con gancho en 2.ª persona y CTA concreto frente a la mediana histórica | incluido en E3 | Instagram: mediana ≥2.000 vistas, ≥5 compartidos/1.000 y skipRate ≤35 % |
| E5 YouTube | 4 vídeos con el retraso de 24 h y título propio | 0 IA adicional | YouTube: mediana ≥300 vistas a 48 h |

El objetivo de 10.000 vistas por vídeo depende de los compartidos: hay que pasar de ~1/1.000 a ≥5/1.000 y bajar el skipRate por debajo del 30 %. Con los datos actuales no es alcanzable sin A1 y A3.

## 5. Qué NO hacer

- Bajar los umbrales (85), cambiar los pesos de las rúbricas, `gate()`, `visualCandidate()` o la normalización de los evaluadores, ni filtrar críticos.
- Cambiar el modelo evaluador entre el antes y el después, o comparar evaluaciones con distinta huella o cobertura.
- `if (topic === …)`, IDs de producción o fixtures en el código de producción. Afinar el benchmark de 5 temas a mano para que pase.
- Assets externos (modelos, texturas, voces o música descargadas) ni contenido copiado de las referencias.
- Borrar `out/`, `quality-history/`, `backups/`, el aprendizaje o los ledgers. Tocar los renders en curso (lumbar, long-correr).
- Fijar la temperatura de los roles **generadores** a 0: la variedad creativa se reduciría y A5 empeoraría. Sólo los evaluadores.
- Sacar conclusiones de audiencia con n<10 por grupo, o publicar automáticamente.

## Fase futura (a largo plazo, petición del usuario 2026-11-28): transformar imágenes u objetos en composiciones 2D/3D

Objetivo: a partir de una imagen de referencia o de la descripción de un objeto, descomponerlo en una composición procedural propia (2D: formas, capas, trazos; 3D: primitivas/`Component3DSchema`, extrusiones de contornos, piezas articuladas) que el motor pueda animar y reutilizar.
- Encaje con las reglas: la imagen sería sólo **referencia de entrada**; lo que entra en el vídeo es la reconstrucción procedural (nunca la imagen ni un modelo descargado). Revisar con el usuario el caso de imágenes de terceros (derechos) antes de implementarlo.
- Piezas previsibles: vectorización de contornos → `extrusion`/`tube`; segmentación en partes → `Component3D` (máx. 64 partes) vía servicio constructivo; profundidad estimada → relieve; evaluación con el mismo bucle constructivo (construction-service).
- No empezar hasta cerrar Fases 0–2 (puerta estable y crecimiento medido).
