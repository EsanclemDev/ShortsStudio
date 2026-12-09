'use strict';
// Hook V4.1 (GUIONES.md): nota editorial ponderada con mínimos por criterio y comprobaciones estructurales del guion.
// Las notas son juicios editoriales: aquí sólo se validan, se ponderan y se comprueba que el guion declara su estructura.

// Gestos de presentador que no son una acción visual por sí solos (sin touch/swell/postura no detienen el deslizamiento).
const STATIC_ACTIONS = new Set(['talk', 'explain', 'think', 'nod', 'idle', 'point', 'shrug', 'wave', 'thumbsUp']);

/** scores: {clave: 0–100 | null}. null = no evaluado (p. ej. movimiento con sólo fotogramas): no hay nota ni aprobación. */
function evaluate(rubric, scores, review) {
  if (!rubric.reviews.includes(review)) throw Error(`review: ${rubric.reviews.join('|')}`);
  const notEvaluated = [], failures = [];
  for (const c of rubric.criteria) {
    const v = scores?.[c.key];
    if (v === null || v === undefined) { notEvaluated.push(c.key); continue; }
    if (!(typeof v === 'number' && v >= 0 && v <= 100)) throw Error(`${c.key}: 0–100 o null`);
    if (v < c.min) failures.push(`${c.key} ${v} < ${c.min}`);
  }
  const value = notEvaluated.length ? null : Math.round(rubric.criteria.reduce((a, c) => a + c.weight * scores[c.key], 0) / rubric.criteria.reduce((a, c) => a + c.weight, 0) * 10) / 10;
  if (value !== null && value < rubric.min) failures.push(`nota ${value} < ${rubric.min}`);
  const ok = !failures.length && !notEvaluated.length;
  // un guion o unos fotogramas no prueban movimiento ni ritmo: sólo motion/human aprueban de verdad
  return { value, review, failures, notEvaluated, ok, pass: ok && rubric.definitive.includes(review), provisional: ok && !rubric.definitive.includes(review) };
}

const hasHookFields = s => !!(s && (s.visualHook || s.openQuestion || s.reveal));
const norm = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Estructura del guion (antes de gastar voz). Devuelve [{code, detail}]; vacío = estructura completa. */
function checkScript(s) {
  const n = s.beats?.length ?? 0, issues = [], add = (code, detail) => issues.push({ code, detail });
  const need = { visualHook: s.visualHook?.anomaly && s.visualHook?.silent, protagonist: s.protagonist?.who && s.protagonist?.goal, openQuestion: s.openQuestion?.text, reveal: s.reveal?.text && Number.isInteger(s.reveal?.beat) };
  for (const [k, v] of Object.entries(need)) if (!v) add('HOOK_FIELD_MISSING', k);
  const b0 = s.beats?.[s.visualHook?.beat ?? 0];
  if (b0 && STATIC_ACTIONS.has(b0.action) && !b0.touch && !b0.swell && !b0.jolt && !(b0.posture && b0.posture !== 'stand')) add('STATIC_HOOK', `beat ${s.visualHook?.beat ?? 0}: «${b0.action}» sin acción visible`);
  if (Number.isInteger(s.openQuestion?.beat) && s.openQuestion.beat > 1) add('QUESTION_LATE', `la pregunta llega en el beat ${s.openQuestion.beat} (debe abrirse antes de 3–5 s: beat 0 o 1)`);
  const rb = s.reveal?.beat;
  if (Number.isInteger(rb)) {
    if (rb < Math.ceil(n * 0.6)) add('PREMATURE_REVEAL', `revelación en el beat ${rb} de ${n} (debe ir en el último 40 %)`);
    for (const k of s.reveal.keywords ?? []) { const i = s.beats.slice(0, rb).findIndex(b => norm(b.text).includes(norm(k))); if (i >= 0) add('PREMATURE_REVEAL', `«${k}» aparece en el beat ${i}, antes de la revelación`); }
    const clues = (s.clues ?? []).filter(c => Number.isInteger(c.beat) && c.beat < rb);
    if (clues.length < 2) add('FEW_CLUES', `${clues.length} pistas antes de la revelación (mínimo 2)`);
  }
  return issues;
}

module.exports = { STATIC_ACTIONS, evaluate, checkScript, hasHookFields };
