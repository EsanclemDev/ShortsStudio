import React, { useId } from "react";
import type { HandGesture } from "./Character";

const SHADE = "#2b1d5c"; // segundo tono, el mismo que Character.tsx
/** Pulgar recogido delante de los dedos plegados y pliegues entre nudillos (gesto point). */
export const POINT_THUMB = "M -28 24 Q -22 -2 12 -8 Q 30 -10 28 3 Q 26 13 8 13 Q -12 14 -28 24 Z";
export const POINT_FOLDS = "M 14 -32 Q 11 -22 15 -12 M 32 -22 Q 29 -14 33 -4";

export const HAND_SHAPES: Record<HandGesture, string> = {
  fist: `
    M -28 -5
    Q -32 -34 0 -34
    Q 32 -34 30 0
    Q 32 34 0 34
    Q -30 34 -28 -5 Z
  `,

  thumbsUp: `
    M -25 25
    Q -38 8 -28 -10
    L -18 -30
    L -23 -65
    Q -23 -85 -8 -85
    Q 10 -85 12 -65
    L 8 -30
    Q 38 -40 42 -18
    Q 52 -5 40 5
    Q 49 18 35 27
    Q 40 42 15 45
    Q -12 48 -25 25 Z
  `,

  open: `
    M -25 30
    L -43 -5
    Q -50 -20 -38 -25
    L -22 -8
    L -27 -55
    Q -25 -68 -15 -60
    L -7 -25
    L -5 -70
    Q 5 -82 13 -68
    L 15 -25
    L 25 -58
    Q 37 -65 40 -50
    L 32 -12
    L 45 -30
    Q 60 -32 55 -15
    L 35 30
    Q 5 55 -25 30 Z
  `,

  // Índice en el borde (no centrado: centrado se lee como el dedo corazón), nudillos de los 3 dedos plegados escalonados y pulgar cruzado delante.
  point: `
    M -26 30
    Q -36 0 -29 -28
    L -21 -88
    Q -12 -106 -1 -88
    L -6 -34
    Q 4 -46 14 -32
    Q 26 -40 32 -22
    Q 45 -24 42 -6
    L 40 16
    Q 34 40 6 40
    Q -16 42 -26 30 Z
  `,
};

/** Contorno de una forma (sólo M/L/Q/Z absolutos) remuestreado a N puntos por longitud de arco, desde el punto más cercano a la muñeca (0, 60).
 *  Todas las formas se trazan en el mismo sentido, así que el punto i de dos formas cae en la misma zona de la mano. */
const N = 96;
const outline = (d: string): [number, number][] => {
  const t = d.match(/[MLQZ]|-?\d+(?:\.\d+)?/g)!, pts: [number, number][] = [];
  let i = 0, cmd = "", p: [number, number] = [0, 0];
  const num = () => +t[i++];
  while (i < t.length) {
    if (/[MLQZ]/.test(t[i])) cmd = t[i++];
    if (cmd === "Z") break;
    if (cmd === "Q") {
      const c = [num(), num()], e: [number, number] = [num(), num()];
      for (let k = 1; k <= 12; k++) { const u = k / 12, v = 1 - u; pts.push([v * v * p[0] + 2 * u * v * c[0] + u * u * e[0], v * v * p[1] + 2 * u * v * c[1] + u * u * e[1]]); }
      p = e;
    } else { p = [num(), num()]; pts.push(p); }
  }
  const s0 = pts.reduce((b, q, j) => Math.hypot(q[0], q[1] - 60) < Math.hypot(pts[b][0], pts[b][1] - 60) ? j : b, 0);
  const ring = [...pts.slice(s0), ...pts.slice(0, s0), pts[s0]];
  const len = [0];
  for (let j = 1; j < ring.length; j++) len.push(len[j - 1] + Math.hypot(ring[j][0] - ring[j - 1][0], ring[j][1] - ring[j - 1][1]));
  let j = 1;
  return Array.from({ length: N }, (_, k) => {
    const L = (k / N) * len.at(-1)!;
    while (len[j] < L) j++;
    const f = (L - len[j - 1]) / (len[j] - len[j - 1] || 1);
    return [ring[j - 1][0] + (ring[j][0] - ring[j - 1][0]) * f, ring[j - 1][1] + (ring[j][1] - ring[j - 1][1]) * f];
  });
};
const OUTLINES = Object.fromEntries(Object.entries(HAND_SHAPES).map(([g, d]) => [g, outline(d)])) as Record<HandGesture, [number, number][]>;
/** Forma intermedia de un fundido de mano: un único contorno interpolado punto a punto (0 = from, 1 = to). */
export const morphShape = (from: HandGesture, to: HandGesture, k: number) =>
  "M " + OUTLINES[from].map((a, i) => { const b = OUTLINES[to][i]; return `${+(a[0] + (b[0] - a[0]) * k).toFixed(2)} ${+(a[1] + (b[1] - a[1]) * k).toFixed(2)}`; }).join(" L ") + " Z";

