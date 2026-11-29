import {z} from 'zod';

// Edit list played by the Episode composition: one item per shot, every time in frames.
// Written by tools/episode/build.ts from an episode script.
const frames = z.number().int().nonnegative();
export const EditItemSchema = z.strictObject({
  shotId: z.number().int().positive(),
  src: z.string().min(1), // path inside public/
  from: frames, // first frame on the episode timeline
  durationInFrames: z.number().int().positive(),
  trimBefore: frames, // frames skipped at the start of the clip
  muted: z.boolean(),
  transition: z.strictObject({type: z.enum(['cut', 'crossfade', 'flash']), frames}),
});
export const EditAudioSchema = z.strictObject({
  shotId: z.number().int().positive(),
  src: z.string().min(1),
  from: frames,
});
export const EditListSchema = z.strictObject({
  id: z.string().min(1),
  fps: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  durationInFrames: z.number().int().positive(),
  items: z.array(EditItemSchema).min(1),
  audio: z.array(EditAudioSchema).default([]),
});
export type EditList = z.infer<typeof EditListSchema>;
export type EditItem = z.infer<typeof EditItemSchema>;

