# Rediseño · Fase 3: zonas seguras en el motor (hecha 2026-11-30)

## Resumen
- **`tools/claude-studio/build.mjs` usa `studio.layout()`** para colocar subtítulos y cifras según las plataformas del formato del canal. Antes eran números fijos.
- **Short:** la salida es idéntica a la anterior salvo los cambios intencionados de la acción `climb`.
- **Largo 16:9:**
  - subtítulos a 120 px del borde (antes 110);
  - cifra en `{top:302, left:1152}`.
- **`seriesHeader` eliminado**, porque la franja superior (0–220 px) la tapa el título de Reels/Shorts.

## Decisiones
- **No he cambiado los valores por defecto de la app** (`SubtitleEngine`, `DirectorRules` «subtitles top»): son comportamiento heredado de la app de escritorio, que no usamos. La línea propia pasa siempre por `layout()`.

## Pruebas
- check-desktop 431/431, tools/check.mjs 47/47, tsc limpio.
