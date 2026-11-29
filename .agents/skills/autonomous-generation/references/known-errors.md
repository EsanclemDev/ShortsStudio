# Errores conocidos y recurrentes

Defectos visuales que más bajan la nota (extraídos de `out/*/visual-quality.json`):

1. **Acción solicitada no ejecutada**: el guion pide “sentado, cruzar las piernas, tocarse el muslo”. Ya existe un sistema nativo de posturas en `cartoon3d` (`src/engine/characters/BodyPosture.ts`): `posture` (stand/sit/sitCrossLegs/squat/kneel) con piernas IK, `postureFrom`/`postureDuration` para transiciones, `bodyTouch` (contacto mano→zona del cuerpo con inclinación/flexión automática) y `expression: 'confused'`. El router `motion` prueba primero `desktop/posture-intent.cjs`, que es determinista y no gasta IA. Si el candidato se rechaza, escala al servicio constructivo. Acciones que siguen sin cubrirse: caminar a un destino, tumbarse, interacciones con objetos sujetos.
2. **Personaje casi estático** durante toda la escena (`dynamism` bajo).
3. **Primer frame de escena oscuro o negro** → `PIXEL_DARK_START`/`PIXEL_BLACK` (crítico). Históricamente lo causaban `fade`/`wipe`. Ya está mitigado: `fade` mantiene la opacidad ≥ 0,9 y `local-visual-repair.cjs` convierte las transiciones visibles en `cut`. Si persiste, revisa la transición y después la entrada de las entidades y la luz. Además, `visual-defect-router` clasifica el texto "primer fotograma oscuro" como `scene` y no como `composition`: sólo reconoce "pantalla negra".
4. **Superposición y oclusión**: órganos sobre la cara del presentador, elementos recortados fuera de cuadro.
5. **Detalle anatómico ausente**: “no se muestra el nervio rodeado de tejidos”. La anatomía genérica no basta.
6. **Personaje plano (2D) en vídeo cartoon 3D** → `STYLE_2D` (crítico).
7. Composición abstracta sin entorno 3D coherente; texto inferior pequeño o cortado; cambios de fondo bruscos.

Técnicos:
- `visual-debug.log` registra un `MODULE_NOT_FOUND '../../desktop/frame-evidence.cjs'` por resolver rutas relativas a `package.json` con `createRequire`. Ahora se usa `require(join(root,'desktop/frame-evidence.cjs'))`. No reintroducir rutas relativas en `visual-check.mjs`.
- Los evaluadores IA devuelven JSON truncado o inválido (`AI_JSON_INVALID`, `finish_reason: length`): se repara con `jsonrepair` sólo si el texto cierra en `}`.
- El código de `desktop/` está minificado: editar con `Edit` usando fragmentos exactos y únicos, y validar con `node --check`.
- `.gitignore` versiona sólo `.claude/agents/` y las skills propias de `.agents/skills/`. Las `remotion-*` se reinstalan desde `skills-lock.json` y la configuración local no se sube. `.claude/skills` es un enlace simbólico con ruta absoluta: en otra máquina hay que recrearlo apuntando a `.agents/skills`.
