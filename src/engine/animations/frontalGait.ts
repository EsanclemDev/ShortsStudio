// Marcha frontal del muñeco 2D (caminar/correr hacia cámara). El SVG está de frente, así que la flexión de cadera/rodilla y el
// balanceo de brazos son sagitales y se ven escorzados (Character.tsx: segmento·cos(ángulo)). La cadera baja lo que acorta la
// pierna de apoyo (hipDrop), con lo que su pie no se mueve; al correr, entre despegue y apoyo hay fase de vuelo parabólica.
// Curvas de ángulos (grados) por fase del ciclo de una pierna, 0 = contacto de talón; biomecánica de referencia (skill biomechanics),
// con la rodilla de balanceo al caminar algo exagerada (75° frente a ~60° reales) para que se lea de frente.

type Keys = [number, number][];
// arm/elbow: amplitud del hombro y flexión media del codo; elbowGain: cuánto se dobla el codo por grado de braceo (adelante más, atrás menos);
// adduct: grados de aducción frontal por grado de braceo adelante (la mano cruza hacia la línea media); lean: inclinación sagital del tronco;
// raise: px que sube de forma sostenida toda la cintura escapular (< 0 la baja: al correr los hombros van bajos y relajados; 0 al caminar);
// shrug: px que sube el hombro del brazo adelantado; twist: px de desplazamiento lateral de la cintura escapular por su contra-rotación.
export type Gait = { period: number; stance: number; hip: Keys; knee: Keys; arm: number; elbow: number; elbowGain: number; adduct: number; lean: number; flight: number; shrug: number; twist: number; raise: number };

export const WALK: Gait = {
  period: 1.0, stance: 0.6, arm: 25, elbow: 35, elbowGain: 2.4, adduct: 0.5, lean: 0, flight: 0, shrug: 4, twist: 6, raise: 0,
  hip: [[0, 20], [0.5, -10], [0.62, -2], [0.75, 22], [0.87, 30], [1, 20]],
  knee: [[0, 4], [0.12, 15], [0.4, 4], [0.62, 45], [0.72, 75], [0.88, 22], [1, 4]],
};
export const RUN: Gait = {
  // period 2/3 s: 180 pasos/min y un número entero de frames por ciclo a 30 y 60 fps (bucle exacto en vídeo).
  period: 2 / 3, stance: 0.35, arm: 40, elbow: 90, elbowGain: 0.7, adduct: 0.35, lean: 14, flight: 14, shrug: 4, twist: 7, raise: -3,
  hip: [[0, 25], [0.35, -15], [0.5, -2], [0.8, 45], [1, 25]],
  // Rodilla sin clave en el contacto: llega en flexión mínima (0,93) y aterriza ya flexionándose con la tibia vertical (~26°, igual que la
  // cadera), así la carga baja la cadera desde el contacto hasta el apoyo medio (con clave en 0 la rodilla se paraba y la cadera repuntaba 2,5 px).
  knee: [[0.14, 44], [0.35, 15], [0.6, 105], [0.82, 70], [0.93, 20]],
};

const LEG = 95;   // muslo y pantorrilla del SVG (proyección vertical sin flexión)
const rad = (d: number) => (d * Math.PI) / 180;
const frac = (x: number) => x - Math.floor(x);

