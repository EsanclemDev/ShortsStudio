import React, {useCallback, useContext} from "react";
import {Color, type ColorRepresentation, type Side, type WebGLProgramParametersWithUniforms} from "three";
import {RIM_GLSL} from "../characters/RealisticMaterial";
export const OrganOpacity = React.createContext(1);
/** true with scene look 'cinematic'. Provided inside ThreeCanvas by SceneRenderer (R3F does not inherit outer React contexts). */
export const WetOrgans = React.createContext(false);

/**
 * Wet tissue for the cinematic look: polished clearcoat film over the unchanged base colour, faint warm sheen
 * and an additive warm fresnel rim (fake subsurface). No transmission: it needs an extra pass and darkens under ANGLE.
 * Plus fake translucency (TRANSLUCENCY_GLSL) driven by the scene directional lights.
 * Static values only (deterministic); it just receives the existing key/rim lights.
 */
export const WET_ORGAN = {
  clearcoat: 1,
  clearcoatRoughness: 0.12,
  sheen: 0.25,
  sheenRoughness: 0.45,
  sheenColor: "#ffb09a",
  rim: {color: "#ffc4a8", power: 2.6, strength: 0.22},
  /** Fake translucency per directional light: backlight through thin edges + wrapped terminator, tinted blood-warm. */
  sss: {color: "#ff6a4a", distortion: 0.35, power: 3, wrap: 0.35, strength: 0.12},
} as const;

export const WET_UNIFORMS_GLSL = "uniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uRimStrength;\nuniform vec3 uSssColor;\nuniform float uSssDistortion;\nuniform float uSssPower;\nuniform float uSssWrap;\nuniform float uSssStrength;\n";

/** Additive only (never darkens), view-space, no time input. Runs after RIM_GLSL, before dithering; diffuseColor already carries vertex colours. */
export const TRANSLUCENCY_GLSL = `#if NUM_DIR_LIGHTS > 0
{ vec3 tN = normalize(normal); vec3 tV = normalize(vViewPosition); vec3 tSum = vec3(0.0);
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    vec3 tL = directionalLights[i].direction;
    float nl = dot(tN, tL);
    float back = pow(clamp(dot(tV, -(tL + tN * uSssDistortion)), 0.0, 1.0), uSssPower);
    float wrap = clamp((nl + uSssWrap) / (1.0 + uSssWrap), 0.0, 1.0) - clamp(nl, 0.0, 1.0);
    tSum += directionalLights[i].color * (back + wrap);
  }
  gl_FragColor.rgb += diffuseColor.rgb * uSssColor * tSum * uSssStrength; }
#endif
`;

/**
 * Sheen colour of the wet film. The warm sheen (blood-warm) suits warm tissue, but over a saturated cool base (vein, cyan tissue)
 * pink + blue reads as mauve: the sheen then takes the tissue's own hue, in proportion to how saturated and cool it is.
 * Warm or neutral bases keep WET_ORGAN.sheenColor exactly.
 */
export const wetSheenColor = (base: ColorRepresentation): string => {
  const c = new Color(base), mx = Math.max(c.r, c.g, c.b);
  const k = mx <= 1e-4 ? 0 : (1 - Math.min(c.r, c.g, c.b) / mx) * Math.min(1, Math.max(0, (c.b - c.r) / mx));
  if (k <= 0) return WET_ORGAN.sheenColor;
  return "#" + new Color(WET_ORGAN.sheenColor).lerp(c.multiplyScalar(1 / mx), k).getHexString();
};

/** onBeforeCompile of the wet material: warm rim + translucency before dithering. Pure (testable without WebGL). */
export const injectWetShader = (shader: Pick<WebGLProgramParametersWithUniforms, "uniforms" | "fragmentShader">) => {
  const {rim, sss} = WET_ORGAN;
  Object.assign(shader.uniforms, {
    uRimColor: {value: new Color(rim.color)}, uRimPower: {value: rim.power}, uRimStrength: {value: rim.strength},
    uSssColor: {value: new Color(sss.color)}, uSssDistortion: {value: sss.distortion}, uSssPower: {value: sss.power}, uSssWrap: {value: sss.wrap}, uSssStrength: {value: sss.strength},
  });
  shader.fragmentShader = WET_UNIFORMS_GLSL + shader.fragmentShader.replace("#include <dithering_fragment>", TRANSLUCENCY_GLSL + RIM_GLSL);
};

/** coat scales the clearcoat film (1 = wet organ, <1 = duller sheath such as nerve); it only matters when wet. emissive overrides the default (= colour). */
type Input = {color: ColorRepresentation; emissive?: ColorRepresentation; coat?: number; activity?: number; roughness: number; metalness: number; alpha: number; emissiveIntensity?: number; vertexColors?: boolean};
export type OrganMaterialProps = {
  color: ColorRepresentation; roughness: number; metalness: number; emissive: ColorRepresentation; emissiveIntensity: number;
  transparent: boolean; opacity: number; depthWrite: boolean; vertexColors: boolean;
  clearcoat?: number; clearcoatRoughness?: number; sheen?: number; sheenRoughness?: number; sheenColor?: string;
};

export const organMaterialProps = (o: Input, wet: boolean): OrganMaterialProps => {
  const std = {
    color: o.color,
    roughness: o.roughness,
    metalness: o.metalness,
    emissive: o.emissive ?? o.color,
    emissiveIntensity: o.emissiveIntensity ?? 0.03 + (o.activity ?? 0) * 0.25,
    transparent: o.alpha < 1,
    opacity: o.alpha,
    depthWrite: o.alpha >= 1,
    vertexColors: !!o.vertexColors,
  };
  if (!wet) return std;
  const {clearcoat, clearcoatRoughness, sheen, sheenRoughness} = WET_ORGAN;
  return {...std, clearcoat: clearcoat * (o.coat ?? 1), clearcoatRoughness, sheen, sheenRoughness, sheenColor: wetSheenColor(o.color)};
};

type Props = {
  color: ColorRepresentation;
  emissive?: ColorRepresentation;
  coat?: number;
  side?: Side;
  activity?: number;
  roughness?: number;
  metalness?: number;
  opacity?: number;
  emissiveIntensity?: number;
  vertexColors?: boolean;
};

export const AnatomyMaterial: React.FC<Props> = ({
  color,
  emissive,
  coat,
  side,
  activity = 0,
  roughness = 0.55,
  metalness = 0.02,
  opacity = 1,
  emissiveIntensity,
  vertexColors,
}) => {
  const alpha = opacity * useContext(OrganOpacity);
  const wet = useContext(WetOrgans);
  const onBeforeCompile = useCallback(injectWetShader, []);
  const p = organMaterialProps({color, emissive, coat, activity, roughness, metalness, alpha, emissiveIntensity, vertexColors}, wet);
  const sd = side === undefined ? {} : {side};
  if (!wet) return <meshStandardMaterial {...p} {...sd} />;
  return <meshPhysicalMaterial {...p} {...sd} onBeforeCompile={onBeforeCompile} customProgramCacheKey={() => "wet-organ-sss"} />;
};
