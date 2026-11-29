# Técnicas procedurales a incorporar

Todas son **funciones puras de t**, así que cumplen el determinismo. Se proponen como extensiones del contrato de tracks o como props de los componentes.

## 1. Easings con física (spring)

`spring({frame, fps, config:{mass, damping, stiffness}, durationInFrames})` de Remotion ya es determinista. Propuesta: `easing:'spring'` en `TrackSchema` con un `springConfig` opcional; `KeyframeEngine` lo evalúa con la misma fórmula analítica (oscilador amortiguado: `x(t) = 1 − e^{−ζω t}(cos ω_d t + ζω/ω_d · sin ω_d t)`).
Uso: entradas, impactos y rebotes sin tener que escribir overshoots a mano.

## 2. Curvas de Bézier cúbicas como easing

`easing:{bezier:[x1,y1,x2,y2]}` (como CSS). `Easing.bezier` de Remotion ya existe. Da control fino al director IA sin multiplicar keyframes.

## 3. Ruido sembrado (movimiento orgánico)

Ruido de valor 1D: `n(t) = lerp(h(⌊t⌋), h(⌊t⌋+1), smooth(frac t))`, con `h` un hash entero → [0,1) (`createRandom(seed + i)`). Suma 2–3 octavas.
Propuesta: `props.wobble?: {amplitude ≤ 0.1, frequency 0.2–3, seed}` en entidades. Aplica a la posición y rotación tras resolver los tracks. Quita la sensación de “maniquí” en idle, flotación y células.

## 4. Movimiento sobre trayectorias

`track.path?: {points:Vec3[], closed?}` con un parámetro `u(t)` interpolado. Posición = `CatmullRomCurve3.getPointAt(u)` y orientación opcional según la tangente. Sirve para glóbulos rojos por un vaso, impulsos por un nervio, cámaras en raíl y comida por el tubo digestivo.

## 5. Capas de movimiento (motion layers)

Pose final = base (acción) + aditiva (respiración, wobble) + override (gesto puntual con peso 0 → 1 → 0). Es la técnica estándar para combinar `talk` + `point` + respiración sin una acción por combinación.
Propuesta en `CartoonCharacter3D`: `gestures:[{action, start, end, weight?}]` mezclados con `smoothstep` en los bordes.

## 6. Máquina de estados por beats

Un beat define `estado → transición(duración, easing) → estado`. El `VisualBeatCompiler` ya compila operaciones a tracks; la extensión natural es **estados con nombre** por entidad (`relaxed`, `contracted`, `inflamed`) definidos en el catálogo del componente, de modo que el director sólo dice “a los 2,3 s → contracted”.

## 7. Simulación precalculada (bake)

Para física que no es una función cerrada de t (cuerda, tela, flujo de partículas con colisiones): simular en `useMemo` con paso fijo (`dt = 1/fps`) desde t = 0 hasta la duración, guardar las posiciones por frame e indexar por `frame`. Es determinista porque la entrada es fija. Coste de memoria: N × frames × 3 floats.

## 8. Retiming automático por audio

Escalar los tiempos de los beats a la duración real de cada frase (timestamps de Whisper) en lugar de tiempos fijos (ver `visual-storytelling/references/narration-sync.md`).
