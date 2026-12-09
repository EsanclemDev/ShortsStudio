import { Emote, type EmoteKind } from "./Emote";
import React from "react";
import { Hand } from "./Hand";
import { WaterBottle } from "../objects/WaterBottle";

export type CharacterExpression =
  | "happy"
  | "surprised"
  | "sad"
  | "neutral"
  | "effort"
  | "tired"
  | "confused";
export type HandGesture =
  | "fist"
  | "thumbsUp"
  | "open"
  | "point"; 
export type CharacterAppearance = {
  muscularity?: number;
  upperBodyMuscularity?: number;
  lowerBodyMuscularity?: number;
  shirtColor?: string;
  shortsColor?: string;
  shoeColor?: string;
  skinColor?: string;
  hairColor?: string;
  hairStyle?: "spiky" | "short";
  /** 2D: sticker (por defecto, halo blanco y textura de cera) o clean (línea de tinta limpia y sombreado en 2 tonos). */
  lineStyle?: "sticker" | "clean";
  /** 2D: stick = muñeco de palitos (tronco, clavícula y pelvis de tinta, cabeza blanca, sin ropa ni pelo); mismas articulaciones y poses. */
  bodyStyle?: "stick";
};
export type CharacterProps = {
  appearance?: CharacterAppearance;
  dumbbells?: boolean;
  /** 0..1: mancuernas a medio fundido entre acciones (Character3D.mixPose), con opacidad y escala como heldObject; sin él, enteras. */
  dumbbellsWeight?: number;
  fatigue?: number;
  expression?: CharacterExpression;
  /** Fundido de cara: expresión de partida y mezcla 0→1 hacia expression. */
  expressionFrom?: CharacterExpression;
  expressionBlend?: number;
  blink?: number;
  headTilt?: number;
  leftArm?: number;
  rightArm?: number;
  leftLeg?: number;
  rightLeg?: number;
  leftHand?: HandGesture;
rightHand?: HandGesture;
  /** Objetivo de point (coordenadas del SVG); sin él, POINT_TARGET. */
  pointTarget?: readonly [number, number];
  /** Emote de cómic sobre la cabeza (Emote.tsx) y su edad en segundos (aparece con rebote). */
  emote?: EmoteKind;
  emoteAge?: number;
leftElbow?: number;
rightElbow?: number;
leftKnee?: number;
rightKnee?: number;
heldObject?: "none" | "waterBottle";
drinkContainer?: "waterBottle" | "energyCan";
mouthOpen?: number;
objectRotation?: number;
objectOffsetX?: number;
objectOffsetY?: number;
bottleOpen?: boolean;
/** Flexión sagital (grados, + hacia delante = hacia cámara) que la vista frontal ve escorzada: acorta el segmento por cos(ángulo). */
leftHipFlex?: number;
rightHipFlex?: number;
leftKneeFlex?: number;
rightKneeFlex?: number;
leftArmSwing?: number;
rightArmSwing?: number;
leftElbowFlex?: number;
rightElbowFlex?: number;
/** Bajada de la cadera en px del SVG (+ abajo): con la pierna de apoyo escorzada mantiene su pie en el suelo. */
hipDrop?: number;
/** Cintura escapular (px del SVG): elevación de cada hombro (+ arriba) y desplazamiento lateral de ambos (+ a la derecha). */
leftShoulderLift?: number;
rightShoulderLift?: number;
shoulderShift?: number;
/** Px que la suela se estira hacia abajo por flexión plantar (talón despegado, punta en el suelo); 0 = pie plano. */
leftToeReach?: number;
rightToeReach?: number;
/** Fundido de mano y objeto (Character3D.mixPose): forma/objeto de partida y mezcla 0→1 hacia leftHand/rightHand/heldObject. */
leftHandFrom?: HandGesture;
rightHandFrom?: HandGesture;
heldObjectFrom?: "none" | "waterBottle";
gestureBlend?: number;
};

