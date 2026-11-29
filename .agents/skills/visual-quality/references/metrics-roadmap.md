# Métricas a incorporar al motor

Las ordeno por cuánto anticipan los defectos que hoy sólo ve el revisor IA. Las geométricas (G) no necesitan render: se calculan sobre `video.json` + bounds, como `spatial.cjs`. Las de imagen (I) necesitan la captura.

| # | Métrica | Tipo | Cálculo | Defecto que anticipa |
|---|---|---|---|---|
| 1 | Ocupación del protagonista | G | bounds en movimiento del sujeto proyectados con la cámara de la escena; fracción de la altura útil | “demasiado pequeño o alejado”, recortes |
| 2 | Oclusión de la cara | G | intersección de la proyección de la cabeza del personaje (box superior) con los bounds de otras entidades más cercanas a la cámara | “órgano tapa la cara” |
| 3 | Dentro de cuadro durante toda la acción | G | muestreo a 15 Hz de los bounds proyectados frente al frustum, con margen del 4 % | extremidades cortadas |
| 4 | Zona segura | G | los bounds proyectados de etiquetas y texto frente al 16 % inferior y el 12 % derecho | texto cortado o tapado por la UI |
| 5 | Energía de movimiento | G | Σ desplazamiento proyectado de los vértices de los bounds por segundo, por escena | escena estática (antes de capturar) |
| 6 | Movimiento entre frames | I | `motion` de `pixel-metrics.mjs` | estático (confirmación tras capturar) |
| 7 | Silueta del sujeto | I | render auxiliar con un material plano por entidad (máscara de IDs), sin coste IA | ocupación real, oclusión real, legibilidad |
| 8 | Contraste local sujeto/fondo | I | con la máscara de IDs: diferencia de luminancia media sujeto frente a anillo de fondo | sujeto que se funde con el fondo |
| 9 | Continuidad de color | I | distancia del histograma de color (Lab) entre el último frame de una escena y el primero de la siguiente, normalizada por si cambia el entorno | “cambios de fondo bruscos” |
| 10 | Coherencia acción–narración | G+texto | para cada keyword con su entidad mapeada: ¿hay un track o una animación activa en `[t−0,3, t+0,5]`? | “no se muestra lo que dice la voz” |

## Implementación recomendada

- Las métricas G se añaden a `spatial.cjs` o a un módulo hermano (`visual-preflight.cjs`) con sus propios tests. Emiten issues con códigos nuevos (`SPATIAL_FACE_OCCLUSION`, `MOTION_LOW`…) que el router ya enruta por prefijo o texto.
- La máscara de IDs (7–8) es un pase de render alternativo de `visual-check.mjs` con un flag, y materiales `MeshBasicMaterial` de color único por entidad. Mantiene el determinismo.
- **Decisión explícita** antes de que una métrica nueva cuente como defecto crítico en la puerta: es endurecer la validación, nunca relajarla. Calíbrala con el benchmark y documenta el umbral.
