import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ENVIRONMENT_PRESETS} from '../environments/EnvironmentPresets';
import type {EnvironmentPreset} from '../environments/EnvironmentTypes';

/** Rig de tres puntos sin caída (luces direccionales): la intensidad no depende de la distancia al sujeto. */
export const CINEMATIC_RIG = {
  ambient: 0.28,
  hemisphere: 0.55,
  key: {position: [5.5, 5, 3] as const, color: '#fff1e0', intensity: 3},
  fill: {position: [-5, 2, 4] as const, color: '#a9c8ff', intensity: 0.55},
  rims: [
    {position: [-3.5, 4.5, -6] as const, intensity: 3.4},
    {position: [3.5, 3, -5] as const, intensity: 2.4},
  ],
};

export const CinematicLights: React.FC<{preset?: EnvironmentPreset; accent?: string}> = ({preset = 'studio', accent}) => {
  const c = ENVIRONMENT_PRESETS[preset];
  const r = CINEMATIC_RIG;
  return <>
    <ambientLight color={c.ambientColor} intensity={r.ambient}/>
    <hemisphereLight args={[c.horizon, c.background, r.hemisphere]}/>
    <directionalLight position={[...r.key.position]} color={r.key.color} intensity={r.key.intensity}/>
    <directionalLight position={[...r.fill.position]} color={r.fill.color} intensity={r.fill.intensity}/>
    {r.rims.map((l, i) => <directionalLight key={i} position={[...l.position]} color={i === 0 ? (accent ?? c.rimColor) : '#ffffff'} intensity={l.intensity}/>)}
  </>;
};

const floorVertex = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
// Suelo ciclorama: foco de luz en el centro que se funde con el fondo hacia los bordes (sin línea de horizonte).
const floorFragment = `
uniform vec3 poolColor; uniform vec3 edgeColor; varying vec2 vUv;
void main(){
  float d = length(vUv - 0.5) * 2.0;
  float pool = 1.0 - smoothstep(0.0, 0.75, d);
  vec3 col = mix(edgeColor, poolColor, pool * 0.9);
  gl_FragColor = vec4(col, 1.0 - smoothstep(0.55, 1.0, d));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Orden de pintado del suelo ciclorama: primero entre los translúcidos (es el fondo). */
export const FLOOR_RENDER_ORDER = -1;
/** Sombras/decals sobre el suelo: después del suelo pero antes de cualquier capa del personaje (el muñeco 2D no escribe profundidad). */
export const GROUND_DECAL_RENDER_ORDER = -0.5;
/** Rótulos y conectores de anotación: siempre por delante del personaje y sus efectos (LAYER.halo = 10). */
export const OVERLAY_RENDER_ORDER = 20;

export const CinematicFloor: React.FC<{preset?: EnvironmentPreset; accent?: string}> = ({preset = 'studio', accent}) => {
  const c = ENVIRONMENT_PRESETS[preset];
  const uniforms = useMemo(() => {
    const edge = new THREE.Color(c.horizon);
    if (accent) edge.lerp(new THREE.Color(accent), 0.35);
    return {poolColor: {value: edge.clone().lerp(new THREE.Color('#fff1e0'), 0.22)}, edgeColor: {value: edge}};
  }, [c.horizon, accent]);
  // renderOrder −1: el suelo translúcido se pinta antes que cualquier otro translúcido. Con 0, three lo ordena por distancia y a veces lo pinta encima de las piernas del muñeco 2D (que no escribe profundidad).
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} renderOrder={FLOOR_RENDER_ORDER}>
    <circleGeometry args={[9, 64]}/>
    <shaderMaterial key={`${c.horizon}|${accent ?? ''}`} uniforms={uniforms} vertexShader={floorVertex} fragmentShader={floorFragment} transparent depthWrite={false}/>
  </mesh>;
};

/** Viñeta suave en pantalla: centra la mirada sin oscurecer el sujeto (el centro queda intacto). */
export const VIGNETTE = 'radial-gradient(ellipse 75% 60% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.38) 100%)';
