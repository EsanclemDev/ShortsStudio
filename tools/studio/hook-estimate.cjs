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

module.exports = { estimateHook, MAX_S, S_PER_LETTER };
