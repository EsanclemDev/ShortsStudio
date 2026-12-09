# Avisos de terceros

## Ideas de diseño
- **Emotes sobre la cabeza** (`src/engine/characters/Emote.tsx`): idea tomada de ClaudeAnimationBase, de John Heibel (MIT, https://github.com/JohnHeibel/ClaudeAnimationBase). El dibujo y el código son propios; no se ha copiado código del repo.
- **Parallax por capas** (`src/engine/environments/ParallaxLayers.tsx`): proporción de velocidades 0,03 : 1 : 1,6 tomada de una publicación de Instagram (asynkimo). Código propio.

## Código adaptado
- **Fondos de shader** (`src/engine/environments/ShaderBackdrop.tsx`): GLSL adaptado de Paper Shaders (neuro-noise, metaballs y mesh-gradient), © Paper Design, Apache-2.0, https://github.com/paper-design/shaders. Powered by Paper Shaders. Licencia y NOTICE en `licenses/paper-shaders/`. Cambios: GLSL ES 1 para three.js, ruido por hash en vez de textura, colores y tiempo del motor.

## Imágenes generadas con IA
- `public/images/escenarios/`: escenarios 2D generados con la herramienta de imágenes de Codex (OpenAI) con `tools/claude-studio/escenario.mjs`, autorizados por el usuario el 9-12-2026.

## Sonidos
- `public/audio/sfx/cc0/`: 11 efectos CC0 1.0 (Kenney y OpenGameArt). Fuente y autor de cada archivo en `public/audio/sfx/cc0/LICENSES.txt`.
