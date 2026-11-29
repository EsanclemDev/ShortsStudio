import React, { useMemo } from "react";

import {
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";

import type {
  SubtitleConfig,
} from "./SubtitleTypes";

import {
  createSubtitleGroups,
  getActiveSubtitleGroup,
  getActiveWord,
} from "./SubtitleParser";

import {
  subtitleContainer,
  subtitleText,
} from "./SubtitleStyles";

const clean = (w: string) => w.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9%]/g, "");

/** Deterministic keyword of a caption group: an explicit keyword if present, else the longest word (>= 5 letters) or one containing a digit. */
export const keywordIndex = (texts: string[], keywords?: string[]): number => {
  const keys = new Set((keywords ?? []).map(clean));
  const explicit = texts.findIndex((t) => keys.has(clean(t)));
  if (explicit >= 0) return explicit;
  const digit = texts.findIndex((t) => /\d/.test(t));
  if (digit >= 0) return digit;
  let best = -1;
  texts.forEach((t, i) => {
    if (clean(t).length >= 5 && (best < 0 || clean(t).length > clean(texts[best]).length)) best = i;
  });
  return best;
};

type Props = {
  config: SubtitleConfig;
};

export const SubtitleEngine: React.FC<Props> = ({
  config,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  // Landscape (16:9): symmetric side margins; vertical keeps the right gutter for the Shorts UI.
  const sides = width > height ? { left: 240, right: 240 } : {};

  const timeMs = (frame / fps) * 1000;

  const {
    words,
    style = "highlight",
    wordsPerGroup = 3,
    fontSize = 78,
    color = "#ffffff",
    activeColor = "#ffe600",
    bottom = 350,
    uppercase = true,
    position = "bottom",
    top = 300,
    emphasis = "color",
    keywords,
  } = config;
  const place = position === "top" ? { top } : { bottom };

  const groups = useMemo(
    () => createSubtitleGroups(words, wordsPerGroup),
    [words, wordsPerGroup],
  );

  const group = getActiveSubtitleGroup(
    groups,
    timeMs,
  );

  if (!group) {
    return null;
  }

  const activeIndex = getActiveWord(
    group.words,
    timeMs,
  );

  const activeWord = group.words[activeIndex];

  const formatWord = (word: string) =>
    uppercase ? word.toUpperCase() : word;

  const popScale = activeWord
    ? interpolate(
        timeMs - activeWord.startMs,
        [0, 70, 150],
        [0.85, 1.12, 1],
        {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        },
      )
    : 1;

  if (style === "pop") {
    if (!activeWord) {
      return null;
    }

    return (
      <div
        style={{
          ...subtitleContainer,
          ...sides,
          ...place,
        }}
      >
        <div
          style={{
            ...subtitleText,
            fontSize: fontSize * 1.15,
            color: "#111111",
            backgroundColor: activeColor,
            padding: "12px 26px",
            borderRadius: 18,
            textShadow: "none",
            WebkitTextStroke: "0px",
            transform: `scale(${popScale})`,
          }}
        >
          {formatWord(activeWord.text)}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        ...subtitleContainer,
        ...sides,
        bottom,
      }}
    >
      <div
        style={{
          ...subtitleText,
          fontSize,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: 18,
        }}
      >
        {group.words.map((word, index) => {
          const isActive = index === activeIndex;
          const isKey = emphasis === "box" && index === keywordIndex(group.words.map((w) => w.text), keywords);
          const hasPlayed = timeMs >= word.startMs;

          let wordColor = color;

          if (style === "highlight" && isActive) {
            wordColor = activeColor;
          }

          if (style === "karaoke" && hasPlayed) {
            wordColor = activeColor;
          }

          return (
            <span
              key={`${word.startMs}-${index}`}
              style={{
                color: isKey ? "#111111" : wordColor,
                display: "inline-block",
                ...(isKey
                  ? { backgroundColor: activeColor, padding: "4px 18px", borderRadius: 14, textShadow: "none", WebkitTextStroke: "0px" }
                  : {}),
                transform: isActive
                  ? `scale(${popScale})`
                  : "scale(1)",
              }}
            >
              {formatWord(word.text)}
            </span>
          );
        })}
      </div>
    </div>
  );
};