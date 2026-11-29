import assert from 'node:assert/strict';
import {execFile, execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {appendFile, mkdir, mkdtemp, readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {dirname, join, relative} from 'node:path';
import {promisify} from 'node:util';

const require = createRequire(import.meta.url);
const execute = promisify(execFile);
const {verifyProps} = require('../../review-fix/check.cjs');
const {audit} = require('../../desktop/render-audit.cjs');
const {measureVideo} = require('../../desktop/scene-metrics.cjs');

const sha = text => createHash('sha256').update(text).digest('hex');
/** Versión del motor: commit + huella del diff de trabajo (stat), para comparar ejecuciones sin commits intermedios. */
export function engineVersion(root) {
  const git = args => { try { return execFileSync('git', args, {cwd: root, encoding: 'utf8', windowsHide: true}); } catch { return ''; } };
  const head = git(['rev-parse', '--short', 'HEAD']).trim() || null;
  const stat = git(['diff', '--stat', 'HEAD']);
  return {head, diffStatHash: stat ? sha(stat).slice(0, 12) : null, date: new Date().toISOString()};
}

/** Resumen compacto para el historial (una línea por ejecución). */
export function historyEntry({name, dir, root, propsText, metrics}) {
  const staging = metrics.staging;
  return {
    benchmark: name, run: relative(root, dir).split('\\').join('/'),
    renderHash: sha(propsText).slice(0, 16), engine: engineVersion(root),
    blackFrames: metrics.totalBlackFrames, sampledFrames: metrics.sampledFrames,
    pixelWarnings: metrics.scenes.reduce((n, scene) => n + scene.warnings.length, 0),
    motion: Object.fromEntries(metrics.scenes.map(scene => [scene.scene, scene.motion])),
    occupancy: Object.fromEntries(staging.scenes.map(scene => [scene.scene, scene.evaluated ? scene.occupancy.median : 'no evaluado'])),
    coverage: staging.coverage.fraction,
    stagingWarnings: staging.warnings.map(warning => warning.scene + ':' + warning.code),
  };
}

export async function runBenchmark({name, benchmarkDir, root, voiceSrc, style, sceneCount, registry}) {
  const render = process.argv.includes('--render');
  if (process.argv.slice(2).some(arg => arg !== '--render')) {
    throw new Error(`Uso: node tools/benchmarks/${name}/run.mjs [--render]`);
  }

  const options = {
    cwd: root, windowsHide: true,
    env: {...process.env, npm_config_offline: 'true', DO_NOT_TRACK: '1'},
  };
  const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
  const writeJson = (path, data) => writeFile(path, JSON.stringify(data, null, 2) + '\n');
  const run = (command, args) => execFileSync(command, args, {...options, stdio: 'inherit'});

  // visual-check usa el navegador por defecto de la versión instalada de Remotion.
  // Comprueba esa misma caché antes de que Remotion pueda iniciar una descarga.
  const rendererDir = dirname(require.resolve('@remotion/renderer'));
  const {getLocalBrowserExecutable} = require(join(rendererDir, 'get-local-browser-executable.js'));
  try {
    getLocalBrowserExecutable({preferredBrowserExecutable: null, chromeMode: 'headless-shell', logLevel: 'error', indent: false});
  } catch (cause) {
    throw new Error('Se requiere Chromium de Remotion en la caché local para ejecutar el benchmark sin red.', {cause});
  }

  const props = join(benchmarkDir, 'props.json');
  if (!existsSync(props) || !existsSync(join(root, 'public', voiceSrc))) {
    throw new Error(`Primero ejecuta node tools/benchmarks/${name}/build.mjs.`);
  }
  await verifyProps(root, benchmarkDir, execute, registry);

  const out = join(root, 'out', 'bench');
  await mkdir(out, {recursive: true});
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = await mkdtemp(join(out, `${name}-${stamp}-`));
  const vc = join(dir, 'vc');
  const pixelMetrics = join(vc, 'pixel-metrics.json');
  run(process.execPath, ['tools/ai/visual-check.mjs', props, vc]);
  run(process.execPath, ['.claude/skills/visual-quality/scripts/pixel-metrics.mjs', vc, '--json', pixelMetrics]);

  const pixels = await readJson(pixelMetrics);
  const {pixelEvidence} = await readJson(join(vc, 'visual-report.json'));
  assert.ok(pixelEvidence?.available, pixelEvidence?.error ?? 'Evidencia de píxeles no disponible');
  assert.equal(pixels.frames.length, sceneCount * 5, 'Se requieren cinco capturas por escena');
  const metrics = {
    style,
    sampledFrames: pixels.frames.length,
    totalBlackFrames: pixelEvidence.issues.filter(issue => issue.code === 'PIXEL_BLACK').length,
    scenes: pixels.scenes.map(({scene, frames, darkStart, motion, warnings}) => ({
      scene, frames,
      meanLuminance: Number((pixels.frames.filter(frame => frame.scene === scene)
        .reduce((sum, frame) => sum + frame.mean, 0) / frames).toFixed(2)),
      darkStart, motion, warnings,
      pixelIssues: pixelEvidence.issues.filter(issue => issue.scene === scene),
    })),
  };
  // Métricas deterministas de staging (sin IA): ocupación, recorte, solape con textos/subtítulos y cobertura.
  const propsText = await readFile(props, 'utf8');
  const shotsFile = join(benchmarkDir, 'shots.json');
  const shots = existsSync(shotsFile) ? await readJson(shotsFile) : null;
  metrics.staging = measureVideo(JSON.parse(propsText), {shots});
  const metricsPath = join(dir, 'metrics.json');
  await writeJson(metricsPath, metrics);
  const history = join(out, 'history.jsonl');
  await appendFile(history, JSON.stringify(historyEntry({name, dir, root, propsText, metrics})) + '\n');
  console.log(`Métricas: ${metricsPath} · ${metrics.totalBlackFrames}/${metrics.sampledFrames} capturas negras · historial ${history}`);

  if (render) {
    const videoFile = join(dir, `${name}.mp4`);
    const args = [
      '--offline', '--no-install', 'remotion', 'render', 'src/index.ts', 'ConfigurableVideo',
      relative(root, videoFile), '--props=' + relative(root, props),
      '--concurrency=2', '--is-production=false',
    ];
    if (process.platform === 'win32') {
      // Los argumentos son rutas relativas fijas y un sufijo generado por mkdtemp.
      run('cmd.exe', ['/d', '/c', 'npx.cmd', ...args]);
    } else {
      run('npx', args);
    }
    const probe = JSON.parse(execFileSync('ffprobe', [
      '-v', 'error', '-show_format', '-show_streams', '-of', 'json', videoFile,
    ], {...options, encoding: 'utf8'}));
    const stream = probe.streams.find(item => item.codec_type === 'video');
    const [numerator, denominator] = (stream?.avg_frame_rate ?? '0/1').split('/').map(Number);
    const evidence = await audit(videoFile);
    const duration = Number(probe.format.duration);
    const {width, height} = stream ?? {};
    const fps = numerator / denominator;
    const hasAudio = probe.streams.some(item => item.codec_type === 'audio');
    const blackIntervals = evidence.issues.filter(issue => issue.code.startsWith('BLACK_'));
    const initialBlack = blackIntervals.some(issue => issue.code === 'BLACK_INITIAL_FRAMES');
    metrics.render = {duration, width, height, fps, hasAudio, initialBlack, blackIntervals};
    await writeJson(metricsPath, metrics);
    assert.ok(Math.abs(duration - 30) <= 1 / 30, 'Duración del MP4 fuera de tolerancia');
    assert.deepEqual([width, height, fps], [1080, 1920, 30]);
    assert.ok(hasAudio, 'Falta la pista de audio');
    assert.equal(initialBlack, false, 'El MP4 empieza en negro');
  }
}
