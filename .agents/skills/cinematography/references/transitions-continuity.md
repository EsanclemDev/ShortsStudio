# Transiciones y continuidad

## Elección

| Relación entre escenas | Transición | Duración |
|---|---|---|
| Mismo espacio, otro plano | `cut` | — |
| Cambio de escala (cuerpo → órgano → célula) | `zoom` o push-in + `cut` en el máximo | 8–12 frames |
| Cambio de idea o de tema | `slide` | 8–10 frames |
| Impacto o revelación | `flash` (opacidad ≤ 0,65 y caída cúbica) | 6–8 frames |
| Paso del tiempo | `fade` suave (≥ 0,9 de opacidad) | 8 frames |

`wipe` y `fade` largos son los que históricamente produjeron `PIXEL_DARK_START`. `local-visual-repair.cjs` los convierte en `cut`. No reintroduzcas transiciones que dejen el frame inicial por debajo del 55 % del brillo medio de la escena.

## Continuidad

- **Eje de 180°**: si el presentador mira a la derecha en la escena A, no lo cortes mirando a la izquierda en la B sin un plano neutro.
- **Match on action**: corta en mitad de un movimiento y continúalo en el siguiente plano (gesto de señalar → órgano).
- **Posición y escala del personaje** entre escenas contiguas: `Continuity.characterSpan` interpola la posición y el tamaño cuando el mismo `id` continúa.
- **Cámara continua**: `continuousCamera` enlaza escenas contiguas; con un `cut` explícito se rompe deliberadamente.
- **Color y entorno**: un cambio de `environment` necesita motivación (entrar en el cuerpo pasa de `studio` a `medical` o `microscopic`).
- **Vestimenta**: `DeterministicRepair` propaga la `appearance` del presentador.

## Checklist por corte

- [ ] El frame 0 de la escena nueva es legible (sin negro ni oscuro).
- [ ] El sujeto nuevo aparece en una zona cercana a donde miraba el espectador (centro de atención).
- [ ] Hay motivación narrativa (palabra clave en los captions dentro de ±0,3 s del corte).
