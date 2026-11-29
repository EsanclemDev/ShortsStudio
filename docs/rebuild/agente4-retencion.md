# Agente 4 — retención (checkpoint)

## Hecho (todo determinista, general, sin assets externos)
1. Texto-gancho: `VideoSchema.hookText {text≤60,start,end,color?}`; `src/engine/subtitles/HookTextOverlay.tsx` (banda y 220–620, opaco en frame 0, sólo fade-out); `VideoRenderer` lo pinta y, con subtítulos top, descarta las palabras que empiezan antes de `hookText.end`. `retention-finish.hookText()` lo genera del bloque `hook` (≤6 palabras, 1,5–2,5 s).
2. SFX: `planSfx()` rellena `audio.effects` (esquema ya existente) con whoosh (cortes), pop (meter/energyMeter/progressComparison/repCounter o cifras), impact (payoff); máx. 12, separación ≥0,6 s; respeta efectos autorados. Música limitada a volume ≤0,12 (voz 1,0). WAV en public/audio/sfx generados localmente por tools/audio/generate_sfx.py (numpy, semilla 42).
3. Final en bucle: `loopEnding()` — si primera y última escena comparten entorno, la cámara del último plano termina (easeInOut, ≤1,2 s) en position/lookAt del primero. Frase final conectada: regla en el catálogo.
4. camera-director: `subtitleBand(video)` exportada; `frameScene` acepta `band` y `frameScenes` reserva (top+300)/height con subtítulos top. `fit` sigue exportado.
5. Portada: `coverFrame()` → `cover.json` (frame, thumbOffsetMs, texto) escrito por video-generator; `pickCover(métricas)` para refinar con pixel-metrics. Publisher NO tocado.
6. `desktop/topic-potential.cjs`: score 0–100 (2.ª persona, cuerpo cotidiano, paradoja; −60 si repetido); stats sólo con n≥3 y peso n/(n+10). `ideas.list()` ordena por prioridad y luego potencial (campo `potential` con razones).
- Integración: video-generator tras retention-direction.direct. Catálogo: engine-capabilities.cjs guidance (inserción).
- Tests: desktop/retention-finish.test.cjs (6). tsc limpio; check-desktop 257/257.

## Pendiente
- frameActors (personajes) no usa aún la banda de subtítulos (zonas SAFE/MEDIUM internas).
- LUFS reales sin medir (no se ha renderizado); falta ducking dinámico por palabra.
- Publisher: leer cover.json → thumbOffset (IG) / thumbnail (YT) cuando el usuario lo autorice.
- Medición comparable multi-tema pendiente (requiere producciones con créditos).

## Seguimiento — locomoción en camera-director
- frameActors: con props.locomotion (salvo camera.mode closeUp = plano detalle) fuerza plano full y añade puntos de suelo (y=-0,05, ±0,55·size); detecta pies/suelo fuera de cuadro (LOCOMOTION_FEET) aunque spatial no lo reporte.
- travel:'forward': cámara estática + tracks position/lookAt lineales que siguen a speed·0,89·size u/s (≈2,4 por defecto) a lo largo de facing (followTravel), también si el reencuadre se rechaza.
- Banda de subtítulos top aplicada a la zona de frameActors. frameScene ignora escenas con personaje (sin cambio).
- Test en retention-finish.test.cjs; check-desktop 260/260; tsc limpio.
- Fix SPATIAL_SUBJECT_CROP (scene-2, prod 33befea5): el reencuadre correcto se rechazaba por contar issues (crítico→medium «small» = 1 vs 1). Ahora aceptación por rango ponderado (crítico 100, pies/major 10, resto 1) y re-evalúa actorFraming + LOCOMOTION_FEET (locoFeet) sobre el candidato; suelo ±0,22·size. Reproducido sin IA: 1 crítico → 0.
