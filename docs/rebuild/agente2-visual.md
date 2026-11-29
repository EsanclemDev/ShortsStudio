# Agente 2 — motor visual y dirección (checkpoint)

## Plan (prioridad por impacto)
1. Subtítulos arriba 1–3 palabras con palabra clave resaltada — HECHO
2. Primer frame en acción (reparador determinista escena 1) — PENDIENTE
3. Indicador de datos vivos (liveValue/meter/bar ligado a keyframes) — PENDIENTE (comprobar antes si ya existe en objects/effects)
4. Entorno procedural por defecto + acento por tema sembrado por hash del tema — PENDIENTE
5. Dinamismo: reparador anti-estático >2 s (posture/bodyTouch/gesto) — PENDIENTE
6. Cableado camera-director frameScene(s)/textBand y unifyEnvironments — PENDIENTE (evaluar)

## Hecho
- src/engine/director/schemas/VideoSchema.ts: subtitles + position('top'|'bottom'), top, emphasis('color'|'box'), keywords[].
- src/engine/subtitles/SubtitleTypes.ts / SubtitleEngine.tsx: colocación top; recuadro en la palabra clave; keywordIndex() determinista (keyword explícita > palabra con dígito > palabra más larga >=5 letras).
- desktop/video-generator.cjs: retentionCaptions(p) en generate tras harmonizeActors: si no hay position → top, wordsPerGroup<=3, emphasis box. Respeta bottom explícito. Exportada.
- desktop/retention-captions.test.cjs: 3 tests.
- src/engine/ai/catalog/DirectorRules.ts: regla de subtítulos arriba y banda superior libre (cambia huella de caché: intencionado).

## Decisiones
- Default del motor sigue en bottom (producciones antiguas no cambian al re-renderizar); el default top se inyecta en nuevas producciones desde el generador.
- Falta smoke TS en tools/check.mjs para keywordIndex y verificar que camera-director/textBand respete la banda superior.

## Ronda 2 (hecho)
- Preexistente: desktop/camera-director.cjs (modificado 08:30, no por mí) había perdido el export `fit` → 5 fallos (camera plans, safe dynamic fit, default fit, camera patch, seated demonstration). Restaurado en module.exports. check-desktop 251/251.
- desktop/retention-direction.cjs: direct() = themeAccent (scene.accent sembrado por hash FNV del título, 8 acentos) + firstFrameInAction (escena 1: track de cámara easeOut que acaba en el encuadre del director, sujeto start 0 y opacidad ≥0.6, personaje con gesto) + antiStatic (tracks step de action cada 2 s y facing ±0.22 si no hay actuación autorada). Tracks relativos al inicio de la entidad.
- video-generator.cjs: tras el encuadre llama unifyEnvironments + retention-direction.direct antes de capability.check.
- SceneSchema accent; CinematicWorld (horizonte lerp 0.35 al acento) y CinematicLighting (rim = acento + relleno de acento); SceneRenderer lo pasa.
- Catálogo: engine-capabilities.cjs guidance (retención, accent, subtítulos top) y export-context.ts visualProfile.
- tools/ai/retention-direction-smoke.ts (keywordIndex, Zod, frame 0, cambio de gesto, idempotencia) registrado en tools/check.mjs.
- Tarea 3: ya existen meter/energyMeter/progressComparison/repCounter → se reutilizan; no se crea nada nuevo.

## Pendiente
- camera-director: que frameSubjects reserve la banda superior cuando subtitles.position=top (hoy SAFE.top=.06). No localicé el cálculo de zona en el código minificado; no toqué SAFE para no romper tests de encuadre.
- Vista en capas/cutaway y líneas de flujo.
- Medición con visual-check/pixel-metrics (no se ha hecho captura).
