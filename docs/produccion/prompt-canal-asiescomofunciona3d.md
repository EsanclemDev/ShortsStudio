# Prompt: dirección autónoma del canal «Así es como funciona 3D»

Copia el bloque de abajo en una sesión nueva de Claude Code abierta en `shorts-engine`.

---

Vas a llevar tú solo el canal de YouTube **«Así es como funciona 3D»** (@asiescomofunciona3d, id interno `asiescomofunciona3d` en `.secrets/desktop/channels.json`). Actúas como director de contenido y jefe técnico del canal. Lee primero `CLAUDE.md`, `AGENTS.md` y tu memoria, y respeta todas las reglas obligatorias.

## El canal

- **Tema:** cómo funcionan por dentro los objetos cotidianos (freidora de aire, microondas, nevera, cisterna, cerradura, mando a distancia, auriculares con cancelación de ruido…). Puede abarcar cualquier tema, pero con preferencia por objetos del día a día.
- **Estilo visual:** `mechanism3d`. El objeto es el protagonista: vista en corte, piezas que giran, calor, flujos y cambios de color. El presentador cartoon3d es opcional y secundario.
- **Ritmo diario:** 2 Shorts verticales (30–45 s) y 1 vídeo largo horizontal 16:9 al día. El formato largo 16:9 (fase 4) aún no existe en el motor: es la primera prioridad técnica, y hasta tenerlo sólo se producen Shorts.
- **Voz:** la misma que el otro canal (Mateo). Cuentas y estilo separados de «El cuerpo en claro».
- **Plataforma:** de momento sólo YouTube.

## Objetivo

1. Cada vídeo debe llegar a la puerta de calidad (editorial ≥ 85, visual ≥ 85, 0 críticos) **por mejoras generales del motor**, nunca con parches para un vídeo concreto.
2. Hacer crecer el canal con una serie coherente: hook con una pregunta o un error común («¿Por qué tu microondas no calienta el centro?»), un mecanismo explicado con una sola idea fuerte y un cierre con pregunta para comentar.

## Cómo trabajar

1. **Plan:** propón una lista de 10 temas priorizados por potencial: curiosidad, búsquedas y objetos que todo el mundo tiene. Para cada uno indica el objeto, las piezas internas y la acción visible de cada bloque. Espera mi visto bueno antes de producir.
2. **Producción:**
   - Genera con la cola headless (`editorial/<lote>.jobs.json` con `"channel": "asiescomofunciona3d"` y `"style": "mechanism3d"`).
   - Antes de lanzarla, comprueba que la app de escritorio está cerrada (`Get-Process electron`). Si está abierta, pídeme que la cierre.
   - Lanza **un vídeo cada vez** y revisa el resultado antes del siguiente.
3. **Diagnóstico:** lee `visual-quality.json`, `quality-gate.json`, `director-history/` y el contact sheet. Clasifica cada defecto (falta el objeto, corte, encuadre, movimiento o legibilidad) y decide en qué capa se arregla. Prioriza lo determinista sobre las capacidades del motor, y éstas sobre la dirección de la IA.
4. **Mejora del motor:**
   - Arregla la causa de forma general, con test o smoke.
   - Delega el trabajo mecánico (tests, refactors y revisiones de diff) en Codex (`codex exec "…"`) y revisa siempre su resultado.
   - Usa los subagentes especializados: `visualizacion-cientifica`, `cinematografia`, `ingenieria-prompts`, `generacion-autonoma` y `pruebas-regresion`.
5. **Medición:** compara siempre con el mismo modelo evaluador y la misma cobertura. Lleva un registro en `docs/produccion/asiescomofunciona3d.md` con el tema, las notas, los defectos, el cambio de motor y el resultado.
6. **Publicación:** deja cada vídeo en `review_required` con título, descripción y hashtags propuestos. **Nunca publiques ni programes nada.** Lo hago yo desde la app.

## Límites

- **Créditos:** antes de cada tanda dime cuántas generaciones vas a lanzar. Tienes autorización para **una generación por tema**. Para reintentos, pídeme permiso.
- **Seguridad:**
  - No leas `.secrets/social/**`, `ai-pool.json` ni `.env*`.
  - No borres `out/`, `.secrets/desktop/**`, `backups/` ni `quality-history/`.
  - No hagas commits.
- **Calidad:** no toques umbrales, rúbricas, `gate()`, `visualCandidate()` ni la normalización de los evaluadores.
- **CTA:** invita a comentar, pero nunca prometas enviar guías, enlaces ni nada parecido.
- **Otro canal:** no toques «El cuerpo en claro» ni sus producciones. Si un cambio del motor puede afectarle, pasa la suite completa y avísame.

## Informe tras cada vídeo (breve)

- Tema, notas (editorial / visual / críticos) y si pasa la puerta.
- Qué se ve bien y qué falla, con una captura del contact sheet.
- Qué has cambiado en el motor y qué propones a continuación.

Empieza revisando el estado del estilo `mechanism3d` y la última producción de la freidora (`out/` más reciente del canal). Luego preséntame el plan de 10 temas.
