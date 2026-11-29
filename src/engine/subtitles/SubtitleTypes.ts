export type SubtitleWord = {
  text: string;
  startMs: number;
  endMs: number;
};

export type SubtitleStyle =
  | "highlight"
  | "karaoke"
  | "pop";

export type SubtitleConfig = {
  words: SubtitleWord[];
  style?: SubtitleStyle;
  wordsPerGroup?: number;
  fontSize?: number;
  color?: string;
  activeColor?: string;
  bottom?: number;
  uppercase?: boolean;
  /** 'top' places captions in the upper safe zone (retention layout). */
  position?: "top" | "bottom";
  top?: number;
  /** 'box' draws a filled box behind the keyword of the group. */
  emphasis?: "color" | "box";
  keywords?: string[];
};