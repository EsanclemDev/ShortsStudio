---
name: inverse-kinematics
description: Cinemática inversa y animación por restricciones en ShortsStudio. IK analítico de dos huesos (ArticulatedPose.solveArm, construction-constraints ik2), vector polar, restricciones fixed/plane/align/ik2 con intervalos temporales, tolerancia máxima 0.03, pose solver de raíces móviles y anchor binder. Úsala para colocar manos o pies en un objetivo, mantener apoyos, coordinar mano-objeto, depurar "objetivo IK inalcanzable" o diseñar solvers nuevos (FABRIK, CCD, look-at, foot locking).
---

# Cinemática inversa y restricciones

## Dos implementaciones en el repo

| Dónde | Uso | Notas |
|---|---|---|
| `src/engine/characters/ArticulatedPose.ts → solveArm(shoulder, target, pole, upper=.46, lower=.43)` | Brazos del `CartoonCharacter3D` en runtime | **Sujeta** la distancia a `[|u−l|+0.001, u+l−0.001]` y devuelve `clamped` |
| `desktop/construction-constraints.cjs → solveTwoBone(start, target, l1, l2, pole)` | Recetas constructivas, antes de compilar | **Falla** si el objetivo es inalcanzable (“objetivo IK inalcanzable, distancia … rango …”) |

Diferencia deliberada: en runtime se prefiere una pose plausible, y en construcción una receta incorrecta debe rechazarse.

## Algoritmo de dos huesos (ley de cosenos)

```
d    = clamp(|T − S|, |l1 − l2|, l1 + l2)
u    = (T − S)/|T − S|
x    = (l1² − l2² + d²) / (2d)            // distancia del hombro al pie de la altura
h    = √max(0, l1² − x²)                  // altura del codo sobre el eje
v    = normalize(P − u·(P·u))             // componente del polo perpendicular al eje
J    = S + u·x + v·h                      // codo / rodilla
E    = S + u·d                            // mano / pie
```
Si el polo es paralelo al eje (`|v| ≈ 0`), se usa un eje alternativo: el de menor componente en `u`.
Polos: el codo apunta atrás y abajo (`[0,−0.3,−1]`); la rodilla adelante (`[0,0,1]`).

## Restricciones (construcción)

| Tipo | Campos | Significado |
|---|---|---|
| `fixed` | `point`, `target?` | el punto no se mueve (apoyo). Con `target`, se fija en esa posición |
| `plane` | `point`, `axis`, `value` | el punto permanece en `coord[axis] = value` (pie en el suelo y = 0) |
| `align` | `points[3..12]` | puntos colineales (espalda recta, barra horizontal) |
| `ik2` | `start`, `joint`, `end`, `target`, `pole?` | cadena de dos segmentos que alcanza el objetivo |

- `interval:[a,b]` (segundos locales) activa la restricción sólo en esa fase. Sin intervalo es global. Los IK incompatibles no deben solaparse.
- Tolerancia: `construction-normalizer.cjs` la limita a `MAX_TOLERANCE = 0.03`. La IA no puede relajarla.
- `construction-pose-solver.cjs` traslada raíces móviles (`policy.roots`, `maxShift ≤ 0.5`, 48 pasadas) sin estirar extremidades.
- `construction-anchor-binder.cjs` vincula los nombres semánticos a puntos declarados y **nunca crea puntos fantasma**. Son ambiguos si coinciden varios.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Recetas de restricciones por acción (sentado, sentadilla, flexión, agarre, empuje) | `references/constraint-recipes.md` |
| Solvers y técnicas a incorporar (FABRIK, CCD, look-at, foot locking, límites angulares, contacto) | `references/solvers-roadmap.md` |

Tests: `node --test desktop/construction-constraints.test.cjs desktop/construction-temporal.test.cjs desktop/construction-anchor-binder.test.cjs desktop/construction-angles.test.cjs`. Fixtures: `tools/manual/fixtures/{squat,pushup}-*.json`.
