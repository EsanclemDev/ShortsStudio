# Objetos complejos: descomposición y ejemplos

## Método

1. **Función → forma**: ¿qué hace el objeto en la escena (contener, levantarse, transmitir)? La parte que realiza la función recibe el detalle.
2. **Jerarquía de lectura**: silueta (1–3 partes grandes) → estructura (4–15) → detalle de identidad (≤ 15) → acentos de color o brillo (≤ 5).
3. **Contacto y apoyo**: si el objeto se apoya, añade la base y la sombra de contacto (`ContactShadow`). Si se agarra, define el punto de agarre (para el IK de la mano).
4. **Partes animables separadas**: tapa, asa, émbolo, fibras… Cada una es una parte con su pivote en la articulación real.

## Ejemplo: mancuerna (8 partes)

| Parte | Geometría | Posición |
|---|---|---|
| handle | cylinder r 0,09 h 1,2, rotado π/2 en Z | origen |
| grip-a, grip-b | torus r 0,1 tube 0,02 (estrías) | x ±0,25 |
| collar-l/r | cylinder r 0,16 h 0,08 | x ±0,62 |
| plate-l/r | cylinder r 0,42 h 0,22, bisel simulado con un torus | x ±0,78 |
| cap | ver regla de simetría: duplica lo necesario | |

Punto de agarre para el IK: `[0,0,0]` (centro del mango).

## Ejemplo: neurona motora (≈ 24 partes)

- soma: `organic` de 5 anillos (no una esfera perfecta).
- núcleo: sphere, opacidad 1, color contrastado; el soma con opacidad 0,85 deja intuirlo.
- dendritas: 6–8 `tube` de 4 puntos, radio decreciente por nivel (2 niveles).
- axón: `tube` de 8 puntos.
- vainas de mielina: 5–7 `capsule` a lo largo del axón con huecos (nodos de Ranvier).
- terminal: 3 `sphere` pequeñas.
- señal: una `sphere` emisiva animada a lo largo del axón (animación de `position` por keyframes en los puntos del tubo).

## Ejemplo: corte de botella con líquido (6 partes)

- vidrio exterior: cylinder, opacity 0,25, rough 0,08.
- líquido: cylinder un 6 % más estrecho, altura = nivel, opacity 0,75; anima `scale.y` y `position.y` juntos para que el fondo quede fijo.
- tapón: cylinder + torus (rosca).
- etiqueta: cylinder abierto simulado con una extrusión curvada (arco de 120°) o un box fino.

## Ejemplo: humanoide sentado

Ver `desktop/construction-recipes.cjs → seated()`: rig angular con raíces `hip / chair / back`, links con longitud y ángulos, partes segment / joint / box y silla como apoyo. Es el patrón canónico para cualquier humanoide constructivo (IDs `left-hip`, `left-knee`, `left-ankle`, `left-shoulder`, `left-elbow`, `left-wrist`, `chest`, `head`). Biomecánica en `biomechanics`.

## Antipatrones

- Modelar letras o números con geometría: usa `label` o `text` (overlay).
- Simular un degradado de color con 10 partes: usa material y luz.
- Un objeto que sólo aparece 1 s con 60 partes: reduce el detalle según el tiempo en pantalla.
- Copiar la silueta de un producto comercial real (marca): genérico siempre.
