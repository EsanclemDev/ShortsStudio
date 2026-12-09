'use strict';
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { evaluate, checkScript, hasHookFields } = require('../tools/studio/hook.cjs');
const { rubric } = require('../tools/studio/studio.cjs');
const R = rubric('hook', 1);
const good = { visualHook: 90, protagonist: 85, curiosity: 85, reveal: 90, aesthetics: 80 };

test('hook@1: pesos suman 100 y la nota es la media ponderada', () => {
  assert.strictEqual(R.criteria.reduce((a, c) => a + c.weight, 0), 100);
  const r = evaluate(R, good, 'motion');
  assert.strictEqual(r.value, 86.8);   // (90·30 + 85·20 + 85·25 + 90·15 + 80·10) / 100
  assert.ok(r.pass && !r.provisional);
});

test('un gancho flojo no se compensa con estética: falla su mínimo aunque la media pase', () => {
  const r = evaluate(R, { ...good, visualHook: 80, aesthetics: 100, reveal: 100, protagonist: 100 }, 'motion');
  assert.ok(r.value >= 85, 'la media pasa: ' + r.value);
  assert.ok(!r.pass && r.failures.some(f => f.startsWith('visualHook')));
});

test('nota ponderada < 85 falla aunque todos los mínimos individuales pasen', () => {
  const r = evaluate(R, { visualHook: 85, protagonist: 80, curiosity: 80, reveal: 85, aesthetics: 75 }, 'motion');
  assert.strictEqual(r.value, 81.8); assert.ok(!r.pass && r.failures.some(f => f.startsWith('nota')));
});

test('datos ausentes: sin nota ni aprobación; guion o fotogramas sólo dan aprobado provisional', () => {
  const r = evaluate(R, { ...good, curiosity: null }, 'frames');
  assert.strictEqual(r.value, null); assert.deepStrictEqual(r.notEvaluated, ['curiosity']); assert.ok(!r.pass && !r.provisional);
  const s = evaluate(R, good, 'script'); assert.ok(s.provisional && !s.pass);
  assert.throws(() => evaluate(R, { ...good, reveal: 120 }, 'motion'), /reveal/);
  assert.throws(() => evaluate(R, good, 'vibes'), /review/);
});

const beats = (n, a = 'run') => Array.from({ length: n }, (_, i) => ({ text: 'beat ' + i, action: a }));
const script = over => ({
  beats: beats(8), visualHook: { beat: 0, anomaly: 'se agarra el muslo al bajar', silent: 'le duele bajar escaleras' },
  protagonist: { who: 'corredor', goal: 'volver a entrenar' }, openQuestion: { text: '¿Por qué duele dos días después?', beat: 0 },
  clues: [{ beat: 2, text: 'cuesta abajo' }, { beat: 3, text: 'en llano no' }], reveal: { beat: 6, text: 'microrroturas al frenar', keywords: ['microrroturas'] }, ...over });

test('checkScript: estructura completa sin avisos; los guiones antiguos no tienen campos de hook', () => {
  assert.deepStrictEqual(checkScript(script()), []);
  assert.ok(hasHookFields(script()) && !hasHookFields({ beats: beats(3) }));
});

test('pruebas negativas: gancho estático, revelación prematura, pregunta tardía, pocas pistas, campos que faltan', () => {
  const codes = s => checkScript(s).map(i => i.code);
  const st = script(); st.beats[0].action = 'talk'; assert.deepStrictEqual(codes(st), ['STATIC_HOOK']);
  const touch = script(); touch.beats[0] = { ...touch.beats[0], action: 'talk', touch: 'thigh' }; assert.deepStrictEqual(codes(touch), [], 'tocarse la zona es una acción');
  const early = script(); early.beats[0].text = '¿Agujetas? Son microrroturas.'; assert.deepStrictEqual(codes(early), ['PREMATURE_REVEAL']);
  assert.ok(codes(script({ reveal: { beat: 2, text: 'x' } })).includes('PREMATURE_REVEAL'));
  assert.deepStrictEqual(codes(script({ openQuestion: { text: '¿?', beat: 3 } })), ['QUESTION_LATE']);
  assert.deepStrictEqual(codes(script({ clues: [{ beat: 2 }] })), ['FEW_CLUES']);
  assert.deepStrictEqual(checkScript(script({ protagonist: { who: 'alguien' } })).map(i => i.detail), ['protagonist']);
});

test('runner: sin revisión de gancho vigente no se paga voz; los guiones antiguos no cambian', async () => {
  const { hookVoiceGate } = await import(pathToFileURL(path.join(__dirname, '../tools/studio/run.mjs')));
  assert.strictEqual(hookVoiceGate({ stages: {} }, { beats: beats(3) }, 'h'), null);
  assert.match(hookVoiceGate({ stages: {} }, script(), 'h'), /^QA_PENDING/);
  assert.match(hookVoiceGate({ stages: { hook_script: { status: 'provisional', fingerprint: 'old' } } }, script(), 'h'), /^QA_PENDING/, 'guion cambiado');
  assert.match(hookVoiceGate({ stages: { hook_script: { status: 'failed', failures: ['visualHook 70 < 85'], fingerprint: 'h' } } }, script(), 'h'), /no pasa/);
  assert.strictEqual(hookVoiceGate({ stages: { hook_script: { status: 'provisional', fingerprint: 'h' } } }, script(), 'h'), null);
  assert.strictEqual(hookVoiceGate({ stages: { hook_script: { status: 'incomplete', fingerprint: 'h' } } }, script(), 'h'), null, 'estética sin evaluar en el guion no bloquea');
});
