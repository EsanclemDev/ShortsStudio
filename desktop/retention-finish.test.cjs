'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const rf = require('./retention-finish.cjs');
const tp = require('./topic-potential.cjs');
const cd = require('./camera-director.cjs');

const video = () => ({ fps: 30, duration: 12, title: 'x', subtitles: { src: 'c.json', position: 'top' }, audio: { voice: { src: 'v.mp3' }, music: { src: 'm.wav', volume: 0.3 } }, scenes: [
  { id: 'a', start: 0, end: 4, environment: { type: 'studio' }, camera: { position: [0, 2, 8], lookAt: [0, 1.5, 0] }, entities: [{ id: 'm', type: 'meter', start: 1 }] },
  { id: 'b', start: 4, end: 8, environment: { type: 'studio' }, camera: { position: [3, 2, 6], lookAt: [0, 1, 0] }, entities: [] },
  { id: 'c', start: 8, end: 12, environment: { type: 'studio' }, camera: { position: [-2, 3, 7], lookAt: [0, 1, 0] }, entities: [] }] });
const input = { blocks: [{ role: 'hook', narration: '¿Por qué una sola taza de café te quita el sueño? Te lo explico.' }], captions: [] };

test('hook text: 3–6 words from the hook block, 1.5–2.5 s, not overwritten', () => {
  const v = video(); rf.finish(v, input);
  assert.match(v.hookText.text, /^¿.+\?$/);
  const n = v.hookText.text.replace(/[¿?]/g, '').split(' ').length;
  assert.ok(n >= 3 && n <= 6, v.hookText.text);
  assert.ok(v.hookText.start === 0 && v.hookText.end >= 1.5 && v.hookText.end <= 2.5);
  const w = { ...v, hookText: { text: 'propio', start: 0, end: 2 } }; rf.hookText(w, input);
  assert.equal(w.hookText.text, 'propio');
});

test('sfx on cuts, data and payoff; music under voice; deterministic and authored effects kept', () => {
  const v = video(); rf.planSfx(v);
  const srcs = v.audio.effects.map((e) => e.src);
  assert.ok(srcs.includes('audio/sfx/whoosh.wav') && srcs.includes('audio/sfx/pop.wav') && srcs.includes('audio/sfx/impact.wav'));
  assert.ok(v.audio.music.volume <= rf.MUSIC_MAX && v.audio.effects.every((e) => e.volume < 1));
  const v2 = video(); rf.planSfx(v2); assert.deepEqual(v2.audio.effects, v.audio.effects);
  const v3 = video(); v3.audio.effects = [{ src: 'own.wav' }]; rf.planSfx(v3); assert.equal(v3.audio.effects.length, 1);
});

test('loop ending: last shot ends on the first composition only with the same environment', () => {
  const v = video(); rf.loopEnding(v);
  const pos = v.scenes[2].camera.tracks.find((t) => t.property === 'position');
  assert.deepEqual(pos.keyframes.at(-1).value, [0, 2, 8]);
  assert.equal(pos.keyframes.at(-1).time, 4);
  const w = video(); w.scenes[2].environment = { type: 'lab' };
  assert.deepEqual(rf.loopEnding(w), []);
});

test('cover: deterministic frame on the hook text; pickCover prefers legible frames', () => {
  const v = video(); const { cover } = rf.finish(v, input);
  assert.equal(cover.reason, 'hookText'); assert.ok(cover.thumbOffsetMs > 0 && cover.thumbOffsetMs < v.hookText.end * 1000);
  assert.equal(rf.pickCover([{ time: 1, luma: 0.02, contrast: 0.1 }, { time: 2, luma: 0.45, contrast: 0.6, edges: 0.3 }]).time, 2);
});

test('subtitle band reserved only for top captions', () => {
  assert.ok(Math.abs(cd.subtitleBand({ height: 1920, subtitles: { position: 'top' } }) - 520 / 1920) < 1e-9);
  assert.equal(cd.subtitleBand({ subtitles: { position: 'bottom' } }), 0);
});

test('topic potential: lived 2nd person + everyday body ranks first; repeated penalised; stats need n ≥ 3', () => {
  const r = tp.rank([{ title: 'La mitocondria y el ciclo de Krebs', priority: 3 }, { title: '¿Por qué te duelen las agujetas al día siguiente?', priority: 3 }], { published: [] });
  assert.match(r[0].title, /agujetas/);
  assert.ok(tp.score('¿Por qué te duelen las agujetas?', { published: ['Por qué te duelen las agujetas'] }).score < tp.score('¿Por qué te duelen las agujetas?').score);
  const low = tp.score('¿Por qué tienes hipo?', { stats: { secondPerson: { n: 2, withMean: 5000, withoutMean: 100 } } }).score;
  assert.equal(low, tp.score('¿Por qué tienes hipo?').score);
});

test('locomotion: feet and floor framed, forward travel followed, top caption band reserved', () => {
  const actor = (loco) => ({ id: 'p', type: 'character', start: 0, end: 4, props: { visualStyle: 'cartoon3d', position: [0, 0, 0], size: 1, locomotion: loco } });
  const raw = { video: { height: 1920, subtitles: { position: 'top' }, scenes: [
    { id: 'w', start: 0, end: 4, camera: { position: [0, 2.6, 2.2], lookAt: [0, 2.4, 0] }, entities: [actor({ gait: 'walk', travel: 'inPlace', end: 4 })] },
    { id: 'f', start: 4, end: 8, camera: { position: [0, 2, 9], lookAt: [0, 1.2, 0] }, entities: [actor({ gait: 'run', travel: 'forward', end: 4 })] }] } };
  cd.frameActors(raw, {});
  const w = raw.video.scenes[0].camera, cam = w.tracks?.find((t) => t.property === 'position')?.keyframes?.at(-1)?.value ?? w.position;
  const look = w.tracks?.find((t) => t.property === 'lookAt')?.keyframes?.at(-1)?.value ?? w.lookAt;
  for (const q of cd.groundPoints(raw.video.scenes[0].entities[0])) {
    const back = [cam[0] - look[0], cam[1] - look[1], cam[2] - look[2]], n = Math.hypot(...back), b = back.map((x) => x / n);
    const v = [q[0] - cam[0], q[1] - cam[1], q[2] - cam[2]], z = -(v[0] * b[0] + v[1] * b[1] + v[2] * b[2]);
    assert.ok(z > 0.05, 'ground in front of camera');
  }
  const f = raw.video.scenes[1].camera.tracks.find((t) => t.property === 'position');
  assert.ok(f.keyframes.at(-1).value[2] - f.keyframes[0].value[2] > 8, 'camera follows ≈2.4 u/s');
});
