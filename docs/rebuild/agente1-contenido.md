# Agente 1 — contenido, publicación y medición (checkpoint)

## Plan
Tareas 1–6 del encargo (guion, voz, metadatos, escalonado YT, YouTube Analytics, aprendizaje). Sin producciones, sin créditos, sin commits.

## Hecho
1. `src/engine/ai/prompts/ScriptPrompt.ts`: gancho 2.ª persona vivida o paradoja ≤3 s, prohibido «¿Sabías…?»/listas/definición; cierre giro + «envíaselo a quien…» concreto; ritmo ~3,3 pal/s; no repetir temas publicados. targetWords = s*3.3, preferredSeconds '20-35'. `ScriptGenerator.ts`: estimatedSeconds = palabras/3.3.
   Temas publicados: `learning.cjs guidance()` añade `publishedTitles` (llega al guion vía guidance).
2. `desktop/audio.cjs`: `voiceSpeed()` (voice_settings.speed, 0.7–1.2, por defecto 1.1, env ELEVENLABS_SPEED; v4 no lo aplica → 1). generate(id,voice,model,speed). Duración real sale de los timestamps. Confirmado en docs ElevenLabs (Context7).
3. `desktop/publication-titles.cjs`: prompt de hashtags específicos + CTA de envío; `coherentHashtags()` elimina genéricos (#psicologia #motivacion #tips #viral…) salvo si el tema los contiene. `tools/social/publish.ts`: defaultAudioLanguage 'es', containsSyntheticMedia opcional; `tools/social/core.ts` esquema ampliado.
4. `desktop/publication-schedule.cjs` (+test): YouTube público junto a Instagram → privado + publishAt = ahora + SHORTS_YOUTUBE_DELAY_HOURS (24 h por defecto; 0 desactiva). Integrado en `desktop/publisher.cjs` (línea pub.youtube.privacy).
5. `desktop/analytics-youtube.ts`: YouTube Analytics v2 reports.query (views, engagedViews, averageViewDuration, averageViewPercentage, shares; insightTrafficSourceType → shortsFeedViews). `tools/social/auth.ts`: scope yt-analytics.readonly, authorized() devuelve auth. `desktop/analytics.cjs normalize`: guarda engagedViews, averageViewPercentage, shortsFeedViews, trafficSources.
6. `desktop/learning.cjs`: features hookType (secondPersonLived/paradox/didYouKnow/list/other), wordsPerSecond, paceBand, shareCta, repeatedTopic; learn() los compara; general() añade engagedRatio y viewPercentage. diagnose() intacto. `desktop/orchestrator.cjs`: opción `hookVariant` ('secondPersonLived'|'paradox') + `hookExperimentId` → guidance.hookExperiment y job.hookExperiment (A/B, sin lanzar).

## Pendientes / usuario
- Reconectar YouTube (nuevo scope yt-analytics.readonly).
- UI: exponer velocidad de voz, retraso YT y hookVariant (no tocado).
- 5 tests fallan en check-desktop (camera-director / construction): área del Agente 2, no relacionados.
