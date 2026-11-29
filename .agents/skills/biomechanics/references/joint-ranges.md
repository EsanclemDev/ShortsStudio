# Rangos articulares (valores de referencia, adulto sano)

Ángulos en grados desde la posición anatómica neutra (de pie, brazos a los lados, palmas al frente). Para animación estilizada se admite un margen de ±10 % hacia lo funcional; nunca en sentido contrario.

| Articulación | Movimiento | Rango | Signo de pose imposible |
|---|---|---|---|
| Cuello | flexión / extensión | 0–50 / 0–60 | cabeza girada > 80° sin girar el tronco |
| | rotación | ±70–80 | |
| Columna lumbar | flexión / extensión | 0–60 / 0–25 | tronco doblado hacia atrás > 30° sin motivo |
| Hombro | flexión | 0–180 | brazo detrás del tronco > 60° de extensión |
| | extensión | 0–60 | |
| | abducción | 0–180 | |
| Codo | flexión | 0–150 | **hiperextensión** (ángulo interior > 180°) |
| Antebrazo | pronación / supinación | 0–80 / 0–80 | |
| Muñeca | flexión / extensión | 0–80 / 0–70 | |
| Cadera | flexión | 0–120 (rodilla flexionada) | pierna cruzando la línea media > 30° sin rotación |
| | extensión | 0–20 | |
| | abducción / aducción | 0–45 / 0–30 | |
| | rotación interna / externa | 0–40 / 0–45 | |
| Rodilla | flexión | 0–150 | **rodilla invertida**, sin flexión con carga |
| Tobillo | dorsiflexión / plantar | 0–20 / 0–50 | pie atravesando el suelo |

## Comprobaciones automatizables

- Ángulo interior en la articulación media de una cadena de dos huesos: `acos(dot(normalize(A−J), normalize(E−J)))`. Debe estar en `[180−maxFlex, 180]`, por ejemplo `[30°, 180°]` en la rodilla.
- Sentido de flexión: el producto vectorial `(J−A)×(E−J)` proyectado sobre el eje lateral del miembro debe tener el signo esperado (la rodilla se flexiona hacia atrás y el codo hacia delante).
- Pies: `y_ankle ≥ altura_tobillo − 0,01` en la fase de apoyo.

Estas comprobaciones son candidatas directas a `construction-integrity.cjs` o a un test de plausibilidad (ver `inverse-kinematics/references/solvers-roadmap.md` §1).
