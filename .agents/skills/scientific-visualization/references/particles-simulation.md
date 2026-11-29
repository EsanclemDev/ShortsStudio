# Partículas y simulaciones deterministas

## Cómo funciona hoy (`src/engine/particles/`)

- `ParticleSystem.tsx`: un `InstancedMesh`; los datos por partícula (`x,y,z,phase,speed,size,angle`) se generan con `createRandom(seed)` (LCG `1664525·s + 1013904223`) en `useMemo`.
- `ParticleMotion.getParticlePose(p, motion, t, speed, spread, direction)`: **forma cerrada** de `t`. `rise` y `fall` hacen *wrap* en el rango de `spread`, de modo que el flujo es infinito sin estado.
- Presets de tamaño y color en `ParticlePresets.ts`.

Toda simulación nueva debe seguir una de estas dos estrategias:
1. **Forma cerrada**: `pose = f(datos_i, t)`. Ideal, barata y sin límite de duración.
2. **Bake**: integrar con paso fijo `dt = 1/fps` desde `t=0` en `useMemo` (entradas fijas ⇒ salida fija) e indexar por frame. Para colisiones o interacción entre partículas.

## Técnicas a incorporar

### Flujo por un conducto (prioridad alta)
Cada partícula tiene un parámetro `u_i(t) = frac(u0_i + v_i·t / L)` sobre una curva `CatmullRomCurve3` (el vaso), y un desplazamiento radial `r_i·(cos θ_i, sin θ_i)` en el marco de Frenet. Perfil de velocidad parabólico (Poiseuille): `v_i = v_max·(1 − (r_i/R)²)`. Desbloquea sangre, linfa, alimento por el intestino, aire por la tráquea.
Contrato: `particles.motion:'path'` + `path:{points, radius}`.

### Difusión (movimiento browniano determinista)
Paseo aleatorio con un hash por `(i, paso)`: `x_i(t) = x0_i + Σ_{k<⌊t/Δ⌋} σ·g(hash(i,k))` con interpolación suave entre pasos. Con un gradiente de concentración, añade una deriva `D·∇c`. Para ósmosis y gases en los alvéolos.

### Campo de flujo con curl noise
`v = ∇ × ψ(x)`, con ψ un ruido 3D sembrado: flujo sin divergencia, de aspecto fluido, sin acumulaciones. Integración con bake (≤ 600 frames × N ≤ 2000). Para el humo de la respiración, la dispersión de un fármaco o un remolino de nutrientes.

### Atracción a un objetivo (absorción)
`p_i(t) = mix(p0_i, target, ease(clamp((t − t_i)/T)))` + espiral `rot(ω t)·(1 − progreso)`. Moléculas que entran en un receptor, glucosa que entra en la célula. Forma cerrada.

### Emisión por eventos (burst sincronizado)
Partículas que nacen en `t_e` (el beat de la narración) con velocidad radial y gravedad: `p = p0 + v·τ + ½gτ²`, con `τ = t − t_e ≥ 0`, y `opacity` que cae con `τ`. Liberación de un neurotransmisor o explosión de energía.

### Enjambre o boids (bake)
Separación, alineación y cohesión con paso fijo. Bacterias, células inmunitarias que rodean a un patógeno.

### Partículas sobre superficies
Muestreo determinista de puntos sobre la geometría (triángulos ponderados por área con una semilla). Recubrimiento de placa, receptores en la membrana, grasa en un vaso.

## Reglas visuales

- Densidad: el protagonista debe seguir siendo legible; con más de ~300 partículas en un plano medio, baja la opacidad o el tamaño.
- El tamaño de partícula es ≥ 0,02 de la altura del encuadre o no se percibe en el móvil.
- La dirección del flujo coincide con la causalidad narrada (hacia el órgano que recibe).
- La semilla es explícita y estable por entidad: dos renders deben ser idénticos.

Tests: dos llamadas a la función de pose con el mismo `(seed, t)` deben devolver valores idénticos, y el bake de N frames debe dar el mismo hash en dos ejecuciones.
