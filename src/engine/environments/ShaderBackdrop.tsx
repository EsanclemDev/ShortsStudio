import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";

// Fondos de shader animados con el reloj de Remotion (deterministas: mismo fotograma, misma imagen).
// GLSL adaptado de Paper Shaders (© Paper Design, Apache-2.0, https://github.com/paper-design/shaders):
// neuro-noise (red de neuronas; algoritmo original de @zozuar), metaballs (gotas que se funden) y mesh-gradient (degradado vivo).
// Cambios: GLSL ES 1 para three, ruido por hash en vez de textura, colores desde el entorno de la escena. Ver THIRD_PARTY_NOTICES.md.
export const BACKDROPS = ["neuro", "blobs", "mesh"] as const;
export type BackdropKind = (typeof BACKDROPS)[number];

const vertexShader = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const head = /* glsl */ `
uniform float u_time; uniform vec3 u_back; uniform vec3 u_mid; uniform vec3 u_front; uniform vec2 u_aspect;
varying vec2 vUv;
vec2 rotate(vec2 uv, float th){ return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv; }
float hash11(float p){ p = fract(p * 0.3183099) + 0.1; p *= p + 19.19; return fract(p * p); }
`;

const FRAG: Record<BackdropKind, string> = {
  neuro: head + /* glsl */ `
float neuroShape(vec2 uv, float t){
  vec2 sine_acc = vec2(0.), res = vec2(0.); float scale = 8.;
  for (int j = 0; j < 15; j++){
    uv = rotate(uv, 1.); sine_acc = rotate(sine_acc, 1.);
    vec2 layer = uv * scale + float(j) + sine_acc - t;
    sine_acc += sin(layer); res += (.5 + .5 * cos(layer)) / scale; scale *= 1.2;
  }
  return res.x + res.y;
}
void main(){
  vec2 uv = (vUv - .5) * u_aspect * 1.6;
  float n = neuroShape(uv, .5 * u_time);
  n = 1.3 * n * n; n = pow(n, .7 + 6. * .3); n = min(1.4, n);
  vec3 c = mix(u_mid, u_front, smoothstep(.7, 1.4, n));
  float a = clamp(n, 0., 1.);
  gl_FragColor = vec4(c * n + u_back * (1. - a), 1.);
}`,
  blobs: head + /* glsl */ `
float noise1(float x){ float i = floor(x), f = fract(x); return mix(hash11(i), hash11(i + 1.), f * f * (3. - 2. * f)); }
void main(){
  vec2 uv = (vUv - .5) * u_aspect + .5;
  float t = .2 * (u_time + 2503.4), total = 0.; vec3 col = vec3(0.);
  for (int i = 0; i < 9; i++){
    float fi = float(i), ang = 6.2831853 * fi / 9., sp = 1. - .2 * fi / 9.;
    vec2 pos = vec2(.5) + .9 * (vec2(noise1(ang * 10. + fi + t * sp), noise1(ang * 20. + fi - t * sp)) - .5);
    float s = pow(1. - clamp(.5 * length(uv - pos), 0., 1.), 45. - 30. * .8);
    s = smoothstep(0., 1., s);
    col += (mod(fi, 2.) < 1. ? u_mid : u_front) * s; total += s;
  }
  col /= max(total, 1e-4);
  float edge = smoothstep(.4, .43, total);
  gl_FragColor = vec4(mix(u_back, col, edge), 1.);
}`,
  mesh: head + /* glsl */ `
vec2 getPosition(int i, float t){
  float a = float(i) * .37, b = .6 + fract(float(i) / 3.) * .9, c = .8 + fract(float(i + 1) / 4.);
  return .5 + .5 * vec2(sin(t * b + a), cos(t * c + a * 1.5));
}
void main(){
  vec2 uv = vUv; float t = .5 * (u_time + 41.5);
  float center = 1. - smoothstep(0., 1., length(uv - .5));
  for (float i = 1.; i <= 2.; i++){
    uv.x += .8 * center / i * sin(t + i * .4 * smoothstep(0., 1., uv.y)) * cos(.2 * t + i * 2.4 * smoothstep(0., 1., uv.y));
    uv.y += .8 * center / i * cos(t + i * 2. * smoothstep(0., 1., uv.x));
  }
  vec3 cols[4]; cols[0] = u_back; cols[1] = u_mid; cols[2] = u_front; cols[3] = mix(u_back, u_mid, .5);
  vec3 col = vec3(0.); float tw = 0.;
  for (int i = 0; i < 4; i++){ float w = 1. / (pow(length(uv - getPosition(i, t)), 3.5) + 1e-3); col += cols[i] * w; tw += w; }
  gl_FragColor = vec4(col / tw, 1.);
}`,
};

/** Colores del fondo: fondo = horizonte oscurecido, medio = acento, frente = acento aclarado. */
export const backdropColors = (base: string, accent: string) => [
  new THREE.Color(base).multiplyScalar(0.45),
  new THREE.Color(accent).lerp(new THREE.Color(base), 0.25),
  new THREE.Color(accent).lerp(new THREE.Color("#ffffff"), 0.55),
];

// Plano detrás de todo (dentro de la esfera del cielo, radio 60), sin niebla ni escritura de profundidad.
export const ShaderBackdrop: React.FC<{ kind: BackdropKind; accent?: string; base?: string }> = ({ kind, accent = "#7dd3fc", base = "#1e293b" }) => {
  const frame = useCurrentFrame(), { fps, width, height } = useVideoConfig();
  const uniforms = useMemo(() => {
    const [b, m, f] = backdropColors(base, accent);
    return { u_time: { value: 0 }, u_back: { value: b }, u_mid: { value: m }, u_front: { value: f }, u_aspect: { value: new THREE.Vector2(1, height / width) } };
  }, [accent, base, width, height]);
  uniforms.u_time.value = frame / fps;
  return (
    <mesh position={[0, 6, -30]} renderOrder={1}>
      <planeGeometry args={[60, 60 * (height / width)]} />
      <shaderMaterial key={`${kind}|${base}|${accent}`} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={FRAG[kind]} depthWrite={false} fog={false} />
    </mesh>
  );
};
