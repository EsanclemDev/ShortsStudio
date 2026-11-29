---
name: scientific-visualization
description: Visualización científica para ShortsStudio. Traducir mecanismos fisiológicos, bioquímicos y físicos en metáforas visuales 3D legibles en vertical; sistemas de partículas y simulaciones deterministas (difusión, flujo, ósmosis, campos, enjambres); líquidos; medidores y comparaciones; reglas de color y escala. Úsala al diseñar cómo se ve un proceso, al elegir entre partículas, líquidos, micro o componente, o al implementar una simulación nueva.
---

# Visualización científica

## Método: de afirmación a imagen

Para cada afirmación del guion:
1. **Sujeto**: ¿qué entidad cambia?
2. **Cambio de estado**: posición, tamaño, cantidad, color o forma.
3. **Causa visible**: ¿qué provoca el cambio y está en pantalla?
4. **Escala**: cuerpo, órgano, tejido, célula o molécula.
5. **Lectura**: ¿qué entiende el espectador en ≤ 2 s sin oír la voz?

Si falta (3) la imagen es decorativa; si falta (2) es estática. Ambos casos penalizan `semantic` y `dynamism`.

## Capacidades actuales

Partículas `water, bubble, sodium, blood, energy, dust` con movimientos `float, rise, fall, flow, orbit, burst` (forma cerrada de t, sembradas). Líquidos (`liquid`: fill, drain, wave, pulse; `liquidStream` from → to con curvatura). Micro (`cell, redBloodCell, waterMolecule, sodiumIon, bacteria, virus, muscleFiber, atp, adp, phosphocreatine`). Escenas `MuscleEnergyScene` y `OsmosisScene` (isotonic, hypotonic, hypertonic). Efectos `glow, shockwave, arrow, label` y pantallas `repCounter, EnergyMeter, ProgressComparison, AnimatedMeter`.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Catálogo de metáforas por tipo de mecanismo | `references/visual-metaphors.md` |
| Partículas y simulaciones deterministas (actuales y a incorporar) | `references/particles-simulation.md` |
| Medidores, comparaciones, gráficos y cantidades | `references/quantities-comparisons.md` |

Paleta de conceptos → `threejs-r3f/references/materials-lighting.md` §Color. Estructuras anatómicas → `human-anatomy`.
