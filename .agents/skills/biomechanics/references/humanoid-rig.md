# Humanoide canónico

## Proporciones (en “cabezas”; altura total = 7,5 cabezas en realista, 5–6 en cartoon)

| Segmento | Proporción de la altura |
|---|---|
| Cabeza | 0,13 |
| Hombro a hombro | 0,26 |
| Brazo (hombro–codo) | 0,17 |
| Antebrazo (codo–muñeca) | 0,15 |
| Mano | 0,11 |
| Pelvis (cadera a cadera) | 0,19 |
| Muslo (cadera–rodilla) | 0,25 |
| Pierna (rodilla–tobillo) | 0,25 |
| Altura de la cadera | 0,53 |

En el motor:
- `ArticulatedPose.solveArm` usa brazo 0,46 y antebrazo 0,43, en el espacio local del personaje sin escalar.
- El box de composición del personaje 3D es `[-.46,-.16,-.12]..[.46,1.08,.12]` (`SceneComposer.local`), así que la altura visible es ≈ 1,25 u.
- La receta `seated()` usa torso 0,7, cuello y cabeza 0,43, hombro 0,36, brazo 0,36, antebrazo 0,34, muslo 0,67 y pierna 1,02 (incluye la altura al asiento).

## IDs canónicos (recetas constructivas)

`hip` (pelvis, raíz) → `chest` → `head`; `{side}-hip` → `{side}-knee` → `{side}-ankle` (+ pie como box); `chest` → `{side}-shoulder` → `{side}-elbow` → `{side}-wrist` (+ mano como joint). `side ∈ left | right` (izquierda **del personaje**). El anchor binder acepta `pelvis` como alias de `hip` cuando no hay ambigüedad.

## ¿Personaje o receta?

| Situación | Elección |
|---|---|
| Acción del enum (idle, walk, run, wave, point, drink, talk, explain, think, bicepsCurl, flex, reach…) | `character` con `visualStyle:'cartoon3d'` |
| Gesto con la mano hacia un objetivo | `character` + `handTarget` (cartoon3d) |
| Postura sin equivalente (sentado, tumbado, cruzar piernas, sentadilla con carga) | Hoy: receta constructiva (`constructionRequests`). Objetivo: acción nueva del personaje (`shortsstudio-architecture/references/extension-recipes.md` §C) |
| Varios personajes interactuando (uno hace cosquillas a otro) | dos `character` con `handTarget` hacia el otro; la reacción con `laugh`. Si el contacto debe ser exacto: una receta conjunta |

Regla del proyecto: el mismo presentador recurrente (estilo y colores de `appearance`) en todo el vídeo. `DeterministicRepair` propaga la vestimenta (`attire`) entre escenas.
