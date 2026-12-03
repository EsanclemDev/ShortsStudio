import {NoBlending, NormalBlending} from 'three';
import type {Material, Object3D, WebGLProgramParametersWithUniforms, WebGLRenderer} from 'three';

/**
 * toneMapped=false marks display-referred colour (signals, glows, labels): it must reach the screen as authored.
 * The cinematic look tone-maps in post (EffectComposer turns the renderer's tone mapping off and applies ACES to the whole frame),
 * so those materials get the inverse of three's ACESFilmicToneMapping in their shader and leave the post unchanged.
 */
const ACES_IN = [[0.59719, 0.076, 0.0284], [0.35458, 0.90834, 0.13383], [0.04823, 0.01566, 0.83777]] as const; // columns, as in three
const ACES_OUT = [[1.60475, -0.10208, -0.00327], [-0.53108, 1.10813, -0.07276], [-0.07367, -0.00605, 1.07602]] as const;
const mat = (m: typeof ACES_IN | typeof ACES_OUT) => `mat3(${m.map((c) => `vec3(${c.join(', ')})`).join(', ')})`;

/** Exposure 1 (the renderer's default, the one the post uses). Pre-ACES values capped at y=0.9: near 1 the inverse explodes (x25),
 * saturated colours turn violet and additive halos burn white. */
export const INVERSE_ACES_CAP = 0.9;
export const INVERSE_ACES_GLSL = `vec3 inverseACESFilmic(vec3 color) {
  vec3 y = inverse(${mat(ACES_OUT)}) * clamp(color, 0.0, 1.0);
  y = clamp(y, 0.0, ${INVERSE_ACES_CAP.toFixed(2)});
  vec3 a = 0.983729 * y - 1.0, b = 0.4329510 * y - 0.0245786, c = 0.238081 * y + 0.000090537;
  vec3 v = (-b - sqrt(b * b - 4.0 * a * c)) / (2.0 * a);
  return max(inverse(${mat(ACES_IN)}) * v, 0.0) * 0.6;
}
`;

type V3 = [number, number, number];
const mul = (m: readonly (readonly number[])[], v: V3): V3 => [0, 1, 2].map((r) => m[0][r] * v[0] + m[1][r] * v[1] + m[2][r] * v[2]) as V3;
const inv = (m: readonly (readonly number[])[]) => {
  const [[a, b, c], [d, e, f], [g, h, i]] = m, det = a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e);
  return [[e * i - f * h, c * h - b * i, b * f - c * e], [f * g - d * i, a * i - c * g, c * d - a * f], [d * h - e * g, b * g - a * h, a * e - b * d]].map((col) => col.map((x) => x / det));
};
/** Port of three's ACESFilmicToneMapping (exposure 1), for tests. */
export const acesFilmic = (x: V3): V3 => {
  const v = mul(ACES_IN, x.map((k) => k / 0.6) as V3).map((k) => (k * (k + 0.0245786) - 0.000090537) / (k * (0.983729 * k + 0.432951) + 0.238081)) as V3;
  return mul(ACES_OUT, v).map((k) => Math.min(1, Math.max(0, k))) as V3;
};
/** Same math as INVERSE_ACES_GLSL. */
export const inverseAces = (color: V3): V3 => {
  const y = mul(inv(ACES_OUT), color.map((k) => Math.min(1, Math.max(0, k))) as V3).map((k) => Math.min(INVERSE_ACES_CAP, Math.max(0, k)));
  const v = y.map((k) => {const a = 0.983729 * k - 1, b = 0.432951 * k - 0.0245786, c = 0.238081 * k + 0.000090537;return (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a);}) as V3;
  return mul(inv(ACES_IN), v).map((k) => Math.max(0, k) * 0.6) as V3;
};

/** Blended fragments (alpha fades, additive halos) invert the premultiplied colour: ACES is not linear, so a·inverse(c) drifts hue
 * in fades (sky blue turns royal blue) while inverse(a·c)/a lands exactly on a·c over black. Same math as the blended GLSL. */
export const inverseAcesBlended = (color: V3, alpha: number): V3 => inverseAces(color.map((k) => k * alpha) as V3).map((k) => k / Math.max(alpha, 1e-4)) as V3;

/** Renderers whose frame is tone-mapped in post (set by the cinematic LensPost). */
export const POST_TONE_MAPPED = new WeakSet<WebGLRenderer>();

/** onBeforeCompile body: undo the post ACES right where three would tone-map. Pure (testable without WebGL). */
export const injectInverseAces = (shader: Pick<WebGLProgramParametersWithUniforms, 'fragmentShader'>, blended = false) => {
  const line = blended ? 'gl_FragColor.rgb = inverseACESFilmic( gl_FragColor.rgb * gl_FragColor.a ) / max( gl_FragColor.a, 1e-4 );' : 'gl_FragColor.rgb = inverseACESFilmic( gl_FragColor.rgb );';
  shader.fragmentShader = INVERSE_ACES_GLSL + shader.fragmentShader.replace('#include <tonemapping_fragment>', '#include <tonemapping_fragment>\n' + line);
};
/** Alpha takes part in blending (three blends additive even when transparent=false). */
const isBlended = (m: Material) => m.transparent || (m.blending !== NormalBlending && m.blending !== NoBlending);

const patch = (m: Material) => {
  if (m.userData.postAces) return;
  m.userData.postAces = true;
  const compile = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (shader, renderer) => {compile.call(m, shader, renderer); if (POST_TONE_MAPPED.has(renderer)) injectInverseAces(shader, isBlended(m));};
  m.customProgramCacheKey = () => key.call(m) + (isBlended(m) ? '|post-aces-inverse-blended' : '|post-aces-inverse');
  m.needsUpdate = true;
};

/** Patches every toneMapped=false material under `root` (idempotent). */
export const keepDisplayReferred = (root: Object3D) => root.traverse((o) => {
  const m = (o as Object3D & {material?: Material | Material[]}).material;
  for (const x of Array.isArray(m) ? m : m ? [m] : []) if (x.toneMapped === false) patch(x);
});
