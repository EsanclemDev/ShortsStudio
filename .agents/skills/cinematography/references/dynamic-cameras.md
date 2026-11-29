# Cámaras dinámicas

Todas se expresan como `position(t)` y `lookAt(t)` puros. Hoy se escriben como `camera.tracks` (`position`, `lookAt`) con keyframes. Las propuestas futuras son modos o generadores que **emiten tracks**, para que el preflight espacial los vea.

## Movimientos con tracks (disponible)

| Movimiento | Tracks | Duración típica | Uso |
|---|---|---|---|
| Push-in (dolly in) | `position` hacia el sujeto, `lookAt` fijo | 2–4 s, easeInOut | tensión y foco en un detalle |
| Pull-out | inverso | 2–3 s | revelar el contexto o la consecuencia |
| Orbit parcial | `position` en un arco de 30–60° con 3–5 keys sobre un círculo | 3–5 s | volumen de un órgano o componente |
| Crane | `position.y` sube y `lookAt` baja levemente | 2–3 s | grandiosidad, vista general |
| Truck (lateral) | `position.x` y `lookAt.x` juntos | 2–3 s | recorrer una secuencia (proceso de izquierda a derecha) |
| Zoom de escala | push-in profundo + cambio de entorno en el corte | 1–1,5 s | entrar en el cuerpo o la célula |

Arco de órbita sin deformar el radio: los keys en ángulos `θ_k`, con `position = C + R·[sin θ, h, cos θ]`. Con ≥ 1 key cada 30° la interpolación lineal apenas se nota; lo ideal es un generador.

## Generadores a incorporar

1. **Raíl spline**: `camera.rail {points[], lookAt | lookAhead, easing}` → `CatmullRomCurve3.getPointAt(u(t))`. Movimiento fluido sin esquinas.
2. **Follow amortiguado en forma cerrada**: sigue a una entidad con retraso, `cam(t) = target(t − τ) + offset`, donde `target` se evalúa con los tracks de la entidad. Como `τ` es fijo, es determinista y no necesita estado.
3. **Autoencuadre dinámico**: `cameraPlans` que se recalcula por beat (foco A de 0 a 2 s y foco B de 2 a 4 s) con interpolación entre ambos. Implementación: N encuadres estáticos de `camera-director` + transición easeInOut de 0,6 s.
4. **Rack focus**: `DepthOfField` (`@react-three/postprocessing`) con `focusDistance` animado entre dos sujetos. Verifica el determinismo y el coste.
5. **Shake controlado**: ruido sembrado de amplitud ≤ 0,02 u y frecuencia de 8–12 Hz durante 0,3 s en un impacto (`shockwave`). Con moderación.
6. **Dutch angle**: rotación `roll` de 5–10° para “algo va mal”. Requiere `up` animable en `ConfiguredCamera`.

## Reglas

- Máximo un movimiento principal por plano; los dos ejes a la vez sólo si están motivados.
- Ritmo: los planos de menos de 1,5 s, estáticos o con un movimiento muy simple; los de más de 4 s necesitan movimiento o un evento interno.
- El preflight (`spatial.cjs`) debe ver la trayectoria: genera tracks, no lógica opaca.
