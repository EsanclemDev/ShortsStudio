import {benchmarkDir, root, style, voiceSrc} from './build.mjs';
import {runBenchmark} from '../shared.mjs';

await runBenchmark({name: 'anatomy', benchmarkDir, root, voiceSrc, style, sceneCount: 5});
