# Técnicas externas revisadas (guardados de Instagram, 2026-12-09)

Revisión de los repositorios citados en los guardados de @elcuerpoenclaro. Cada uno se clonó y se leyó su licencia el 2026-12-09.
Aquí no se ha copiado código ni texto de terceros. Lo que entra al motor está reescrito y lleva la atribución de las técnicas MIT de las que parte.

## Veredicto

| Repo | Licencia | ¿Entra? | Qué se toma / por qué se descarta |
|---|---|---|---|
| [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) | MIT | **Sí, como técnica** | Personajes 2D (tarjetas) en un mundo 3D con three.js dentro de Remotion, render local sin IA de vídeo. Se toman la cadena de *look* (tinta, DOF por beat, bloom, grade), las reglas de cámara y el QA de frames. **No** se usan sus `references/` (frames de un canal ajeno estudiado en privado) ni los props de Kenney (assets externos, prohibidos en el motor). → [render-local-threejs-remotion.md](render-local-threejs-remotion.md) |
| [JohnHeibel/ClaudeAnimationBase](https://github.com/JohnHeibel/ClaudeAnimationBase) | MIT (el personaje Clawd **no**) | **Sí, como técnica** | 31 emociones que cambian con anticipación, entrecerrado, toma y sobreimpulso; *boil* de línea sembrado por elemento; reglas de *timing* («una lectura cada vez»), anti-*twinning* y transiciones. Clawd es de Anthropic y no tiene licencia: no puede salir en la serie. → `src/engine/animations/acting.ts` + skill `procedural-animation/references/acting-and-timing.md` |
| [JohnHeibel/PDoomVideo](https://github.com/JohnHeibel/PDoomVideo) («pdoom-video») | Sin licencia | Sólo referencia | Es el vídeo del que nace ClaudeAnimationBase. Sin licencia no se puede reutilizar. Lo útil ya está en la base MIT. |
| [Vincentwei1021/mg-styles-15](https://github.com/Vincentwei1021/mg-styles-15) | MIT (fuentes y samples con la suya) | **Sí, como método** | 15 estilos de motion graphics (flat vector, line art, isométrico, 3D, cel-boil, collage, synthwave, píxel, HUD…) hechos con código y renderizados en local con Chrome + FFmpeg. Se toma el **bucle de jurado**: otro modelo puntúa el corte por dimensiones y da arreglos con tiempo y números, y se corrige una ronda más. Encaja con nuestra revisión visual. |
| [joeseesun/opus-video-prompts](https://github.com/joeseesun/opus-video-prompts) | Sin licencia | Sólo referencia | 54 casos de prompts para vídeo por código. Sin licencia no se copia nada. Se puede leer como inspiración. |
| [paper-design/shaders](https://github.com/paper-design/shaders) | Apache-2.0 | **Sí, documentado (sin dependencia nueva)** | Fondos animados GLSL (mesh gradient, grain, god rays, water, voronoi…). Son deterministas con `speed={0}` y `frame={ms}`, así que sirven en Remotion. No se añade el paquete todavía porque está en 0.0.x y rompe API. → ver la guía de render |
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | Apache-2.0 | Opcional, fuera del motor | HTML/CSS/JS → MP4 determinista, con CLI local gratis. Se solapa con Remotion. Sirve para piezas de motion graphics sueltas (intros, cartelas). Su Studio web usa cuenta y créditos de HeyGen: no usarlo sin autorización. |
| [ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp) | GPL-3.0 desde 2.4.0 (MIT hasta 2.3.4) | **Sí, fuera del motor** | Claude controla Blender en el PC. Útil para decorados de Los Obsoletos. Tiene telemetría (desactivarla) y generadores de pago (Meshy, Hyper3D, Tripo…), que no se usan sin autorización. → [blender-mcp.md](blender-mcp.md) |
| Poly Haven (vía Blender MCP) | CC0 | Sólo en Blender local | HDRI, texturas y modelos CC0. Valen para escenas locales de Los Obsoletos. **Nunca** en `assets/` ni en el motor de ShortsStudio (regla 1: nada de assets externos). |
| [kevinbadi/blender-skills](https://github.com/kevinbadi/blender-skills) («Blender Skills») | Sin licencia | Descartado | Depende de la API de pago de Meshy y no tiene licencia. Las recetas de cámara (turntable, crane, slow zoom) ya están en la skill `cinematography`. |
| [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) | Código MIT, docs y prompts **CC BY-NC 4.0** | Descartado | Lo valioso (las guías de 66 estilos) es no comercial, y el canal se monetiza. Incluye a Clawd. |
| [LPengYang/MotionClone](https://github.com/LPengYang/MotionClone) (= Bujiazi/MotionClone) | Sin licencia | Descartado | Transferencia de movimiento por difusión (AnimateDiff). Necesita una GPU grande, no tiene licencia y no encaja con el render procedural determinista. |

## Qué se ha añadido al repo

- `src/engine/animations/acting.ts`: actuación como funciones puras del tiempo (`actingAt`, `boil`, `holdCreep`, `glide`, `impactKick`, `overlap`, `phaseOf`). Smoke: `tools/ai/acting-smoke.ts` (registrado en `tools/check.mjs`).
- `.agents/skills/procedural-animation/references/acting-and-timing.md`: reglas de actuación y *timing* y cómo usar el módulo.
- `docs/tecnicas-externas/render-local-threejs-remotion.md`: guía de render local «2D en mundo 3D», fondos con Paper Shaders y bucle de jurado.
- `docs/tecnicas-externas/blender-mcp.md`: notas de uso de Blender MCP en el PC de Enrique.

## Pendiente (no hecho aquí)

- Conectar `actingAt` a `CartoonCharacter3D` (hoy `expression` cambia de golpe). Cambia el aspecto de producciones existentes, así que necesita una medición visual comparable antes y después.
- Añadir a `render-audit.cjs` la detección de frames congelados y de *pops* (saltos de un frame), como el QA de claude-animated-shorts.

## Atribución

Técnicas adaptadas de *claude-animated-shorts* (© 2026 Mr omi, MIT), *ClaudeAnimationBase* (© 2026 John Heibel, MIT) y *mg-styles-15* (© 2026 Vincentwei1021, MIT). Paper Shaders (paper-design), Apache-2.0: si se añade como dependencia, conservar su `NOTICE` («Powered by Paper Shaders»).
