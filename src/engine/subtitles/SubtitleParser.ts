
import type { SubtitleWord } from "./SubtitleTypes";
import { groupSubtitleWords } from "./subtitleGroups";

export type SubtitleGroup = {
  words: SubtitleWord[];
  startMs: number;
  endMs: number;
};

export const createSubtitleGroups = (
  words: SubtitleWord[],
  wordsPerGroup = 3,
): SubtitleGroup[] =>
  groupSubtitleWords(words, wordsPerGroup).map((current) => ({
    words: current,
    startMs: current[0].startMs,
    endMs: current[current.length - 1].endMs,
  }));

export const getActiveSubtitleGroup = (
  groups: SubtitleGroup[],
  timeMs: number,
): SubtitleGroup | undefined => {
  return groups.find(
    (group) =>
      timeMs >= group.startMs &&
      timeMs < group.endMs,
  );
};

export const getActiveWord = (
  words: SubtitleWord[],
  timeMs: number,
): number => {
  return words.findIndex(
    (word) =>
      timeMs >= word.startMs &&
      timeMs < word.endMs,
  );
};