# Recetas de restricciones por acción

IDs canónicos del humanoide (ver `desktop/construction-recipes.cjs → seated()`): `hip, chest, head, {left,right}-{hip,knee,ankle,shoulder,elbow,wrist}`. Coordenadas locales: Y arriba, Z hacia la cámara, suelo en y ≈ 0.

## Sentado

- Raíces `hip` (pelvis sobre el asiento), `chair` y `back`.
- `plane` de `left-ankle` y `right-ankle` con `axis:1, value≈0.07` (pies en el suelo).
- `fixed` de `hip` durante toda la acción.
- Para levantar una pierna: `ik2 {start:'right-hip', joint:'right-knee', end:'right-ankle', target:[x,y,z]}` con `interval` de la fase, y `plane` del pie de apoyo fuera de ese intervalo.

## Cruzar piernas (sentado)

1. Fase 0–0,6 s: `ik2` del pie derecho hacia un objetivo sobre la rodilla izquierda (`[left-knee.x+0.05, left-knee.y+0.12, left-knee.z+0.05]`), con el polo de la rodilla derecha hacia fuera (`[1,0,0.5]`).
2. Fase 0,6 s en adelante: `fixed` del tobillo derecho en ese objetivo (pierna cruzada estable).
3. El pie izquierdo, `plane` en el suelo todo el tiempo.

## Sentadilla

- `plane` de los tobillos en el suelo y `fixed` de los tobillos (sin deslizamiento).
- Raíz móvil `hip` (`policy.roots:['hip'], maxShift:0.5`): la pelvis baja y retrocede.
- `ik2` cadera → rodilla → tobillo con el objetivo en el tobillo fijo, de modo que la rodilla se resuelve sola. Polo hacia delante y ligeramente hacia fuera.
- `align` opcional `[hip, chest, head]` para mantener la espalda neutra.
- Ver `tools/manual/fixtures/squat-constrained.json` frente a `squat-unconstrained.json`.

## Flexión (push-up)

- Manos y pies `fixed` en el suelo (`plane y=0`).
- `align [head, chest, hip, left-ankle]`: plancha rígida.
- Los brazos se resuelven con `ik2` del hombro a la muñeca fija; el cuerpo se mueve como raíz.
- Ver `tools/manual/fixtures/pushup-constrained.json` y `pushup-invalid.json` (caso que debe fallar).

## Agarrar o tocar (mano–objeto, mano–cuerpo)

- No hay detección de contacto entre entidades separadas. **El objeto y la mano deben compartir punto en la misma receta**, o el objeto debe estar en el `handTarget` del personaje (`cartoon3d`).
- Tocarse el muslo: `ik2 {start:'right-shoulder', joint:'right-elbow', end:'right-wrist', target: punto a 40 % del segmento right-hip → right-knee, desplazado 0,1 hacia +Z}`.
- Para sostener con las dos manos, dos `ik2` hacia dos puntos del objeto separados por su anchura real.

## Empujar o tirar

- Pies `fixed`, raíz `hip` móvil hacia el objeto. Manos `ik2` al objeto, que se desplaza con su propio track.
- La inclinación del tronco se aproxima con `align` desactivado y el pecho adelantado respecto a la pelvis.

## Comprobaciones de cada receta

- Distancia de cada `ik2` en `[|l1−l2|, l1+l2]` durante todo su intervalo (el compilador muestrea los límites de los intervalos).
- Ninguna `fixed` sobre un punto descendiente de una raíz móvil sin el `ik2` que lo resuelva.
- Las longitudes de los segmentos se conservan en todas las poses (test de `construction-angles.test.cjs`).
