# Solvers y técnicas a incorporar

## 1. Límites angulares por articulación (prioridad alta)

Tras resolver un `ik2`, comprueba el ángulo interior de la articulación media frente a su rango (ver `biomechanics/references/joint-ranges.md`). Fuera de rango, prueba el polo opuesto o rechaza la pose. Evita rodillas invertidas y codos en hiperextensión, que la revisión visual marca como “anatomía imposible”.
Contrato: `limits:{'right-knee':{min:0,max:150}}` en la receta, o tabla por defecto del humanoide canónico.

## 2. FABRIK (cadenas de N huesos)

Para la columna (3–5 segmentos), la cola o un tentáculo:
```
repeat ≤ 16 or until |end − target| < tol:
  backward: p[n] = target; for i=n-1..0: p[i] = p[i+1] + normalize(p[i] − p[i+1])·len[i]
  forward : p[0] = root;   for i=1..n:   p[i] = p[i−1] + normalize(p[i] − p[i−1])·len[i−1]
```
Determinista (iteraciones fijas), conserva longitudes y es barato. Añade un polo por articulación proyectando sobre el plano preferido.

## 3. CCD (Cyclic Coordinate Descent)

Alternativa a FABRIK cuando cada articulación tiene límites angulares estrictos (dedos, mano). Se rota cada articulación, de la punta a la raíz, para alinear el efector con el objetivo.

## 4. Look-at con límites (cabeza y mirada)

`yaw = atan2(dx, dz)` y `pitch = atan2(dy, √(dx² + dz²))`, limitados a ±70° y ±40°. Repártelo: 60 % cuello y 40 % cabeza. Que el presentador mire al órgano que explica mejora `identity` y la interacción.

## 5. Foot locking y planting

Durante la fase de apoyo de una marcha, el pie se fija en mundo (`fixed` con `interval` por paso) aunque la raíz avance. Elimina el patinaje, el defecto más visible de los ciclos de caminar procedurales.

## 6. Contacto entre entidades (anchors compartidos)

Propuesta: `anchor` con nombre en un componente (`grip`, `lid-edge`) y `handTarget:{entity:'bottle', anchor:'grip'}` en el personaje. El renderer resuelve la posición mundial del anchor en cada frame (función pura de los tracks de ambas entidades). Desbloquea beber, levantar, entregar y señalar con precisión sin recetas monolíticas.

## 7. Retargeting de recetas

Una receta aprobada (`out/construction-learning/`) se reutiliza para otro cuerpo escalando las longitudes por segmento y re-resolviendo los IK con los mismos objetivos relativos (normalizados por la longitud de la pierna o del brazo). Aumenta la reutilización del aprendizaje constructivo.

## 8. Restricción de distancia y colisión simple

`distance {a, b, min?, max?}` (manos que no atraviesan el torso) y `above {point, plane}` (nada por debajo del suelo). Se resuelven por proyección tras el IK, con iteraciones fijas.

Cada solver nuevo necesita tests de: conservación de longitudes, alcance al objetivo dentro de la tolerancia (≤ 0,03), comportamiento ante objetivos inalcanzables (error explícito en construcción, clamp en runtime) y determinismo (dos ejecuciones idénticas).
