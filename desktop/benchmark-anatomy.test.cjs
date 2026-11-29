'use strict';

const assert = require('node:assert/strict');
const {mkdtemp, readFile, rm} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const test = require('node:test');
const {require: requireTs} = require('tsx/cjs/api');

test('compila y valida las cinco escenas de anatomía sin render', async t => {
  const {build} = await import('../tools/benchmarks/anatomy/build.mjs');
  const {validateVideo} = requireTs('../src/engine/director/VideoValidator.ts', __filename);
  const {resolveProps} = requireTs('../src/engine/director/timeline/PropertyResolver.ts', __filename);
  const dir = await mkdtemp(join(tmpdir(), 'shortsstudio-bench-anatomy-'));
  t.after(() => rm(dir, {recursive: true, force: true}));

  await build(dir);
  const readJson = async name => JSON.parse(await readFile(join(dir, name), 'utf8'));
  const video = validateVideo(await readJson('video.json'));
  assert.deepEqual(await readJson('props.json'), {video});
  assert.deepEqual([video.width, video.height, video.fps, video.duration], [1080, 1920, 30, 30]);
  assert.equal(video.audio.voice.durationInFrames, 900);
  assert.equal(video.scenes.length, 5);

  const hosts = video.scenes.map(scene => {
    assert.equal(scene.environment, 'gym');
    const host = scene.entities[0];
    assert.equal(host.type, 'character');
    assert.equal(host.id, 'presentador');
    assert.equal(host.props.visualStyle, 'cartoon3d');
    assert.equal(host.props.appearance.age, 'adult');
    assert.equal(host.props.appearance.facialHair, 'beard');
    return host;
  });
  for (const index of [0, 4]) {
    assert.equal(hosts[index].props.posture, 'stand');
    const [, text] = video.scenes[index].entities;
    assert.equal(text.type, 'text');
    assert.ok(text.layout.top >= 0 && text.props.text);
  }
  assert.equal(hosts[1].props.workout.exercise, 'squat');
  assert.deepEqual(hosts[1].props.muscles.map(({group, reveal, pulse}) => [group, reveal, pulse]), [
    ['quadriceps', 'xray', true],
    ['glutes', 'xray', true],
  ]);
  assert.equal(hosts[2].props.posture, 'hamstringStretch');
  assert.equal(hosts[2].props.skeleton, 'xray');
  assert.deepEqual([0, 3, 6].map(time => resolveProps(hosts[3], time).appearance.muscularity), [0, 0.45, 0.9]);
  assert.equal(hosts[4].props.appearance.muscularity, 0.9);
});
