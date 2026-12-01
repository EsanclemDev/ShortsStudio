// Marcha frontal del muñeco 2D (caminar/correr hacia cámara). El SVG está de frente, así que la flexión de cadera/rodilla y el
// balanceo de brazos son sagitales y se ven escorzados (Character.tsx: segmento·cos(ángulo)). La cadera baja lo que acorta la
// pierna de apoyo (hipDrop), con lo que su pie no se mueve; al correr, entre despegue y apoyo hay fase de vuelo parabólica.
// Curvas de ángulos (grados) por fase del ciclo de una pierna, 0 = contacto de talón; biomecánica de referencia (skill biomechanics),
// con la rodilla de balanceo al caminar algo exagerada (75° frente a ~60° reales) para que se lea de frente.

type Keys = [number, number][];
export type Gait = { period: number; stance: number; hip: Keys; knee: Keys; arm: number; elbow: number; flight: number };

export const WALK: Gait = {
  period: 1.0, stance: 0.6, arm: 22, elbow: 18, flight: 0,
  hip: [[0, 20], [0.5, -10], [0.62, -2], [0.75, 22], [0.87, 30], [1, 20]],
  knee: [[0, 4], [0.12, 15], [0.4, 4], [0.62, 45], [0.72, 75], [0.88, 22], [1, 4]],
};
export const RUN: Gait = {
  period: 0.66, stance: 0.35, arm: 38, elbow: 85, flight: 14,
  hip: [[0, 25], [0.35, -15], [0.5, -2], [0.8, 45], [1, 25]],
  knee: [[0, 18], [0.15, 40], [0.35, 15], [0.6, 105], [0.82, 70], [0.95, 22], [1, 18]],
};

const LEG = 95;   // muslo y pantorrilla del SVG (proyección vertical sin flexión)
const rad = (d: number) => (d * Math.PI) / 180;
const frac = (x: number) => x - Math.floor(x);

// Interpolación coseno entre claves: derivada nula en cada clave y bucle exacto (la clave 1 repite la 0).
export function sample(keys: Keys, p: number): number {
  const u = frac(p);
  for (let i = 1; i < keys.length; i++) {
    const [a, va] = keys[i - 1], [b, vb] = keys[i];
    if (u <= b) { const s = (1 - Math.cos(Math.PI * (u - a) / (b - a))) / 2; return va + (vb - va) * s; }
  }
  return keys[keys.length - 1][1];
}

/** Proyección vertical de la pierna (px) con flexión sagital de cadera `h` y rodilla `k`. */
export const legLength = (h: number, k: number) => LEG * Math.cos(rad(h)) + LEG * Math.cos(rad(h - k));

/** Altura de la cadera sobre el suelo (px) en la fase `p` de la pierna izquierda; la derecha va media vuelta detrás. */
export function hipHeight(g: Gait, p: number): number {
  const len = (q: number) => legLength(sample(g.hip, q), sample(g.knee, q));
  const pl = frac(p), pr = frac(p + 0.5);
  // Con algún pie en apoyo, manda la pierna más larga: si la de balanceo llega antes al suelo, el talón de apoyo se despega (no se hunde).
  if (pl < g.stance || pr < g.stance) return Math.max(len(pl), len(pr));
  // Vuelo: parábola desde el despegue de una pierna hasta el contacto de la otra, con ápice `flight` px sobre la recta.
  const q = pl >= g.stance && pl < 0.5 ? pl : pr, u = (q - g.stance) / (0.5 - g.stance);
  const h0 = len(g.stance), h1 = len(0);
  return h0 + (h1 - h0) * u + 4 * g.flight * u * (1 - u);
}

export function frontalGait(g: Gait, time: number) {
  const p = time / g.period, pl = frac(p), pr = frac(p + 0.5);
  // Brazo en oposición: adelante cuando la pierna contraria llega adelante (contacto de talón).
  const armL = g.arm * Math.cos(2 * Math.PI * (pr - 0.95)), armR = g.arm * Math.cos(2 * Math.PI * (pl - 0.95));
  return {
    leftHipFlex: sample(g.hip, pl), rightHipFlex: sample(g.hip, pr),
    leftKneeFlex: sample(g.knee, pl), rightKneeFlex: sample(g.knee, pr),
    leftArmSwing: armL, rightArmSwing: armR,
    // El codo se dobla algo más al ir el brazo adelante.
    leftElbowFlex: g.elbow + Math.max(0, armL) * 0.4, rightElbowFlex: g.elbow + Math.max(0, armR) * 0.4,
    hipDrop: 2 * LEG - hipHeight(g, p),
  };
}
