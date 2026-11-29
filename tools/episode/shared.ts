import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {validateEpisode} from '../../src/engine/episode/EpisodeSchema';

export const loadEpisode = async (file: string) => {
  const raw = JSON.parse(await readFile(file, 'utf8'));
  try {
    return validateEpisode(raw);
  } catch (e) {
    const issues = (e as {issues?: {path: PropertyKey[]; message: string}[]}).issues;
    if (!issues) throw e;
    throw new Error(`Invalid episode ${file}:\n` + issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n'));
  }
};

// Media duration in seconds with ffprobe, or undefined when ffprobe is not installed.
export const probeSeconds = async (file: string): Promise<number | undefined> => {
  try {
    const {stdout} = await promisify(execFile)('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
    const s = Number.parseFloat(stdout.trim());
    return Number.isFinite(s) ? s : undefined;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw new Error(`ffprobe could not read ${file}`);
  }
};

export const run = (main: () => Promise<void>) =>
  void main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  });
