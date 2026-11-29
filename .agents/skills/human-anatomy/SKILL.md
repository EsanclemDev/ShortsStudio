---
name: human-anatomy
description: Conocimiento anatómico y técnicas de representación para ShortsStudio. Topografía de órganos en coordenadas del personaje, anatomía vinculada a articulaciones (músculos con origen/inserción en puntos del rig, nervios y vasos que siguen extremidades), vistas seccionadas y cortes, niveles de escala órgano→tejido→célula, paleta de tejidos y rigor. Úsala al crear o revisar cualquier estructura anatómica, AnatomicalJourney o corte interno.
---

# Anatomía humana para vídeo divulgativo

## Capacidades actuales

- Órganos nativos (`anatomy.type`): `brain, heart, lungs, stomach, kidneys, intestines` (`src/engine/anatomy/models/*3D.tsx`), con animaciones `static, float, rotate, heartbeat, breathing, swelling, contract, appear, warning`.
- `AnatomicalPlacement.ts`: colocación relativa al cuerpo. `AnatomicalJourney.ts`: recorrido cámara ↔ órgano (≥ 7 s, host fijo `billboard:false`, acción `idle|talk`).
- Nivel celular: `micro` y las escenas `MuscleEnergyScene` y `OsmosisScene`.
- Estructuras nuevas: componentes `generated` con `category:'anatomy'` o `constructionRequests`. Hay ejemplos en `assets/components/` (`nerve-compression-model`, `flex-fibers`, `liver`, `kidney`, `strength-neuron`…).
- Regla constructiva (`construction-knowledge.cjs`): la anatomía interna se muestra **en una vista separada con tejido, estructura y señal visible**, no como un tubo sobre el torso.

## Principios

1. **Escala explícita**: cada plano está en un nivel (cuerpo, órgano, tejido, célula o molécula). Entre niveles hay una transición que lo comunica (zoom continuo o etiqueta de escala).
2. **Contexto mínimo**: la estructura protagonista + 1–2 estructuras vecinas atenuadas que la sitúan.
3. **Topología correcta**: relaciones de delante/detrás, izquierda/derecha y arriba/abajo (`references/topography.md`).
4. **Proceso, no maqueta**: se anima lo que explica la narración (impulso, contracción, flujo, inflamación).
5. **Paleta de tejidos estable** en todo el vídeo (`references/topography.md` §Paleta).
6. **Ante la duda, no inventar**: si no se puede verificar un detalle, simplifícalo y márcalo para revisión humana.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Posición de órganos, relaciones y paleta de tejidos | `references/topography.md` |
| Músculos, tendones, huesos, nervios y vasos que siguen las articulaciones | `references/joint-linked-anatomy.md` |
| Cortes, vistas internas, capas y transparencias | `references/section-views.md` |

Geometría de las estructuras → `procedural-geometry`. Planos de recorte reales → `threejs-r3f/references/clipping-sections.md`. Metáforas de procesos → `scientific-visualization`.
