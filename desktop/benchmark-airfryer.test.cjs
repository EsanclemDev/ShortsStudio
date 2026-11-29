'use strict';

const assert = require('node:assert/strict');
const {execFile} = require('node:child_process');
const {mkdtemp, readFile, rm} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const test = require('node:test');
const {promisify} = require('node:util');
const {verifyProps} = require('../review-fix/check.cjs');

test('compila la freidora y verifica los props del registro local sin renderizar', async t => {
  const {build, root} = await import('../tools/benchmarks/airfryer/build.mjs');
  const dir = await mkdtemp(join(tmpdir(), 'shortsstudio-bench-airfryer-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  await build(dir);
  await verifyProps(root, dir, promisify(execFile), join(dir, 'components'));

  const {video} = JSON.parse(await readFile(join(dir, 'props.json'), 'utf8'));
  assert.deepEqual([video.width, video.height, video.fps, video.duration], [1080, 1920, 30, 30]);
  assert.deepEqual(video.scenes.map(scene => [scene.id, scene.end]), [
    ['exterior', 5], ['corte', 10], ['resistencia', 15], ['circulacion', 21],
    ['evaporacion-dorado', 27], ['resultado', 30],
  ]);
  for (const scene of video.scenes) {
    assert.equal(scene.entities[0].props.component.id, 'bench-airfryer');
  }
  const opening = video.scenes[1].entities[0].props.mechanism.cutaway;
  assert.equal(opening.open, false);
  assert.ok(opening.end > opening.start);
  assert.equal(video.audio.voice.durationInFrames, 900);
});
