# Suplemento: auditoría de movimiento (añadido 2026-11-28)

> Suplemento identificado. Inspirado en la rúbrica de `web-motion-auditor` (CC0), reescrito para vídeo offline; ver `docs/agent-pack-inventory.md`.

Comprobaciones por escena, con evidencia (frames o métricas) y sin puntuar lo no observado:

1. **Propósito**: ¿el movimiento principal coincide con lo que dice la narración en ese beat?
2. **Presencia de movimiento**: diferencia entre frames 0/25/50/75/100 % (métrica de movimiento de `pixel-metrics.mjs`); escena casi estática ⇒ defecto `dynamism`.
3. **Estado final legible**: el frame 100 % no muestra poses a medias ni elementos en tránsito fuera de cuadro.
4. **Competencia**: no hay dos movimientos grandes simultáneos (cámara + sujeto + partículas).
5. **Continuidad entre escenas**: dirección y velocidad compatibles en el corte; sin saltos de luz.
6. **Determinismo**: dos capturas del mismo frame son idénticas.

Informar sólo lo observado; esta lista no cambia pesos ni umbrales de la rúbrica visual.
