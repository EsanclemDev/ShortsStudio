import React, {
  useMemo,
  useLayoutEffect,
  useEffect,
} from "react";

import * as THREE from "three";

import { useThree } from "@react-three/fiber";

import {
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

import type { LiquidConfig } from "./LiquidTypes";
import { LiquidMaterial } from "./LiquidMaterial";
import { getLiquidLevel } from "./LiquidAnimations";
import { anchorLiquidSort } from "./LiquidSort";

export const LiquidVolume: React.FC<LiquidConfig> = ({
  type = "water",
  position = [0, 0, 0],
  radius = 0.5,
  height = 2,
  level = 0.8,
  animation = "wave",
  duration = 3,
  speed = 1,
  color,
  startFrame = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const invalidate = useThree(
    (state) => state.invalidate,
  );

  const time =
    Math.max(0, frame - startFrame) / fps;

  const currentLevel = getLiquidLevel(
    animation,
    time,
    level,
    duration,
    speed,
  );

  const liquidHeight = height * currentLevel;

  const geometry = useMemo(
    () => new THREE.CircleGeometry(radius, 64),
    [radius],
  );

  // Cuerpo de altura 1 con la base en y = 0: la malla queda en el origen (ancla de orden) y sólo escala en y.
  const bodyGeometry = useMemo(
    () => new THREE.CylinderGeometry(radius, radius, 1, 48, 1, true).translate(0, 0.5, 0),
    [radius],
  );

  const originalPositions = useMemo(
    () =>
      Float32Array.from(
        geometry.attributes.position.array,
      ),
    [geometry],
  );

  useLayoutEffect(() => {
    const positions = geometry.attributes.position;

    for (let i = 0; i < positions.count; i++) {
      const x = originalPositions[i * 3];
      const y = originalPositions[i * 3 + 1];

      const distance = Math.hypot(x, y);

      const edgeFade = Math.max(
        0,
        1 - distance / Math.max(radius, 0.001),
      );

      const wave =
        Math.sin(x * 7 + time * speed * 4) *
        Math.cos(y * 5 + time * speed * 3) *
        0.045 *
        edgeFade *
        currentLevel;

      // la altura va en la geometría (z local = y del mundo tras girar −90°) para dejar la malla en el origen
      positions.setZ(i, liquidHeight + wave);
    }

    positions.needsUpdate = true;

    geometry.computeVertexNormals();

    invalidate();
  }, [
    geometry,
    originalPositions,
    time,
    speed,
    radius,
    currentLevel,
    liquidHeight,
    invalidate,
  ]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      bodyGeometry.dispose();
    };
  }, [geometry, bodyGeometry]);

  // Se oculta en vez de desmontar: al montarse de nuevo cambiarían los id y, con ellos, el orden dentro de un contenedor.
  const hidden = frame < startFrame || liquidHeight <= 0.001;

  return (
    <group position={position} visible={!hidden}>
      {/* Bottom */}
      <mesh
        ref={anchorLiquidSort}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[radius, 48]} />

        <LiquidMaterial
          type={type}
          color={color}
        />
      </mesh>

      {/* Liquid body */}
      <mesh
        ref={anchorLiquidSort}
        geometry={bodyGeometry}
        scale={[1, Math.max(liquidHeight, 0.001), 1]}
      >
        <LiquidMaterial
          type={type}
          color={color}
        />
      </mesh>

      {/* Animated surface (después del cuerpo por orden de montaje) */}
      <mesh
        ref={anchorLiquidSort}
        geometry={geometry}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <LiquidMaterial
          type={type}
          color={color}
        />
      </mesh>
    </group>
  );
};
