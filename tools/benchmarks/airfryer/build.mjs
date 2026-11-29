import {execFileSync} from 'node:child_process';
import {copyFile, mkdir, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const root = fileURLToPath(new URL('../../../', import.meta.url));
export const benchmarkDir = dirname(fileURLToPath(import.meta.url));
export const voiceSrc = 'audio/out/bench/airfryer/fixture-audio.wav';

const require = createRequire(import.meta.url);
const {assemble} = require('../../../desktop/mechanism-assembly.cjs');
const {stage, fitStaged, cameraOutside} = require('../../../desktop/mechanism-staging.cjs');

const deviceY = 1.1;
const title = 'Cómo funciona una freidora de aire';

function text(label, fontSize = 60) {
  return {
    id: 'texto-superior',
    type: 'text',
    layout: {top: 124, left: 76, right: 108},
    props: {text: label, color: '#FFFFFF', fontSize},
  };
}

function createVideo(component, mechanism) {
  const airflow = {
    id: 'circulacion',
    type: 'airflow',
    props: {
      mode: 'cyclone', position: [0, deviceY + .08, 0],
      radius: .96, height: 1.3, count: 20, speed: .72, size: .075,
      color: '#67DFFF', colorEnd: '#FFAD55',
    },
  };
  const steam = {
    id: 'evaporacion-superficial',
    type: 'particles',
    props: {
      type: 'water', motion: 'rise', position: [0, deviceY + .18, .05],
      spread: [.65, .76, .45], count: 22, seed: 42, speed: .55, size: .045,
      color: '#BEEFFF',
    },
  };
  const finishedFood = mechanism.colorShift.map(({partId, to}, index) => {
    const part = component.parts.find(({id}) => id === partId);
    return {
      id: partId,
      type: 'primitive',
      props: {
        shape: 'box', dimensions: part.geometry.size, rotation: part.rotation,
        // Ración servida delante del aparato: montón compacto (staging garantiza que no atraviese la carcasa).
        position: [((index % 4) - 1.5) * .16, .12 + Math.floor(index / 4) * .1, 1.71 + .06 * (index % 3)],
        color: to,
      },
    };
  });

  const beats = [
    ['exterior', 5, '', {}, [
      text('¿Cómo deja una freidora de aire las patatas crujientes sin sumergirlas en aceite?', 51),
    ]],
    ['corte', 10, 'Corte de la carcasa', {cutaway: mechanism.cutaway}, []],
    ['resistencia', 15, 'Detalle de la resistencia', {
      cutaway: mechanism.cutaway,
      heat: mechanism.heat.map(part => ({...part, rampUp: 2.7, intensity: 3.2})),
    }, [text('La resistencia calienta el aire')]],
    ['circulacion', 21, 'El ventilador mueve el aire alrededor de la cesta', {
      cutaway: mechanism.cutaway,
      heat: mechanism.heat.map(part => ({...part, rampUp: 0, intensity: 3.2})),
      spin: mechanism.spin.map(part => ({...part, rps: 1.7})),
    }, [airflow, text('El aire caliente circula')]],
    ['evaporacion-dorado', 27, 'Detalle de la superficie del alimento', {
      cutaway: mechanism.cutaway,
      colorShift: mechanism.colorShift.map(part => ({...part, start: .4, end: 5.5})),
    }, [steam, text('La superficie se seca y se dora')]],
    ['resultado', 30, '', {}, [...finishedFood, text('Doradas y crujientes')]],
  ];
  const scenes = beats.map(([id, end, , effects, extra], index) => ({
    id, start: index === 0 ? 0 : beats[index - 1][1], end,
    environment: 'medical', presentation: 'clean', accent: '#78BFD6',
    entities: [{
      id: 'freidora', type: 'generated',
      props: {
        componentId: component.id, version: component.version,
        position: [0, deviceY, 0], rotation: [0, -.16, 0],
        mechanism: structuredClone(effects),
      },
    }, ...extra],
  }));
  const video = {
    schemaVersion: 1, id: component.id, title,
    width: 1080, height: 1920, fps: 30, duration: 30,
    audio: {voice: {src: voiceSrc, durationInFrames: 900}},
    scenes,
  };
  const catalog = [component];
  const staging = stage(video, {catalog, texts: beats.map(beat => beat[2])});
  const opening = scenes[1].entities[0].props.mechanism.cutaway;
  // Staging abre de inmediato los interiores. El segundo plano usa el mismo corte con barrido.
  Object.assign(opening, {open: false, start: .15, end: 4.6});
  scenes.at(-1).transition = {type: 'cut'};

  for (const [index, scene] of scenes.entries()) {
    const {camera} = scene;
    const target = camera.lookAt;
    const distance = staging[index].focus ? 1 : .78;
    // Acerca los planos generales y eleva el eje óptico para reservar la banda superior.
    const lift = .73;
    const reframe = point => point.map((value, axis) =>
      Number((target[axis] + (value - target[axis]) * distance + (axis === 1 ? lift : 0)).toFixed(4)));
    camera.position = reframe(camera.position);
    for (const track of camera.tracks) for (const keyframe of track.keyframes) keyframe.value = reframe(keyframe.value);
    camera.lookAt = reframe(target);
  }
  // Reajusta la ocupación medida tras el retoque de cámara (mismo reparador general que en producción).
  fitStaged(video, staging, catalog);
  for (const scene of scenes) {
    if (!cameraOutside(scene, scene.entities[0], video, catalog)) {
      throw new Error('La cámara entra en el componente en ' + scene.id);
    }
  }
  // Tipo de plano decidido por staging (para las métricas de ocupación del benchmark).
  video.shots = Object.fromEntries(staging.map(item => [item.scene, item.focus ? 'detail' : 'general']));
  return video;
}

export async function build(outputDir = benchmarkDir) {
  const {require: requireTs} = await import('tsx/cjs/api');
  const {ComponentRegistry} = requireTs('../../../src/engine/components/ComponentRegistry.ts', import.meta.url);
  const {hydrateComponents} = requireTs('../../../src/engine/components/DirectorComponentIntegration.ts', import.meta.url);
  const {validateComponent} = requireTs('../../../src/engine/components/ComponentSchema.ts', import.meta.url);
  const {validateMechanism} = requireTs('../../../src/engine/components/MechanismRig.ts', import.meta.url);
  const registry = new ComponentRegistry(join(outputDir, 'components'));
  const {component, mechanism} = assemble({
    name: 'Freidora de aire',
    parts: [
      {role: 'shell', name: 'Carcasa'},
      {role: 'rotor', name: 'Ventilador'},
      {role: 'heater', name: 'Resistencia'},
      {role: 'holder', name: 'Cesta'},
      {role: 'food', name: 'Patatas'},
      {role: 'control', name: 'Panel'},
    ],
  }, {id: 'bench-airfryer'});
  // El registro es inmutable por versión: si el ensamblado cambió, se registra como versión nueva (las anteriores se conservan).
  const versionsDir = join(outputDir, 'components', component.id);
  const {readdir, readFile} = await import('node:fs/promises');
  const versions = (await readdir(versionsDir).catch(() => [])).map(Number).filter(Number.isInteger).sort((x, y) => x - y);
  for (const v of versions) {
    const old = JSON.parse(await readFile(join(versionsDir, String(v), 'component.json'), 'utf8'));
    const same = JSON.stringify({...validateComponent(old), version: 0}) === JSON.stringify({...validateComponent({...component, version: v}), version: 0});
    if (same) { component.version = v; break; }
    component.version = v + 1;
  }
  const registered = await registry.registerComponent(component);
  const video = createVideo(registered, mechanism);
  for (const scene of video.scenes) validateMechanism(scene.entities[0].props.mechanism, registered);
  const {shots} = video;
  delete video.shots;
  await writeFile(join(outputDir, 'shots.json'), JSON.stringify(shots, null, 2) + '\n');
  const props = {video: await hydrateComponents(video, registry)};

  const audioFile = join(outputDir, 'fixture-audio.wav');
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', 'sine=frequency=220:sample_rate=48000:duration=30',
    '-af', 'volume=0.15,afade=d=0.25,afade=t=out:st=29.75:d=0.25',
    '-c:a', 'pcm_s16le', audioFile,
  ], {windowsHide: true, stdio: 'inherit'});

  for (const [name, value] of Object.entries({video, props})) {
    await writeFile(join(outputDir, name + '.json'), JSON.stringify(value, null, 2) + '\n');
  }
  return {audioFile};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {audioFile} = await build();
  const publicAudio = join(root, 'public', voiceSrc);
  await mkdir(dirname(publicAudio), {recursive: true});
  await copyFile(audioFile, publicAudio);
  console.log('Benchmark compilado en ' + benchmarkDir);
}
