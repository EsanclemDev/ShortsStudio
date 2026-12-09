// Parallax por capas para composición 2D (cielo lejano casi quieto, suelo a velocidad de cámara, primer plano más rápido).
// Valores de referencia del reel de asynkimo: cielo 0.03, suelo 1, primer plano 1.6. Funciones puras del fotograma.
export type ParallaxCamera = {x: number; y: number; zoom?: number};
export type ParallaxLayer = {id: string; depth: number};
export const PARALLAX_PRESET = {sky: .03, far: .25, mid: .6, ground: 1, foreground: 1.6} as const;

/**
 * Transformación de una capa: se desplaza `depth` veces lo que se mueve la cámara, y el zoom también se reparte por
 * profundidad (lo lejano casi no crece). Devuelve px de traslación y escala, relativos al centro del cuadro.
 */
export function parallaxTransform(cam: ParallaxCamera, depth: number) {
  const zoom = cam.zoom ?? 1;
  return {x: -cam.x * depth, y: -cam.y * depth, scale: 1 + (zoom - 1) * depth};
}

/** Margen (px) que necesita una capa para no enseñar bordes en todo el recorrido de cámara. */
export function parallaxBleed(path: readonly ParallaxCamera[], depth: number, size: {width: number; height: number}) {
  let x = 0, y = 0;
  for (const c of path) {
    const t = parallaxTransform(c, depth);
    x = Math.max(x, Math.abs(t.x) + size.width * Math.max(0, 1 / t.scale - 1) / 2);
    y = Math.max(y, Math.abs(t.y) + size.height * Math.max(0, 1 / t.scale - 1) / 2);
  }
  return {x: Math.ceil(x), y: Math.ceil(y)};
}

/** Cámara 2D por claves con arranque y frenada suaves (smootherstep); `frame` en fotogramas. */
export function parallaxCameraAt(frame: number, keys: readonly ({frame: number} & ParallaxCamera)[]): ParallaxCamera {
  if (!keys.length) return {x: 0, y: 0, zoom: 1};
  if (frame <= keys[0].frame) return keys[0];
  for (let i = 1; i < keys.length; i++) if (frame <= keys[i].frame) {
    const a = keys[i - 1], b = keys[i], p = (frame - a.frame) / Math.max(1, b.frame - a.frame), s = p * p * p * (p * (p * 6 - 15) + 10);
    return {x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s, zoom: (a.zoom ?? 1) + ((b.zoom ?? 1) - (a.zoom ?? 1)) * s};
  }
  return keys[keys.length - 1];
}
