'use strict';
// Topic potential: deterministic, explainable score (0–100) for candidate topics, used to order ideas so «Generar» starts with the most promising.
// Priors are the editorial patterns already adopted (lived 2nd-person situation, everyday body/sport, not repeated).
// Observed metrics only adjust the priors when there are ≥ MIN_N samples per feature, and with weight n/(n+10) (caution against overfitting).
const {sameTopic} = require('./production-policy.cjs');
const MIN_N = 3;
const fold = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const SECOND = /(^|[^a-z])(tu|tus|te|ti|contigo|haces|tienes|sientes|notas|puedes|duermes|comes|bebes|corres|entrenas)([^a-z]|$)/;
const EVERYDAY = /(dormir|sueno|cafe|correr|carrera|caminar|andar|sentad|sentarse|sentadilla|gimnasio|entren|deporte|agujeta|musculo|estir|rodilla|espalda|cuello|postura|comer|hambre|azucar|agua|sed|resaca|bostez|hipo|calambre|sudor|frio|calor|movil|pantalla|cosquill|estornud|crujir|dolor)/;
// «You are doing X wrong / you lose N»: a common mistake framed as a measurable loss (format «mito + cifra»).
const MISTAKE = /(lo )?(estas|estás)? ?haciendo .*mal|haces mal|error(es)? (que|al)|te equivocas|pierdes|desperdicias|al reves|no sirve/;
const PARADOX = /(por que|aunque|sin embargo|en realidad|mas .* menos|menos .* mas|no es|parece)/;

function features(title, published = []) {
  const t = fold(title);
  return {
    secondPerson: SECOND.test(t),
    everydayBody: EVERYDAY.test(t),
    paradox: PARADOX.test(t),
    mistakeLoss: MISTAKE.test(t),
    repeated: published.some((p) => sameTopic(p, title)),
  };
}

const PRIOR = {secondPerson: 20, everydayBody: 20, paradox: 10, mistakeLoss: 15};

// stats (optional): {feature: {n, withMean, withoutMean}} from learning.cjs observations (views). Never invented: missing → priors only.
function score(title, {published = [], stats = {}} = {}) {
  const f = features(title, published), reasons = [];
  let s = 50;
  for (const [k, w] of Object.entries(PRIOR)) {
    if (!f[k]) continue;
    let weight = w;
    const st = stats?.[k];
    if (st && st.n >= MIN_N && st.withMean > 0 && st.withoutMean > 0) {
      const lift = Math.max(-1, Math.min(1, Math.log(st.withMean / st.withoutMean)));
      const c = st.n / (st.n + 10);
      weight = Math.round(w * (1 - c) + w * (1 + lift) * c);
      reasons.push(`${k}: n=${st.n}, efecto observado ${lift >= 0 ? '+' : ''}${Math.round(lift * 100)} %`);
    } else reasons.push(`${k}: prior${st ? ` (n=${st.n} < ${MIN_N})` : ''}`);
    s += weight;
  }
  if (f.repeated) { s -= 60; reasons.push('repetido: tema ya publicado'); }
  return {score: Math.max(0, Math.min(100, s)), features: f, reasons};
}

function rank(items, opts = {}) {
  // Multicanal: con opts.channel sólo se ordenan las ideas de ese canal (sin brand/channelId = canal por defecto).
  if (opts.channel) { const {belongs} = require('./channels.cjs'); items = items.filter((it) => belongs(it.channelId ?? it.brand, opts.channel)); }
  return items.map((it) => ({...it, potential: score(it.title, opts)}))
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || b.potential.score - a.potential.score || String(b.created ?? '').localeCompare(String(a.created ?? '')));
}

module.exports = {score, features, rank, MIN_N};
