import {Audio, Video} from '@remotion/media';
import {z} from 'zod';
import {EditListSchema, type EditItem, type EditList} from '../../engine/episode/EditList';
import {AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';

// Plays an edit list of clips (one per shot) with cuts, crossfades or flashes, plus separate voice takes.
// The edit list is written by tools/episode/build.ts from an episode script; every time here is in frames.

export {EditListSchema};
export const EpisodePropsSchema = z.object({edit: EditListSchema});

const Shot: React.FC<{item: EditItem}> = ({item}) => {
  const frame = useCurrentFrame();
  const t = item.transition;
  const opacity = t.type === 'crossfade' && t.frames > 0 ? interpolate(frame, [0, t.frames], [0, 1], {extrapolateRight: 'clamp'}) : 1;
  const flash = t.type === 'flash' && t.frames > 0 ? interpolate(frame, [0, t.frames], [1, 0], {extrapolateRight: 'clamp'}) : 0;
  return (
    <AbsoluteFill style={{opacity}}>
      <Video
        src={staticFile(item.src)}
        trimBefore={item.trimBefore || undefined}
        muted={item.muted}
        objectFit="cover"
        style={{width: '100%', height: '100%'}}
      />
      {flash > 0 ? <AbsoluteFill style={{backgroundColor: 'white', opacity: flash}} /> : null}
    </AbsoluteFill>
  );
};

export const EpisodeVideo: React.FC<z.infer<typeof EpisodePropsSchema>> = ({edit}) => (
  <AbsoluteFill style={{backgroundColor: 'black'}}>
    {edit.items.map((item) => (
      <Sequence key={item.shotId} from={item.from} durationInFrames={item.durationInFrames} name={`Plano ${item.shotId}`}>
        <Shot item={item} />
      </Sequence>
    ))}
    {edit.audio.map((a) => (
      <Sequence key={`voz-${a.shotId}`} from={a.from} name={`Voz plano ${a.shotId}`}>
        <Audio src={staticFile(a.src)} />
      </Sequence>
    ))}
  </AbsoluteFill>
);

// Placeholder shown in the Studio until an episode is built; renders use --props with a real edit list.
export const EMPTY_EDIT: EditList = {
  id: 'sin-episodio',
  fps: 30,
  width: 1080,
  height: 1920,
  durationInFrames: 90,
  items: [{shotId: 1, src: 'phone.mp4', from: 0, durationInFrames: 90, trimBefore: 0, muted: true, transition: {type: 'cut', frames: 0}}],
  audio: [],
};