/** Defaults numéricos distintos de 0 (el resto de campos numéricos ausentes valen 0); Character3D.mixPose los usa para fundir campos ausentes. */
export const CHARACTER_DEFAULTS = { expressionBlend: 1, mouthOpen: 1, objectOffsetX: -5, objectOffsetY: -30, gestureBlend: 1 } as const;
/** Peso 0..1 del gesto `g` en una mano que funde de `from` a `gesture` (Hand dibuja una sola forma intermedia). */
export const gestureWeight = (g: HandGesture, gesture: HandGesture, from: HandGesture | undefined, blend: number) =>
  !from || from === gesture || blend >= 1 ? +(gesture === g) : gesture === g ? blend : from === g ? 1 - blend : 0;
/** Peso 0..1 del objeto en la mano: entra/sale con opacidad y escala lineales durante el fundido. */
export const heldObjectWeight = (held: string, from: string | undefined, blend: number) =>
  blend >= 1 || !from || from === held ? (held === "waterBottle" ? 1 : 0) : held === "waterBottle" ? blend : from === "waterBottle" ? 1 - blend : 0;

const SHADE = "#2b1d5c";   // sombra fría (violeta) mezclada al 30 %: el segundo tono
/** Px de la suela de la zapatilla bajo el tobillo (path `shoe`): escalar en y por 1 + d/SOLE baja la suela d px. */
export const SOLE = 55;

/** Escala de perspectiva de la mano con flexión sagital de hombro `swing` y codo `flex` (grados, + hacia cámara): 1 en reposo. */
export const handDepth = (swing: number, flex: number) => {
  const sin = (d: number) => Math.sin((d * Math.PI) / 180);
  return 1 + (80 * sin(swing) + 70 * sin(swing + flex)) / 450;
};
/** Giro de la mano point (grados, pantalla; 0 = índice arriba): el índice apunta a `aim` (grados, pantalla) con la muñeca limitada a WRIST_MAX
 *  respecto al antebrazo; si el antebrazo apunta a cámara (escorzo, foreCos→0) el índice va directo a `aim`. */
const WRIST_MAX = 60;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
export const pointWrist = (side: number, forearmRotation: number, foreY: number, foreCos = 1, aim = 0) => {
  const a = (forearmRotation * Math.PI) / 180, fx = -side * 30;
  const deg = (Math.atan2(fx * Math.cos(a) - foreY * Math.sin(a), -(fx * Math.sin(a) + foreY * Math.cos(a))) * 180) / Math.PI;
  return aim + Math.min(1, Math.abs(foreCos)) * wrap(deg + Math.max(-WRIST_MAX, Math.min(WRIST_MAX, wrap(aim - deg))) - aim);
};
/** Objetivo de `point` en 2D (coordenadas del SVG): la franja de texto sobre la cabeza, donde compose() pone el CTA, la cifra y el hook
 *  (con la cabeza y la mano debajo). El antebrazo y el índice se orientan hacia él. */
export const AIM_FOREARM = 0.7;
export const POINT_TARGET: readonly [number, number] = [300, -130];
/** Dirección (grados, pantalla; 0 = arriba) de (x, y) a `target` (POINT_TARGET por defecto). */
export const aimAngle = (x: number, y: number, target: readonly [number, number] = POINT_TARGET) => (Math.atan2(target[0] - x, y - target[1]) * 180) / Math.PI;
/** Límites del brazo que apunta a un objetivo (grados): dirección del brazo en pantalla relativa al lado (+90 = hacia fuera) entre −30
 *  (arriba cruzando la línea media) y 200 (abajo cruzando), codo 0–145 de flexión; la muñeca ±WRIST_MAX (pointWrist). */
export const SHOULDER_ARC: readonly [number, number] = [-30, 200];
export const ELBOW_FLEX = 145;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Brazo con point (grados SVG): giro de hombro y codo, codo/muñeca en el SVG y giro de la mano `r` (pantalla; 0 = índice arriba).
 *  Sin `target`: POINT_TARGET, sólo antebrazo (AIM_FOREARM; entero, la mano taparía la cara) y muñeca. Con `target`: el brazo entero
 *  se orienta hacia él dentro de SHOULDER_ARC/ELBOW_FLEX y la muñeca completa el resto. `pw` = peso del gesto durante el fundido. */
