import {join} from 'node:path';
import {benchmarkDir, root, voiceSrc} from './build.mjs';
import {runBenchmark} from '../shared.mjs';

await runBenchmark({
  name: 'airfryer', benchmarkDir, root, voiceSrc,
  style: 'mechanism3d', sceneCount: 6,
  registry: join(benchmarkDir, 'components'),
});
