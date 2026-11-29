# Biblioteca de movimientos

Duraciones en segundos a velocidad natural; para divulgación se puede ralentizar un 20–40 % si el movimiento es el tema. Los ángulos son articulares (0 = neutro).

## Sentarse (de pie → silla)

| Fase | t | Cadera | Rodilla | Tronco | Nota |
|---|---|---|---|---|---|
| Inicio | 0 | 0 | 0 | 0 | pies a la anchura de las caderas |
| Inclinación | 0,4 | 30 | 20 | 25° adelante | el centro de masa avanza sobre los pies |
| Descenso | 1,0 | 80 | 85 | 30° | excéntrica controlada |
| Apoyo | 1,3 | 90 | 90 | 10° | la pelvis toca el asiento; el tronco se endereza |

Levantarse es el inverso con la inclinación primero (el tronco adelanta antes de que la pelvis despegue) y la fase concéntrica más rápida (0,8–1,0 s).

## Cruzar piernas (sentado)

1. 0–0,3: elevar la rodilla derecha (cadera 90 → 110°).
2. 0,3–0,7: aducción y rotación externa de la cadera; el pie derecho pasa sobre la rodilla izquierda.
3. 0,7–0,9: depositar el muslo o el tobillo sobre la rodilla contraria; el tronco compensa 5° hacia atrás.
Resolución con restricciones: `inverse-kinematics/references/constraint-recipes.md`.

## Tocarse el muslo con extrañeza (gesto + expresión)

Mano a 40 % del muslo, dedos ligeramente separados; cabeza inclinada 10–15° hacia la mano; mirada a la zona; expresión `focused` o `surprised` (con `cartoon3d`). Repetir el toque 2 veces con 0,4 s entre toques comunica “sensación rara” mejor que una pose fija.

## Sentadilla

Ciclo de 2–3 s: descenso de 1,2–1,5 s (cadera 0 → 100–120°, rodilla 0 → 110–130°, tronco 30–45° adelante, rodillas sobre la punta de los pies), pausa de 0,2 s y subida de 0,8–1 s. Talones fijos.

## Flexión de brazos

Ciclo de 1,5–2 s. Cuerpo rígido (cabeza–tobillo alineados). Codos de 0 a 90° con una apertura de 30–45° respecto al tronco. El pecho baja hasta unos 5–10 cm del suelo.

## Curl de bíceps

Ciclo de 2 s: concéntrica de 0,8 s (codo 0 → 140°), pico de 0,2 s y excéntrica de 1 s. Codo fijo junto al tronco. En fatiga: amplitud −30 %, velocidad −40 %, compensación del tronco 5–10° (ya existe como `bicepsCurlFatigue`).

## Levantar un objeto del suelo

Bisagra de cadera: cadera 0 → 80°, rodilla 0 → 45°, espalda neutra (`align`), objeto cerca de las tibias. Sube primero la cadera y luego se extiende el tronco. Duración de 1,5–2 s.

## Caminar

Ciclo (zancada) de 1,0–1,2 s. Apoyo 60 % y balanceo 40 %. Cadera −10 → +25°, rodilla de 0 a 60° (máximo en el balanceo), braceo opuesto de ±20°, oscilación vertical de la pelvis de 2–4 cm (mínima en el doble apoyo). Pie plantado sin deslizar (`foot locking`).

## Correr

Ciclo de 0,6–0,8 s, con fase aérea. Rodilla hasta 90–110° en el balanceo, tronco 5–10° adelante, codos a 90° con braceo de ±35°.

## Alcanzar o señalar

El brazo llega primero y el tronco le acompaña cuando el objetivo está a > 70 % de la longitud del brazo. Anticipación de 0,1 s (leve retroceso) y overshoot de 3–5 % al llegar. La mirada precede a la mano en 0,1–0,2 s.

## Gestos de explicación (presentador)

Alternar 2–3 gestos (palma abierta, señalar, contar con los dedos) cada 1,5–3 s, sincronizados con las palabras clave. Nunca el mismo gesto en bucle durante toda la escena.
