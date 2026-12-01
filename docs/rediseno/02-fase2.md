# Rediseño · Fase 2: limpieza y cimientos (hecha 2026-11-30)

## Resumen
- **Raíz limpia.** He movido a `archive/` 75 elementos (nada borrado; los versionados con `git mv`):
  - 29 instaladores `install-*.cjs` y 24 carpetas de parches ya aplicados;
  - 2 backups `.quality-gate-*`;
  - 5 README antiguos;
  - volcados de contratos, tarballs, logs y artefactos sueltos.
  Antes, un grep confirmó que nada vivo los importa. `review-fix/` y `review-batch/` se quedan.
- **Fuente de verdad del estudio en `studio/`:**
  - perfiles de los 3 canales con sus alias heredados (`elcuerpoenclaro`);
  - `safe-zones.json` por plataforma;
  - las rúbricas `script@1` y `visual@1`.
- **`tools/studio/studio.cjs`** reúne estas funciones:
  - `channel()`;
  - `rubric()`;
  - `layout(aspect, platforms)`: une las zonas tapadas y da las posiciones de los overlays y la caja del sujeto. Reproduce los valores que ya usa el Short y los de 16:9;
  - `lock()` con caducidad, que recupera locks vencidos de procesos muertos sin robar los vivos;
  - `voiceCharsToday()`, `assertVoiceBudget()` y `recordCost()`.
- **`CLAUDE.md`** actualizado: los parches están en `archive/` y el rediseño en `docs/rediseno/`.

## Archivos
- **Nuevos:**
  - `archive/` (con su README);
  - `studio/channels/{el-cuerpo-en-claro,asiescomofunciona3d,los-obsoletos}.json`;
  - `studio/safe-zones.json`;
  - `studio/rubrics/{script@1,visual@1}.json`;
  - `tools/studio/studio.cjs`;
  - `desktop/studio-foundation.test.cjs`.
- **Modificados:** `CLAUDE.md`.

## Pruebas
- `node scripts/check-desktop.cjs --local-only`: **431/431** (5 nuevas).
- `node tools/check.mjs`: **47/47**.
- `npx tsc --noEmit`: limpio.

## Riesgos y decisiones
- **Aún no hay integración.** Por diseño, esta fase es sólo aditiva: `build.mjs`, el director y los overlays todavía **no** usan `layout()` ni el presupuesto. Eso llega en la Fase 3 (zonas seguras en el motor) y en la Fase 4 (runner).
- **Presupuesto de voz provisional.** Puse `voiceCharsPerDay: 4000` por canal (unos 8 Shorts, o 1 largo y 4 Shorts) y `voicesPerRun: 2`. Confírmalo o cámbialo antes de que el runner lo aplique.
- **La app tiene que arrancar igual.** No se movió nada que importe, pero conviene abrir `npm run desktop` una vez para confirmarlo.
