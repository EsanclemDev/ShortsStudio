import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {parallaxCameraAt, parallaxTransform, type ParallaxCamera} from './Parallax';

export type ParallaxLayersProps = {
  /** Claves de cámara en fotogramas relativos a la secuencia. */
  camera: readonly ({frame: number} & ParallaxCamera)[];
  /** Capas de fondo a primer plano; `depth` 0 = infinito (quieto), 1 = suelo, > 1 = primer plano. */
  layers: readonly {id: string; depth: number; children: React.ReactNode}[];
};

/** Pila de capas 2D con parallax determinista (sólo depende de `useCurrentFrame`). */
export const ParallaxLayers: React.FC<ParallaxLayersProps> = ({camera, layers}) => {
  const cam = parallaxCameraAt(useCurrentFrame(), camera);
  return <AbsoluteFill style={{overflow: 'hidden'}}>
    {layers.map(l => {const t = parallaxTransform(cam, l.depth); return <AbsoluteFill key={l.id} style={{transform: `translate(${t.x}px, ${t.y}px) scale(${t.scale})`, transformOrigin: '50% 50%'}}>{l.children}</AbsoluteFill>;})}
  </AbsoluteFill>;
};
