# Aprendizaje con métricas reales

## Módulo (`desktop/learning.cjs`)

- `features(video, narration)`: `duration`, `hook` (`question` si empieza por ¿; `negation` si la primera frase tiene no/mito/falso; `number` si tiene dígitos; si no, `other`), `pace` (escenas/s), `anatomy`, `durationBand` (`<=25s`, `26-40s`, `>40s`).
- `diagnose(row)` excluye las muestras sin composición local, sin tiempo medio, con < 100 vistas o consultadas < 3 h después de publicar. Peso por antigüedad de la consulta: ≥ 24 h → 1; ≥ 6 h → 0,75; ≥ 3 h → 0,5.
- `learn(rows)`: por plataforma y cuenta; `retention = averageSeconds / duration`; patrones por campo con ≥ 3 muestras en el grupo y ≥ 3 fuera; `lift` = media del grupo − media del resto; `shrunkLift = lift · w/(w+5)` (encoge los grupos pequeños).
- Fuentes: `live-analytics.cjs`, `analytics.cjs`, `analytics-youtube.ts`, `tools/social/{instagram,tiktok}`. Base de datos `.secrets/desktop/studio.sqlite` (sólo lectura).

## Reglas de interpretación

1. Separa por plataforma y cuenta; nunca agregues TikTok con YouTube.
2. Informa siempre de n, de las exclusiones con su motivo y de la frescura (`latestMetricAt`).
3. Con n < 3 por grupo: “sin evidencia suficiente”, y vuelve a principios generales etiquetados como tales.
4. Correlación ≠ causa: un hook `question` con más retención puede deberse al tema. Busca el patrón en ≥ 2 temas distintos.
5. La nota editorial es una estimación IA; la retención es la medida real. Si divergen de forma sistemática, es una señal para recalibrar la rúbrica con una decisión explícita, nunca para ajustarla en silencio.
6. “Enviado” no es “publicado” (TikTok: `PUBLISH_COMPLETE`).

## Mejoras posibles del aprendizaje (a incorporar)

- **Curva de retención por segundo** (YouTube Analytics `audienceWatchRatio` si está disponible): localiza el segundo exacto de abandono y crúzalo con la escena y el beat en ese instante. Es lo más accionable que existe.
- **Features visuales**: motion medio, número de cortes, presencia del presentador en el hook, tipo de patrón de escena (`visual-storytelling`), métricas de `pixel-metrics.mjs`.
- **Modelo jerárquico simple** (efecto plataforma + efecto tema + efecto feature) en lugar de comparaciones por pares cuando n crezca (> 30 vídeos por plataforma).
- **Experimentos controlados**: dos variantes del hook del mismo vídeo en momentos comparables. Requiere decisión humana y no se automatiza la publicación.
