# Cantidades, medidores y comparaciones

## Componentes existentes (`src/engine/effects/screen/`)

- `AnimatedMeter` / `EnergyMeter`: nivel 0..1 animado. Son los mejores para “sube y baja”.
- `ProgressComparison`: dos barras o estados comparados.
- `RepCounter`: contador ligado a `workout` (reps, periodo).
- `text` / `label`: texto en pantalla o anclado en 3D.

## Reglas

1. **Escala con referente**: “20 g de azúcar = 5 cubos junto a una lata”. Mejor que el número solo.
2. **Comparación simultánea** cuando hay dos condiciones: lado a lado, con la misma escala y el mismo origen. Barras que empiezan en 0.
3. **Cambio, no valor**: anima de A a B con easing; el espectador recuerda el movimiento.
4. **Unidad visible** una sola vez y grande; el resto, iconos contables.
5. **Sin precisión falsa**: redondea como en el guion (“casi el doble”, no “1,93×”) salvo que la cifra exacta sea la idea.

## Técnicas a incorporar

- **Gráfico de líneas 3D animado** (trazado progresivo de un `tube` sobre puntos de datos del guion): curvas de glucemia, frecuencia cardiaca y fatiga.
- **Isotipo** (pictograma de N figuras) con instancias y resaltado de k: riesgo relativo.
- **Termómetro o manómetro procedural** como componente generado reutilizable: presión, temperatura, inflamación.
- **Etiqueta de escala** (“×1000”) en los cambios de nivel micro ↔ macro.
