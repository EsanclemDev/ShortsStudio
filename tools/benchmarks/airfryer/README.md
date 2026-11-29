# Benchmark de freidora de aire

Caso reproducible de la fase A del motor. Usa `ConfigurableVideo` en estilo
`mechanism3d` con 30 s, 1080 × 1920 y 30 fps. Las seis escenas recorren el
exterior, el corte progresivo, el calentamiento, la circulación del aire,
la evaporación y el dorado, y el resultado.

## Ejecución

Ejecuta estos comandos desde la raíz del repositorio. Se requieren Node.js,
las dependencias del proyecto, Chromium de Remotion en caché y FFmpeg y
FFprobe en el PATH.

```sh
node tools/benchmarks/airfryer/build.mjs
node tools/benchmarks/airfryer/run.mjs
node --test desktop/benchmark-airfryer.test.cjs
```

Este comando genera y audita también el MP4 completo.

```sh
node tools/benchmarks/airfryer/run.mjs --render
```

El benchmark usa recursos locales y el servidor de loopback de Remotion.
La ejecución requiere Chromium en caché y la CLI usa npm en modo offline.

`build.mjs` ensambla `bench-airfryer` mediante los roles del motor y lo
registra en `tools/benchmarks/airfryer/components/`. Genera `video.json`
con la referencia al componente y `props.json` con el componente
hidratado. FFmpeg sintetiza un tono suave en `fixture-audio.wav`. El build
lo copia a `public/audio/out/bench/airfryer/` para que `staticFile()` pueda
servir la pista de voz. Los archivos generados se excluyen de Git.

## Resultados

Cada ejecución guarda `metrics.json` y `vc/` en
`out/bench/airfryer-<timestamp>-<sufijo>/`. En `vc/` quedan las capturas,
`report.html`, la hoja de contacto y el informe completo de píxeles.
El test de escritorio compila en un directorio temporal y verifica los props
contra el esquema y el registro local sin abrir Chromium.

Se capturan cinco fotogramas por escena, desde el primero hasta el último.
El informe resume la luminancia media (0–255), `darkStart` (luminancia del
primer fotograma dividida por la mediana de los siguientes), `motion`
(diferencia absoluta media de luminancia entre muestras consecutivas),
avisos heurísticos y defectos objetivos de píxeles. `totalBlackFrames`
cuenta capturas marcadas como `PIXEL_BLACK` entre las 30 muestreadas.
Las métricas sirven de línea base para comparar ejecuciones con el mismo
muestreo.

`--render` ejecuta la CLI de Remotion con concurrencia 2. Añade a
`metrics.json` la duración, resolución, cadencia y presencia de audio de
FFprobe, junto con los intervalos negros detectados por FFmpeg en el MP4
completo. El comando falla si el MP4 empieza en negro o si incumple el
formato esperado.
