import React from "react";

import {
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

import type { AnatomyConfig } from "./AnatomyTypes";

import { ANATOMY_REGISTRY } from "./AnatomyRegistry";

import { OrganOpacity } from "./AnatomyMaterial";

import { breathPhase, getOrganPose } from "./AnatomyAnimations";

import { PeripheralNerve3D } from "./models/PeripheralNerve3D";

export const AnatomyOrgan: React.FC<AnatomyConfig> = ({
  type,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  opacity = 1,
  animation = "static",
  speed = 1,
  intensity = 1,
  duration = 3,
  color,
  startFrame = 0,
  nerve,
  breathDrop = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const time = Math.max(0, frame - startFrame) / fps;

  const pose = getOrganPose(
    animation,
    time,
    speed,
    intensity,
    duration,
  );

  if (frame < startFrame || opacity <= 0) {
    return null;
  }

  // Parametric structures have their own deterministic builder and their own process animation
  // (compression, impulses); the organ pose animations would distort them.
  if (type === "peripheralNerve") {
    return (
      <group position={position} rotation={rotation} scale={scale}>
        <PeripheralNerve3D config={nerve ?? {}} time={time} opacity={opacity} color={color} />
      </group>
    );
  }

  const Model = ANATOMY_REGISTRY[type];

  return (
    <OrganOpacity.Provider value={opacity}>
    <group
      position={[
        position[0],
        // shortcut: phase at speed 1 from this organ's own start; assumes the diaphragm shares start and default speed (build.mjs does)
        position[1] + pose.offsetY - breathDrop * scale * breathPhase(time),
        position[2],
      ]}
      rotation={[
        rotation[0],
        rotation[1] + pose.rotationY,
        rotation[2],
      ]}
      scale={scale}
    >
      <group position={[0, 1, 0]}>
        <group
          scale={[
            pose.scaleX,
            pose.scaleY,
            pose.scaleZ,
          ]}
        >
          <group position={[0, -1, 0]}>
            <Model
              color={color}
              activity={pose.activity}
              opacity={opacity}
            />
          </group>
        </group>
      </group>
    </group>
    </OrganOpacity.Provider>
  );
};