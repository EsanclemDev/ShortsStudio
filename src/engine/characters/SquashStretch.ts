// Squash & stretch del muñeco 2D a partir de su bote vertical (offsetY: negativo = arriba, en px del SVG).
// Estira con la velocidad y aplasta al tocar el suelo (aceleración hacia arriba). Puro y determinista.
export function squashStretch(offsetAt: (t: number) => number, t: number, dt = 0.05): { sx: number; sy: number } {
  const a = offsetAt(Math.max(0, t - dt)), b = offsetAt(t), c = offsetAt(t + dt);
  const v = (c - a) / (2 * dt), acc = (c - 2 * b + a) / (dt * dt);
  const sy = Math.min(1.1, Math.max(0.86, 1 + 2.5e-4 * Math.abs(v) - 7e-6 * Math.max(0, -acc)));
  return { sx: 1 / Math.sqrt(sy), sy };   // conserva el área aproximada sin ensanchar de más
}
