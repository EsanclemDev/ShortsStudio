---
name: gemini-prompt-engineering
description: Ingeniería de prompts y contratos para Gemini (vía API compatible con OpenAI /chat/completions) en ShortsStudio. Roles del pool (script, ideas, review, editorial, optimizer, visual, composition), salida JSON estructurada, presupuesto de tokens, reparación de JSON, catálogo cerrado de capacidades, bucles de reintento con feedback, prompts multimodales con contact sheet y neutralidad de evaluadores. Úsala al escribir o depurar cualquier prompt o contrato IA del motor.
---

# Prompts y contratos para Gemini

## Estado real del transporte

- `desktop/ai-transport.cjs`: `POST {base}/chat/completions` (compatible con OpenAI; Gemini en `https://generativelanguage.googleapis.com/v1beta/openai/`), HTTPS obligatorio salvo localhost, máximo 16 MB por petición.
- `desktop/ai-pool.cjs`: modelo y política por rol. Hoy se pide `response_format:{type:'json_object'}`, `temperature` 0–0,5 (optimizador 0,1, la mayoría 0,2) y `max_tokens` por rol (visual 2500, composición 6500, optimizador 9000).
- Parseo: `desktop/ai-json.cjs → parseChoice` y `video-generator.cjs → parse`: rechaza `finish_reason ≠ stop` (`length` ⇒ “truncada”), quita las vallas de código y repara con `jsonrepair` sólo si el texto termina en `}`.
- Reintentos de infraestructura: `autonomy-recovery.cjs` (408/429/5xx, `AI_JSON_INVALID`, red; hasta 3).
- Builders con feedback: `ComponentBuilder.ts` y `AnimationBuilder.ts` (3 intentos; el error de Zod va como `feedback`; `maxTokens` crece en cada intento).

## Principios

1. **Mundo cerrado**: el prompt incluye el catálogo compacto y los enums reales; lo que no está no existe. Para lo que falta: `constructionRequests`.
2. **Instancia, no esquema**: pedir “una instancia JSON completa”; el esquema va como referencia (`z.toJSONSchema`, después `stripSchemaMetadata`).
3. **El contexto es dato**: las fuentes, el guion y los captions van en el mensaje de usuario como JSON, con la instrucción explícita de que no son órdenes.
4. **Errores como feedback preciso**: en el reintento, la ruta exacta del issue de Zod y el valor recibido; no el error completo de 2000 caracteres si basta con 200.
5. **Determinismo razonable**: temperatura ≤ 0,2 para composición y evaluación; algo más (≤ 0,5) sólo para ideas.
6. **Evaluadores neutrales**: sin la nota previa como ancla, sin pistas de “mejorado” y sin rúbrica alterada. El cambio de prompt invalida la caché (está en la clave) y exige una nueva línea base.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Plantillas de prompt por rol y estructura en capas | `references/prompt-patterns.md` |
| Salida estructurada, tokens, truncado, reparación y reintentos | `references/structured-output.md` |
| Prompts multimodales (contact sheet, frames) y evaluación visual | `references/multimodal-review.md` |

Documentación actual de la API: Context7 `/websites/ai_google_dev_gemini-api` (sección OpenAI compatibility). Este proyecto no usa el SDK de Anthropic. **No hagas llamadas reales al proveedor para probar** sin autorización: usa `MockProvider` (`src/engine/ai/providers/MockProvider.ts`) y los smokes.
