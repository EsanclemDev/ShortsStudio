import React from "react";
import * as THREE from "three";
import { renderToStaticMarkup } from "react-dom/server";
import { Emote, emotePop, type EmoteKind } from "./Emote";

// Emote del muñeco 2D sobre la cabeza del personaje 3D: el mismo dibujo (Emote.tsx) rasterizado una vez como sprite que siempre mira a cámara.
// El rebote de aparición y el vaivén se hacen moviendo el sprite (el dibujo es el de age = 1, estático).
// Recorte del dibujo 2D: cuadrado de 520 alrededor de la zona de los emotes; la cabeza 2D está en (300, 220) con radio ~160.
const VIEW = { x: 120, y: -180, size: 520 }, HEAD_2D = { x: 300, y: 220, r: 160 };
const cache = new Map<EmoteKind, THREE.Texture>();

const markup = (kind: EmoteKind) =>
  renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.size} ${VIEW.size}`} width={512} height={512}><Emote kind={kind} age={1} /></svg>);

/** Rasteriza las texturas antes del primer fotograma (VideoRenderer espera a esta promesa): el lienzo 3D no se repinta solo si la textura llega después. */
export const preloadEmoteSprites = (kinds: EmoteKind[]) =>
  Promise.all([...new Set(kinds)].filter(k => !cache.has(k)).map(kind => new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = 512;
      c.getContext("2d")!.drawImage(img, 0, 0, 512, 512);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      cache.set(kind, t); resolve();
    };
    img.onerror = () => reject(Error("Emote no rasterizado: " + kind));
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup(kind));
  })));

/** headRadius: radio de la cabeza en unidades del grupo donde se monta el sprite. */
/** side: a la derecha de la cabeza, a su altura (cuando arriba hay una caja de cifra, que se pinta encima del lienzo 3D). */
export const EmoteSprite: React.FC<{ kind: EmoteKind; age: number; headRadius: number; side?: boolean }> = ({ kind, age, headRadius, side }) => {
  const tex = cache.get(kind), s = emotePop(age);
  if (!tex) throw Error("Emote sin precargar: " + kind);
  if (s <= 0) return null;
  const k = headRadius / HEAD_2D.r, size = VIEW.size * k * s;
  // el dibujo del emote está hacia (470, 20) del 2D, a (+90, -60) del centro del recorte: con side ese punto cae en (1,3 r, 0,2 r) de la cabeza
  const cx = side ? 1.3 * headRadius - 90 * k : (VIEW.x + VIEW.size / 2 - HEAD_2D.x) * k, cy = side ? 0.2 * headRadius - 60 * k : -(VIEW.y + VIEW.size / 2 - HEAD_2D.y) * k;
  return (
    <sprite position={[cx, cy + Math.sin(age * 4) * 0.04 * headRadius, headRadius * 0.4]} scale={[size, size, 1]} renderOrder={5}>
      <spriteMaterial map={tex} transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} rotation={Math.sin(age * 7) * 0.05} />
    </sprite>
  );
};
