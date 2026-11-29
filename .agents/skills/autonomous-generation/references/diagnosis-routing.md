# Diagnóstico y enrutado

## Artefactos a leer (en orden)

1. `out/desktop-<project>-<uuid>/quality-gate.json` → `pass`, `reasons`, `issues`, `editorial`, `visual`.
2. `visual-quality.json` → `score`, `categories`, `scenes[{id, score, categories, issues[{severity, problem, suggestion, category}]}]`, `pixelEvidence`, `model`, `coverage`, `folder`.
3. `editorial-report.json` → `categories[{id, score, reason, evidence}]`, `issues`, `spatial.issues`, `scoreCap` (las incidencias espaciales críticas limitan la nota).
4. `visual-quality-<uuid>/contact-sheet.png` y `report.html` (inspección humana o con Playwright).
5. `quality-history/` y `.secrets/desktop/autonomy-learning/*.json` (sólo lectura): intentos, estrategia, `accepted`, `classification`, `reason`.
6. `.secrets/desktop/production-jobs/` (sólo lectura): diario del job y motivo de parada.

Visión agregada de muchas producciones: `node .claude/skills/regression-testing/scripts/quality-baseline.mjs`.

## Clasificación (`desktop/visual-defect-router.cjs → classify`)

| Clase | Dispara con | Especialista (agente) | Skill principal |
|---|---|---|---|
| camera | `SPATIAL_*`, encuadre, recortado, fuera de plano, demasiado pequeño o cerca | `cinematografia` | `cinematography` |
| anatomy | anatomía, músculo, nervio, órgano o tejido + falta, genérico o no se ve | `anatomia-humana` | `human-anatomy` |
| motion | estático, no realiza, no se mueve, acción ausente, idle | `biomecanica` | `biomechanics`, `inverse-kinematics`, `procedural-animation` |
| composition | oclusión, superpuesto, tapa, ilegible, transición, pantalla negra, `STYLE_2D` | `cinematografia` / `visualizacion-cientifica` | `cinematography`, `scientific-visualization` |
| scene | el resto | `narrativa-audiovisual` | `visual-storytelling` |

Enruta siempre desde la **revisión aceptada actual**, nunca desde el feedback de un candidato rechazado.

## Clasificación del intento fallido (`autonomy-learning.classification`)

`infrastructure` (proveedor o red: reintentar, no aprender), `validation` (contrato: revisar el prompt o el catálogo), `evaluation` (no comparable: repetir la medida), `creative` (la idea no mejoró: cambiar de estrategia), `research` (sin fuentes).

## Preguntas de causa raíz

1. ¿El defecto se repite en ≥ 2 producciones con temas distintos? → es una capacidad que falta en el motor.
2. ¿Lo detecta algo determinista (preflight, píxeles)? Si no, ¿podría? → nueva métrica objetiva (`visual-quality`).
3. ¿La IA pidió algo imposible para el motor? → `capabilityGaps` / catálogo.
4. ¿La reparación tocó escenas sanas? → falta localidad.
