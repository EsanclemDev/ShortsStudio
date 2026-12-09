---
name: procedural-animation
description: Animación procedural y por keyframes en ShortsStudio: tracks de entidad (KeyframeEngine, easing), animaciones de componente (AnimationSchema por parte), ciclos, principios de animación aplicados a divulgación, compilación de beats en tracks y técnicas procedurales nuevas (springs, ruido sembrado, curvas, máquinas de estados). Úsala para que una escena deje de ser estática, para animar un componente generado o para diseñar un sistema de movimiento nuevo.
---

# Animación procedural

## Tres niveles de animación en el motor

| Nivel | Contrato | Tiempo | Interpolación |
|---|---|---|---|
| **Entity tracks** | `entity.tracks[{property, keyframes[{time,value,easing}]}]` (`AnimationSchema.ts`) | relativo a la escena | `KeyframeEngine.sampleTrack`: número, Vec3, color hex; `step` mantiene el valor anterior |
| **Component animation** | `ComponentAnimation.ts`: tracks por `partId` × `position / rotation / scale`, 2–64 keys, deben cubrir `0..duration`, `loop` con extremos iguales | local del componente | linear, easeIn, easeOut, easeInOut, step |
| **Código** | acciones de personaje, `anatomy.animation`, `micro.animation`, partículas, `workout` | `useCurrentFrame()` | funciones del motor |

Easings del motor: `easeIn = p²`, `easeOut = 1−(1−p)²`, `easeInOut = smoothstep p²(3−2p)`. El easing va en el keyframe **de destino**.

## Reglas

1. Toda prop animada existe en `props` con su valor inicial.
2. ≥ 1 cambio visible significativo cada 2–4 s; nada completamente quieto > 3 s (`maxStaticSeconds=3`).
3. El movimiento responde a la narración (ver `visual-storytelling`): anticipación antes del concepto y asentamiento después.
4. Dentro de una escena, preferir tracks a cortes: la continuidad se lee mejor.
5. Amplitudes en unidades del mundo: el personaje mide ≈ 1,25 u; un desplazamiento < 0,05 u no se percibe en vertical.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Patrones de keyframes (anticipación, overshoot, settle, secundaria, ciclos, stagger) con JSON | `references/keyframe-patterns.md` |
| Animar componentes generados por partes, pivotes y loops | `references/component-animation.md` |
| Técnicas procedurales a incorporar (spring, ruido, curvas, state machines, motion layers) | `references/procedural-techniques.md` |

Relacionadas: articulaciones → `inverse-kinematics`; acciones humanas → `biomechanics`; sincronía con la voz → `visual-storytelling`; `spring()` e `interpolate()` de Remotion → skill `remotion-markup` o Context7.

## Suplemento (2026-11-28)

| Necesidad | Archivo |
|---|---|
| Dirección de movimiento: tokens de tiempo en frames, jerarquía, asentamiento, cámara vs sujeto | `references/motion-direction-supplement.md` |
| Actuación de personajes (cambios de emoción con anticipación/toma, *boil*, deriva de cámara, *timing* por lecturas) | `references/acting-and-timing.md` |