type HandProps = {
  gesture: HandGesture;
  /** Fundido de forma: gesto de partida y mezcla 0→1 hacia gesture (una sola mano intermedia, no dos capas). */
  from?: HandGesture;
  blend?: number;
  /** Línea limpia (sin halo blanco ni cera) con el tono de piel del personaje. */
  clean?: boolean;
  skin?: string;
  /** Desplazamiento de la luz del cel en coordenadas de la mano (Character lo calcula para que la luz venga siempre de arriba-izquierda en pantalla). */
  light?: [number, number];
};

export const Hand: React.FC<HandProps> = ({
  gesture,
  from,
  blend = 1,
  clean = false,
  skin = "#ffba80",
  light = [-8, -6],
}) => {
  const morph = from !== undefined && from !== gesture && blend < 1;
  const shape = morph ? morphShape(from, gesture, Math.max(0, blend)) : HAND_SHAPES[gesture];
  // Detalles propios de un gesto (pulgar y pliegues de point, dedos de thumbsUp): entran/salen con el peso de su gesto.
  const weight = (g: HandGesture) => !morph ? +(gesture === g) : gesture === g ? blend : from === g ? 1 - blend : 0;
  const clip = `hand${useId().replace(/[^\w-]/g, "")}`;
  const fill = clean ? skin : "#ffba80";

  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {clean ? <>
        {/* Cel en 2 tonos como el resto del personaje: tono de sombra y la forma desplazada hacia la luz, recortada a sí misma. */}
        <clipPath id={clip}><path d={shape} /></clipPath>
        <g clipPath={`url(#${clip})`}>
          <path d={shape} fill={skin} />
          <path d={shape} fill={SHADE} opacity={0.3} />
          <path d={shape} fill={skin} transform={`translate(${light[0]} ${light[1]})`} />
        </g>
        <path d={shape} fill="none" stroke="#111111" strokeWidth={7} />
      </> : <>
      <path
        d={shape}
        fill="#ffba80"
        stroke="white"
        strokeWidth={26}
        paintOrder="stroke"
      />

      <path
        d={shape}
        fill="#ffba80"
        stroke="#111111"
        strokeWidth={9}
      />

      <path
        d={shape}
        fill="url(#crayon)"
      /></>}

      {weight("point") > 0 && <g opacity={weight("point") < 1 ? weight("point") : undefined}>
        <path d={POINT_FOLDS} fill="none" stroke="#111111" strokeWidth={clean ? 5 : 6} />
        <path d={POINT_THUMB} fill={fill} stroke="#111111" strokeWidth={clean ? 6 : 7} />
        {!clean && <path d={POINT_THUMB} fill="url(#crayon)" />}
      </g>}

      {weight("thumbsUp") > 0 && (
        <path
          d="
            M 12 -17 Q -5 -8 24 -3
            M 12 4 Q -5 15 24 18
            M 10 24 Q 0 32 20 34
          "
          fill="none"
          stroke="#111111"
          strokeWidth={7}
          opacity={weight("thumbsUp") < 1 ? weight("thumbsUp") : undefined}
        />
      )}
    </g>
  );
};