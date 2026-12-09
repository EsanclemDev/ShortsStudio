# Actuación y timing de personajes

Adaptado de *ClaudeAnimationBase* (John Heibel, MIT) y *claude-animated-shorts* (mromidev, MIT). Ver `docs/tecnicas-externas/`.
Módulo: `src/engine/animations/acting.ts`, que son funciones puras de `t` o del frame. Smoke: `tools/ai/acting-smoke.ts`.

## Reglas de timing (las que más fallan en animación generada)

1. **Escribe las lecturas.** Para cada plano, enumera lo que el espectador tiene que entender, en orden. Cada lectura necesita tiempo para encontrarla, entenderla y asentarla.
2. **Una lectura cada vez.** La causa y la reacción van en secuencia, nunca a la vez: si ocurren dos cosas juntas, sólo se ve una.
3. **Acción rápida, significado lento.** El gesto puede ser rápido si tiene anticipación, pero lo que significa necesita una pausa. Velocidad constante = película plana.
4. **Lleva el ojo.** Antes de una lectura importante, algo mira hacia allí, se mueve o se ilumina primero.
5. **Las lecturas fijan la duración.** El último plano también necesita que su lectura final aterrice antes de acabar.

## Reglas de vida

- **Nada quieto.** Cada emoción tiene su idle, la cámara deriva (`holdCreep`) y la línea hierve (`boil`). Un frame congelado se lee como un fallo.
- **Las caras actúan, no saltan.** Cambia de emoción con `actingAt(t, keys)`, nunca cambiando boca u ojos entre dos frames.
- **Un evento por plano**, y lo que se plantea se paga en pantalla.
- **Transición en cada costura**: barrido, iris, *whip pan*, *match cut*, corte en acción o cámara que continúa. Un corte seco sólo vale si es en acción o deliberado.
- **Sin texto que repita la historia**: un cartel que dice lo que pasa es el fallo clásico. Muéstralo.

## Principios aplicados al código

| Principio | Cómo |
|---|---|
| Anticipación | `actingAt`: entrecierra y aplasta (`squint`, `takeScale < 1`) antes del cambio |
| Toma y sobreimpulso | `takeScale > 1` tras el cambio, que se asienta con rebote amortiguado. Tamaño con `key.take` |
| Slow in / slow out | `smoothstep`, `smootherstep`, `backOut`. Nunca un `lerp` lineal en el tiempo |
| Solapamiento / follow-through | `overlap(t, orden)`: los ojos primero (0), la cabeza (1), el cuerpo (2) y los accesorios al final (3) |
| Anti-*twinning* | `phaseOf('brazo-izq')`: fase estable distinta por extremidad o personaje. Un brazo hace la acción y el otro algo menor |
| Exageración | Poses y tomas más grandes de lo natural. En un short, lo sutil no se lee |
| Pensamiento visible | Nota → piensa → actúa, con los ojos moviéndose primero |

## En el director (sin código)

```json
{"type":"character","props":{"visualStyle":"cartoon3d","expression":"neutral",
  "expressionKeys":[{"at":1.0,"expression":"surprised","take":1.4},{"at":2.2,"expression":"happy"}]}}
```

Alinea cada `at` con la palabra clave de la narración (0–3 frames antes). Es mejor que cortar de escena para cambiar de cara.

## API

```ts
import {actingAt, boil, seedOf, holdCreep, glide, impactKick, overlap, phaseOf} from '../animations/acting';
const t = frame / fps;
const s = actingAt(t, [{at: 0, emotion: 'neutral'}, {at: 1.9, emotion: 'surprised', take: 1.4}, {at: 2.5, emotion: 'happy'}]);
// s.emotion → cara; s.squint → párpados; s.takeScale → escala Y (y 1/√ en X para conservar volumen); s.mix → color o postura
const dx = boil(t, seedOf('nova-contorno'), 1.5);   // px. Cambia 12 veces/s; una semilla por elemento
const zoom = holdCreep(frame - shotStart, .0025, [{frame: punchFrame}]);
const pan = glide(frame, moveStart, 24);            // 0→1
const roll = impactKick(frame, hitFrame, 4.5);       // grados, decae en 7 frames
```

Squash/stretch conservando volumen: `scaleY = takeScale`, `scaleX = 1 / Math.sqrt(takeScale)`.

## Errores típicos que delatan animación generada

Cartel o subtítulo que cuenta la escena · personaje quieto sonriendo · todo a la misma velocidad · momentos que acaban antes de entenderse · personaje diminuto en un plano vacío durante todo el vídeo · caras que saltan · movimiento mecánico o en espejo · poses tímidas · línea que tiembla en lo que está quieto (semilla compartida) · cortes secos por todas partes · accesorios flotando cerca de la mano sin tocarla · cada plano en un mundo distinto.
