# AGENTS.md — instrucciones para Codex en ShortsStudio (shorts-engine)

**Lee `CLAUDE.md` completo antes de empezar.** Allí están la arquitectura, los comandos y las reglas obligatorias. Este archivo sólo resume lo no negociable y añade normas para tareas delegadas.

Idioma: español en informes, mensajes y UI. Código e identificadores en inglés.

## Reglas obligatorias (no negociables)

1. **No usar assets externos.** Ni modelos, texturas, imágenes, fuentes ni audio descargados. Todo lo visual es procedural.
2. **No programar soluciones para un único vídeo.** Nada de `if (topic === ...)`, IDs de producción ni fixtures específicos en código de producción.
3. **No manipular puntuaciones ni relajar validaciones.** No tocar umbrales (85), pesos de rúbricas, `gate()`, `visualCandidate()`, la normalización de respuestas de evaluadores, ni filtrar issues críticos. Si un test falla, arregla la causa, no el test.
4. **No borrar datos.** Nunca borrar `out/`, `.secrets/desktop/**`, `quality-history/`, `backups/` ni ledgers `*-publication.json`.
5. **No leer ni exponer `.secrets/social/**`, `.secrets/desktop/ai-pool.json` ni `.env*`.** No imprimir variables de entorno con claves.
6. **No ejecutar `install-*.cjs`** de la raíz.
7. **No lanzar producciones, evaluaciones ni llamadas reales a IA o voz** (Gemini, ElevenLabs): consumen créditos. Usa proveedores mock en los tests.
8. **No hacer commits, pushes ni operaciones git destructivas** (`reset --hard`, `checkout --`, `clean`). El coordinador revisa el diff.
9. **No publicar nada** en YouTube, Instagram ni TikTok.

## Normas para tareas delegadas

- Haz **sólo** lo que pide la tarea. Si ves algo más que arreglar, menciónalo en el informe, no lo cambies.
- No edites archivos fuera del alcance indicado en la tarea; otros agentes pueden estar trabajando en paralelo.
- El código de `desktop/` está minificado en líneas largas: edita con fragmentos exactos y valida con `node --check <archivo>`.
- Render determinista: animación sólo con `useCurrentFrame()`. Prohibido `useFrame()`, `Math.random()` y `Date.now()` en componentes.
- Toda capacidad nueva lleva un test `desktop/*.test.cjs` o un `tools/ai/*-smoke.ts` registrado en `tools/check.mjs`.
- Verificación mínima antes de terminar:
  - `node scripts/check-desktop.cjs --local-only` (todo verde)
  - `npx tsc --noEmit` si tocas TypeScript
- **Informe final**: archivos tocados, qué hace cada cambio, resultado de los tests y dudas o riesgos. Sé breve.
