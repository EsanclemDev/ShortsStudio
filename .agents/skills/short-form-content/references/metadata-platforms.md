# Metadatos y plataformas

Etapa 10 del orquestador: `generateMetadata` → `content.cjs` (`youtube {title, description, tags}`, `instagram`, `tiktok`). `desktop/publication-titles.cjs` y la UI de Publicación. La publicación es siempre manual y tras revisión humana.

## Títulos

- ≤ 60 caracteres (Shorts muestra menos); la palabra clave del tema en los primeros 30.
- Promesa específica o pregunta concreta, coherente con el hook; sin clickbait que el vídeo no cumpla (penaliza la retención y la confianza).
- Sin afirmaciones médicas absolutas (“cura”, “elimina”) si la evidencia no lo respalda.

## Descripción

- 1–2 frases que resumen el mecanismo + fuentes (títulos de `research.cjs → sources`) cuando existan.
- Aviso de que el contenido es divulgativo y no sustituye el consejo médico en temas de salud.

## Hashtags

3–6 relevantes (tema, área, formato). El prompt de guion limita a ≤ 10. Nada de etiquetas de tendencia sin relación.

## Diferencias por plataforma (orientativas; verificar las especificaciones vigentes antes de cambiar código)

| | YouTube Shorts | Instagram Reels | TikTok |
|---|---|---|---|
| Duración en el motor | 15–60 s | 15–60 s | 15–60 s |
| Texto relevante | título + descripción | caption (las primeras líneas) | caption corta + texto en pantalla |
| Señal clave | retención y tasa de visualización completa | compartidos y guardados | tiempo de visualización y rewatch |
| Estado “publicado” | `privacyStatus: public` + upload sin fallo | ledger con el estado | `PUBLISH_COMPLETE` |
