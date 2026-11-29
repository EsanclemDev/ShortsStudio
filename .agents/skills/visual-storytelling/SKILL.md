---
name: visual-storytelling
description: Narrativa visual y sincronización narración–animación para ShortsStudio. Estructura hook→mecanismo→takeaway, mapeo de captions (timestamps Whisper) a beats de 2–4 s, VisualBeatCompiler, correspondencia semántica palabra→imagen, ritmo, bucles de curiosidad, patrones de escena reutilizables e identidad del presentador. Úsala al diseñar el storyboard de un guion, al convertir visualIntent en escenas o al corregir semantic, pace, hook o narrative bajos.
---

# Narrativa visual

## Estructura que exige el motor

`ScriptPrompt.ts`: 3–12 bloques, el primero `hook`, el último `takeaway`, ~2,5 palabras/s. Cada `visualIntent` dice qué acción concreta ocurre, quién participa y qué entiende el espectador. Las afirmaciones a verificar van en `claims`.

## Principios

1. **Hook visual en ≤ 1,5 s**: algo se mueve, contrasta o sorprende antes de que termine la primera frase.
2. **Mostrar, no ilustrar**: la imagen ejecuta el verbo de la frase (“se contrae” = se contrae), no decora el sustantivo.
3. **Un beat cada 2–4 s** con un cambio con significado (aparición, transformación, cámara, revelación).
4. **Pregunta → respuesta**: abre un bucle en el hook y ciérralo en el último bloque.
5. **Presentador como guía**: mira, señala o reacciona al objeto de la explicación; no es un busto que habla.
6. **Final**: takeaway accionable + imagen que conecte con el hook (favorece el rewatch).

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Algoritmo captions → beats → tracks; lipsync y énfasis | `references/narration-sync.md` |
| Patrones de escena reutilizables por tipo de explicación | `references/scene-patterns.md` |
| Diagnóstico de semantic, pace y hook bajos | `references/editorial-diagnosis.md` |

Formato vertical y retención → `short-form-content`. Plano y cámara → `cinematography`. Metáforas → `scientific-visualization`.

## Suplemento (2026-11-28)

| Necesidad | Archivo |
|---|---|
| Tipografía cinética, palabra activa, resaltados y contadores deterministas | `references/kinetic-type-supplement.md` |
