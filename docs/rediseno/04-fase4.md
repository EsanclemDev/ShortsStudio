# Rediseño · Fase 4: ContentJob y runner (hecha 2026-11-30)

## Resumen
- **`tools/studio/job.cjs`: una ficha por pieza** en `studio/jobs/<jobId>/job.json`.
  - Tiene estados explícitos y transiciones validadas: hacia delante de una en una, retrocesos de corrección, y `blocked`/`cancelled` desde cualquier estado.
  - Se guarda de forma atómica, con un lock que caduca y una copia previa en `history/`.
- **`tools/studio/run.mjs`: el runner.** Comandos:
  - `new`, `show`;
  - `advance [--dry-run]`;
  - `score script|visual`;
  - `publish (--at|--now) (--dry-run|--confirm)`;
  - `reconcile`, `index`.
  - **Etapas que se pueden reanudar.** Cada etapa guarda la huella SHA-256 de su salida. Si el guion cambia después de puntuarlo, la ficha no avanza; si las props cambian después de la QA objetiva, la nota visual no se acepta.
  - **La voz es la única etapa de pago.** Antes de pagar comprueba `assertVoiceBudget` (4000 caracteres por canal y día) y no paga si la voz ya está en caché (misma huella que `build.mjs`). El coste se registra en `COST_LEDGER.jsonl`.
  - **Puertas.** Guion < 85 vuelve a `script`; visual < 85 vuelve a `direction`. La nota visual es la QA objetiva de `qa.cjs` (40 puntos) más la valorada (60). La evidencia queda en `qa/`.
  - **Publicación idempotente por plataforma.** Si el ledger de una plataforma ya existe, no se vuelve a subir. YouTube programa con `publishAt`, Instagram usa cola `run-due` y TikTok va al inbox.
  - **`reconcile`** lee los `*-publication.json` de cada plataforma, que son la fuente de verdad.
- **`index`** genera `studio/index.json` y `E:\Operaciones\vistas\contenido.json` a partir de las fichas y de las 14 producciones heredadas, en sólo lectura. `CONTENT_LEDGER.jsonl` no se toca hasta la Fase 7.
- **`.gitignore`:** `studio/jobs/` y `studio/index.json`, que son estado local.

## Pruebas
- `desktop/studio-job.test.cjs` (2 tests nuevos).
- Dry-run supervisado sobre `escaleras-reto-25-7-2`: idea → script_review → nota 88 → voice. El dry-run imprime build y visual-check sin ejecutarlos y **no persiste el cambio de estado**.
- check-desktop 433/433, tools/check.mjs 47/47, tsc limpio.

## Riesgos
- **`publish` no se ha ejecutado de verdad.** Llama a las CLIs que ya están probadas (publish/schedule/visibility, Instagram cli, TikTok cli). La primera vez conviene pasar `--dry-run`.
