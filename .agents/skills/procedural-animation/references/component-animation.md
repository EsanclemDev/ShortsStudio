# Animación de componentes generados

Contrato: `src/engine/components/ComponentAnimation.ts`. Generación con la IA en `AnimationBuilder.ts` (3 intentos con feedback del error y `maxTokens` 8k → 16k → 32k).

## Reglas del contrato

- `componentId` y `componentVersion` deben coincidir con el componente.
- Un track por par `(partId, property)`; `property ∈ position | rotation | scale`; valores **absolutos** locales (no deltas), rotación en radianes.
- Primer keyframe en `t=0` y último en `t=duration` (“Track must span duration”).
- `loop:true` ⇒ valores inicial y final idénticos.
- `duration` entre 0,1 y 60 s; 1–128 tracks; 2–64 keys por track.

## Pivotes

La rotación de una parte gira alrededor de **su origen local**. Para que una tapa gire sobre su bisagra:
1. Crea una parte vacía pequeña `hinge` (sphere de radio 0,001, opacity 0) en la bisagra.
2. La tapa con `parentId:'hinge'` y posición relativa al centro de la tapa.
3. Anima `hinge.rotation`.

Las recetas constructivas evitan esto: los segmentos se reorientan entre puntos y el compilador genera los tracks de posición y rotación de cada pieza a partir de las poses.

## Bounds en movimiento

`SpatialBounds.animationBounds` muestrea la animación; la normalización usa estos bounds, que siempre son ≥ que los de reposo. Una animación de gran amplitud encoge el objeto en pantalla: limita la amplitud a lo que comunica.

## Squash & stretch con conservación de volumen

`scale = [1/√s, s, 1/√s]` para estirar en Y con factor `s`. Comunica contracción y presión (músculo, estómago, gota).

## Patrón: contracción muscular por partes

Fascículos como partes independientes; cada uno con `scale.x` 1 → 0,82 y `scale.y/z` 1 → 1,1, desfasados 0,03 s entre sí (reclutamiento progresivo). Duración del ciclo 1 s, `loop:true`.

## Validación

`npx tsx tools/ai/component-animation-smoke.ts`; `inspectComponent(component, animation)` para ver los bounds en movimiento.
