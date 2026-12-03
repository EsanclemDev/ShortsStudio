// Fuente única de la agrupación de subtítulos: la usan SubtitleParser (Remotion) y tools/claude-studio/build.mjs (Node, type stripping).
// Sólo sintaxis borrable (sin enums ni imports de valores) para que Node la cargue directamente.
export type TimedWord = { text: string; startMs: number; endMs: number };

export const groupSubtitleWords = <W extends TimedWord>(words: W[], wordsPerGroup = 3): W[][] => {
  const groupSize = Math.max(1, Math.floor(wordsPerGroup));
  const groups: W[][] = [];
  let current: W[] = [];
  // Voice-direction tags of the TTS script (e.g. "[curious]") are not spoken words: never show them.
  for (const w of words) {
    const word = { ...w, text: w.text.replace(/\[[^\]]*\]/g, "").trim() };
    if (!word.text.length) continue;
    current.push(word);
    if (current.length >= groupSize || /[.!?]$/.test(word.text)) {
      groups.push(current);
      current = [];
    }
  }
  if (current.length) groups.push(current);
  return groups;
};
