import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {copyFile, mkdir, writeFile} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const root = fileURLToPath(new URL('../../../', import.meta.url));
export const benchmarkDir = dirname(fileURLToPath(import.meta.url));
export const voiceSrc = 'audio/bench/anatomy/fixture-audio.wav';
export const style = 'cartoon3d';

const fps = 30;
const duration = 30;

function topText(text) {
  return {
    id: 'texto-superior',
    type: 'text',
    layout: {top: 124, left: 76, right: 108},
    props: {text, color: '#FFFFFF', fontSize: 60},
  };
}

function scene(id, start, end, {props, tracks, text, cameraX = 0, muscularity = 0}) {
  return {
    id, start, end,
    environment: 'gym',
    presentation: 'clean',
    accent: '#78BFD6',
    camera: {mode: 'static', position: [cameraX, 2.25, 6.5], lookAt: [0, 1.85, 0]},
    transition: {type: 'cut'},
    entities: [{
      id: 'presentador',
      type: 'character',
      props: {
        visualStyle: style,
        position: [0, 0, 0],
        size: 3.1,
        posture: 'stand',
        ...props,
        appearance: {
          age: 'adult',
          facialHair: 'beard',
          shirtColor: '#247F88',
          shortsColor: '#252D44',
          muscularity,
        },
      },
      ...(tracks ? {tracks} : {}),
    }, ...(text ? [topText(text)] : [])],
  };
}

function createVideo() {
  return {
    schemaVersion: 1,
    id: 'bench-anatomy',
    title: 'Anatomía en movimiento',
    width: 1080, height: 1920, fps, duration,
    audio: {voice: {src: voiceSrc, durationInFrames: duration * fps}},
    scenes: [
      scene('hook', 0, 5, {text: '¿Qué se mueve al hacer una sentadilla?'}),
      scene('sentadilla', 5, 13, {
        cameraX: 2.5,
        props: {
          workout: {exercise: 'squat', reps: 2, period: 4},
          muscles: ['quadriceps', 'glutes'].map(group => ({
            group, side: 'both', reveal: 'xray', pulse: true,
          })),
        },
      }),
      scene('estiramiento', 13, 19, {
        cameraX: 3,
        props: {
          posture: 'hamstringStretch', postureFrom: 'stand', postureDuration: 1.5,
          skeleton: 'xray',
        },
      }),
      scene('muscularidad', 19, 26, {
        tracks: [{
          property: 'appearance.muscularity',
          keyframes: [{time: 0, value: 0}, {time: 6, value: 0.9}],
        }],
      }),
      scene('cierre', 26, duration, {
        text: 'Músculos y huesos trabajan juntos',
        muscularity: 0.9,
      }),
    ],
  };
}

export async function build(outputDir = benchmarkDir) {
  const video = createVideo();
  const props = {video};
  // Same autoencuadre the production pipeline applies (video-generator.cjs), so the benchmark measures the engine.
  createRequire(import.meta.url)('../../../desktop/camera-director.cjs').frameActors(props, {aspect: video.width / video.height});
  await mkdir(outputDir, {recursive: true});
  for (const [name, value] of Object.entries({video, props})) {
    await writeFile(join(outputDir, name + '.json'), JSON.stringify(value, null, 2) + '\n');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await build();
  const audioFile = join(benchmarkDir, 'fixture-audio.wav');
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', `sine=frequency=220:sample_rate=48000:duration=${duration}`,
    '-af', `volume=0.15,afade=d=0.25,afade=t=out:st=${duration - 0.25}:d=0.25`,
    '-c:a', 'pcm_s16le', audioFile,
  ], {windowsHide: true, stdio: 'inherit'});

  const publicAudio = join(root, 'public', voiceSrc);
  await mkdir(dirname(publicAudio), {recursive: true});
  await copyFile(audioFile, publicAudio);
  console.log('Benchmark compilado en ' + benchmarkDir);
}
