# Métricas objetivas

Todas sobre gris 96×160 (el mismo muestreo que `frame-evidence.cjs`), en una escala de 0 a 255. Los umbrales son **orientativos para el diagnóstico**; antes de convertir uno en defecto bloqueante del motor, hay que calibrarlo con el benchmark (`regression-testing`) y decidirlo explícitamente.

| Métrica | Definición | Señal | Umbral orientativo | Limitaciones |
|---|---|---|---|---|
| mean | luminancia media del 84 % superior | exposición | < 25 muy oscuro; > 220 lavado | los entornos `dark` y `microscopic` son oscuros a propósito |
| p10 / p90 | percentiles 10 y 90 | rango tonal | p90 − p10 < 40 ⇒ plano “plano” | |
| contrast | desviación típica | separación sujeto/fondo | < 18 ⇒ bajo contraste | no sabe dónde está el sujeto |
| edges | fracción de píxeles con gradiente > 24 | detalle y desorden | < 0,02 vacío; > 0,25 ruido visual | las partículas finas inflan el valor |
| bottomEdges | `edges` en el 16 % inferior | contenido que competirá con los subtítulos | > 0,12 con subtítulos activos ⇒ riesgo de legibilidad | captura sin subtítulos (depende de la composición) |
| motion (escena) | media de `|f_k − f_{k−1}|` entre frames consecutivos de la escena | dinamismo | < 2,0 ⇒ escena casi estática | frames al 25 %: un movimiento cíclico puede coincidir y dar 0 |
| darkStart | `mean(f_1) / mediana(mean(f_2..5))` | inicio oscuro (igual que PIXEL_DARK_START) | < 0,55 | — |

## Por qué estas métricas

Corresponden a los defectos más frecuentes en las revisiones reales: “personaje casi estático” (motion), “primer fotograma oscuro” (darkStart), “texto inferior pequeño o cortado” (bottomEdges), “composición abstracta” o “ruido visual” (edges), “poca variación entre fotogramas” (motion).

## Uso correcto

- Comparar **la misma escena** antes y después de una corrección, no escenas distintas entre sí.
- Valores agregados del vídeo: mediana y peor escena.
- Una métrica objetiva nunca reemplaza la nota IA en la puerta. Sirve para diagnosticar, para elegir candidatos baratos y para detectar regresiones.
