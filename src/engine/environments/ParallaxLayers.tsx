import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";

// Parallax por capas en el mundo 3D: lejos (manchas grandes y suaves), medio (anillos tipo célula) y cerca (motas desenfocadas).
// La profundidad real ya da parallax al mover la cámara; además cada capa deriva en x con la proporción 0,03 : 1 : 1,6 (lejos : medio : cerca),
// la técnica de capas con velocidades fijas de los guardados de Instagram (asynkimo, 2026-12-09). Determinista: semilla por escena.
export type ParallaxLayer = { kind: "dot" | "ring"; count: number; z: [number, number]; x: [number, number]; y: [number, number]; r: [number, number]; opacity: number; speed: number };
export const PARALLAX_LAYERS: ParallaxLayer[] = [
  { kind: "dot", count: 7, z: [-16, -10], x: [-12, 12], y: [1, 10], r: [1.6, 3.4], opacity: 0.22, speed: 0.03 },
  { kind: "ring", count: 6, z: [-7, -3.5], x: [-5, 5], y: [0.6, 5], r: [0.3, 0.7], opacity: 0.3, speed: 1 },
  { kind: "dot", count: 6, z: [2, 3.6], x: [-3, 3], y: [0.4, 3.6], r: [0.05, 0.12], opacity: 0.35, speed: 1.6 },
];
const UNIT = 0.05;   // unidades de mundo por segundo a velocidad 1

const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
export const hashSeed = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const lerp = ([a, b]: [number, number], t: number) => a + (b - a) * t;

/** Posiciones base de todas las capas (puras y deterministas: misma semilla, mismas manchas). */
export function parallaxSprites(seed: number) {
  const r = rng(seed);
  return PARALLAX_LAYERS.flatMap((L, layer) => Array.from({ length: L.count }, () => ({
    layer, kind: L.kind, opacity: L.opacity, speed: L.speed,
    pos: [lerp(L.x, r()), lerp(L.y, r()), lerp(L.z, r())] as [number, number, number], radius: lerp(L.r, r()), phase: r() * Math.PI * 2,
  })));
}

const spriteTexture = (kind: "dot" | "ring") => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!, grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  if (kind === "dot") { grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.55, "rgba(255,255,255,0.55)"); grad.addColorStop(1, "rgba(255,255,255,0)"); }
  else { grad.addColorStop(0, "rgba(255,255,255,0.08)"); grad.addColorStop(0.62, "rgba(255,255,255,0.12)"); grad.addColorStop(0.78, "rgba(255,255,255,0.9)"); grad.addColorStop(0.9, "rgba(255,255,255,0.25)"); grad.addColorStop(1, "rgba(255,255,255,0)"); }
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

export const ParallaxLayers: React.FC<{ seed: string; accent?: string; base?: string }> = ({ seed, accent = "#ffffff", base = "#ffffff" }) => {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), t = frame / fps;
  const sprites = useMemo(() => parallaxSprites(hashSeed(seed)), [seed]);
  const tex = useMemo(() => ({ dot: spriteTexture("dot"), ring: spriteTexture("ring") }), []);
  const colors = useMemo(() => [new THREE.Color(base).lerp(new THREE.Color(accent), 0.5), new THREE.Color(accent).lerp(new THREE.Color("#ffffff"), 0.35), new THREE.Color("#ffffff")], [accent, base]);
  return <group>
    {sprites.map((s, i) => (
      <mesh key={i} position={[s.pos[0] + t * s.speed * UNIT, s.pos[1] + Math.sin(t * 0.4 + s.phase) * 0.04 * (1 + s.layer), s.pos[2]]} renderOrder={s.layer === 2 ? 10 : -1}>
        <planeGeometry args={[s.radius * 2, s.radius * 2]} />
        <meshBasicMaterial map={tex[s.kind]} color={colors[s.layer]} transparent opacity={s.opacity} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
    ))}
  </group>;
};
