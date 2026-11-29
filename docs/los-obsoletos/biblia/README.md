# Los Obsoletos · Registros de la biblia creativa

v1.3.0 · 2026-11-29 · Generado a partir de `fuente/LOS_OBSOLETOS_Biblia_Creativa.md` (copia literal del documento de Enrique), junto con `fuente/LOS_OBSOLETOS_Claude_Code.md` (misión técnica).

## Estados

Cada entrada lleva un campo `estado`:

| Estado | Qué significa |
|---|---|
| `canon` | Decisión acordada. No se cambia sin aprobación de Enrique. |
| `borrador` | Escena o diálogo propuesto. Se conserva literal. |
| `futuro` | Idea o propuesta sin compromiso. No se usa como canon ni se revela. |
| `pendiente` | Hueco sin decidir. No se inventa. |
| `escena` | Decisión aprobada sólo para una escena concreta. No se extiende al resto de la serie. |
| `referencia-pendiente-confirmacion` | Diseño tomado de la imagen de reparto, pendiente de que Enrique lo confirme. |

## Archivos

| Archivo | Contenido |
|---|---|
| `personajes.v1.json` | Una entrada por id (`niko`, `nova`, `don-tubo`, `sinclair`, `glitch`, `magnus`, `firewall`, `max-pro`, `cass`, `zero`): diseño (biblia y reparto), personalidad, voz (voiceId reales de Don Tubo y Sinclair), muletillas, relaciones, secretos y lo que no se debe hacer. |
| `episodios.v1.json` | Serie y universo, formato y cadencia vigentes, T1 «Generación 0» capítulos 1–5 con diálogos borrador literales, sketches, teaser, reserva de títulos, escenarios y dirección artística. |
| `CONTINUITY.json` | Secretos (quién lo sabe), relaciones iniciales y, por capítulo, presentes, ubicación, batería, daños, conocimiento y hechos nuevos. |
| `gags.v1.json` | Banco de gags de T1 con `usadoEn` para no repetirlos. |
| `t2-reserva.v1.json` | Personajes y diálogos de la temporada 2. No se usan en T1. |
| `preguntas-abiertas.md` | Dudas para Enrique y decisiones ya tomadas. |
| `reconciliacion.md` | Qué coincide con el trabajo ya hecho y qué cambios se proponen. |
| `referencias/` | Imágenes de reparto (v1 original de Enrique; v2 y v3 retocadas en otro hilo). Sólo en la carpeta del proyecto, no en el repositorio. |

Verificación: las 129 citas entre comillas « » de la biblia aparecen literalmente en los JSON.

## Decisiones de Enrique ya integradas (2026-11-29)

- Cadencia: 3–4 capítulos por semana; 1–4 cortos (~60 s), desde el 5 ~2 min.
- Formato: capítulos largos en 16:9; cortes y sketches en vertical.
- El euroconector: tras el parraque, Don Tubo le tira el té encima a Sinclair (sólo para esa escena; frase de Sinclair en borrador).
- Glitch es el mejor amigo de Niko; Cass, su mejor amiga.
- Max Pro: más móvil, con tendencia a querer parecer humano. Pantalla agrietada de Niko: parte del diseño. Quitar el logo NOKIA. Glitch: consola retro genérica sin rasgos exactos de Nintendo.

## Reglas de uso

1. No modificar personalidades, diálogos clave ni secretos sin aprobación de Enrique. Los cambios se proponen en `reconciliacion.md` o en una versión nueva (`*.v2.json`), nunca editando en silencio la v1.
2. Cuando un gag o diálogo se use en un guion, añadir el id del guion a `usadoEn`.
3. Al cerrar un capítulo, rellenar su entrada en `CONTINUITY.json` con lo que realmente sale en pantalla.
4. El secreto de Magnus y Sinclair no se revela hasta que Enrique lo apruebe.

## En el repositorio

Copia en `ShortsStudio/docs/los-obsoletos/biblia/` (sin las imágenes de `referencias/`).
