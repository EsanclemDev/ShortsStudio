---
name: short-form-content
description: Contenido vertical corto (YouTube Shorts, Instagram Reels, TikTok) y retención para ShortsStudio. Especificaciones de formato y zonas seguras, anatomía de la retención (hook, ritmo, payoff, loop), subtítulos, metadatos, y cómo leer y aprender de las métricas reales con desktop/learning.cjs sin sobreajustar. Úsala para fijar reglas generales de formato y retención, interpretar analytics o preparar títulos, descripciones y hashtags.
---

# Contenido vertical y retención

## Formato

- 1080×1920, 30 fps. El orquestador admite duraciones de 15, 30, 45 y 60 s.
- Zonas seguras: superior 10 % (UI), inferior 16 % (subtítulos `bottom 350px` y botones), derecha 12 % (acciones). Detalle de píxeles en `cinematography/references/framing-math.md`.
- Subtítulos: grupos de 3 palabras, resaltado de la palabra activa, mayúsculas, alto contraste (`SubtitleEngine`, estilos `highlight | karaoke | pop`).

## Anatomía de la retención

| Tramo | Objetivo | Mecanismo |
|---|---|---|
| 0–1,5 s | evitar el swipe | movimiento + contraste + pregunta o negación visible; nada de intro, logo ni fundido desde negro |
| 1,5–5 s | compromiso | promesa concreta (“en 30 s sabrás por qué…”) y primer cambio de estado |
| cuerpo | mantener | beat cada 2–4 s; escalada (cada paso revela algo nuevo); micro-ganchos (“pero…”) |
| final | payoff + loop | respuesta al hook y la última imagen enlaza con la primera (rewatch) |

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Leer métricas y aprender patrones sin sobreajuste | `references/analytics-learning.md` |
| Hooks, ritmo, estructuras y loops de rewatch | `references/retention-patterns.md` |
| Títulos, descripciones, hashtags y diferencias por plataforma | `references/metadata-platforms.md` |

El análisis de datos (sin publicar ni tocar credenciales) lo hace el agente `contenido-vertical-retencion`. Hay skills genéricas de redes (`social-media-skills:youtube-shorts`, `tiktok-script`, `hook-writer`) útiles como inspiración, pero las reglas del motor mandan.
