import React, { useEffect, useMemo } from "react";
import * as THREE from "three";

import type { OrganModelProps } from "../AnatomyTypes";
import { AnatomyMaterial } from "../AnatomyMaterial";

/** Diafragma: cúpula muscular bajo los pulmones con tendón central. Con activity (contract/breathing) se aplana y baja,
 * que es lo que hace al contraerse. Límites en reposo: x ±1.3, y 0–0.75, z ±0.8. */
export const Diaphragm3D: React.FC<OrganModelProps> = ({ color = "#c2555a", activity = 0 }) => {
  const dome = useMemo(() => {
    // media esfera con dos lóbulos laterales (cúpulas derecha e izquierda) y borde costal grueso
    const geo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const lobes = 1 - 0.18 * Math.exp(-(x * x) / 0.08);   // depresión central donde apoya el corazón
      p.setXYZ(i, x * 1.3, y * 0.75 * lobes, z * 0.8);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);
  const tendon = useMemo(() => new THREE.CircleGeometry(0.42, 32), []);
  useEffect(() => () => { dome.dispose(); tendon.dispose(); }, [dome, tendon]);

  const flatten = 1 - 0.4 * activity;   // contracción = cúpula más plana
  return (
    <group scale={[1, flatten, 1]} position={[0, -0.12 * activity, 0]}>
      <mesh geometry={dome} castShadow>
        <AnatomyMaterial color={color} activity={activity} />
      </mesh>
      <mesh geometry={tendon} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.63, 0.05]} scale={[1.2, 0.8, 1]}>
        <AnatomyMaterial color="#e8d9cf" />
      </mesh>
    </group>
  );
};
