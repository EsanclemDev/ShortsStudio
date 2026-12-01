import React, {useCallback, useContext} from "react";
import {Color, type ColorRepresentation, type Side, type WebGLProgramParametersWithUniforms} from "three";
import {RIM_GLSL} from "../characters/RealisticMaterial";
export const OrganOpacity = React.createContext(1);
/** true with scene look 'cinematic'. Provided inside ThreeCanvas by SceneRenderer (R3F does not inherit outer React contexts). */
export const WetOrgans = React.createContext(false);

/**
 * Wet tissue for the cinematic look: polished clearcoat film over the unchanged base colour, faint warm sheen
 * and an additive warm fresnel rim (fake subsurface). No transmission: it needs an extra pass and darkens under ANGLE.
 * Static values only (deterministic); it just receives the existing key/rim lights.
 */
export const WET_ORGAN = {
  clearcoat: 1,
  clearcoatRoughness: 0.12,
  sheen: 0.25,
  sheenRoughness: 0.45,
  sheenColor: "#ffb09a",
  rim: {color: "#ffc4a8", power: 2.6, strength: 0.22},
} as const;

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
  const {clearcoat, clearcoatRoughness, sheen, sheenRoughness, sheenColor} = WET_ORGAN;
  return {...std, clearcoat: clearcoat * (o.coat ?? 1), clearcoatRoughness, sheen, sheenRoughness, sheenColor};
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
  const onBeforeCompile = useCallback((shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uRimColor = {value: new Color(WET_ORGAN.rim.color)};
    shader.uniforms.uRimPower = {value: WET_ORGAN.rim.power};
    shader.uniforms.uRimStrength = {value: WET_ORGAN.rim.strength};
    shader.fragmentShader = "uniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uRimStrength;\n" + shader.fragmentShader.replace("#include <dithering_fragment>", RIM_GLSL);
  }, []);
  const p = organMaterialProps({color, emissive, coat, activity, roughness, metalness, alpha, emissiveIntensity, vertexColors}, wet);
  const sd = side === undefined ? {} : {side};
  if (!wet) return <meshStandardMaterial {...p} {...sd} />;
  return <meshPhysicalMaterial {...p} {...sd} onBeforeCompile={onBeforeCompile} customProgramCacheKey={() => "wet-organ"} />;
};
