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

import { Character, type CharacterAppearance, type CharacterExpression } from "./Character";

import {
  getCharacterPose,
  bounce,
  type CharacterAction,
} from "../animations/characterAnimations";
import { squashStretch } from "./SquashStretch";
import { upperBodyLean } from "../animations/frontalGait";

type Mood = "neutral" | "happy" | "surprised" | "laugh" | "focused" | "confused";
// Equivalencia con las caras del muñeco 2D.
const FACE_2D: Record<Mood, CharacterExpression> = { neutral: "neutral", happy: "happy", surprised: "surprised", laugh: "happy", focused: "effort", confused: "confused" };

type Character3DProps = {
  action?: CharacterAction;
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
};

export const Character3D: React.FC<Character3DProps> = ({
  action = "idle",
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
  animationOffset = 0
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, invalidate, advance } = useThree();

  const groupRef = useRef<THREE.Group>(null);

  const time = Math.max(0, Math.max(0, frame - startFrame) / fps * animationSpeed + animationOffset);

  const {
    offsetY,
    rotation,
    scale,
    trunkLean = 0,
    ...characterProps
  } = getCharacterPose(action, time, workout);

  // Estilo limpio: textura al doble (sin pixelar en primeros planos) y squash & stretch del bote vertical.
  const clean = appearance?.lineStyle === "clean";
  const squash = clean ? squashStretch((t) => bounce(getCharacterPose(action, t, workout)), time) : { sx: 1, sy: 1 };
  const textureWidth = clean ? 2016 : 1008;
  const textureHeight = clean ? 2640 : 1320;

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
            {...characterProps}
            drinkContainer={drinkContainer}
            appearance={appearance}
            {...(expression ? { expression: FACE_2D[expression], expressionFrom: expressionFrom && FACE_2D[expressionFrom], expressionBlend } : {})}
            mouthOpen={mouthOpen ?? (expression && FACE_2D[expression] === "happy" ? 1 : characterProps.mouthOpen)}
          />
        );
        if (!trunkLean) return <g>{body}</g>;
        // Tronco inclinado hacia cámara: piernas intactas bajo la línea de cadera; encima, el mismo muñeco escorzado en vertical
        // alrededor de esa línea (la cabeza baja). Solapa 2 px para que no se vea costura.
        const { sy, split } = upperBodyLean(trunkLean), y = split + (characterProps.hipDrop ?? 0);
        return (
          <g>
            <clipPath id="legs"><rect x={-200} y={y} width={1000} height={1200} /></clipPath>
            <clipPath id="torso"><rect x={-200} y={-400} width={1000} height={y + 402} /></clipPath>
            <g clipPath="url(#legs)">{body}</g>
            <g transform={`translate(300 ${y}) scale(1 ${sy}) translate(-300 ${-y})`}><g clipPath="url(#torso)">{body}</g></g>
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
      const context = canvas.getContext("2d");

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