import type { NerveConfig } from "./PeripheralNerve";

/** Organs drawn by a model in ANATOMY_REGISTRY. */
export type OrganType =
  | "brain"
  | "heart"
  | "lungs"
  | "stomach"
  | "kidneys"
  | "intestines"
  | "diaphragm";

/** Every anatomy entity type: registry organs plus parametric structures with their own builder. */
export type AnatomyType = OrganType | "peripheralNerve";

export type OrganAnimation =
  | "static"
  | "float"
  | "rotate"
  | "heartbeat"
  | "breathing"
  | "swelling"
  | "contract"
  | "appear"
  | "warning";

export type OrganModelProps = {
  color?: string;
  activity?: number;
  opacity?: number;
};

export type AnatomyConfig = {
  type: AnatomyType;
  /** Parameters of the peripheral nerve (only with type "peripheralNerve"). */
  nerve?: NerveConfig;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  opacity?: number;
  animation?: OrganAnimation;
  speed?: number;
  intensity?: number;
  duration?: number;
  color?: string;
  startFrame?: number;
  /** Local-unit drop at full inspiration, following breathPhase: an organ resting on a breathing diaphragm (heart) descends with it. */
  breathDrop?: number;
};