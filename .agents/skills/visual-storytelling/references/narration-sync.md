# Sincronización narración–animación

## Fuentes de tiempo

- `captions.json` / `director-input.json → captions`: palabras con `startMs/endMs` (Whisper vía `tools/transcription`). Es una coincidencia textual aproximada con el guion, no forced alignment.
- `lipsync.json`: `{fps, durationMs, frames[]}` de apertura de boca 0..1 (`src/engine/audio/LipSync.ts → getMouthOpen`). Se conecta a `character.mouthOpen`.
- Subtítulos: `SubtitleEngine` (grupos de `wordsPerGroup=3`, resaltado de la palabra activa, `bottom 350px`).
- Las escenas tienen `start/end` protegidos por el audio: los optimizadores no los mueven.

## Algoritmo: captions → beats

1. **Segmentar** las palabras en frases (puntuación y pausas > 250 ms).
2. **Palabras clave** por frase: sustantivos del dominio (órgano, molécula, proceso) y verbos de cambio (aumenta, se contrae, entra, bloquea), además de los números.
3. **Beat** = `{time: startMs(keyword)/1000 − lead, intent, operations}`, con `lead` de 0,1–0,2 s (la imagen anticipa ligeramente a la palabra: se percibe como sincronía).
4. **Densidad**: si dos beats distan < 1,2 s, fusiónalos; si hay > 4 s sin beat, inserta uno secundario (cámara o movimiento del presentador).
5. **Compilar**: `VisualBeatCompiler.compileBeats({scene, beats})` → tracks relativos a la escena. Las operaciones fuera de `[0, duración)` se rechazan; los tracks existentes se conservan salvo que se apunten explícitamente (entonces se rechazan).
6. **Verificar**: para cada keyword, la entidad correspondiente es visible y cambia en `[t−0,3, t+0,5]`.

## Tipos de sincronía

| Tipo | Ventana | Ejemplo |
|---|---|---|
| Aparición | la entidad aparece 0,1–0,2 s antes de la palabra | “el **corazón**…” → el corazón entra |
| Acción | el movimiento empieza con el verbo | “se **contrae**” → arranca la contracción |
| Énfasis | pulso o brillo en la palabra acentuada | “**el doble**” → la escala ×2 con overshoot |
| Contraste | corte o barrido en el “pero” | “pero **en ayunas**…” |
| Conteo | stagger alineado con cada número | “uno, dos, tres” |

## Técnicas a incorporar

- **Forced alignment** (fonemas) para una sincronía más fina que Whisper palabra a palabra. Debe ser local (Python en `.venv`), sin servicios externos nuevos sin decisión.
- **Prosodia → movimiento**: la energía del audio (RMS por ventana de 50 ms) modula la amplitud de los gestos del presentador; las pausas largas, el gesto de “pensar”.
- **Retiming automático de beats** cuando se regenera el audio: reproyectar los beats por keyword (no por tiempo absoluto), conservando la intención.
- **Captions como contrato**: `@remotion/captions` (`createTikTokStyleCaptions`, `combineTokensWithinMilliseconds`) para normalizar las páginas de subtítulos. Requiere el espacio antes de cada palabra en `text`. Ver la skill `remotion-captions`.
