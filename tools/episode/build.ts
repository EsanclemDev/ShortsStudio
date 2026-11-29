// Turns an episode script plus a folder of Kling clips into an edit list for the Episode composition.
// Clips and voice takes are copied into public/episodes/<id>/ so Remotion can read them.
// Usage: npm run episode:build -- episode.json clips-folder
// Then:  npx remotion render Episode out/episodes/<id>/<id>.mp4 --props=out/episodes/<id>/edit.json
import {access, copyFile, mkdir, rm, writeFile} from 'node:fs/promises';
import {basename, dirname, extname, resolve} from 'node:path';
import {
  DEFAULT_DIALOGUE_OFFSET,
  DIALOGUE_TAIL,
  clipName,
  type Episode,
} from '../../src/engine/episode/EpisodeSchema';
import {EditListSchema, type EditList} from '../../src/engine/episode/EditList';
import {loadEpisode, probeSeconds, run} from './shared';

const exists = (p: string) => access(p).then(() => true, () => false);

export async function buildEdit(ep: Episode, episodeFile: string, clipsDir: string): Promise<EditList> {
  const fps = ep.format.fps;
  const toFrames = (s: number) => Math.round(s * fps);
  const base = dirname(resolve(episodeFile));
  const publicDir = resolve('public/episodes', ep.id);
  await rm(publicDir, {recursive: true, force: true});
  await mkdir(publicDir, {recursive: true});
  const errors: string[] = [];
  const items: EditList['items'] = [];
  const audio: EditList['audio'] = [];
  let cursor = 0;

  for (const [i, shot] of ep.shots.entries()) {
    const sourceClip = shot.screenReplace?.output ? resolve(base, shot.screenReplace.output) : resolve(clipsDir, clipName(shot));
    if (!(await exists(sourceClip))) {
      errors.push(`Shot ${shot.id}: missing clip ${sourceClip}`);
      continue;
    }
    const clipSeconds = await probeSeconds(sourceClip);
    if (clipSeconds !== undefined && shot.clipStart + shot.duration > clipSeconds + 0.5 / fps)
      errors.push(`Shot ${shot.id}: clip lasts ${clipSeconds.toFixed(2)}s but the shot needs ${(shot.clipStart + shot.duration).toFixed(2)}s`);

    const transition = shot.transition ?? {type: 'cut' as const, duration: 0};
    const tFrames = i === 0 ? 0 : toFrames(transition.duration);
    const from = transition.type === 'crossfade' ? cursor - tFrames : cursor;
    const durationInFrames = toFrames(shot.duration);
    const published = `episodes/${ep.id}/plano-${String(shot.id).padStart(2, '0')}${extname(sourceClip) || '.mp4'}`;
    await copyFile(sourceClip, resolve('public', published));

    const d = shot.dialogue;
    if (d?.audio) {
      const voice = resolve(base, d.audio);
      if (!(await exists(voice))) errors.push(`Shot ${shot.id}: missing voice take ${voice}`);
      else {
        const offset = d.offset ?? DEFAULT_DIALOGUE_OFFSET;
        const measured = (await probeSeconds(voice)) ?? d.audioDuration;
        if (measured !== undefined && offset + measured + DIALOGUE_TAIL > shot.duration)
          errors.push(`Shot ${shot.id}: voice take ${basename(voice)} lasts ${measured.toFixed(2)}s and does not fit; make the shot longer (the voice is never sped up)`);
        const voicePublished = `episodes/${ep.id}/voz-${String(shot.id).padStart(2, '0')}${extname(voice)}`;
        await copyFile(voice, resolve('public', voicePublished));
        audio.push({shotId: shot.id, src: voicePublished, from: from + toFrames(offset)});
      }
    }

    items.push({
      shotId: shot.id,
      src: published,
      from,
      durationInFrames,
      trimBefore: toFrames(shot.clipStart),
      muted: !(shot.clipAudio ?? !d?.audio),
      transition: {type: i === 0 ? 'cut' : transition.type, frames: tFrames},
    });
    cursor = from + durationInFrames;
  }

  if (errors.length) throw new Error('Cannot build the episode:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  return EditListSchema.parse({
    id: ep.id,
    fps,
    width: ep.format.width,
    height: ep.format.height,
    durationInFrames: cursor,
    items,
    audio,
  });
}

run(async () => {
  const [file, clipsDir] = process.argv.slice(2);
  if (!file || !clipsDir) throw new Error('Usage: build.ts episode.json clips-folder');
  const ep = await loadEpisode(file);
  const edit = await buildEdit(ep, file, resolve(clipsDir));
  const out = resolve('out/episodes', ep.id);
  await mkdir(out, {recursive: true});
  const props = resolve(out, 'edit.json');
  await writeFile(props, JSON.stringify({edit}, null, 2) + '\n');
  console.log(`${edit.items.length} shots, ${(edit.durationInFrames / edit.fps).toFixed(2)} s → ${props}`);
  console.log(`Render: npx remotion render Episode out/episodes/${ep.id}/${ep.id}.mp4 --props=out/episodes/${ep.id}/edit.json`);
});
