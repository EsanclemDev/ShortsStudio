import React from "react";
import * as THREE from "three";
import { staticFile } from "remotion";

// Escenario ilustrado (imagen 9:16 en public/images/escenarios, generada con IA): un plano vertical detrás del personaje.
// La imagen se escala para llenar el plano vertical de la cámara 2D con algo de margen para paneos y acercamientos.
// Al estar en el mundo 3D, los acercamientos y paneos de la cámara le dan parallax real respecto al personaje.
export const BACKDROP_IMAGE = /^images\/escenarios\/[\w-]+\.(jpg|png|webp)$/;
// centro a la altura de la mirada de la cámara 2D (~1,5); el suelo dibujado (fila ~0,7) cae en y = 0
const HEIGHT = 8.5, Z = -1.5, CENTER_Y = 1.7;

const cache = new Map<string, THREE.Texture>();
/** Carga las texturas antes del primer fotograma (VideoRenderer espera a esta promesa). */
export const preloadBackdropImages = (paths: string[]) =>
  Promise.all([...new Set(paths)].filter(p => !cache.has(p)).map(async p => {
    const tex = await new THREE.TextureLoader().loadAsync(staticFile(p));
    tex.colorSpace = THREE.SRGBColorSpace;
    cache.set(p, tex);
  }));

export const BackdropImage: React.FC<{ src: string }> = ({ src }) => {
  const tex = cache.get(src);
  if (!tex) throw Error("Escenario sin precargar: " + src);
  const img = tex.image as { width: number; height: number };
  const w = HEIGHT * (img.width / img.height);
  return (
    <mesh position={[0, CENTER_Y, Z]}>
      <planeGeometry args={[w, HEIGHT]} />
      <meshBasicMaterial map={tex} toneMapped={false} fog={false} />
    </mesh>
  );
};
