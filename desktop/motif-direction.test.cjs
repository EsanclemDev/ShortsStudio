'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const md = require('./motif-direction.cjs');
const rd = require('./retention-direction.cjs');
const rf = require('./retention-finish.cjs');
const ec = require('./engine-capabilities.cjs');

const actor = (props = {}) => ({ id: 'host', type: 'character', props: { visualStyle: 'cartoon3d', position: [0, 0, 0], size: 3.4, billboard: false, ...props } });
const cam = { position: [0, 1.7, 7], lookAt: [0, 1.7, 0] };
const wide = { position: [0, 2.2, 14], lookAt: [0, 2.2, 0] };

test('placeOverlays moves a data layer off the subject and out of the subtitle band, and clamps it to its scene', () => {
  const video = { subtitles: { position: 'top', top: 120 }, scenes: [{ id: 's1', start: 0, end: 4, camera: wide, entities: [actor(), { id: 'm', type: 'energyMeter', props: { value: 40 }, end: 9 }] }] };
  const changes = md.placeOverlays(video);
  const m = video.scenes[0].entities[1];
  assert.equal(m.end, 4);
  assert.ok(changes.some((c) => c.code === 'OVERLAY_FREE_ZONE'));
  const span = md.subjectSpan(video.scenes[0]);
  const band = md.reserved(video);
  const top = m.layout.top / 1920, bottom = (m.layout.top + m.layout.height) / 1920;
  assert.ok(bottom <= span[0] + 1e-6 || top >= span[1] - 1e-6, 'no overlap with the subject');
  assert.ok(top >= band.top - 1e-6 && bottom <= band.bottom + 1e-6, 'outside the reserved text bands');
});

test('placeOverlays only warns when the subject leaves no free band', () => {
  const video = { scenes: [{ id: 's1', start: 0, end: 4, camera: { position: [0, 1.7, 4.5], lookAt: [0, 1.7, 0] }, entities: [actor(), { id: 'm', type: 'meter', props: {} }] }] };
  assert.deepEqual(md.placeOverlays(video).map((c) => c.code), ['OVERLAY_NO_FREE_ZONE']);
  assert.equal(video.scenes[0].entities[1].layout, undefined);
});

test('placeOverlays leaves plain text and non-overlapping layers untouched', () => {
  const video = { scenes: [{ id: 's1', start: 0, end: 4, camera: cam, entities: [actor(), { id: 't', type: 'text', props: { text: 'Hola' } }] }] };
  assert.deepEqual(md.placeOverlays(video), []);
  assert.equal(video.scenes[0].entities[1].layout, undefined);
});

test('motif propagates the topic gait to quiet presenters, keeps authored acting and the closing scene', () => {
  const video = { title: 'Correr sin dolor', scenes: [
    { id: 'a', start: 0, end: 4, entities: [actor({ locomotion: { gait: 'run' } })] },
    { id: 'b', start: 4, end: 8, entities: [actor({ posture: 'stand', action: 'explain' })] },
    { id: 'c', start: 8, end: 12, entities: [actor({ bodyTouch: 'knee' })] },
    { id: 'd', start: 12, end: 15, entities: [actor({ action: 'idle' })] },
  ] };
  const changes = md.motif(video, { blocks: [{ narration: 'Cuando sales a correr', visualIntent: '' }] });
  assert.equal(video.scenes[1].entities[0].props.locomotion.gait, 'run');
  assert.equal(video.scenes[1].entities[0].props.posture, undefined);
  assert.equal(video.scenes[2].entities[0].props.locomotion, undefined);
  assert.equal(video.scenes[3].entities[0].props.locomotion, undefined);
  assert.deepEqual(changes.filter((c) => c.code === 'MOTIF_GAIT').map((c) => c.scene), ['b']);
});

test('motif warns when the recurring presenter disappears or turns 2D, and is silent for non-gait topics', () => {
  const video = { title: 'Correr', scenes: [{ id: 'a', start: 0, end: 4, entities: [] }, { id: 'b', start: 4, end: 8, entities: [{ id: 'h', type: 'character', props: { visualStyle: 'cartoon2d' } }] }] };
  const codes = md.motif(video, {}).map((c) => c.code);
  assert.deepEqual(codes, ['MOTIF_MISSING', 'MOTIF_STYLE']);
  assert.deepEqual(md.motif({ title: 'El sueño', scenes: [{ id: 'a', start: 0, end: 4, entities: [actor()] }] }, {}), []);
});

test('loopPose ends the last stride on the first scene phase', () => {
  const video = { scenes: [
    { id: 'a', start: 0, end: 4, entities: [actor({ locomotion: { gait: 'run', cadence: 175 } })] },
    { id: 'b', start: 4, end: 7.3, entities: [actor({ locomotion: { gait: 'run', cadence: 175 } })] },
  ] };
  const [c] = md.loopPose(video);
  assert.equal(c.code, 'LOOP_POSE');
  const l = video.scenes[1].entities[0].props.locomotion;
  const strides = 3.3 * l.cadence / 120;
  assert.ok(Math.abs(strides - Math.round(strides)) < 0.01);
  assert.ok(Math.abs(l.cadence - 175) / 175 <= 0.08);
  assert.deepEqual(md.loopPose({ scenes: [video.scenes[0], { id: 'c', start: 4, end: 7, entities: [actor({ locomotion: { gait: 'walk' } })] }] }), []);
});

test('retention finish includes loop pose matching', () => {
  const video = { scenes: [
    { id: 'a', start: 0, end: 4, entities: [actor({ locomotion: { gait: 'jog' } })] },
    { id: 'b', start: 4, end: 7.1, entities: [actor({ locomotion: { gait: 'jog' } })] },
  ] };
  assert.ok(rf.finish(video, {}).changes.some((c) => c.code === 'LOOP_POSE'));
});

test('retention direction never overrides a gait cycle with gesture tracks', () => {
  const video = { title: 'x', scenes: [{ id: 'a', start: 0, end: 8, camera: cam, entities: [actor({ locomotion: { gait: 'run' } })] }] };
  rd.direct(video);
  const e = video.scenes[0].entities[0];
  assert.equal(e.tracks, undefined);
  assert.equal(e.props.action, undefined);
});

test('director rules expose motif and data-layer rules, and xray rules only when the catalog has them', () => {
  const ids = (m) => ec.registry(m).capabilities.map((c) => c.id);
  assert.ok(ids({}).includes('recurring-motif') && ids({}).includes('data-layers'));
  assert.ok(!ids({}).includes('mechanism-xray'));
  const manual = { schemas: { entityProps: { character: { properties: { skeleton: {}, impactWave: {} } } } } };
  const rule = ec.registry(manual).capabilities.find((c) => c.id === 'mechanism-xray');
  assert.match(rule.rules, /skeleton:'xray'/);
  assert.match(rule.rules, /impactWave/);
  assert.doesNotMatch(rule.rules, /painHighlight/);
});
