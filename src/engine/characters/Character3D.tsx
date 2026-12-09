import { useEntityAppearFrame } from "../director/timeline/EntityClock";
import type { WorkoutConfig } from "../animations/workout";
import React, {
  useMemo,
  useLayoutEffect,
  useRef,
  useEffect,
} from "react";

import { renderToStaticMarkup } from "react-dom/server";

import {
  useCurrentFrame,
  useVideoConfig,
  delayRender,
  continueRender,
  cancelRender,
} from "remotion";

import { useThree } from "@react-three/fiber";
import * as THREE from "three";

import type { EmoteKind } from "./Emote";
import { Character, CHARACTER_DEFAULTS, type CharacterAppearance, type CharacterExpression } from "./Character";

import {
  getCharacterPose,
  bounce,
  type CharacterAction,
  type CharacterPose,
} from "../animations/characterAnimations";
import { squashStretch } from "./SquashStretch";
import { upperBodyLean } from "../animations/frontalGait";

type Mood = "neutral" | "happy" | "surprised" | "laugh" | "focused" | "confused";
// Equivalencia con las caras del muñeco 2D.
const FACE_2D: Record<Mood, CharacterExpression> = { neutral: "neutral", happy: "happy", surprised: "surprised", laugh: "happy", focused: "effort", confused: "confused" };

// Valor de un campo numérico ausente: el default que aplica Character (0 salvo CHARACTER_DEFAULTS; scale lo usa Character3D con 1).
const NUMERIC_DEFAULTS: Record<string, number> = { ...CHARACTER_DEFAULTS, scale: 1 };
// Mezcla de dos poses 2D: números interpolados (ausente = default del renderer); cara, forma de cada mano y objeto en la mano
// se funden en Character (expressionFrom/leftHandFrom/rightHandFrom/heldObjectFrom con su blend = k) y las mancuernas con dumbbellsWeight; el resto (booleanos) cambia a mitad.
export const mixPose = (a: CharacterPose, b: CharacterPose, k: number): CharacterPose => {
  const out: Record<string, unknown> = { ...(k < 0.5 ? a : b) };
  const A = a as Record<string, unknown>, B = b as Record<string, unknown>;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = A[key], y = B[key];
    if (typeof x === "number" || typeof y === "number") {
      const d = NUMERIC_DEFAULTS[key] ?? 0, x0 = (x as number) ?? d;
      out[key] = x0 + (((y as number) ?? d) - x0) * k;
    }
  }
  const fade = (field: string, from: string, blend: string, fallback: unknown) => {
    const x = A[field] ?? fallback, y = B[field] ?? fallback;
    if (x !== y) Object.assign(out, { [field]: y, [from]: x, [blend]: k });
  };
  fade("expression", "expressionFrom", "expressionBlend", "happy");
  fade("leftHand", "leftHandFrom", "gestureBlend", "fist");
  fade("rightHand", "rightHandFrom", "gestureBlend", "fist");
  fade("heldObject", "heldObjectFrom", "gestureBlend", "none");
  // Objeto de mano: entra/sale con el peso de la mezcla (opacidad y escala, como heldObject); sin cambio entre a y b, el booleano de b.
  const weight = (P: Record<string, unknown>) => (P.dumbbells ? ((P.dumbbellsWeight as number | undefined) ?? 1) : 0);
  const w = weight(A) + (weight(B) - weight(A)) * k;
  out.dumbbells = w > 0;
  if (w > 0 && w < 1) out.dumbbellsWeight = w;
  else delete out.dumbbellsWeight;
  return out as CharacterPose;
};
/** Pose 2D con empalme de acción: fuera del fundido (sin from o blend >= 1) es exactamente getCharacterPose(action, t). */
export const blendedPose = (action: CharacterAction, from: string | undefined, blend: number | undefined, t: number, workout?: WorkoutConfig) =>
  from && blend !== undefined && blend < 1 ? mixPose(getCharacterPose(from as CharacterAction, t, workout), getCharacterPose(action, t, workout), blend) : getCharacterPose(action, t, workout);