// Interpolación coseno entre claves: derivada nula en cada clave y bucle exacto (la clave 1 repite la 0). Si no hay claves en 0 y 1, el
// tramo de la última a la primera cruza el 0 (cíclico): la articulación pasa por el contacto con velocidad no nula.
export function sample(keys: Keys, p: number): number {
  const u = frac(p), n = keys.length;
  for (let i = 0; i <= n; i++) {
    const [a, va] = i ? keys[i - 1] : [keys[n - 1][0] - 1, keys[n - 1][1]];
    const [b, vb] = i < n ? keys[i] : [keys[0][0] + 1, keys[0][1]];
    if (u <= b && b > a) { const s = (1 - Math.cos(Math.PI * (u - a) / (b - a))) / 2; return va + (vb - va) * s; }
  }
  return keys[n - 1][1];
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

const TOE_OFF = 0.12;   // fracción de ciclo tras el despegue en que el tobillo vuelve de la flexión plantar a neutro

/** Px que la suela del pie (desfase `o`: 0 izquierdo, 0,5 derecho) debe estirarse hacia el suelo por flexión plantar. En apoyo, si su
 *  pierna escorzada es más corta que la que fija la cadera (talón despegado al final del apoyo / doble apoyo), el talón sube y la punta
 *  sigue en el suelo; de frente el pie inclinado hacia abajo se ve más alto. Tras el despegue se relaja en TOE_OFF (sin salto). */
export function toeReach(g: Gait, p: number, o: number): number {
  const q = frac(p + o), len = (x: number) => legLength(sample(g.hip, x), sample(g.knee, x));
  if (q < g.stance) return Math.max(0, hipHeight(g, p) - len(q));
  const u = (q - g.stance) / TOE_OFF;
  return u >= 1 ? 0 : Math.max(0, hipHeight(g, g.stance - o) - len(g.stance)) * (1 + Math.cos(Math.PI * u)) / 2;
}

export function frontalGait(g: Gait, time: number) {
  const p = time / g.period, pl = frac(p), pr = frac(p + 0.5);
  // Brazo en oposición: adelante cuando la pierna contraria llega adelante (contacto de talón).
  const armL = g.arm * Math.cos(2 * Math.PI * (pr - 0.95)), armR = g.arm * Math.cos(2 * Math.PI * (pl - 0.95));
  // Cintura escapular en contra-rotación con la pelvis: el hombro del brazo adelantado se protrae (hacia la línea media) y sube un poco;
  // el atrasado se retrae (hacia fuera) y baja algo. Suave (sin max) y con elevación media pequeña: tensión rítmica, no hombros encogidos.
  const sL = armL / g.arm, lift = (s: number) => g.raise + g.shrug * (0.65 * s + 0.35 * s * s);
  return {
    leftHipFlex: sample(g.hip, pl), rightHipFlex: sample(g.hip, pr),
    leftKneeFlex: sample(g.knee, pl), rightKneeFlex: sample(g.knee, pr),
    leftArmSwing: armL, rightArmSwing: armR,
    // De frente el braceo sagital se ve sólo por el codo: adelante se dobla más (antebrazo escorzado, la mano sube; al correr pasa
    // de 90° y la mano sube hasta el pecho), atrás se estira (la mano baja junto a la cadera). Al caminar está exagerado como la rodilla.
    leftElbowFlex: Math.max(5, g.elbow + g.elbowGain * armL), rightElbowFlex: Math.max(5, g.elbow + g.elbowGain * armR),
    // Aducción frontal (Character: leftArm < 0 / rightArm > 0 acerca el brazo a la línea media) sólo con el brazo adelantado.
    leftArm: -4 - g.adduct * Math.max(0, armL), rightArm: 4 + g.adduct * Math.max(0, armR),
    // El antebrazo adelantado apunta arriba/hacia cámara: girarlo hacia fuera del cuerpo en el plano lleva la mano hacia la línea media.
    leftElbow: 0.8 * Math.max(0, armL), rightElbow: -0.8 * Math.max(0, armR),
    leftShoulderLift: lift(sL), rightShoulderLift: lift(-sL), shoulderShift: g.twist * sL,
    trunkLean: g.lean,
    hipDrop: 2 * LEG - hipHeight(g, p),
    leftToeReach: toeReach(g, p, 0), rightToeReach: toeReach(g, p, 0.5),
  };
}

/** Vista frontal de la inclinación del tronco (grados): el tronco (de la cadera `split` a la línea de hombros `neck`, y del SVG) hacia
 *  cámara se escorza en vertical (sy) y lo de encima (hombros, cuello y cabeza) sólo baja, sin escorzarse: el corredor mantiene la
 *  cabeza erguida mirando al frente, así que la distancia hombro–oreja no se acorta (escorzarla encogía los hombros). Exagerado (el
 *  coseno real de 14° sólo acorta un 3 %) para que 10–15° se lean de frente. Sin ensanchar (sx): el pantalón haría escalón en el corte. */
export const upperBodyLean = (lean: number) => ({ sy: 1 - 0.01 * lean, split: 600, neck: 390 });
