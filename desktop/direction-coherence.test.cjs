'use strict';
// Coherencia de dirección: entorno de entrenamiento, contraste de vestuario, cifras de la variable de la afirmación,
// figureCallout sin solape y stamp en el remate social. Deterministas, sin red ni IA.
const test = require('node:test');
const assert = require('node:assert/strict');
const research = require('./research.cjs');
const fd = require('./figure-direction.cjs');
const lvr = require('./local-visual-repair.cjs');

const presenter = (id, appearance) => ({ id, type: 'character', start: 0, end: 4, props: { visualStyle: 'cartoon3d', appearance } });
const words = (text, t0 = 0, step = 0.3) => text.split(' ').map((w, i) => ({ text: w, startMs: Math.round((t0 + i * step) * 1000), endMs: Math.round((t0 + i * step + 0.25) * 1000) }));

test('training topic moves presenter scenes from an empty gradient to the gym; organ scenes keep theirs', () => {
  const video = { title: 'Sentadilla profunda', scenes: [{ id: 'a', environment: 'studio', entities: [presenter('p', {})] }, { id: 'b', environment: 'medical', entities: [{ id: 'h', type: 'anatomy' }] }, { id: 'c', environment: 'dark', entities: [presenter('q', {})] }] };
  const input = { blocks: [{ narration: 'Entrenar la sentadilla con pesas cambia tus rodillas.' }] };
  const changes = lvr.coherentEnvironment(video, input);
  assert.deepEqual(video.scenes.map((s) => s.environment), ['gym', 'medical', 'gym']);
  assert.equal(changes.length, 2);
});

test('a plan that asks for a gym is honoured even with a single training word', () => {
  const video = { scenes: [{ id: 'a', environment: 'studio', entities: [presenter('p', {})] }] };
  lvr.coherentEnvironment(video, { blocks: [{ narration: 'Hoy hablamos de rodillas.', visualIntent: 'El presentador en un gimnasio.' }] });
  assert.equal(video.scenes[0].environment, 'gym');
});

test('non-training topics keep their environment', () => {
  const video = { title: 'Por qué bostezamos', scenes: [{ id: 'a', environment: 'studio', entities: [presenter('p', {})] }] };
  assert.deepEqual(lvr.coherentEnvironment(video, { blocks: [{ narration: 'El bostezo enfría el cerebro.' }] }), []);
  assert.equal(video.scenes[0].environment, 'studio');
});

test('clothing that blends into the environment is recoloured consistently; contrasting clothing is kept', () => {
  const video = { scenes: [1, 2].map((i) => ({ id: 's' + i, environment: 'gym', entities: [presenter('p' + i, { shirtColor: '#DC2626', shortsColor: '#1E293B' })] })) };
  const changes = lvr.outfitContrast(video);
  const shorts = video.scenes.map((s) => s.entities[0].props.appearance.shortsColor);
  assert.equal(changes.length, 2);
  assert.ok(changes.every((c) => c.property === 'shortsColor'));
  assert.equal(shorts[0], shorts[1]);
  assert.notEqual(shorts[0], '#1E293B');
  assert.ok(lvr.contrast(shorts[0], '#222a32') >= 2.2);
  assert.equal(video.scenes[0].entities[0].props.appearance.shirtColor, '#DC2626');
});

test('outcome variable: strength vs range of motion (es/en), no false hit inside words', () => {
  assert.equal(research.outcomeOf('El estiramiento reduce la fuerza máxima'), 'strength');
  assert.equal(research.outcomeOf('increase in range of motion compared with control'), 'flexibility');
  assert.equal(research.outcomeOf('data from the group'), null);
  assert.match(research.outcomeQuery('static stretching maximal strength'), /static stretching.*muscle strength meta-analysis/);
  assert.equal(research.outcomeQuery('por qué bostezamos'), null);
});

