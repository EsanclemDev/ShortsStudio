const test = require('node:test'), assert = require('node:assert/strict');
const { seoCheck } = require('../tools/studio/seo.cjs');
const mk = (title, description = 'Texto.\n\n#a #b') => ({ youtube: { title, description } });

test('título pregunta en 2ª persona: ok', () => {
  const r = seoCheck(mk('¿Por qué te da flato al correr?'));
  assert.equal(r.ok, true); assert.deepEqual(r.rewritten, []);
});
test('hashtags del título pasan a la descripción y falla por no ser pregunta', () => {
  const r = seoCheck(mk('La verdad científica sobre la grasa #perdergrasa #shorts', 'Texto.'));
  assert.equal(r.pub.youtube.title, 'La verdad científica sobre la grasa');
  assert.match(r.pub.youtube.description, /#perdergrasa #shorts$/);
  assert.equal(r.ok, false); assert.equal(r.rewritten.length, 1);
});
test('más de 3 hashtags en la descripción: recorta a 3', () => {
  const r = seoCheck(mk('¿Sabes por qué corres?', 'Texto.\n\n#a #b #c #d #e'));
  assert.deepEqual(r.pub.youtube.description.match(/#\w+/g), ['#a', '#b', '#c']); assert.equal(r.ok, true);
});
test('pregunta sin 2ª persona falla', () => {
  assert.equal(seoCheck(mk('¿Qué es el flato?')).ok, false);
  assert.equal(seoCheck(mk('¿Por qué las personas sudan más?')).ok, false);
});

test('suggestTitle: primera pregunta del guion en 2ª persona, que pasa seoCheck', () => {
  const { suggestTitle } = require('../tools/studio/seo.cjs');
  const t = suggestTitle('¿Te queda el pantalón suelto y la báscula no baja? Pasa por el agua. ¿Qué es el glucógeno?');
  assert.equal(t, '¿Te queda el pantalón suelto y la báscula no baja?');
  assert.equal(seoCheck(mk(t)).ok, true);
  assert.equal(suggestTitle('Tu corazón late. ¿Qué es el flato?'), null);
});
