// Control SEO determinista de publication.json. seoCheck(pub) es pura: no escribe nada.
const TAG = /#[\p{L}\p{N}_]+/gu, MAX_TAGS = 3;
const NOT_VERB = new Set(['antes', 'luego', 'ahora', 'entonces', 'todas', 'todos', 'estas', 'estos', 'esas', 'esos', 'ellas', 'ellos', 'cuales', 'quienes', 'otras', 'otros', 'cosas', 'veces', 'puntos', 'datos']);
// 2ª persona (tú): pronombre/posesivo tú en cualquier sitio, o una de las 3 primeras palabras tras ¿ (y tras un interrogativo) acabada en -as/-es, ≥4 letras, fuera de lista negra y sin determinante delante (descarta «las personas»).
const DET = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'mis', 'sus', 'estas', 'esas', 'tantas', 'todas', 'muchas']);
function secondPerson(t) {
  if (/(^|[^\p{L}])(tu|tus|te|ti|tú|contigo)(?![\p{L}])/iu.test(t)) return true;
  const w = t.replace(/^\s*¿\s*/, '').replace(/^(por qué|qué|cómo|cuándo|cuánto|cuánta|cuántos|cuántas|dónde|cuál|quién)\s+/i, '').toLowerCase().match(/\p{L}+/gu) || [];
  return w.slice(0, 3).some((x, i) => x.length >= 4 && /(as|es)$/.test(x) && !NOT_VERB.has(x) && !DET.has(w[i - 1]));
}
function seoCheck(pub) {
  const out = JSON.parse(JSON.stringify(pub)), y = out.youtube, rewritten = [], errors = [];
  if (!y?.title || !y?.description) return { ok: false, pub: out, rewritten, errors: ['publication.json sin título o descripción'] };
  const fromTitle = y.title.match(TAG) || [];
  if (fromTitle.length) {
    y.title = y.title.replace(TAG, '').replace(/\s+/g, ' ').trim();
    const have = new Set((y.description.match(TAG) || []).map(h => h.toLowerCase()));
    const add = fromTitle.filter(h => !have.has(h.toLowerCase()));
    if (add.length) y.description = y.description.trimEnd() + '\n\n' + add.join(' ');
    rewritten.push('hashtags del título movidos a la descripción');
  }
  const seen = new Set(), keep = new Set();
  for (const h of y.description.match(TAG) || []) { const k = h.toLowerCase(); if (!seen.has(k)) { seen.add(k); if (keep.size < MAX_TAGS) keep.add(k); } }
  if (seen.size > MAX_TAGS) {
    y.description = y.description.replace(TAG, h => keep.has(h.toLowerCase()) ? h : '').replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trimEnd();
    rewritten.push(`hashtags recortados a ${MAX_TAGS}`);
  }
  if (!y.title.includes('?')) errors.push('el título debe ser una pregunta (con ?)');
  else if (!secondPerson(y.title)) errors.push('el título debe estar en segunda persona (tú)');
  return { ok: !errors.length, pub: out, rewritten, errors };
}
// Primera pregunta de la locución (las dos primeras frases) que ya cumple pregunta + 2ª persona: título listo para publication.json.
function suggestTitle(narration) {
  const q = (String(narration).match(/¿[^?]*\?/g) || []).slice(0, 2).map(t => t.trim()).find(t => secondPerson(t));
  return q || null;
}
module.exports = { seoCheck, secondPerson, suggestTitle };