export const pointArm = (side: number, arm: number, elbow: number, shoulder: readonly [number, number], upperY: number, foreY: number, foreCos: number, pw: number, target?: readonly [number, number]) => {
  const elbowOf = (a: number) => { const ar = (a * Math.PI) / 180; return [shoulder[0] + side * 65 * Math.cos(ar) - upperY * Math.sin(ar), shoulder[1] + side * 65 * Math.sin(ar) + upperY * Math.cos(ar)]; };
  // ángulos pantalla (0 = arriba) del brazo local (side·65, upperY) y del antebrazo local (−side·30, foreY) sin girar: atan2(x, −y)
  const foreRest = (Math.atan2(-side * 30, -foreY) * 180) / Math.PI;
  let armAngle = arm, elbowAngle = elbow;
  if (pw > 0 && target) {
    const upperRest = (Math.atan2(side * 65, -upperY) * 180) / Math.PI, mid = (SHOULDER_ARC[0] + SHOULDER_ARC[1]) / 2, half = (SHOULDER_ARC[1] - SHOULDER_ARC[0]) / 2;
    const U = side * (mid + clamp(wrap(side * aimAngle(shoulder[0], shoulder[1], target) - mid), -half, half)), A = wrap(U - upperRest);
    const e = elbowOf(A), flex = clamp(side * wrap(aimAngle(e[0], e[1], target) - U), 0, ELBOW_FLEX);
    armAngle = arm + pw * wrap(A - arm);
    elbowAngle = elbow + pw * wrap(U + side * flex - foreRest - A - elbow);
  } else if (pw > 0) {
    const e = elbowOf(arm);
    elbowAngle = elbow + pw * AIM_FOREARM * wrap(aimAngle(e[0], e[1]) - foreRest - arm - elbow);
  }
  const elbowAt = elbowOf(armAngle), fa = ((armAngle + elbowAngle) * Math.PI) / 180;
  const wrist = [elbowAt[0] - side * 30 * Math.cos(fa) - foreY * Math.sin(fa), elbowAt[1] - side * 30 * Math.sin(fa) + foreY * Math.cos(fa)];
  const r = pw > 0 ? pw * pointWrist(side, armAngle + elbowAngle, foreY, foreCos, aimAngle(wrist[0], wrist[1], target)) : 0;
  return { armAngle, elbowAngle, elbowAt, wrist, r };
};
export const Character: React.FC<CharacterProps> = ({
  appearance = {},
  dumbbells = false,
  dumbbellsWeight = 1,
  fatigue = 0,
  expression = "happy",
  expressionFrom,
  expressionBlend = CHARACTER_DEFAULTS.expressionBlend,
  blink = 0,
  headTilt = 0,
  leftArm = 0,
  rightArm = 0,
  leftLeg = 0,
  rightLeg = 0,
  leftHand = "fist",
  rightHand = "fist",
  leftElbow = 0,
rightElbow = 0,
leftKnee = 0,
rightKnee = 0,
heldObject = "none",
drinkContainer = "waterBottle",
mouthOpen = CHARACTER_DEFAULTS.mouthOpen,
objectRotation = 0,
objectOffsetX = CHARACTER_DEFAULTS.objectOffsetX,
objectOffsetY = CHARACTER_DEFAULTS.objectOffsetY,
bottleOpen = false,
leftHipFlex = 0,
rightHipFlex = 0,
leftKneeFlex = 0,
rightKneeFlex = 0,
leftArmSwing = 0,
rightArmSwing = 0,
leftElbowFlex = 0,
rightElbowFlex = 0,
hipDrop = 0,
leftShoulderLift = 0,
rightShoulderLift = 0,
shoulderShift = 0,
leftToeReach = 0,
rightToeReach = 0,
leftHandFrom,
rightHandFrom,
heldObjectFrom,
gestureBlend = CHARACTER_DEFAULTS.gestureBlend,
pointTarget,
emote,
emoteAge = 1,
}) => {
  const objectWeight = heldObjectWeight(heldObject, heldObjectFrom, gestureBlend);
  const fore = (deg: number) => Math.cos((deg * Math.PI) / 180);
  const muscle = Math.max(0, Math.min(1, appearance.upperBodyMuscularity ?? appearance.muscularity ?? 0));
  const legs = Math.max(0, Math.min(1, appearance.lowerBodyMuscularity ?? appearance.muscularity ?? 0));
  const ink = "#111111";
  const stick = appearance.bodyStyle === "stick";
  const skin = appearance.skinColor ?? (stick ? "#ffffff" : "#ffba80");
  const flush = Math.max(0, Math.min(1, fatigue));
  const red = appearance.shirtColor ?? "#ff241c";
  const blue = appearance.shortsColor ?? "#1464ff";
  const yellow = appearance.shoeColor ?? (stick ? ink : "#ffda00");

  const clean = appearance.lineStyle === "clean";
  const sticker = clean ? {} : {
    stroke: "#ffffff",
    strokeWidth: 26,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
    paintOrder: "stroke" as const,
  };

  const outline = {
    stroke: ink,
    strokeWidth: clean ? 7 : 9,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
  };
  // Cara 2D: cejas, ojos y boca por expresión (la boca habla con mouthOpen en neutral/happy).
  const BROWS: Partial<Record<CharacterExpression, string>> = {
    effort: "M 220 165 L 260 190 M 320 190 L 360 165",
    surprised: "M 220 160 Q 240 118 262 148 M 318 148 Q 340 116 360 160",
    tired: "M 218 190 Q 238 174 262 168 M 318 168 Q 342 174 362 190",
    sad: "M 218 190 Q 238 174 262 168 M 318 168 Q 342 174 362 190",
    confused: "M 220 162 Q 240 124 262 152 M 318 184 Q 340 178 362 186",
  };
  const face = (expression: CharacterExpression) => <>
        <path d={BROWS[expression] ?? "M 220 188 Q 240 153 260 177 M 320 177 Q 340 145 360 168"} fill="none" stroke={ink} strokeWidth="10" strokeLinecap="round" />
        {[250, 345].map((x) => (
          <ellipse key={x} cx={x} cy="220" rx={expression === "surprised" ? 14 : 12}
            ry={Math.max(2, (expression === "effort" ? 9 : expression === "tired" ? 13 : expression === "surprised" ? 29 : 25) * (1 - blink))}
            fill={ink} transform={`rotate(-10 ${x} 220)`} />
        ))}
        {expression === "happy" && (
          <g transform={`translate(0 290) scale(1 ${0.12 + mouthOpen * 0.88}) translate(0 -290)`}>
            <path d="M 215 260 Q 300 295 385 245 Q 350 365 280 330 Q 230 310 215 260 Z" fill={ink} {...outline} />
            <path d="M 246 303 Q 300 275 346 305 Q 300 350 246 303 Z" fill="#ff241c" />
          </g>
        )}
        {expression === "surprised" && <ellipse cx="300" cy="292" rx="30" ry={34 + 10 * mouthOpen} fill={ink} />}
        {expression === "sad" && <path d="M 260 310 Q 300 265 340 310" fill="none" stroke={ink} strokeWidth="10" strokeLinecap="round" />}
        {expression === "effort" && (
          <g><rect x="252" y="270" width="96" height="36" rx="9" fill="white" {...outline} /><path d="M 255 288 H 345 M 278 272 V 304 M 300 272 V 304 M 322 272 V 304" stroke={ink} strokeWidth="4" /></g>
        )}
        {expression === "tired" && <ellipse cx="300" cy="290" rx="25" ry="18" fill={ink} />}
        {expression === "neutral" && (mouthOpen < 0.08
          ? <path d="M 265 285 Q 300 290 335 280" fill="none" stroke={ink} strokeWidth="9" strokeLinecap="round" />
          : <ellipse cx="300" cy="288" rx={30 - 6 * mouthOpen} ry={4 + 24 * mouthOpen} fill={ink} />)}
        {expression === "confused" && <path d="M 262 292 Q 282 278 300 290 Q 318 302 338 282" fill="none" stroke={ink} strokeWidth="9" strokeLinecap="round" />}
  </>;

  // Sombreado cel en 2 tonos: la forma en tono de sombra y encima la misma forma desplazada hacia la luz (arriba-izquierda), recortada a sí misma.
  const cel = (id: string, shape: (p: React.SVGProps<SVGPathElement & SVGEllipseElement>) => React.ReactElement, fill: string, dx = -16, dy = -12) => clean ? (
    <g>
      <clipPath id={id}>{shape({})}</clipPath>
      <g clipPath={`url(#${id})`}>
        {shape({ fill })}
        {shape({ fill: SHADE, opacity: 0.3 })}
        {shape({ fill, transform: `translate(${dx} ${dy})` })}
      </g>
      {shape({ fill: "none", ...outline })}
    </g>
  ) : null;
  // Extremidad: tinta exterior y piel interior en clean; palo de tinta con halo blanco en sticker.
  const limb = (d: string, w: number, m: number) => clean && !stick ? (
    <>
      <path d={d} stroke={ink} strokeWidth={w + 22 + m} strokeLinecap="round" fill="none" />
      <path d={d} stroke={skin} strokeWidth={w + 8 + m} strokeLinecap="round" fill="none" />
    </>
  ) : (
    <>
      <path d={d} stroke="white" strokeWidth={w + 20 + m} strokeLinecap="round" fill="none" />
      <path d={d} stroke={ink} strokeWidth={w + m} strokeLinecap="round" fill="none" />
    </>
  );

  const shoe =
    "M -15 -12 Q -35 -22 -42 8 " +
    "Q -85 12 -85 45 Q -50 65 35 43 " +
    "Q 40 18 15 5 L 15 -12 Z";

  const shoulder = 48 * muscle;
  const chest = 28 * muscle;
  const waist = 24 * muscle;
  // Los hombros de la camiseta siguen a la cintura escapular (manga entera; el cuello, a medias); la cintura no se mueve.
  const [lx, ly, rx, ry, nx] = [shoulderShift, -leftShoulderLift, shoulderShift, -rightShoulderLift, shoulderShift / 2];
  const shirt = muscle === 0 ? `M ${210+nx} ${340+ly/2} L ${150+lx} ${375+ly} L ${185+lx} ${440+ly} L 225 410 L 200 560 L 400 560 L 375 410 L ${415+rx} ${440+ry} L ${450+rx} ${375+ry} L ${390+nx} ${340+ry/2} Z` : `M ${210-shoulder*.6+nx} ${340+ly/2} Q ${170-shoulder+lx} ${345+ly} ${150-shoulder+lx} ${375+ly} L ${185-shoulder+lx} ${440+ly} L ${225-chest} 410 Q ${215-chest} 470 ${200+waist} 560 L ${400-waist} 560 Q ${385+chest} 470 ${375+chest} 410 L ${415+shoulder+rx} ${440+ry} L ${450+shoulder+rx} ${375+ry} Q ${430+shoulder+rx} ${345+ry} ${390+shoulder*.6+nx} ${340+ry/2} Z`;
  const shorts = `M ${205+waist} 560 L ${395-waist} 560 L ${420+12*legs} 670 L 320 690 L 300 610 L 280 690 L ${180-12*legs} 670 Z`;

  const hair = appearance.hairStyle === "short"
    ? "M 145 210 Q 120 70 260 65 Q 400 40 455 155 L 455 210 L 420 160 Q 300 185 190 145 Z"
    :
    "M 155 220 Q 80 250 125 195 " +
    "L 90 190 Q 110 150 185 130 " +
    "Q 100 90 155 85 L 225 115 " +
    "Q 225 20 260 55 L 270 110 " +
    "Q 325 5 345 45 L 310 105 " +
    "Q 410 15 420 55 L 365 115 " +
    "Q 490 50 470 95 L 405 135 " +
    "Q 535 115 485 160 L 430 165 " +
    "L 390 130 L 300 125 L 215 155 Z";

  return (
    <svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox={`0 ${-hipDrop} 600 1000`}
  width={600}
  height={1000}
  style={{ overflow: "visible" }}
>
      <defs>
        <pattern
          id="crayon"
          width="23"
          height="23"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-35)"
        >
          <path
            d="M 0 3 H 18 M 4 9 H 22 M 0 17 H 12"
            stroke="white"
            strokeWidth="1.7"
            opacity="0.65"
          />
          <path
            d="M 2 6 H 10 M 12 20 H 23"
            stroke="white"
            strokeWidth="0.8"
            opacity="0.45"
          />
        </pattern>
      </defs>

{/* Piernas */}
{[-1, 1].map((side) => {
  const legAngle = side === -1 ? leftLeg : rightLeg;
  const kneeAngle = side === -1 ? leftKnee : rightKnee;
  const hip = side === -1 ? leftHipFlex : rightHipFlex;
  const thighY = 95 * fore(hip), shinY = 95 * fore(hip - (side === -1 ? leftKneeFlex : rightKneeFlex));

  return (
    <g
      key={side}
      transform={`translate(${300 + side * 60} 650)
        rotate(${legAngle})`}
    >
      {/* Muslo */}
      {limb(`M 0 0 L ${side * 12} ${thighY}`, 16, 42 * legs)}

      {legs > 0 && <path d={`M 0 0 L ${side * 12} ${thighY}`} stroke={skin} strokeWidth={Math.max(0, 42 * legs - 2)} strokeLinecap="round" fill="none" />}
      {/* Rodilla y pantorrilla */}
      <g
        transform={`translate(${side * 12} ${thighY})
          rotate(${kneeAngle})`}
      >
        {limb(`M 0 0 L ${side * 13} ${shinY}`, 16, 30 * legs)}

        {legs > 0 && <path d={`M 0 0 L ${side * 13} ${shinY}`} stroke={skin} strokeWidth={Math.max(0, 30 * legs - 2)} strokeLinecap="round" fill="none" />}
        {/* Zapatilla */}
        <g
          transform={`translate(${side * 13} ${shinY})
            rotate(${-(legAngle + kneeAngle) * 0.5})
            scale(${-side} ${1 + (side === -1 ? leftToeReach : rightToeReach) / SOLE})`}
        >
          {clean ? cel(`shoe${side}`, (p) => <path d={shoe} {...p} />, yellow, 16 * side, -10) : <>
          <path d={shoe} fill={yellow} {...sticker} />
          <path d={shoe} fill={yellow} {...outline} />
          <path d={shoe} fill="url(#crayon)" /></>}

          <path
            d="M -80 39 Q -20 53 35 32"
            stroke={ink}
            strokeWidth={7}
            fill="none"
          />

          <path
            d="M -35 12 L -20 26 M -15 8 L 0 22"
            stroke={ink}
            strokeWidth={7}
            strokeLinecap="round"
          />
        </g>
      </g>
    </g>
  );
})}



      {stick && limb(`M 300 372 L 300 650 M 240 650 L 360 650 M ${180 + shoulderShift} ${390 - leftShoulderLift} L ${300 + shoulderShift / 2} 380 L ${420 + shoulderShift} ${390 - rightShoulderLift}`, 16, 0)}
      {/* Pantalón */}
      {stick ? null : clean ? cel("shorts", (p) => <path d={shorts} {...p} />, blue) : <>
      <path d={shorts} fill={blue} {...sticker} />
      <path d={shorts} fill={blue} {...outline} />
      <path d={shorts} fill="url(#crayon)" /></>}

      {/* Camiseta */}
      {stick ? null : clean ? cel("shirt", (p) => <path d={shirt} {...p} />, red) : <>
      <path d={shirt} fill={red} {...sticker} />
      <path d={shirt} fill={red} {...outline} />
      <path d={shirt} fill="url(#crayon)" /></>}

      {!stick && muscle > 0 && (
        <g fill="none" stroke={ink} strokeLinecap="round" strokeLinejoin="round" opacity={muscle * .85}>
          <path d={`M ${230-chest*.6} 386 Q 260 371 294 391 L 294 426 Q 260 448 ${230-chest*.6} 425 M ${370+chest*.6} 386 Q 340 371 306 391 L 306 426 Q 340 448 ${370+chest*.6} 425`} strokeWidth={5} />
          <path d="M 300 444 L 300 539 M 270 457 Q 283 450 294 457 M 306 457 Q 317 450 330 457 M 270 482 Q 283 489 294 482 M 306 482 Q 317 489 330 482 M 274 510 Q 285 517 294 510 M 306 510 Q 315 517 326 510 M 267 455 Q 260 497 280 539 M 333 455 Q 340 497 320 539" strokeWidth={4} opacity={.85} />
        </g>
      )}
      {/* Cuello */}
      {!stick && <ellipse
        cx="300"
        cy="350"
        rx="35"
        ry="25"
        fill={skin}
        {...outline}
      />}

      {/* Cabeza */}
      <g transform={`rotate(${headTilt} 300 340)`}>
        {clean ? cel("head", (p) => <ellipse cx="300" cy="220" rx="160" ry="145" {...p} />, skin, -22, -14) : <>
        <ellipse
          cx="300"
          cy="220"
          rx="160"
          ry="145"
          fill={skin}
          {...sticker}
        />

        <ellipse
          cx="300"
          cy="220"
          rx="160"
          ry="145"
          fill={skin}
          {...outline}
        />

        <ellipse
          cx="300"
          cy="220"
          rx="154"
          ry="139"
          fill="url(#crayon)"
        /></>}

        <ellipse cx="300" cy="220" rx="154" ry="139" fill="#ef3030" opacity={flush * 0.88} />
        {flush > 0.45 && (
          <path d="M 412 170 Q 389 205 410 211 Q 431 205 412 170 Z" fill="#7dd3fc" stroke="#111" strokeWidth={3} opacity={Math.min(1, (flush - 0.45) * 3)} />
        )}
        {/* Pelo */}
        {stick ? null : clean ? cel("hair", (p) => <path d={hair} {...p} />, appearance.hairColor ?? "#2a2320", -12, -10) : <>
        <path d={hair} fill={appearance.hairColor ?? ink} {...sticker} />
        <path d={hair} fill={appearance.hairColor ?? ink} {...outline} />
        <path d={hair} fill="url(#crayon)" /></>}

        {expressionFrom && expressionFrom !== expression && expressionBlend < 1
          ? <><g opacity={1 - expressionBlend}>{face(expressionFrom)}</g><g opacity={expressionBlend}>{face(expression)}</g></>
          : face(expression)}
      </g>
      {/* Brazos */}
{[-1, 1].map((side) => {
  const swing = side === -1 ? leftArmSwing : rightArmSwing;
  const upperY = 80 * fore(swing), foreY = 70 * fore(swing + (side === -1 ? leftElbowFlex : rightElbowFlex));
  const gesture = side === -1 ? leftHand : rightHand, handFrom = side === -1 ? leftHandFrom : rightHandFrom;
  const pw = gestureWeight("point", gesture, handFrom, gestureBlend);
  // point: brazo, codo y muñeca hacia el objetivo con el peso del gesto durante el fundido, sin salto (pointArm).
  const shoulder = [300 + side * (120 + 38 * muscle) + shoulderShift, 390 - (side === -1 ? leftShoulderLift : rightShoulderLift)] as const;
  const { armAngle, elbowAngle, r } = pointArm(side, side === -1 ? leftArm : rightArm, side === -1 ? leftElbow : rightElbow, shoulder, upperY, foreY,
    fore(swing + (side === -1 ? leftElbowFlex : rightElbowFlex)), pw, pointTarget);
  // Perspectiva del braceo sagital: la mano adelantada (hacia cámara) se ve mayor y la atrasada menor; profundidad de la muñeca / 450 px.
  const depth = handDepth(swing, side === -1 ? leftElbowFlex : rightElbowFlex);

  return (
    <g
      key={side}
      transform={`translate(${300 + side * (120 + 38 * muscle) + shoulderShift} ${390 - (side === -1 ? leftShoulderLift : rightShoulderLift)})
        rotate(${armAngle})`}
    >
      {/* Brazo superior */}
      {limb(`M 0 0 L ${side * 65} ${upperY}`, 14, 35 * muscle)}

      {muscle > 0 && <path d={`M 0 0 L ${side * 65} ${upperY}`} stroke={skin} strokeWidth={Math.max(0, 35 * muscle - 2)} strokeLinecap="round" fill="none" />}
      {/* Codo */}
      <g
        transform={`translate(${side * 65} ${upperY})
          rotate(${elbowAngle})`}
      >
        {/* Antebrazo */}
        {limb(`M 0 0 L ${-side * 30} ${foreY}`, 14, 35 * muscle)}

        {muscle > 0 && <path d={`M 0 0 L ${-side * 30} ${foreY}`} stroke={skin} strokeWidth={Math.max(0, 26 * muscle - 2)} strokeLinecap="round" fill="none" />}
        {/* Mano */}
        <g
          transform={`translate(${-side * 30} ${foreY})
            rotate(${-armAngle - elbowAngle})`}
        >
          {/* Objeto sujeto */}
{side === 1 && objectWeight > 0 && (
  <g
    transform={`translate(
      ${objectOffsetX}
      ${objectOffsetY}
    ) rotate(${objectRotation})${objectWeight < 1 ? ` scale(${0.6 + 0.4 * objectWeight})` : ""}`}
    opacity={objectWeight < 1 ? objectWeight : undefined}
  >
    {drinkContainer === "energyCan" ? <g stroke="#111" strokeWidth={5}><rect x={-31} y={-72} width={62} height={145} rx={10} fill="#20262b"/><rect x={-30} y={-22} width={60} height={43} fill="#37db77"/><ellipse cx={0} cy={-70} rx={30} ry={7} fill="#cbd5e1"/><path d="M -8 -70 L 8 -70" stroke="#64748b"/></g> : <WaterBottle open={bottleOpen} />}
  </g>
)}

          {dumbbells && dumbbellsWeight > 0 && (
            <g
              transform={`translate(0 0)${dumbbellsWeight < 1 ? ` scale(${0.6 + 0.4 * dumbbellsWeight})` : ""}`}
              opacity={dumbbellsWeight < 1 ? dumbbellsWeight : undefined}
            >
              <rect x="-53" y="-8" width="106" height="16" rx="5" fill="#aab7c5" stroke={ink} strokeWidth="5" />
              {[-1, 1].map((end) => (
                <rect key={end} x={end * 46 - 16} y="-33" width="32" height="66" rx="8" fill="#394658" stroke="white" strokeWidth="5" />
              ))}
            </g>
          )}
          {(() => {
            // Una sola mano: la forma se interpola en Hand y el giro de muñeca con el peso de point.
            const c = Math.cos((r * Math.PI) / 180), s = Math.sin((r * Math.PI) / 180);
            // Luz del cel fija en pantalla (arriba-izquierda): deshace el giro de la muñeca y el espejo de la mano izquierda.
            const light: [number, number] = [side * (-8 * c - 6 * s), 8 * s - 6 * c];
            return <g transform={`${r ? `rotate(${r}) ` : ""}scale(${side * depth} ${depth})`}>
              <Hand gesture={gesture} from={handFrom} blend={gestureBlend} clean={clean} skin={skin} light={light} />
            </g>;
          })()}
        </g>
      </g>
    </g>
  );
})}
      {emote && <g transform={`rotate(${headTilt} 300 340)`}><Emote kind={emote} age={emoteAge} /></g>}
    </svg>
  );
};