---
name: procedural-geometry
description: Construcción procedural de objetos 3D complejos para ShortsStudio sin assets externos. Contrato Component3DSchema (sphere, box, cylinder, capsule, torus, organic, extrusion, tube, mesh), recetas constructivas de puntos/segmentos, descomposición jerárquica, presupuesto de partes, bounds y normalización. Úsala al diseñar o depurar un componente generado, una receta del servicio constructivo, o al proponer operadores geométricos nuevos para el motor.
---

# Geometría procedural

Todo objeto se construye a partir de primitivas declarativas. Hay dos vías en el repo:

| Vía | Contrato | Cuándo |
|---|---|---|
| **Componente 3D** | `src/engine/components/ComponentSchema.ts` (`Component3DSchema`): ≤ 64 partes, jerarquía `parentId`, coordenadas ±100, transformaciones locales en radianes, material `{color #rrggbb, roughness, metalness, opacity}` | Objetos, órganos, diagramas estáticos o animados por partes |
| **Receta constructiva** | `desktop/construction-compiler.cjs`: `points` (≤ 48, ±30) o `rig` angular + `parts` de tipo `segment / joint / box` + `poses` | Cuerpos articulados y mecanismos con puntos compartidos. Compila a Component3D + Animation |

Las recetas compilan a partes **planas** (sin `parentId`); el autoencuadre (`construction-framing.cjs`) no admite jerarquía. Un `segment` es un cilindro orientado de `from` a `to`; el compilador calcula su posición y rotación.

## Proceso de diseño (siempre en este orden)

1. **Silueta primero**: ¿se reconoce el objeto en gris, a 96×160 px? Si no, ningún detalle lo salvará.
2. **Descomposición**: masa principal → sub-masas → detalles de lectura (≤ 3 niveles).
3. **Primitiva por pieza**: tabla de decisión en `references/geometry-techniques.md`.
4. **Presupuesto**: ≤ 64 partes; reserva ~20 % para detalles que comuniquen función (tapón, etiqueta, asa).
5. **Pivotes y escala**: centra en el origen; tamaño típico 2–4 unidades; `ComponentNormalizer` normaliza a 2 (centro o suelo).
6. **Validación**: `inspectComponent()` (bounds en reposo y en movimiento, avisos de escala o planaridad).

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Elegir primitiva, construir superficies orgánicas, extrusiones, tubos, mallas | `references/geometry-techniques.md` |
| Ejemplos completos y descomposición de objetos complejos | `references/complex-objects.md` |
| Operadores que el motor aún no tiene (lathe, simetría, arrays, SDF, deformadores) | `references/future-operators.md` |

## Errores frecuentes

- Elipsoides solapados para un órgano → usa una sola superficie `organic` con anillos.
- `extrusion` con polígono autointersectado o en sentido incorrecto → caras invertidas.
- `mesh` con triángulos sin orientar hacia fuera → caras negras con `side` por defecto.
- Objeto de 0,05 o de 80 unidades → la normalización lo rescata, pero el grosor de los tubos y los bevels se deforma. Diseña a escala 2–4.
- Detalles más pequeños que ~1/60 de la altura del objeto: no se ven en 1080×1920 y gastan partes.

Validar: `npx tsx tools/ai/component-geometry-smoke.ts`, `component-contract-smoke.ts`, `component-spatial-smoke.ts`; `npx tsx tools/ai/inspect-component.ts <componente.json>`.
