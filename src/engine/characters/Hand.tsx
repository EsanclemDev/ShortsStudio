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


type HandProps = {
  gesture: HandGesture;
  /** Línea limpia (sin halo blanco ni cera) con el tono de piel del personaje. */
  clean?: boolean;
  skin?: string;
  /** Desplazamiento de la luz del cel en coordenadas de la mano (Character lo calcula para que la luz venga siempre de arriba-izquierda en pantalla). */
  light?: [number, number];
};

export const Hand: React.FC<HandProps> = ({
  gesture,
  clean = false,
  skin = "#ffba80",
  light = [-8, -6],
}) => {
  const shape = HAND_SHAPES[gesture];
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

      {gesture === "point" && <>
        <path d={POINT_FOLDS} fill="none" stroke="#111111" strokeWidth={clean ? 5 : 6} />
        <path d={POINT_THUMB} fill={fill} stroke="#111111" strokeWidth={clean ? 6 : 7} />
        {!clean && <path d={POINT_THUMB} fill="url(#crayon)" />}
      </>}

      {gesture === "thumbsUp" && (
        <path
          d="
            M 12 -17 Q -5 -8 24 -3
            M 12 4 Q -5 15 24 18
            M 10 24 Q 0 32 20 34
          "
          fill="none"
          stroke="#111111"
          strokeWidth={7}
        />
      )}
    </g>
  );
};