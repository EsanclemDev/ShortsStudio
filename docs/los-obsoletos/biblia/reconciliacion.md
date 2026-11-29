# Los Obsoletos · Reconciliación con el trabajo existente

v1.1.0 · 2026-11-29. No se ha sobrescrito ningún archivo existente. Cada punto es una propuesta para que la apruebes o la descartes.

## Qué coincide con la biblia

- **Diálogo de El euroconector.** `esquema/euroconector.dialogue.json`, el guion de planos `guiones/ep01-la-mandibula.json` y los audios del piloto (`E:\Los Obsoletos\ShortsStudio-pilot\public\los-obsoletos\audio\euroconector\L1–L4`) tienen las cuatro líneas idénticas, palabra por palabra, a la biblia.
- **Voces.** `voices.json` del piloto y de `esquema/` son idénticos y contienen los dos voiceId confirmados: Don Tubo `LvqmkLptoUvgURFV4hFC` y Sinclair `xG6P2Z3g4uFeRmZ4I9CB` (modelo `eleven_multilingual_v2`). Están registrados en `personajes.v1.json`.
- **Diseño.** El guion de planos describe a Don Tubo con camisa hawaiana roja y bigote negro fino, y a Sinclair con monóculo, pajarita roja y té. Coincide con el canon.
- **Estrategia T1.** Ya cita la biblia como referencia, separa T1 y T2 y marca las discrepancias de diseño de Cass, Magnus, Glitch y Zero.

## Propuestas

### R1 · El sketch de El euroconector está numerado como «episodio 1»

`guiones/ep01-la-mandibula.json` y `montaje/ep01-final-te.json` usan `episode: 1` y el título «La mandíbula». Según la biblia, el capítulo 1 es «La última actualización» y El euroconector es un **sketch independiente**.

Propuesta: en los registros lo trato como sketch `sk-euroconector`, con título de publicación «La mandíbula» si te gusta. Los dos JSON existentes no los toco. Si lo apruebas, la próxima versión de esos guiones pasaría a `sketch: "sk-euroconector"` en lugar de `episode: 1`.

### R2 · El final alternativo con la taza de té cambia la reacción de Sinclair

En `montaje/ep01-final-te.json` Sinclair lanza el té a la pantalla de Don Tubo para cortar el parraque. La biblia dice: «Sinclair bebe té sin reaccionar», y en el parraque «Sinclair permanece impasible» y Don Tubo vuelve «tras golpecitos laterales».

**Resuelto (Enrique, 2026-11-29):** es al revés. Tras el parraque, **Don Tubo le tira la taza de té encima a Sinclair**, y Sinclair suelta algo como «Lo que le faltaba a mis circuitos» (idea aprobada, frase en borrador). Es una decisión **sólo para esta escena**, no canon de la serie. El final de `ep01-final-te.json` queda descartado; el archivo no se ha tocado, pero hay que rehacer sus planos 3 y 4 y los prompts de `kling-prompts-final-te.md` antes de generar nada.

### R3 · Actuación Kling en la que Sinclair sonríe

El catálogo (`biblioteca/catalog.v1.json`, `sinclair.te-sentado-mira.cu`) ya avisa de que Kling le hace esbozar una sonrisa. Eso va contra el canon. Propuesta: reemplazar la cara o recortar ese tramo, como dice el catálogo. No es un cambio de biblia, sólo lo dejo apuntado.

### R4 · Formato vertical frente a 16:9

**Resuelto:** capítulos largos en 16:9, cortos en vertical. Falta el formato de los capítulos 1–4 (Q-FORMATO-CORTOS).

### R5 · Cadencia

Gana tu última decisión (3–4 capítulos por semana, 1–4 cortos y ~2 min desde el 5). Registrada en `episodios.v1.json → produccion.cadencia`.
