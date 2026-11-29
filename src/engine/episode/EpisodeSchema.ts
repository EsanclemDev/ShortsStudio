import {z} from 'zod';

// Shot script for a series episode (los-obsoletos/episode.v1).
// One file per episode: who is in it, where it happens, and the shots in order.
// Each shot becomes one Kling clip; tools/episode/build.ts assembles the clips into the Episode composition.

const text = z.string().trim().min(1);
const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
const seconds = z.number().positive();

// Voice may start a little after the cut and must end before the next one. The voice is never sped up:
// a shot that is shorter than its line is an error, not something the build fixes.
export const DEFAULT_DIALOGUE_OFFSET = 0.15;
export const DIALOGUE_TAIL = 0.15;

export const CharacterSchema = z.strictObject({
  name: text,
  design: text,
  voice: text,
  rules: z.array(text).default([]),
});

export const DialogueSchema = z.strictObject({
  speaker: slug,
  emotion: text,
  line: text,
  // Line id in the dialogue file (L1, L2...) and the generated voice take, when the voice is not Kling's own.
  lineId: z.string().regex(/^L\d+$/).optional(),
  audio: text.optional(),
  audioDuration: seconds.optional(),
  // Seconds from the start of the shot to the start of the line.
  offset: z.number().nonnegative().optional(),
});

export const ScreenSegmentSchema = z.strictObject({
  from: z.number().nonnegative(),
  to: z.number().positive(),
  kind: z.enum(['original', 'snow', 'western', 'western_snow', 'freeze']),
  ramp: z.enum(['up', 'down']).optional(),
  freeze_t: z.number().nonnegative().optional(),
});

// Replaces what a character's screen shows, on top of the Kling clip (screen tracking tools).
// When output is set, the build uses that rendered file instead of the raw clip.
export const ScreenReplaceSchema = z.strictObject({
  character: slug,
  track: text,
  plan: z.array(ScreenSegmentSchema).min(1),
  output: text.optional(),
});

export const TransitionSchema = z.strictObject({
  type: z.enum(['cut', 'crossfade', 'flash']),
  duration: z.number().nonnegative().default(0),
});

export const ShotSchema = z.strictObject({
  id: z.number().int().positive(),
  duration: seconds,
  framing: z.enum(['wide', 'medium', 'close-up', 'extreme-close-up', 'over-shoulder', 'insert']),
  camera: text,
  characters: z.array(slug).min(1),
  action: text,
  dialogue: DialogueSchema.optional(),
  screenReplace: ScreenReplaceSchema.optional(),
  // Free text for Kling about what appears on a screen when no screenReplace is used.
  screenInsert: text.optional(),
  // Clip file relative to the clips folder (default plano-01.mp4...) and where to start inside it.
  clip: text.optional(),
  clipStart: z.number().nonnegative().default(0),
  // Keep the clip's own sound (Kling audio). Defaults to true unless dialogue.audio is given.
  clipAudio: z.boolean().optional(),
  // Transition into this shot from the previous one.
  transition: TransitionSchema.optional(),
});

export const EpisodeSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    series: text,
    episode: z.number().int().positive(),
    id: slug,
    title: text,
    format: z
      .strictObject({
        width: z.number().int().positive(),
        height: z.number().int().positive(),
        fps: z.number().int().positive(),
      })
      .default({width: 1080, height: 1920, fps: 30}),
    audio: z
      .strictObject({narrator: z.boolean(), subtitles: z.boolean(), music: z.boolean()})
      .default({narrator: false, subtitles: false, music: false}),
    location: z.strictObject({id: slug, description: text}),
    characters: z.record(slug, CharacterSchema),
    globalRules: z.array(text).default([]),
    shots: z.array(ShotSchema).min(1),
  })
  .superRefine((ep, ctx) => {
    const ids = new Set<number>();
    ep.shots.forEach((shot, i) => {
      const at = (key: string) => ['shots', i, key];
      if (ids.has(shot.id)) ctx.addIssue({code: 'custom', path: at('id'), message: `Duplicate shot id ${shot.id}`});
      ids.add(shot.id);
      for (const c of shot.characters)
        if (!ep.characters[c]) ctx.addIssue({code: 'custom', path: at('characters'), message: `Unknown character "${c}"`});
      const d = shot.dialogue;
      if (d) {
        if (!ep.characters[d.speaker])
          ctx.addIssue({code: 'custom', path: at('dialogue'), message: `Unknown speaker "${d.speaker}"`});
        else if (!shot.characters.includes(d.speaker))
          ctx.addIssue({code: 'custom', path: at('dialogue'), message: `Speaker "${d.speaker}" is not in shot ${shot.id}`});
        if (d.audioDuration !== undefined) {
          const needed = (d.offset ?? DEFAULT_DIALOGUE_OFFSET) + d.audioDuration + DIALOGUE_TAIL;
          if (shot.duration < needed)
            ctx.addIssue({
              code: 'custom',
              path: at('duration'),
              message: `Shot ${shot.id} lasts ${shot.duration}s but line ${d.lineId ?? ''} needs ${needed.toFixed(2)}s (the voice is never sped up)`,
            });
        }
      }
      const r = shot.screenReplace;
      if (r) {
        if (!shot.characters.includes(r.character))
          ctx.addIssue({code: 'custom', path: at('screenReplace'), message: `Character "${r.character}" is not in shot ${shot.id}`});
        for (const s of r.plan)
          if (s.to <= s.from || s.to > shot.clipStart + shot.duration + 1e-6)
            ctx.addIssue({code: 'custom', path: at('screenReplace'), message: `Segment ${s.from}-${s.to}s is outside shot ${shot.id}`});
      }
      if (shot.transition && i === 0 && shot.transition.type === 'crossfade')
        ctx.addIssue({code: 'custom', path: at('transition'), message: 'The first shot cannot crossfade'});
      if (shot.transition?.type === 'crossfade' && i > 0 && shot.transition.duration >= Math.min(shot.duration, ep.shots[i - 1].duration))
        ctx.addIssue({code: 'custom', path: at('transition'), message: `Crossfade into shot ${shot.id} is longer than a shot`});
    });
  });

export type Episode = z.infer<typeof EpisodeSchema>;
export type Shot = z.infer<typeof ShotSchema>;

export const validateEpisode = (raw: unknown): Episode => EpisodeSchema.parse(raw);

export const clipName = (shot: Shot) => shot.clip ?? `plano-${String(shot.id).padStart(2, '0')}.mp4`;

// Seconds the finished episode lasts: crossfades overlap two shots.
export const episodeSeconds = (ep: Episode) =>
  ep.shots.reduce((t, s, i) => t + s.duration - (i > 0 && s.transition?.type === 'crossfade' ? s.transition.duration : 0), 0);