/** Sin handProp, la pose intacta; con él, fuerza (dumbbells) o quita (none) las mancuernas sea cual sea la acción. */
export const withHandProp = <T extends object>(pose: T, handProp?: "dumbbells" | "none"): T => (handProp ? { ...pose, dumbbells: handProp === "dumbbells", dumbbellsWeight: undefined } : pose);

type Character3DProps = {
  action?: CharacterAction;
  /** Empalme de acción (PropertyResolver.actionBlend): pose de partida y mezcla 0→1 hacia action. */
  actionFrom?: string;
  actionBlend?: number;
  /** 0..1: la pose vuelve a la de su reloj en t=0 (ciclo de marcha, parpadeo, cabeceo, respiración, squash); con bucle, el último frame empalma con el frame 0. */
  restPhase?: number;
  drinkContainer?: "waterBottle" | "energyCan";
  workout?: WorkoutConfig;
  position?: [number, number, number];
  size?: number;
  opacity?: number;
  startFrame?: number;
  billboard?: boolean;
  mouthOpen?: number;
  /** Cara explícita (vocabulario del esquema, compartido con cartoon3d); sin ella, la deriva la acción. */
  expression?: Mood;
  expressionFrom?: Mood;
  expressionBlend?: number;
  appearance?: CharacterAppearance;
  animationSpeed?: number;
  animationOffset?: number;
  /** Distancia mínima cámara-personaje en la escena (opcional, la rellena quien conozca la cámara); elige la resolución de la textura clean. */
  minCameraDistance?: number;
  /** Objetivo de point en coordenadas locales del personaje (como cartoon3d: escala size/3.4, suelo 0); sin él, la franja sobre la cabeza. */
  handTarget?: [number, number, number];
  /** Objeto de mano forzado: 'dumbbells' en cualquier acción, 'none' lo quita; sin declarar, el que dé la acción. */
  handProp?: "dumbbells" | "none";
  /** Emote sobre la cabeza desde emoteAt segundos (reloj de la entidad). */
  emote?: EmoteKind;
  emoteAt?: number;
};

/** handTarget proyectado en el plano del billboard → coordenadas del SVG (viewBox de 1100 de alto = size·scale; centro (300, 500)
 *  en la altura del centro del plano). shortcut: ignora z y el giro del billboard (el plano mira a cámara); si una cámara muy lateral
 *  desvía el gesto, proyectar con la cámara. */
export const pointTargetSvg = (target: readonly [number, number, number], size: number, scale = 1, offsetY = 0): readonly [number, number] => {
  const k = 1100 / (size * scale), u = size / 3.4;
  return [300 + target[0] * u * k, 500 - (target[1] * u - (size * 0.5 - 0.45 - offsetY * 0.004)) * k];
};

// Escalones fijos de textura clean (misma proporción 0,764); el suelo es 1,25x el alto en pantalla a 1080x1920 con FOV vertical 40°.
const CLEAN_TEXTURES: ReadonlyArray<readonly [number, number]> = [[1344, 1760], [1632, 2136], [2016, 2640]];
/** Textura (ancho, alto) según la distancia mínima cámara-personaje de la escena: constante en la escena, sin parpadeo. Sin distancia = escalón medio. */
export const cleanTextureSize = (size: number, minCameraDistance?: number): readonly [number, number] => {
  if (!(minCameraDistance && minCameraDistance > 0)) return CLEAN_TEXTURES[1];
  const screenPx = (size * 1920) / (2 * minCameraDistance * Math.tan(THREE.MathUtils.degToRad(20)));
  return CLEAN_TEXTURES.find(([, h]) => h >= 1.25 * screenPx) ?? CLEAN_TEXTURES[2];
};

