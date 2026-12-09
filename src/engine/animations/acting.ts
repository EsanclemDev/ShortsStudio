// Actuación de personaje como funciones puras del tiempo (deterministas, sin estado).
// Técnicas adaptadas de ClaudeAnimationBase (John Heibel, MIT) y claude-animated-shorts (mromidev, MIT):
// cambio de emoción con anticipación → toma → sobreimpulso, "boil" de línea sembrado por elemento,
// deriva de cámara en los planos fijos y sacudidas de impacto. Ver docs/tecnicas-externas/.
// Todo depende sólo de t (segundos) o del frame: no usar Math.random ni Date.now aquí.

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smoothstep = (x: number) => {const p = clamp01(x); return p * p * (3 - 2 * p);};
export const smootherstep = (x: number) => {const p = clamp01(x); return p * p * p * (p * (p * 6 - 15) + 10);};
/** Sale del reposo y se pasa de 1 antes de asentarse (backOut clásico). */
export const backOut = (x: number, s = 1.70158) => {const p = clamp01(x) - 1; return 1 + p * p * ((s + 1) * p + s);};

/** Hash entero → [0,1). Estable entre ejecuciones y plataformas. */
export const hash01 = (n: number) => {
  let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
/** Semilla estable a partir de un texto (id de entidad, parte…). */
export const seedOf = (key: string) => {let h = 2166136261; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619); return h >>> 0;};

export type ActingKey<E extends string = string> = {at: number; emotion: E; take?: number};
export type ActingState<E extends string = string> = {
  /** Emoción que se ve en este instante (cambia en el pico del entrecerrado). */
  emotion: E;
  /** Emoción anterior y peso de mezcla 0→1 hacia `emotion` (para color/postura). */
  from: E; mix: number;
  /** 0..1: entrecerrar ojos/aplastar justo antes del cambio (anticipación). */
  squint: number;
  /** Escala multiplicativa de la toma: <1 aplasta en la anticipación, >1 estira en la toma, vuelve a 1 con rebote. */
  takeScale: number;
  /** Segundos desde la última clave (para idles propios de cada emoción). */
  since: number;
};

export type ActingOptions = {anticipation?: number; take?: number; settle?: number; amount?: number};

/**
 * Cambios de emoción actuados: nunca un salto seco de cara entre dos frames.
 * Alrededor de cada clave: anticipación (entrecierra y aplasta), cambio de cara en el pico,
 * toma (estira) y asentamiento con sobreimpulso. `keys` debe ir ordenado por `at`.
 */
export function actingAt<E extends string>(t: number, keys: readonly ActingKey<E>[], opts: ActingOptions = {}): ActingState<E> {
  if (!keys.length) throw new Error('actingAt: se necesita al menos una clave');
  const ant = Math.max(1e-3, opts.anticipation ?? .12), tk = Math.max(1e-3, opts.take ?? .18), st = Math.max(1e-3, opts.settle ?? .45);
  const amount = opts.amount ?? 1;
  let i = 0;
  while (i + 1 < keys.length && t >= keys[i + 1].at - ant * .5) i++;
  const key = keys[i], prev = keys[Math.max(0, i - 1)];
  if (i === 0) return {emotion: key.emotion, from: key.emotion, mix: 1, squint: 0, takeScale: 1, since: Math.max(0, t - key.at)};
  const size = (key.take ?? 1) * amount;
  const d = t - key.at;
  let squint = 0, takeScale = 1;
  if (d < 0) { // anticipación: entrecierra y aplasta hacia el cambio
    const p = clamp01((d + ant) / ant);
    squint = smoothstep(p); takeScale = 1 - .06 * size * smoothstep(p);
  } else if (d < tk) { // toma: abre y estira
    const p = d / tk;
    squint = 1 - smoothstep(p * 2); takeScale = 1 - .06 * size + (.16 * size) * smoothstep(p);
  } else { // asentamiento: vuelve a 1 con rebote amortiguado
    const p = clamp01((d - tk) / st);
    takeScale = 1 + .1 * size * (1 - p) * (1 - p) * Math.cos(p * Math.PI * 2);
  }
  const emotion = d < -ant * .5 ? prev.emotion : key.emotion;
  return {emotion, from: prev.emotion, mix: smoothstep((d + ant * .5) / (ant * .5 + tk + st)), squint, takeScale, since: Math.max(0, d)};
}

/**
 * "Boil" de línea: variación pequeña que se re-siembra `rate` veces por segundo (12 = dibujo en doses a 24 fps).
 * Cada elemento lleva su propia semilla para que lo que se mueve no haga temblar lo que está quieto.
 * Devuelve un desplazamiento en [-amp, amp] para el componente `axis` (0,1,2…).
 */
export function boil(t: number, seed: number, amp = 1, rate = 12, axis = 0): number {
  const step = Math.floor(t * rate + 1e-9);
  return (hash01(seed * 31 + step * 7919 + axis * 104729) * 2 - 1) * amp;
}

/** Deriva de cámara en un plano fijo: ningún plano se queda quieto ≥ 4 frames. Devuelve el factor de zoom (≥1). */
export function holdCreep(framesIntoHold: number, perFrame = .0025, punch: readonly {frame: number; perFrame?: number}[] = []): number {
  let z = 1 + Math.max(0, framesIntoHold) * perFrame;
  for (const k of punch) if (framesIntoHold > k.frame) z += (framesIntoHold - k.frame) * ((k.perFrame ?? .006) - perFrame);
  return z;
}

/** Deslizamiento de cámara entre dos claves (18–40 frames recomendado) con arranque y frenada suaves. */
export function glide(frame: number, from: number, duration: number): number {
  return smootherstep((frame - from) / Math.max(1, duration));
}

/** Sacudida de impacto que decae en `decay` frames (balanceo en grados o desplazamiento). */
export function impactKick(frame: number, at: number, amp = 1, decay = 7, seed = 1): number {
  const d = frame - at;
  if (d < 0 || d >= decay) return 0;
  const sign = hash01(seed) > .5 ? 1 : -1;
  return amp * sign * (1 - d / decay) * (Math.floor(d) % 2 === 0 ? 1 : -.7);
}

/** Desfasa un movimiento por parte (arrastre / follow-through): los ojos primero, el cuerpo después. */
export const overlap = (t: number, order: number, lag = .04) => t - order * lag;

/** Evita el "twinning": fase distinta y estable por personaje o extremidad. */
export const phaseOf = (key: string) => hash01(seedOf(key)) * Math.PI * 2;
