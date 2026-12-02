import { frontalGait, RUN, WALK } from "./frontalGait";
import { getWorkoutState, type WorkoutConfig } from "./workout";
import type { CharacterProps } from "../characters/Character";
import {
  solveArmIK,
  rotatePoint,
} from "./inverseKinematics";
export type CharacterAction =
  | "idle"
  | "walk"
  | "run"
  | "climb"
  | "wave"
  | "dance"
  | "thumbsUp"
  | "point"
  | "drink"
  | "talk"
  | "surprised"
  | "bicepsCurl"
  | "bicepsCurlFatigue"
  | "exhausted"
  | "flex"
  | "celebrate";

export const HAPPY_ACTIONS: readonly CharacterAction[] = ["wave", "dance", "thumbsUp", "flex", "celebrate"];

export type CharacterPose = CharacterProps & {
  offsetY: number;
  rotation: number;
  scale: number;
  /** Inclinación sagital del tronco (grados); Character3D la dibuja escorzando el torso (frontalGait.upperBodyLean). */
  trunkLean?: number;
};

export const getCharacterPose = (
  action: CharacterAction,
  time: number,
  workout?: WorkoutConfig
): CharacterPose => {
  const happy = HAPPY_ACTIONS.includes(action);
  const pose: CharacterPose = {
    // Cara derivada de la acción: sonrisa abierta sólo en gestos alegres; el resto, neutra (las acciones con cara propia la fijan abajo).
    expression: happy ? "happy" : "neutral",
    blink: Math.max(
      0,
      1 - Math.abs((time % 3) - 1.5) / 0.1
    ),
    headTilt: Math.sin(time * 2) * 2,
    leftArm: -12,
    rightArm: 0,
    leftElbow: 0,
    rightElbow: 0,
    leftLeg: 0,
    rightLeg: 0,
    leftKnee: 0,
    rightKnee: 0,
    leftHand: "fist",
    rightHand: "fist",
    heldObject: "none",
    mouthOpen: happy ? 1 : 0,
    offsetY: 0,
    rotation: 0,
    scale: 1 + Math.sin(time * 3) * 0.008,
  };

  switch (action) {
    case "bicepsCurl":
    case "bicepsCurlFatigue": {
      const fatigue = action === "bicepsCurlFatigue";
      const period = fatigue ? 2.8 : 1.8;
      const state = workout ? getWorkoutState(time, { ...workout, period: workout.period ?? period }) : undefined;
      const lift = state?.lift ?? (1 - Math.cos(2 * Math.PI * time / period)) / 2;
      const redness = state?.fatigue ?? (fatigue ? Math.min(1, time / 5) : 0);
      const tremor = state?.failed ? Math.sin(time * 35) * 13 * state.struggle : 0;
      return {
        ...pose,
        dumbbells: true,
        fatigue: redness,
        expression: state?.success ? "happy" : state?.done ? "tired" : state?.failed ? "effort" : lift > 0.45 ? "effort" : fatigue ? "tired" : "neutral",
        leftArm: -8 - (state?.struggle ?? 0)*12,
        rightArm: 8 + (state?.struggle ?? 0)*12,
        leftElbow: -125 * lift + tremor,
        rightElbow: 125 * lift - tremor,
        headTilt: state?.failed ? -12 * state.struggle + Math.sin(time*25)*3*state.struggle : state?.done && !state.success ? 12*redness : fatigue ? Math.sin(time * 8) * lift * 3 : 0,
        rotation: state?.failed ? Math.sin(time*19)*3*state.struggle : state?.done && !state.success ? 8*redness : 0,
        leftKnee: state?.failed ? 14*state.struggle : 0,
        rightKnee: state?.failed ? 14*state.struggle : 0,
        offsetY: state?.failed ? 14*state.struggle : state?.done && !state.success ? 10*redness : 0,
      };
    }
    case "exhausted":
      return { ...pose, expression: "tired", fatigue: Math.max(0, 1-time/3), leftArm: -8, rightArm: 8, headTilt: 8, dumbbells: true };
    case "flex":
      return { ...pose, leftArm: 105, rightArm: -105, leftElbow: 70, rightElbow: -70, mouthOpen: 1 };
    case "celebrate":
      return { ...pose, leftArm: 135, rightArm: -135, leftHand: "open", rightHand: "open", offsetY: -Math.abs(Math.sin(time * 6)) * 25, mouthOpen: 1 };
    case "walk":
    case "run": {
      // Marcha frontal (frontalGait.ts): flexión sagital escorzada, pie de apoyo fijo, brazos en oposición; al correr, vuelo y codos a 90°.
      const run = action === "run", g = frontalGait(run ? RUN : WALK, time);
      return {
        ...pose,
        ...g,
        headTilt: Math.sin((2 * Math.PI * time) / (run ? RUN : WALK).period) * 1.5,
        // Respiración acoplada a la zancada (una por ciclo, 2 pasos por respiración): el ciclo cierra exacto también en escala.
        scale: 1 + Math.sin((2 * Math.PI * time) / (run ? RUN : WALK).period) * 0.008,
        mouthOpen: run ? 0.6 : pose.mouthOpen,
        offsetY: 0,
        rotation: 0,
      };
    }

    case "climb": {
      // De frente: subida alterna con rodilla alta (periodo 1,1 s, el mismo que la escalera que dibuja Character3D) y brazos opuestos.
      const cycle = Math.sin((2 * Math.PI * time) / 1.1);

      return {
        ...pose,
        leftArm: cycle * 30,
        rightArm: -cycle * 30,
        leftElbow: -25,
        rightElbow: 25,
        leftLeg: -Math.max(0, cycle) * 40,
        rightLeg: Math.max(0, -cycle) * 40,
        leftKnee: Math.max(0, cycle) * 80,
        rightKnee: Math.max(0, -cycle) * 80,
        offsetY: -Math.abs(cycle) * 18,
        rotation: 0,
      };
    }

    case "wave":
      return {
        ...pose,
        rightArm: -100,
        rightElbow: -35 + Math.sin(time * 12) * 25,
        rightHand: "open",
      };

    case "dance": {
      const cycle = Math.sin(time * 7);

      return {
        ...pose,
        leftArm: 65 + cycle * 40,
        rightArm: -65 + cycle * 40,
        leftElbow: cycle * 30,
        rightElbow: -cycle * 30,
        leftLeg: cycle * 20,
        rightLeg: -cycle * 20,
        leftKnee: Math.max(0, cycle) * 25,
        rightKnee: Math.max(0, -cycle) * 25,
        headTilt: cycle * 12,
        rotation: cycle * 5,
        offsetY: -Math.abs(cycle) * 25,
        leftHand: "open",
        rightHand: "open",
      };
    }

    case "thumbsUp":
      return {
        ...pose,
        rightArm: -85,
        rightElbow: -25,
        rightHand: "thumbsUp",
      };

    case "point":
      return {
        ...pose,
        rightArm: -85,
        rightElbow: -15,
        rightHand: "point",
      };

case "drink": {
  const clamp = (value: number) =>
    Math.max(0, Math.min(1, value));

  const smoothstep = (value: number) => {
    const t = clamp(value);

    return t * t * (3 - 2 * t);
  };

  const lerp = (
    from: number,
    to: number,
    progress: number,
  ) => from + (to - from) * progress;

  // Levantar, beber y bajar.
  const lift = smoothstep(time / 0.8);

  const lower = smoothstep(
    (time - 2.2) / 0.8,
  );

  const amount = lift * (1 - lower);

  const sip =
    smoothstep((time - 0.8) / 0.4) *
    (1 - smoothstep((time - 1.9) / 0.3));

  const headTilt = -8 * sip;

  // Inclinación independiente de la botella.
  const bottleRotation =
    -90 * amount - 18 * sip;

  const bottleOffset = {
    x: -5,
    y: -15,
  };

  // Coordenadas de la boca respecto
  // al punto de rotación de la cabeza.
  const rotatedMouth = rotatePoint(
    {
      x: 320 - 300,
      y: 285 - 340,
    },
    headTilt,
  );

  const mouth = {
    x: 300 + rotatedMouth.x,
    y: 340 + rotatedMouth.y,
  };

  // Posición de la boquilla dentro
  // de la botella abierta.
  const nozzle = rotatePoint(
    {
      x: 0,
      y: -75,
    },
    bottleRotation,
  );

  // Posición necesaria de la mano
  // para que la boquilla toque la boca.
  const drinkingHand = {
    x: mouth.x - nozzle.x - bottleOffset.x,
    y: mouth.y - nozzle.y - bottleOffset.y,
  };

  // Posición de reposo de la mano.
  const restingHand = {
    x: 455,
    y: 540,
  };

  const handTarget = {
    x: lerp(
      restingHand.x,
      drinkingHand.x,
      amount,
    ),
    y: lerp(
      restingHand.y,
      drinkingHand.y,
      amount,
    ),
  };

  const angles = solveArmIK(
    { x: 420, y: 390 },
    handTarget,
    { x: 65, y: 80 },
    { x: -30, y: 70 },
    -1,
  );

  return {
    ...pose,

    heldObject: "waterBottle",

    rightArm: angles.armAngle,
    rightElbow: angles.elbowAngle,

    objectRotation: bottleRotation,
    objectOffsetX: bottleOffset.x,
    objectOffsetY: bottleOffset.y,

    bottleOpen: true,

    headTilt,

    expression: "neutral",
  };
}

    case "talk":
      return {
        ...pose,
        mouthOpen: Math.abs(Math.sin(time * 17)),
        rightArm: -30 + Math.sin(time * 3) * 20,
        rightHand: "open",
      };

    case "surprised":
      return {
        ...pose,
        expression: "surprised",
        leftArm: 65,
        rightArm: -65,
        leftHand: "open",
        rightHand: "open",
        headTilt: -5,
      };

    default:
      return pose;
  }
};
// Bote vertical para el squash & stretch: offsetY más la bajada de cadera de la marcha, exagerada ×2,5 (estilo cartoon; el pie de apoyo sigue fijo).
export const bounce = (p: CharacterPose) => p.offsetY + 2.5 * (p.hipDrop ?? 0);
