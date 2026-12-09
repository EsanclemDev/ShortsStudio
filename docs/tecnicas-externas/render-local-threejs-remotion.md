# Render local: personajes 2D en un mundo 3D (three.js + Remotion)

Guía para generar escenas nuevas **en el PC de Enrique**, sin IA de vídeo, a partir del material base de Kling (encuadre, paleta, poses).
Está adaptada de *claude-animated-shorts* (MIT), que la probó en un corto de 67 s, y de *ClaudeAnimationBase* y *mg-styles-15* (MIT).
Las reglas del motor siguen mandando: render determinista con `useCurrentFrame()`, nada de `useFrame()`, `Math.random()` ni `Date.now()`, y en el motor ningún asset externo.

## 1. Arquitectura del plano

| Pieza | Qué hace | En ShortsStudio |
|---|---|---|
| Mundo 3D | Decorado con primitivas, sombreado a dos tonos y niebla del color del horizonte | `src/engine/environments`, `Component3DSchema`, `lighting` |
| Personajes | **Tarjetas 2D** (billboards) mirando a cámara, iluminadas por la luz de la escena y sin emisivo | `Character3D` (2D/billboard). Para Los Obsoletos, los PNG de bocas y poses de `anim/codex/` |
| Post | Orden fijo: tinta → desenfoque de lente → bloom → tone map neutro → grade | Composer de three.js dentro de `ThreeCanvas` |
| Tiempo | Todo se calcula a partir de `words.json` (tiempos por palabra) | `alignment.json` de ElevenLabs que ya hay por línea |

Cada reacción visual cae **0–3 frames antes** de su palabra.

## 2. Valores de *look* que funcionaron

- **Tinta del mundo**: casi negra (`#0b0a0c`), unos 3 px a 1080 de ancho, casi constante con la distancia. Sólo siluetas, saltos de profundidad y pliegues (normal > ~35°). Las tarjetas de personaje **no** reciben la tinta del mundo (van en otra capa) y llevan su propia línea.
- **Color**: luma mediana de día ~0,57, sin negros aplastados (p5 ~0,23 fuera de la tinta). Cielo que se aclara ~1,28× hacia el horizonte. En atardecer, las sombras van a violeta-azul, nunca a marrón.
- **Profundidad**: DOF en ~1/3 del tiempo (primeros planos, planos medios e insertos), con el foco en los ojos. Los generales van nítidos. El bloom sólo actúa sobre emisivos HDR (umbral 1,0).
- **Escala**: todos los parámetros en píxeles se escalan por `altoSalida / 1920`.
- **Grano**: apagado (cuadruplica el tamaño del archivo y no aporta).

## 3. Cámara

- Corte duro en los saltos grandes. Lo demás son deslizamientos *smootherstep* de 18–40 frames, con un pico de ≤ 25 px/frame a 720p → `glide()`.
- **Ningún plano quieto ≥ 4 frames**: todo plano fijo empuja 0,15–0,35 %/frame, y 0,6 %/frame en la palabra fuerte → `holdCreep()`.
- Sacudida en los impactos que decae en 7 frames → `impactKick()`. Alabeos de 4–5°.
- Un objeto en primer plano en ~1/3 de los planos (profundidad gratis).

Las funciones están en `src/engine/animations/acting.ts`.

## 4. Actuación

Ver `.agents/skills/procedural-animation/references/acting-and-timing.md`. Resumen: una lectura cada vez, las caras nunca cambian de golpe (`actingAt`), nada quieto, nada de *twinning*, y una transición en cada costura.

## 5. Fondos animados con Paper Shaders (opcional)

[`@paper-design/shaders-react`](https://github.com/paper-design/shaders) (Apache-2.0) da fondos GLSL procedurales: `MeshGradient`, `GrainGradient`, `GodRays`, `Water`, `Voronoi`, `Warp`, `SimplexNoise`… Para que sea determinista en Remotion:

```tsx
const frame = useCurrentFrame(); const {fps} = useVideoConfig();
<MeshGradient speed={0} frame={(frame / fps) * 1000} colors={[...]} style={{width: 1080, height: 1920}} />
```

- `frame` son **milisegundos** desde el inicio. Con `speed={0}` no corre su propio reloj.
- El paquete está en 0.0.x y avisa de cambios incompatibles: fijar la versión exacta.
- Comprobar en `visual-check` que el primer frame no sale negro: el canvas se inicializa de forma asíncrona y puede requerir `delayRender`.
- Si se añade, conservar su `NOTICE`.

## 6. Comprobaciones antes del render final

1. **Stills**: hoja de contactos con el primer, el medio y el último frame de cada plano. Tira de frames en los momentos rápidos (giros, impactos, transiciones). Recortes a resolución completa de caras, manos y contactos. → `node tools/ai/visual-check.mjs`.
2. **QA de frames** del MP4: frames negros o blancos, **congelados** (diferencia ~0 en ≥ 4 frames sin intención) y **pops** (un frame que salta y vuelve), además de sonoridad (−14 LUFS, pico ≤ −1 dBTP).
3. **Jurado independiente** (de *mg-styles-15*): otra sesión que **no** hizo la pieza la puntúa de 1 a 10 por dimensión (fidelidad de estilo, idea y gancho en 0,5 s, oficio del movimiento, composición, acabado, sonido y técnica). Devuelve 5–10 arreglos ordenados por impacto, cada uno con tiempo, qué falla, por qué y cómo (curva, frames, px, colores). Se aplica una ronda y se vuelve a renderizar. Guardar antes la versión N.
4. Render: `npx remotion render src/index.ts <Comp> out/<n>/video.mp4 --codec h264 --crf 16`. Remotion escribe una pista de audio muda, así que al mezclar con la voz se usa `-map 0:v:0 -map 1:a:0`.

## 7. Sonido

Primero se fija el tiempo de la imagen y después se hace el sonido. Cualquier cambio de tiempo posterior obliga a rehacer la mezcla. Mezcla de referencia: música +3 dB y SFX −6 dB respecto a la voz.
