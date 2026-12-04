import React, { useEffect, useMemo } from "react";

import * as THREE from "three";

import type { LiquidConfig } from "./LiquidTypes";
import { LiquidVolume } from "./LiquidVolume";
import { anchorLiquidSort } from "./LiquidSort";

type Props = LiquidConfig & {
  glassOpacity?: number;
};

// Todas las piezas en el origen del grupo (desplazamientos en la geometría): el conjunto se ordena por
// distancia frente a otros translúcidos y, por dentro, por orden de montaje: base < líquido < vaso < borde.
export const LiquidContainer: React.FC<Props> = ({
  position = [0, 0, 0],
  radius = 0.6,
  height = 2,
  glassOpacity = 0.2,
  ...liquid
}) => {
  const geometries = useMemo(
    () => ({
      wall: new THREE.CylinderGeometry(radius, radius, height, 48, 1, true).translate(0, height / 2, 0),
      // el toro gira +90° en x: su z local es −y del mundo
      rim: new THREE.TorusGeometry(radius, 0.025, 8, 48).translate(0, 0, -height),
      base: new THREE.CylinderGeometry(radius, radius, 0.05, 48).translate(0, 0.025, 0),
    }),
    [radius, height],
  );

  useEffect(
    () => () => Object.values(geometries).forEach((g) => g.dispose()),
    [geometries],
  );

  return (
    <group position={position}>
      {/* Base */}
      <mesh ref={anchorLiquidSort} geometry={geometries.base}>
        <meshStandardMaterial
          color="#d9f7ff"
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>

      {/* El líquido comparte el origen del grupo (shortcut: arranca en y = 0, dentro de la base de 0,05) */}
      <LiquidVolume
        {...liquid}
        radius={radius - 0.035}
        height={height - 0.05}
      />

      {/* Glass wall */}
      <mesh ref={anchorLiquidSort} geometry={geometries.wall}>
        <meshStandardMaterial
          color="#d9f7ff"
          transparent
          opacity={glassOpacity}
          roughness={0.1}
          metalness={0.05}
          depthWrite={false}
        />
      </mesh>

      {/* Rim */}
      <mesh
        ref={anchorLiquidSort}
        geometry={geometries.rim}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial
          color="#d9f7ff"
          transparent
          opacity={0.65}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};
