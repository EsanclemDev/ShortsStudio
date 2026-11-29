# Benchmark de anatomía

Caso reproducible de `ConfigurableVideo` con un presentador `cartoon3d`
adulto en un gimnasio. Dura 30 s a 1080 × 1920 y 30 fps. Las cinco escenas
muestran la introducción de pie, una sentadilla con cuádriceps y glúteos
en rayos X, un estiramiento de isquiotibiales con vista del esqueleto,
un cambio de musculatura y el cierre de pie.

## Ejecución

Desde la raíz del repositorio, con Node.js y las dependencias instaladas.
El build requiere FFmpeg en el PATH. Para medir se requiere Chromium
de Remotion en caché y para auditar el MP4 se requiere también FFprobe.

```sh
node tools/benchmarks/anatomy/build.mjs
node tools/benchmarks/anatomy/run.mjs
node --test desktop/benchmark-anatomy.test.cjs
```

El build escribe `video.json`, `props.json` y un tono WAV de 30 s. Copia
el tono a `public/audio/bench/anatomy/` para servirlo desde Remotion.
El test compila los JSON en un directorio temporal y valida el esquema,
la línea de tiempo y los valores animados. Puede ejecutarse por separado
sin generar audio ni abrir Chromium.

## Resultados

El runner usa recursos locales y el servidor de loopback de Remotion.
Guarda cinco capturas por escena y `metrics.json` en
`out/bench/anatomy-<timestamp>-<sufijo>/`. El informe incluye luminancia
media, movimiento entre muestras, inicio oscuro, avisos y defectos de
píxeles, con el mismo cálculo que el benchmark de freidora.

Para generar y auditar también el MP4 local:

```sh
node tools/benchmarks/anatomy/run.mjs --render
```
