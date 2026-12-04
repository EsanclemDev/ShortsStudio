'use strict';
// Estimación del hook ANTES de gastar voz: misma frase que qa.cjs → hookTiming (la 1.ª o 2.ª con cierre; gana la que acaba en '?'), pero a partir del texto.
// Ritmo calibrado con 12 locuciones reales de ElevenLabs (Mateo, 2026-12-03). Preguntas (8 muestras): 0,069–0,083 s/letra, mediana 0,072 → 0,075. Afirmaciones (4): 0,070–0,092
// (flato: 17 letras = 1,56 s) → se mantiene 0,09. Con una sola tasa, flato (17 letras, 1,56 s) y tripa (19 letras, 1,36 s) son incompatibles. shortcut: sólo letras + tipo de frase,
// pocas afirmaciones medidas; recalibrar al tener más locuciones (la QA real, qa.cjs → hookTiming, es la medida definitiva).
const MAX_S = 1.5, S_Q = 0.075, S_PER_LETTER = 0.09, DIGIT_LETTERS = 5;   // un dígito se locuta como ≈5 letras («25» → veinticinco)
const rate = hook => (hook.at(-1).includes("?") ? S_Q : S_PER_LETTER);
const letters = t => t.replace(/\d/g, 'x'.repeat(DIGIT_LETTERS)).replace(/[^a-záéíóúüñx]/gi, '').length;

/** @returns {{ok:boolean, sentence:string, words:number, letters:number, estimate:number, over:number, detail:string}} over = palabras finales a quitar para llegar a 1,5 s */
function estimateHook(narration) {
  const tokens = String(narration).trim().split(/\s+/).filter(Boolean);
  const ends = tokens.map((t, i) => [t, i]).filter(([t]) => /[.?!…]["»)]*$/.test(t)).slice(0, 2);
  const e = ends.find(([t]) => /\?/.test(t)) ?? ends[0], hook = tokens.slice(0, e ? e[1] + 1 : tokens.length);
  const estimate = Math.round(letters(hook.join('')) * rate(hook) * 100) / 100, budget = Math.floor(MAX_S / rate(hook));
  let over = 0, rest = letters(hook.join(''));
  while (rest > budget && over < hook.length - 1) rest -= letters(hook[hook.length - 1 - over++]);
  const sentence = hook.join(' '), ok = estimate <= MAX_S;
  return { ok, sentence, words: hook.length, letters: letters(hook.join('')), estimate, over, detail: ok ? `hook estimado en ${estimate.toFixed(2)} s` : `el hook «${sentence}» dura ≈${estimate.toFixed(2)} s (> 1,5 s): sobran ${over} palabra${over === 1 ? '' : 's'} (${hook.length} → ${hook.length - over}); acórtalo antes de generar la voz` };
}

// Duración total de la locución (2026-12-04). Calibrado con 13 locuciones reales (public/audio/claude-studio/*/captions.json, último endMs): 0,0794–0,0889 s/letra, global 0,082.
// Error con 0,082: medio −0,7 %, medio absoluto 2,8 %, rango −7,8 %…+4,0 % (ahogo-al-empezar-a-correr, la de 23,9 s, sale 21,3 s). Se corta sólo por EXCESO claro (> máx × 1,05) y sólo si el guion declara `variante`.
const S_TOTAL = 0.082, VARIANT_MAX_S = { A: 30, B: 20 }, MARGIN = 1.05;   // A: 20–30 s, B: 15–20 s (GUIONES.md)
/** @returns {{ok:boolean, estimate:number, max:number|null, over:number, words:number, detail:string}} over = palabras a quitar para llegar al máximo; sin variante conocida no corta */
function estimateDuration(narration, variante) {
  const words = String(narration).trim().split(/\s+/).filter(Boolean).length, estimate = Math.round(letters(String(narration)) * S_TOTAL * 10) / 10, max = VARIANT_MAX_S[String(variante ?? '').toUpperCase()] ?? null;
  const over = max && estimate > max ? Math.ceil((estimate - max) / (estimate / words)) : 0, ok = !max || estimate <= max * MARGIN;
  return { ok, estimate, max, over, words, detail: ok ? `locución estimada en ${estimate.toFixed(1)} s` : `la locución dura ≈${estimate.toFixed(1)} s (> ${max} s de la variante ${String(variante).toUpperCase()}): sobran ≈${over} palabras (${words} → ${words - over}); acorta el guion antes de generar la voz` };
}

module.exports = { estimateHook, estimateDuration, MAX_S, S_PER_LETTER, S_TOTAL };
