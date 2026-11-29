// Writes one Kling prompt per shot of an episode script, so every clip repeats the same character and location
// descriptions and the characters stay consistent between shots.
// Usage: npm run episode:prompts -- episode.json [output-folder]
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {clipName, episodeSeconds, type Episode, type Shot} from '../../src/engine/episode/EpisodeSchema';
import {loadEpisode, run} from './shared';

const FRAMING: Record<Shot['framing'], string> = {
  wide: 'Wide shot',
  medium: 'Medium shot',
  'close-up': 'Close-up',
  'extreme-close-up': 'Extreme close-up',
  'over-shoulder': 'Over-the-shoulder shot',
  insert: 'Insert shot',
};

// Kling generates clips of a fixed length; the shot is trimmed from it in the edit.
export const klingLength = (seconds: number) => (seconds <= 5 ? 5 : 10);

export const shotPrompt = (ep: Episode, shot: Shot) => {
  const vertical = ep.format.height > ep.format.width;
  const lines = [
    'Create a high-end cinematic 3D animated comedy shot using the exact characters from the reference image.',
    '',
    'LOCATION:',
    ep.location.description,
    '',
    'CHARACTERS:',
    ...shot.characters.map((id) => {
      const c = ep.characters[id];
      return [`${c.name.toUpperCase()}: ${c.design} ${c.voice}`, ...c.rules.map((r) => `- ${r}`)].join('\n');
    }),
    '',
    'SHOT:',
    `${FRAMING[shot.framing]}. Camera: ${shot.camera}. About ${shot.duration} seconds of action.`,
    '',
    'ACTION:',
    shot.action,
  ];
  if (shot.screenInsert) lines.push(`Screen content: ${shot.screenInsert}`);
  if (shot.dialogue) {
    const d = shot.dialogue;
    lines.push('', 'DIALOGUE:', `${ep.characters[d.speaker].name.toUpperCase()} [${d.emotion}]:`, `"${d.line}"`);
  }
  const requirements = [
    'High-end cinematic 3D animation.',
    'Preserve exact character designs from the reference image.',
    ...ep.globalRules,
    shot.dialogue
      ? 'Accurate Spanish lip synchronization. Only the speaking character moves his mouth.'
      : 'Nobody speaks in this shot; all mouths stay closed.',
    [!ep.audio.narrator && 'No narrator', !ep.audio.subtitles && 'no subtitles', !ep.audio.music && 'no background music']
      .filter(Boolean)
      .join(', ') + '.',
    vertical ? 'Vertical 9:16 composition.' : 'Horizontal 16:9 composition.',
  ];
  lines.push('', 'VISUAL REQUIREMENTS:', ...requirements.map((r) => `* ${r}`));
  return lines.join('\n');
};

run(async () => {
  const [file, folder] = process.argv.slice(2);
  if (!file) throw new Error('Usage: kling-prompts.ts episode.json [output-folder]');
  const ep = await loadEpisode(file);
  const dest = resolve(folder ?? `out/episodes/${ep.id}`);
  await mkdir(dest, {recursive: true});
  const prompts = ep.shots.map((shot) => ({
    shotId: shot.id,
    clip: clipName(shot),
    klingSeconds: klingLength(shot.clipStart + shot.duration),
    prompt: shotPrompt(ep, shot),
  }));
  const md = [
    `# ${ep.series} · Episodio ${ep.episode}: ${ep.title}`,
    '',
    `${ep.shots.length} planos, ${episodeSeconds(ep).toFixed(1)} s en total. Genera cada plano en Kling con las mismas imágenes de referencia y guarda el clip con el nombre indicado.`,
    ...prompts.flatMap((p) => ['', `## Plano ${p.shotId} → ${p.clip} (generar ${p.klingSeconds} s)`, '', '```text', p.prompt, '```']),
    '',
  ].join('\n');
  await writeFile(resolve(dest, 'kling-prompts.md'), md);
  await writeFile(resolve(dest, 'kling-prompts.json'), JSON.stringify(prompts, null, 2) + '\n');
  console.log(`${prompts.length} prompts → ${resolve(dest, 'kling-prompts.md')}`);
});
