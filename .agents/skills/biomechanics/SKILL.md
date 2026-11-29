---
name: biomechanics
description: Biomecánica humana aplicada a la animación de ShortsStudio. Rangos articulares, proporciones del humanoide canónico, centro de masa y base de apoyo, fases de movimientos (sentarse, levantarse, cruzar piernas, sentadilla, flexión, levantar peso, caminar, correr, alcanzar, gestos) y criterios de plausibilidad. Úsala para diseñar o validar cualquier acción corporal, ya sea nativa del personaje o constructiva.
---

# Biomecánica para animación

El objetivo no es simular músculos, sino que **ningún espectador perciba una pose imposible** y que la acción pedida se reconozca en ≤ 1 s.

## Cinco reglas de plausibilidad

1. **Rangos articulares**: cada articulación dentro de su rango (`references/joint-ranges.md`). Rodilla y codo sólo flexionan en un sentido.
2. **Equilibrio**: la proyección del centro de masa (≈ pelvis, a 55 % de la altura) cae dentro de la base de apoyo (pies, asiento, manos en el suelo), salvo en caídas y saltos.
3. **Longitudes constantes**: ningún segmento se estira ni se encoge entre poses.
4. **Contacto real**: los apoyos no se deslizan ni atraviesan el suelo; la mano toca la superficie del objeto, no su centro.
5. **Timing humano**: las fases tienen duraciones realistas (`references/movement-library.md`); la excéntrica es más lenta que la concéntrica y hay anticipación antes de un esfuerzo.

## Humanoide canónico

Proporciones, IDs y relación con los dos personajes del motor en `references/humanoid-rig.md`. En resumen:
- `CartoonCharacter3D` (`visualStyle:'cartoon3d'`): personaje articulado en runtime, con acciones del enum y `handTarget`.
- Recetas constructivas: humanoide de puntos y segmentos para posturas que el personaje aún no tiene. `construction-integrity.cjs` exige cabeza, tronco, pelvis, dos brazos y dos piernas completos.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Rangos articulares y señales de pose imposible | `references/joint-ranges.md` |
| Fases, ángulos clave y duraciones por movimiento | `references/movement-library.md` |
| Proporciones, IDs canónicos y elección personaje/receta | `references/humanoid-rig.md` |

Resolución de poses → `inverse-kinematics`. Músculos y huesos vinculados a articulaciones → `human-anatomy/references/joint-linked-anatomy.md`. Encuadre de acciones de cuerpo completo → `cinematography`.
