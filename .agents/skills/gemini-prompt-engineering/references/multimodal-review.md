# Prompts multimodales (revisión visual)

## Entrada actual

`tools/ai/visual-check.mjs` genera 5 frames por escena (0, 25, 50, 75 y 100 % del intervalo) y un `contact-sheet.png` de 5 columnas (360×640 por celda). `visual-quality.cjs` envía la imagen (`image_url`) + el contexto del vídeo al rol `visual`. Pesos: narrative 25, composition 25, dynamism 15, aesthetics 15, continuity 10, legibility 10.

## Buenas prácticas

1. **Mapa explícito celda → escena → tiempo → narración**: en el texto, “fila 2, columna 3 = escena `scene-2` en 4,8 s; voz: ‘…’”. Sin el mapa, el modelo atribuye defectos a la escena equivocada.
2. **Qué debe verse**: incluye el `visualIntent` y las acciones solicitadas por escena; así el revisor puede decir “no realiza la acción”.
3. **Severidad definida**: `critical` = impide entender o es un error técnico visible (negro, recortado, oclusión de cara, acción ausente); `high` = afecta mucho a la comprensión; `medium`/`low` = estética.
4. **Evidencia por issue**: celda o frame concreto + qué se ve. Sin evidencia ⇒ descartar en la normalización.
5. **Sin anclas**: no envíes la nota anterior ni el historial de intentos al evaluador.
6. **Evidencia objetiva aparte**: `frame-evidence.cjs` (píxeles) complementa al revisor, no lo sustituye ni lo condiciona.

## Técnicas a incorporar

- **Revisión por escena** (5 frames en tira de 1×5) en lugar del mosaico completo cuando el vídeo tiene más de 6 escenas: más resolución por frame y atribución inequívoca.
- **Pares antes/después** del candidato en la misma imagen para el optimizador (no para el evaluador): ayuda a corregir sin sesgar la nota.
- **Preguntas cerradas verificables** (“¿se ven los dos pies?”, “¿la mano toca el muslo?”) derivadas de los `visualChecks` del servicio constructivo. Las respuestas sí/no con evidencia son más estables que una nota global.
- **Recortes guiados por bounds**: un crop ampliado de la región del protagonista (bounds proyectados) para evaluar el detalle anatómico.
