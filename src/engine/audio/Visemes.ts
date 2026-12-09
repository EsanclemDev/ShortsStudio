// Visemas por fotograma a partir de tiempos por carácter o por palabra.
// Port a TypeScript de visemas.py del motor V6 de Los Obsoletos (alineación por caracteres de ElevenLabs).
// También acepta palabras con tiempos (Whisper / explainroo, MIT): los caracteres se reparten dentro de cada palabra.
// Visemas: 1 cerrada · 2 E/I (y f) · 3 media · 4 A · 5 O/U.
import type {LipSyncData} from './LipSync';

export type Viseme = 1 | 2 | 3 | 4 | 5;
export type CharAlignment = {characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[]};
export type TimedWord = {word?: string; text?: string; start: number; end: number};

const VOWEL: Record<string, Viseme> = {a: 4, 'á': 4, e: 3, 'é': 3, i: 2, 'í': 2, o: 5, 'ó': 5, u: 5, 'ú': 5, 'ü': 5, y: 2};
const LABIAL = new Set(['m', 'b', 'p', 'v']);
const DENTAL = new Set(['f']);
/** Apertura 0..1 de cada visema para el contrato `LipSyncData` (prop `mouthOpen`). */
export const VISEME_OPEN: Record<Viseme, number> = {1: 0, 2: .35, 3: .55, 4: 1, 5: .7};
const RANK: Record<Viseme, number> = {1: 0, 2: 1, 5: 2, 3: 3, 4: 4};

type Ev = {c: string; a: number; b: number};
const isLetter = (c: string) => /\p{L}/u.test(c);

/** Convierte palabras con tiempo en caracteres con tiempo (reparto uniforme dentro de la palabra). */
export function wordsToAlignment(words: readonly TimedWord[]): CharAlignment {
  const out: CharAlignment = {characters: [], character_start_times_seconds: [], character_end_times_seconds: []};
  for (const w of words) {
    const chars = [...(w.word ?? w.text ?? '').trim()];
    if (!chars.length || !(w.end > w.start)) continue;
    const d = (w.end - w.start) / chars.length;
    chars.forEach((c, i) => {out.characters.push(c); out.character_start_times_seconds.push(w.start + i * d); out.character_end_times_seconds.push(w.start + (i + 1) * d);});
  }
  return out;
}

export type VisemeOptions = {fps?: number; frames?: number; offset?: number; anticipationFrames?: number; pauseClose?: number};

/**
 * Visema por fotograma. Durante el habla la boca toma la forma de la vocal más cercana en el tiempo;
 * m/b/p/v cierran y f entreabre. En pausas > `pauseClose` s la boca se cierra.
 * Los visemas de 1 fotograma se absorben (salvo los cierres labiales).
 */
export function visemeTrack(al: CharAlignment, opts: VisemeOptions = {}): Viseme[] {
  const fps = opts.fps ?? 30, offset = opts.offset ?? 0, ant = opts.anticipationFrames ?? 1, pause = opts.pauseClose ?? .14;
  const n = al.characters.length;
  if (al.character_start_times_seconds.length !== n || al.character_end_times_seconds.length !== n) throw new Error('visemeTrack: alineación con longitudes distintas');
  const sp: Ev[] = [];
  for (let i = 0; i < n; i++) {const c = al.characters[i].toLowerCase(); if (isLetter(c)) sp.push({c, a: al.character_start_times_seconds[i] - offset, b: al.character_end_times_seconds[i] - offset});}
  const vow = sp.filter(e => e.c in VOWEL).map(e => ({t: (e.a + e.b) / 2, v: VOWEL[e.c]}));
  const end = sp.length ? sp[sp.length - 1].b : 0;
  const frames = opts.frames ?? Math.ceil(end * fps) + 1;
  const seq: Viseme[] = [];
  for (let k = 0; k < frames; k++) {
    const t = (k + ant + .5) / fps;
    const act = sp.find(e => e.a <= t && t < e.b);
    let prev: Ev | undefined, next: Ev | undefined;
    for (const e of sp) {if (e.b <= t) prev = e; else if (e.a > t && !next) next = e;}
    if (!act) {
      const gap = (next ? next.a : 99) - (prev ? prev.b : -99);
      if (gap > pause || !prev || !next) {seq.push(1); continue;}
    }
    const c = act ? act.c : prev!.c;
    if (LABIAL.has(c)) {seq.push(1); continue;}
    if (DENTAL.has(c)) {seq.push(2); continue;}
    let best: {t: number; v: Viseme} | undefined;
    for (const q of vow) if (!best || Math.abs(q.t - t) < Math.abs(best.t - t)) best = q;
    seq.push(best && Math.abs(best.t - t) < .12 ? best.v : 3);
  }
  const out = seq.slice();
  for (let k = 1; k < frames - 1; k++) if (out[k] !== out[k - 1] && out[k] !== out[k + 1] && out[k] !== 1) {
    const cands: Viseme[] = [out[k - 1], out[k]];
    out[k] = cands.reduce((m, v) => (RANK[v] > RANK[m] ? v : m));
  }
  return out;
}

/** Visemas → contrato `LipSyncData` del motor (apertura 0..1 por fotograma), listo para `video.lipsync`. */
export function lipSyncFromVisemes(seq: readonly Viseme[], fps: number): LipSyncData {
  return {fps, durationMs: Math.round(seq.length / fps * 1000), frames: seq.map(v => VISEME_OPEN[v])};
}