test('ROM figures never back a strength claim: discarded, standard format without figures', () => {
  const report = { query: 'static stretching before resistance training strength', status: 'retrieved_not_verified', sources: [{ title: 't', abstract: 'A total of 48 participants were included. The SS group demonstrated a significant increase in range of motion compared with the control group (3.45 cm versus 0.93 cm).' }] };
  const c = research.context(report);
  assert.equal(c.outcome, 'strength');
  assert.deepEqual(c.figures, []);
  assert.equal(c.format, 'standard');
  assert.ok(c.discardedFigures >= 2);
  assert.match(c.figuresInstruction, /same variable as the hook claim/);
});

test('figures of the claim variable are kept; protocol loads are not outcome evidence', () => {
  const report = { query: 'stretching strength', status: 'x', sources: [{ title: 't', abstract: 'Participants performed squats at 70% of 1RM. Maximal strength decreased by 5.4% after stretching compared with 1.1% in the control condition.' }] };
  const c = research.context(report);
  assert.deepEqual(c.figures.map((f) => f.value + f.unit), ['5.4%', '1.1%']);
  assert.equal(c.format, 'mythFigure');
});

test('search asks first for the outcome variable meta-analysis', async () => {
  const seen = [];
  await research.search('static stretching strength', async (url) => { seen.push(String(url.searchParams?.get('query') ?? url.searchParams?.get('term') ?? url.searchParams?.get('search') ?? url)); return { ok: true, json: async () => ({ resultList: { result: [] }, esearchresult: { idlist: [] }, results: [] }) }; });
  assert.match(seen[0], /muscle strength meta-analysis/);
});

test('two figureCallout never overlap: A/B comparison is sequenced, the previous ends when the next enters', () => {
  const video = { scenes: [{ id: 's', start: 0, end: 12, entities: [{ id: 'a', type: 'figureCallout', start: 3.8, end: 12, props: { value: '14', unit: '%' } }, { id: 'b', type: 'figureCallout', start: 7.2, end: 12, props: { value: '9', unit: '%' } }] }] };
  fd.separateCallouts(video);
  const [a, b] = video.scenes[0].entities;
  assert.equal(a.end, 7.2);
  assert.ok(b.start >= a.end);
  // Near-simultaneous entry: the next chip is delayed so the first stays readable.
  const v2 = { scenes: [{ id: 's', start: 0, end: 6, entities: [{ id: 'a', type: 'figureCallout', start: 1, end: 6, props: { value: '1' } }, { id: 'b', type: 'figureCallout', start: 1.2, end: 6, props: { value: '2' } }] }] };
  fd.separateCallouts(v2);
  const [x, y] = v2.scenes[0].entities;
  assert.ok(x.end <= y.start && x.end - x.start >= 0.8);
});

test('stamp goes on the social payoff sentence, never on the CTA', () => {
  const caps = [...words('El estudio midió 14 % frente a 9 %.', 0), ...words('Tu colega que lo hace recto pierde 5 % de músculo.', 4), ...words('¿Tú cómo lo haces? Comenta RECTO.', 9)];
  const video = { fps: 30, scenes: [{ id: 's1', start: 0, end: 8, entities: [] }, { id: 's2', start: 8, end: 12, entities: [{ id: 'st', type: 'stamp', start: 1.5, end: 4, props: { text: 'RECTO', color: '#ffffff' } }] }] };
  const changes = fd.stampPayoff(video, { captions: caps });
  assert.equal(changes[0].code, 'STAMP_ON_PAYOFF');
  const st = video.scenes[0].entities.find((e) => e.type === 'stamp');
  assert.ok(st && Math.abs(st.start - 4) < 0.01);
  assert.ok(!video.scenes[1].entities.some((e) => e.type === 'stamp'));
});

test('without a payoff sentence a stamp on the CTA is removed', () => {
  const caps = [...words('El estiramiento reduce la tensión.', 0), ...words('Comenta FUERZA si estiras antes.', 5)];
  const video = { fps: 30, scenes: [{ id: 's', start: 0, end: 9, entities: [{ id: 'st', type: 'stamp', start: 5.5, end: 9, props: { text: 'FUERZA', color: '#ffffff' } }] }] };
  assert.equal(fd.stampPayoff(video, { captions: caps })[0].code, 'STAMP_OFF_CTA');
  assert.equal(video.scenes[0].entities.length, 0);
});
