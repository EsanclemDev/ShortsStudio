'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('./evidence-integrity.cjs');
const FD = require('./figure-direction.cjs');

const evidence = {
  query: 'static stretching range of motion',
  sources: [
    { title: 'Static stretching and range of motion in adults', url: 'https://europepmc.org/article/MED/1', abstract: 'Static stretching increased range of motion by 12% compared with control in 40 participants over 6 weeks.' },
    { title: 'Cooking appliance ownership among cohabiting adults', url: 'https://europepmc.org/article/MED/2', abstract: 'We surveyed 384 cohabiting adults; ownership was 23% higher in large households.' },
  ],
};
const video = (entities) => ({ scenes: [{ id: 's1', start: 0, end: 5, entities }] });
const chip = (type, props) => ({ id: type + JSON.stringify(props).length, type, props, start: 0, end: 2 });

test('canales sin investigación o mecanismo no reciben chips con datos', () => {
  assert.equal(I.researchEnabled({ style: 'mechanism3d', researchProviders: ['europepmc'] }), false);
  assert.equal(I.researchEnabled({ style: 'cartoon3d', researchProviders: [] }), false);
  assert.equal(I.researchEnabled({ style: 'cartoon3d', researchProviders: ['europepmc'] }), true);
  const v = video([chip('studyChip', { text: '40 participants · 6 weeks' }), chip('studyChip', { text: 'Reacción de Maillard' })]);
  const out = I.enforce(v, { evidence, enabled: false });
  assert.equal(out[0].reason, 'CHANNEL_WITHOUT_RESEARCH');
  assert.deepEqual(v.scenes[0].entities.map((e) => e.props.text), ['Reacción de Maillard']);
});

test('cifra literal en fuente pertinente se conserva; inventada o de fuente ajena se rechaza', () => {
  const ok = chip('figureCallout', { value: '+12%', unit: 'movilidad' });
  const invented = chip('figureCallout', { value: '-31%', unit: 'tiempo' });
  const foreign = chip('figureCallout', { value: '-23%', unit: 'eficiencia' });
  const v = video([ok, invented, foreign]);
  const out = I.enforce(v, { evidence, enabled: true });
  assert.deepEqual(v.scenes[0].entities, [ok]);
  assert.deepEqual(out.map((c) => c.reason), ['FIGURE_NOT_IN_EVIDENCE', 'SOURCE_NOT_PERTINENT']);
});

test('estudio: todos sus números deben estar en la misma fuente pertinente', () => {
  assert.equal(I.unsupported(chip('studyChip', { text: '40 participants · 6 weeks' }), { evidence, enabled: true }), null);
  assert.equal(I.unsupported(chip('studyChip', { text: '384 cohabiting adults' }), { evidence, enabled: true }), 'SOURCE_NOT_PERTINENT');
  assert.equal(I.unsupported(chip('studyChip', { text: '384 adults · 12 weeks' }), { evidence, enabled: true }), 'STUDY_NOT_IN_EVIDENCE', 'números mezclados de fuentes distintas');
  assert.equal(I.unsupported(chip('studyChip', { text: '9 culturistas' }), { evidence: { sources: [] }, enabled: true }), 'NO_PROJECT_EVIDENCE');
});

test('figure-direction aplica la integridad con evidencia explícita', () => {
  const raw = { video: { fps: 30, scenes: [{ id: 's1', start: 0, end: 6, entities: [] }] } };
  const captions = ['Un', 'estudio', 'con', '384', 'adultos', 'midió', 'esto'].map((text, i) => ({ text, startMs: 1000 + i * 300, endMs: 1250 + i * 300 }));
  const changes = FD.direct(raw, { captions, study: { n: 384, population: 'cohabiting adults' } }, { evidence, researchEnabled: false });
  assert.ok(changes.some((c) => c.code === 'EVIDENCE_CHIP_REMOVED' && c.reason === 'CHANNEL_WITHOUT_RESEARCH'));
  assert.equal(raw.video.scenes[0].entities.filter((e) => e.type === 'studyChip').length, 0);
});

test('projectId sólo se extrae de carpetas de producción', () => {
  assert.equal(I.projectId('out/desktop-4ef3d9bb-f458-489d-9b20-d05efae059fe-ec44710a'), '4ef3d9bb-f458-489d-9b20-d05efae059fe');
  assert.equal(I.projectId('out/mech-dryrun4'), null);
});
