export type TransitionType =
  | "none"
  | "cut"
  | "fade"
  | "flash"
  | "zoom"
  | "slide"
  | "wipe";

export type TransitionConfig = {
  type: TransitionType;
  durationInFrames?: number;
  color?: string;
};