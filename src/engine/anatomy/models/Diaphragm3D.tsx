import React, { useEffect, useMemo } from "react";
import * as THREE from "three";

import type { OrganModelProps } from "../AnatomyTypes";
import { AnatomyMaterial } from "../AnatomyMaterial";

/** Legibility of the musculo-membranous dome: pale trefoil central tendon, radial muscle fibres, thin costal rim. */
export const DIAPHRAGM = { tendon: "#eee3da", fibers: 40, fiberShade: 0.64, rimShade: 0.55 } as const;

const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Dome with vertex colours (pure, testable without WebGL). Patient's right is -x (character faces +z); that cupola sits higher. */
export const buildDiaphragmDome = (muscle: string) => {
  const geo = new THREE.SphereGeometry(1, DIAPHRAGM.fibers * 4, 28, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const m = new THREE.Color(muscle), t = new THREE.Color(DIAPHRAGM.tendon), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z), phi = Math.atan2(z, x);
    // two cupolas with the heart's saddle between them; left cupola a little lower
    const lobes = (1 - 0.3 * Math.exp(-(x * x) / 0.06)) * (1 - 0.08 * Math.max(0, x));
    p.setXYZ(i, x * 1.3, y * 0.75 * lobes, z * 0.8);
    // trefoil tendon, one leaflet pointing forward (+z) under the heart
    const tendon = smooth(0.06, -0.06, r - (0.4 + 0.12 * Math.cos(3 * (phi - Math.PI / 2))));
    const fiber = 1 - (1 - DIAPHRAGM.fiberShade) * (0.5 + 0.5 * Math.cos(DIAPHRAGM.fibers * phi));
    const costal = 1 - 0.18 * smooth(0.85, 1, r);
    c.copy(m).multiplyScalar(fiber * costal).lerp(t, tendon);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
};

/** Diafragma: cúpula músculo-membranosa bajo los pulmones (tendón central nacarado, fibras radiales, borde costal).
 * Con activity (contract/breathing) se aplana y baja, que es lo que hace al contraerse. Límites en reposo: x ±1.3, y 0–0.75, z ±0.8. */
export const Diaphragm3D: React.FC<OrganModelProps> = ({ color = "#c2555a", activity = 0 }) => {
  const dome = useMemo(() => buildDiaphragmDome(color), [color]);
  const rim = useMemo(() => new THREE.TorusGeometry(1, 0.022, 6, 96), []);
  useEffect(() => () => { dome.dispose(); }, [dome]);
  useEffect(() => () => { rim.dispose(); }, [rim]);
  const rimColor = useMemo(() => "#" + new THREE.Color(color).multiplyScalar(DIAPHRAGM.rimShade).getHexString(), [color]);

  const flatten = 1 - 0.4 * activity;   // contracción = cúpula más plana
  return (
    <group scale={[1, flatten, 1]} position={[0, -0.12 * activity, 0]}>
      <mesh geometry={dome} castShadow>
        <AnatomyMaterial color="#ffffff" emissive={color} vertexColors activity={activity} roughness={0.45} />
      </mesh>
      <mesh geometry={rim} rotation={[-Math.PI / 2, 0, 0]} scale={[1.3, 0.8, 1]}>
        <AnatomyMaterial color={rimColor} />
      </mesh>
    </group>
  );
};
