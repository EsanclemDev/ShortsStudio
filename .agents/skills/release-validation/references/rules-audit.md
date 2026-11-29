# Auditoría de reglas obligatorias

`scripts/audit-rules.mjs` compara el árbol de trabajo (incluidos los archivos sin seguimiento) con una base (por defecto `main`). Sólo lee: no modifica nada.

| Regla (`CLAUDE.md`) | Comprobación | Severidad |
|---|---|---|
| Sin assets externos | archivos nuevos `.glb .gltf .fbx .obj .stl .png .jpg .jpeg .webp .hdr .exr .mp3 .wav .ttf .otf .woff .woff2` en `src/`, `assets/`, `public/` (salvo `public/audio/director/`, que es audio propio generado) | BLOQUEO (revisión manual si es un asset generado por el motor) |
| | URLs `http(s)://` añadidas en `src/` (fuera de comentarios de documentación) | AVISO |
| Sin soluciones por vídeo | IDs de producción (`desktop-<uuid>`) o UUIDs literales añadidos en `src/`, `desktop/`, `tools/` (excepto tests y fixtures) | BLOQUEO |
| No relajar validaciones | archivos protegidos **modificados**: `desktop/production-policy.cjs`, `desktop/quality.cjs`, `desktop/visual-quality.cjs`, `desktop/frame-evidence.cjs`, `desktop/editorial.cjs`, `desktop/editorial-specification.txt`, `desktop/construction-normalizer.cjs`, `desktop/construction-integrity.cjs` | BLOQUEO hasta justificación explícita (si el archivo es **nuevo** respecto a la base: AVISO, revisar en conjunto) |
| | líneas con `assert` eliminadas en `*.test.cjs` y `*-smoke.ts`; `test.skip`, `.only`, `{skip:true` añadidos | BLOQUEO |
| | `{skip: <condición>}` añadido | AVISO (válido sólo si la condición es de entorno, p. ej. una dependencia opcional ausente) |
| | cambio de los literales `85`, `MAX_TOLERANCE` o `weights` en los archivos protegidos | BLOQUEO |
| No borrar datos | `fs.rm`, `rmSync`, `unlink`, `rmdir`, `rm -rf` añadidos en `desktop/`, `tools/`, `scripts/` (excluye tests y smokes, que limpian sus temporales) | AVISO (revisar el destino: `out/`, `.secrets`, `backups`, `quality-history`, `learning`) |
| Secretos | rutas `.secrets/`, `.env`, `token.json` añadidas al índice; patrones `AIza…`, `sk-…`, `Bearer …` en el diff | BLOQUEO |
| Dependencia de runtime | `review-fix/check.cjs` sigue existiendo | BLOQUEO |

Falsos positivos posibles: un test que mejora una aserción (eliminar y reescribir) aparece como “assert eliminado”. Revisa el contexto y decláralo en el veredicto.