export const Character3D: React.FC<Character3DProps> = ({
  action = "idle",
  actionFrom,
  actionBlend,
  restPhase,
  drinkContainer = "waterBottle",
  workout,
  position = [0, 0, 0],
  size = 4,
  opacity = 1,
  startFrame = 0,
  billboard = true,
  mouthOpen,
  expression,
  expressionFrom,
  expressionBlend,
  appearance,
  animationSpeed = 1,
  animationOffset = 0,
  minCameraDistance,
  handTarget,
  handProp,
  emote,
  emoteAt = 0
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const appearFrame = useEntityAppearFrame();   // el emote cuenta desde la entrada en ESTA escena, también si el personaje continúa de la anterior
  const { camera, invalidate, advance } = useThree();

  const groupRef = useRef<THREE.Group>(null);

  const time = Math.max(0, Math.max(0, frame - startFrame) / fps * animationSpeed + animationOffset);

  // Sin actionFrom ni restPhase la pose es exactamente getCharacterPose(action, time).
  const rawPose = (t: number) => blendedPose(action, actionFrom, actionBlend, t, workout);
  const rest = Math.min(1, Math.max(0, restPhase ?? 0));
  const {
    offsetY,
    rotation,
    scale,
    trunkLean = 0,
    ...characterProps
  } = rest > 0 ? mixPose(rawPose(time), rawPose(0), rest) : rawPose(time);

  // Estilo limpio: textura al doble (sin pixelar en primeros planos) y squash & stretch del bote vertical.
  const clean = appearance?.lineStyle === "clean";
  const squashAt = (t: number) => squashStretch((u) => bounce(rawPose(u)), t);
  const squash = !clean ? { sx: 1, sy: 1 } : rest > 0 ? (([a, b]) => ({ sx: a.sx + (b.sx - a.sx) * rest, sy: a.sy + (b.sy - a.sy) * rest }))([squashAt(time), squashAt(0)]) : squashAt(time);
  // clean: 1632x2136 = 1,26x el billboard más cercano a 1080x1920 (nitidez igual a 2016x2640, -20 % ms/frame; ver docs/motor-v2/capturas/68-textura-2d).
  const [cleanW, cleanH] = cleanTextureSize(size, minCameraDistance);
  const textureWidth = clean ? cleanW : 1008;
  const textureHeight = clean ? cleanH : 1320;

  const canvas = useMemo(() => {
    const element = document.createElement("canvas");

    element.width = textureWidth;
    element.height = textureHeight;

    return element;
  }, [textureWidth, textureHeight]);

  const texture = useMemo(() => {
    const result = new THREE.CanvasTexture(canvas);

    result.colorSpace = THREE.SRGBColorSpace;
    result.minFilter = THREE.LinearFilter;
    result.magFilter = THREE.LinearFilter;
    result.generateMipmaps = false;

    return result;
  }, [canvas]);

  const svg = renderToStaticMarkup(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={textureWidth}
      height={textureHeight}
      viewBox="-120 -50 840 1100"
    >
      {(() => {
        const body = (
          <Character
            {...withHandProp(characterProps, handProp)}
            pointTarget={handTarget && pointTargetSvg(handTarget, size, scale, offsetY)}
            drinkContainer={drinkContainer}
            appearance={appearance}
            emote={emote}
            emoteAge={(frame - appearFrame) / fps - emoteAt}
            {...(expression ? { expression: FACE_2D[expression], expressionFrom: expressionFrom && FACE_2D[expressionFrom], expressionBlend } : {})}
            mouthOpen={mouthOpen ?? (expression && FACE_2D[expression] === "happy" ? 1 : characterProps.mouthOpen)}
          />
        );
        if (!trunkLean) return <g>{body}</g>;
        // Tronco inclinado hacia cámara: piernas intactas bajo la línea de cadera; el tronco escorzado en vertical alrededor de esa línea;
        // hombros, cuello y cabeza, sólo bajados lo que se acorta el tronco (sin escorzar: no se encogen). Solapa 2 px sin costura.
        const { sy, split, neck } = upperBodyLean(trunkLean), y = split + (characterProps.hipDrop ?? 0), n = neck + (characterProps.hipDrop ?? 0);
        return (
          <g>
            <clipPath id="lean-legs"><rect x={-200} y={y} width={1000} height={1200} /></clipPath>
            <clipPath id="lean-torso"><rect x={-200} y={n - 2} width={1000} height={y - n + 4} /></clipPath>
            <clipPath id="lean-head"><rect x={-200} y={-400} width={1000} height={n + 402} /></clipPath>
            <g clipPath="url(#lean-legs)">{body}</g>
            <g transform={`translate(300 ${y}) scale(1 ${sy}) translate(-300 ${-y})`}><g clipPath="url(#lean-torso)">{body}</g></g>
            <g transform={`translate(0 ${(y - n) * (1 - sy)})`}><g clipPath="url(#lean-head)">{body}</g></g>
          </g>
        );
      })()}
    </svg>,
  );

  useLayoutEffect(() => {
    const handle = delayRender("Updating character texture");

    const image = new Image();

    let finished = false;

    const finish = () => {
      if (!finished) {
        finished = true;
        continueRender(handle);
      }
    };

    image.onload = () => {
      // Lienzo en CPU: el lienzo 2D acelerado por GPU costaba ~70 ms/frame por pestaña al rasterizar el SVG y copiarlo a WebGL (docs: willReadFrequently).
      const context = canvas.getContext("2d", { willReadFrequently: true });

      if (!context) {
        finish();
        cancelRender(
          new Error("Unable to create character canvas"),
        );
        return;
      }

      context.clearRect(
        0,
        0,
        textureWidth,
        textureHeight,
      );

      context.drawImage(
        image,
        0,
        0,
        textureWidth,
        textureHeight,
      );

      texture.needsUpdate = true;

      // Al renderizar, ThreeCanvas usa frameloop "never" y sólo avanza al cambiar de frame (antes de que cargue esta imagen):
      // invalidate() no pinta y la captura mostraría la textura del frame anterior. advance() pinta ya.
      advance(performance.now());

      finish();
    };

    image.onerror = () => {
      finish();

      cancelRender(
        new Error("Unable to load character SVG"),
      );
    };

    image.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(svg);

    return () => {
      image.onload = null;
      image.onerror = null;

      finish();
    };
  }, [svg, canvas, texture, advance]);

  useLayoutEffect(() => {
    if (!groupRef.current) {
      return;
    }

    if (billboard) {
      groupRef.current.rotation.y = Math.atan2(
        camera.position.x - position[0],
        camera.position.z - position[2],
      );
    }

    invalidate();
  });

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  const planeWidth =
    size * (textureWidth / textureHeight);

  // Subir en 2D: escalera frontal que avanza hacia la cámara y baja un peldaño por paso (bucle de 0,55 s); el muñeco pisa el peldaño 0.
  const stairU = ((time * 2) / 1.1) % 1;
  const rise = size * 0.05, tread = size * 0.09;

  return (
    <group
      ref={groupRef}
      position={position}
    >
      {action === "climb" &&
        [-3, -2, -1, 0, 1, 2, 3, 4, 5].map((j) => {
          const top = rise * (j - stairU);
          return (
            <mesh key={j} position={[0, (top - 0.5) / 2, -tread * (j - stairU)]}>
              <boxGeometry args={[size * 0.5, Math.max(0.01, top + 0.5), tread + 0.002]} />
              <meshStandardMaterial color={j % 2 ? "#a7b0ba" : "#9aa3ad"} roughness={0.8} opacity={opacity} transparent={opacity < 1} />
            </mesh>
          );
        })}
      <mesh
        position={[
          0,
          size * 0.5 - 0.45 - offsetY * 0.004 + (squash.sy - 1) * size * 0.45 * scale,   // los pies se quedan en el suelo al aplastar
          0,
        ]}
        rotation={[
          0,
          0,
          -THREE.MathUtils.degToRad(rotation),
        ]}
        scale={[scale * squash.sx, scale * squash.sy, 1]}
        castShadow={false}
      >
        <planeGeometry args={[planeWidth, size]} />

        <meshBasicMaterial
          map={texture}
          transparent
          opacity={opacity}
          alphaTest={opacity < 1 ? 0.001 : 0.1}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />

        <meshDepthMaterial
          attach="customDepthMaterial"
          map={texture}
          alphaTest={0.5}
          depthPacking={THREE.RGBADepthPacking}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};