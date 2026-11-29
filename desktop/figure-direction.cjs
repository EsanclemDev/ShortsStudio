'use strict';
// Figure direction: deterministic, topic-agnostic editorial layers derived from the narration.
// 1) figures: every quantity with a unit said in the captions ("17 kg", "diecisiete kilos", "un 30 %", "12 semanas")
//    gets a big figureCallout chip at the instant it is spoken, in the free screen band (no subject, no hookText/subtitles).
//    Structured input.figures [{value,unit,label,sayAt,tone,delta}] take priority. At most one chip every MIN_GAP s.
// 2) study: a small studyChip ("9 culturistas · 3 posiciones") on the evidence scenes, from input.study or the captions.
// 3) series: video.seriesHeader {name, episode, topic} from input.series / input.channel.series; episode = max(existing)+1.
const fs = require('node:fs');
const path = require('node:path');
const { subjectSpan, reserved } = require('./motif-direction.cjs');

const H = 1920, MIN_GAP = 2, SHOW = 1.8, CHIP_H = 330, PREFIX = 'auto-figure-', STUDY = 'auto-study-';
const r2 = (x) => Math.round(x * 100) / 100;
const norm = (w) => String(w ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[¿?¡!.,;:"«»()]/g, '');

const UNITS = [
  [/^(kg|kilos?|kilogramos?)$/, 'kg'], [/^(g|gramos?)$/, 'g'], [/^(%|porciento)$/, '%'], [/^(semanas?)$/, 'semanas'],
  [/^(dias?)$/, 'días'], [/^(meses|mes)$/, 'meses'], [/^(anos?)$/, 'años'], [/^(personas?|participantes?|voluntari[oa]s?|sujetos?|pacientes?|adultos?)$/, 'personas'],
  [/^(minutos?|min)$/, 'min'], [/^(horas?|h)$/, 'h'], [/^(segundos?|s)$/, 's'], [/^(veces)$/, 'veces'], [/^(calorias?|kcal)$/, 'kcal'],
  [/^(litros?|l)$/, 'L'], [/^(pasos)$/, 'pasos'], [/^(repeticiones|reps?)$/, 'reps'], [/^(cm|centimetros?)$/, 'cm'], [/^(latidos)$/, 'latidos'],
];
const unitOf = (w) => { const n = norm(w); for (const [re, u] of UNITS) if (re.test(n)) return u; return null; };
// Measurable quantities can be a gain/loss (tone + delta); durations and counts stay neutral.
const MEASURE = new Set(['kg', 'g', '%', 'kcal', 'L', 'cm']);
const PLURAL_ONE = new Set(['semanas', 'días', 'meses', 'años', 'personas', 'veces', 'pasos', 'reps', 'latidos']);

const SMALL = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
const TENS = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const HUNDREDS = { cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };
// Parses a number (digits or Spanish words) starting at token i. Returns {value, len} or null.
function parseNumber(tokens, i) {
  const first = norm(tokens[i]);
  const digit = /^(\d+(?:[.,]\d+)?)(%|kg|g|h|min|s|l|cm)?$/.exec(String(tokens[i] ?? '').toLowerCase().replace(/[¿?¡!;:"«»()]/g, '').replace(/[.,]$/, ''));
  if (digit) return { value: Number(digit[1].replace(',', '.')), len: 1, glued: digit[2] ?? null };
  let total = 0, cur = 0, j = i, any = false;
  for (; j < tokens.length; j++) {
    const w = norm(tokens[j]);
    if (w in SMALL) { if (cur % 10 !== 0 && cur > 0) break; cur += SMALL[w]; any = true; continue; }
    if (w in TENS) { if (cur % 100 !== 0) break; cur += TENS[w]; any = true; continue; }
    if (w in HUNDREDS) { if (cur > 0) break; cur += HUNDREDS[w]; any = true; continue; }
    if (w === 'mil') { total += (cur || 1) * 1000; cur = 0; any = true; continue; }
    if (w === 'y' && any && cur >= 30 && cur % 10 === 0 && norm(tokens[j + 1]) in SMALL) continue;
    break;
  }
  if (!any) return null;
  let value = total + cur, len = j - i;
  if (norm(tokens[j]) === 'coma' || norm(tokens[j]) === 'y' && norm(tokens[j + 1]) === 'medio') {
    if (norm(tokens[j]) === 'y') { value += 0.5; len += 2; } else { const d = parseNumber(tokens, j + 1); if (d && d.value < 10) { value += d.value / 10; len += 1 + d.len; } }
  }
  return { value, len, glued: null };
}

const BAD = /^(perd\w*|pierde\w*|menos|baj\w*|reduc\w*|redujo|cae|cay\w*|caida|disminu\w*|peor|quema\w*|adelgaz\w*|sin)$/;
const GOOD = /^(gan\w*|mas|sub\w*|aument\w*|mejor\w*|crec\w*|extra|multiplic\w*|duplic\w*)$/;
function toneAt(tokens, i, len) {
  // Nearest change verb wins: up to 4 words before the number, or 2 after the unit.
  const near = [];
  for (let d = 1; d <= 4; d++) near.push([d, norm(tokens[i - d])]);
  for (let d = 0; d < 2; d++) near.push([d + 1.5, norm(tokens[i + len + d])]);
  near.sort((a, b) => a[0] - b[0]);
  for (const [, w] of near) { if (BAD.test(w)) return 'bad'; if (GOOD.test(w)) return 'good'; }
  return 'neutral';
}
const fmt = (v) => (Number.isInteger(v) ? String(v) : String(r2(v)).replace('.', ','));

/** Detects quantities with a unit in word-level captions [{text,startMs,endMs}]. Pure. */
function detectFigures(captions) {
  const tokens = (captions ?? []).map((c) => String(c.text ?? ''));
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const n = parseNumber(tokens, i);
    if (!n) continue;
    let unit = n.glued ? unitOf(n.glued) : null, len = n.len;
    if (!unit) {
      // "17 kg", "30 por ciento", "un 30 %"
      const a = norm(tokens[i + len]), b = norm(tokens[i + len + 1]);
      if (a === 'por' && b === 'ciento') { unit = '%'; len += 2; } else if (unitOf(tokens[i + len])) { unit = unitOf(tokens[i + len]); len += 1; }
      else if (a === 'de' && unitOf(tokens[i + len + 1])) { unit = unitOf(tokens[i + len + 1]); len += 2; }
    }
    if (!unit) { i += n.len - 1; continue; }
    // "una semana", "un día" are not protagonist figures.
    if (n.value === 1 && PLURAL_ONE.has(unit)) { i += len - 1; continue; }
    const tone = MEASURE.has(unit) ? toneAt(tokens, i, len) : 'neutral';
    out.push({ value: fmt(n.value), unit, tone, at: captions[i].startMs / 1000, phrase: tokens.slice(i, i + len).join(' ') });
    i += len - 1;
  }
  return out;
}

// Seconds where a structured figure is said: number (s) or phrase located in the captions.
function sayAtSeconds(f, captions) {
  if (Number.isFinite(f.sayAt)) return f.sayAt;
  const target = String(f.sayAt ?? f.value ?? '').split(/\s+/).map(norm).filter(Boolean);
  if (!target.length) return null;
  const words = (captions ?? []).map((c) => norm(c.text));
  for (let i = 0; i < words.length; i++) if (target.every((t, k) => words[i + k] === t)) return captions[i].startMs / 1000;
  return null;
}

const sceneAt = (video, t) => (video.scenes ?? []).find((s) => t >= s.start && t < s.end);
// Free band for a chip of height CHIP_H inside a scene: above or below the subject, outside the text bands.
function freeTop(video, s) {
  const band = reserved(video), span = subjectSpan(s);
  if (!span) return { top: Math.round(band.top * H + 40) };
  const above = [band.top, Math.max(band.top, span[0])], below = [Math.min(band.bottom, span[1]), band.bottom];
  const room = (z) => (z[1] - z[0]) * H;
  const zone = room(above) >= room(below) ? above : below;
  // Subject fills the frame: sit on its lower body (never on the face) just above the bottom safe band.
  if (room(zone) < CHIP_H * 0.75) return { top: Math.round(band.bottom * H - CHIP_H - 20), over: true };
  return { top: Math.round(zone[0] * H + Math.max(0, (room(zone) - CHIP_H) / 2)) };
}
const busy = (s, start, end) => (s.entities ?? []).some((e) => ['figureCallout', 'meter', 'energyMeter', 'progressComparison', 'repCounter', 'stamp'].includes(e.type) && !String(e.id).startsWith(PREFIX) && (e.start ?? 0) < end && (e.end ?? s.end - s.start) > start);

/** Adds figureCallout entities. Idempotent (previous auto chips are replaced). Returns the change list. */
function figures(raw, input = {}) {
  const video = raw?.video ?? raw;
  const changes = [];
  if (!video?.scenes?.length) return changes;
  for (const s of video.scenes) if (s.entities) s.entities = s.entities.filter((e) => !String(e.id).startsWith(PREFIX));
  const offset = (video.audio?.voice?.startFrame ?? 0) / (video.fps || 30);
  const captions = input.captions ?? [];
  const authored = (Array.isArray(input.figures) ? input.figures : []).map((f) => ({ value: String(f.value), unit: f.unit, label: f.label, tone: f.tone, delta: f.delta, at: sayAtSeconds(f, captions), authored: true })).filter((f) => f.at !== null && f.value);
  // Quantities that summarise the study go to the studyChip; measurable figures are placed before counts/durations.
  const studyLine = norm(studyText(input) ?? '');
  const detected = detectFigures(captions).filter((f) => !studyLine.split(' · ').some((p) => p.startsWith(`${norm(f.value)} `)) || MEASURE.has(f.unit));
  detected.sort((a, b) => (MEASURE.has(b.unit) - MEASURE.has(a.unit)) || a.at - b.at);
  const hookEnd = video.hookText?.end ?? 0;
  const taken = [], seen = new Set();
  let n = 0;
  for (const f of [...authored, ...detected]) {
    const t = r2(f.at + offset);
    const key = `${norm(f.value)}|${norm(f.unit)}`;
    if (seen.has(key) || t < hookEnd || taken.some((x) => Math.abs(x - t) < MIN_GAP)) { changes.push({ code: 'FIGURE_SKIPPED', value: f.value, unit: f.unit, at: t, warning: false }); continue; }
    const s = sceneAt(video, t);
    if (!s) continue;
    const start = r2(t - s.start), end = r2(Math.min(s.end - s.start, start + SHOW));
    if (end - start < 0.6 || busy(s, start, end)) { changes.push({ code: 'FIGURE_SKIPPED', scene: s.id, value: f.value, at: t }); continue; }
    const { top, over } = freeTop(video, s);
    if (over) changes.push({ code: 'FIGURE_OVER_SUBJECT', scene: s.id, value: f.value, warning: true });
    const props = { value: f.value.slice(0, 8), tone: ['good', 'bad', 'neutral'].includes(f.tone) ? f.tone : 'neutral' };
    if (f.unit) props.unit = String(f.unit).slice(0, 14);
    if (f.label) props.label = String(f.label).slice(0, 40);
    if (f.delta) props.delta = String(f.delta).slice(0, 12);
    const id = `${PREFIX}${++n}`;
    (s.entities ??= []).push({ id, type: 'figureCallout', props, start, end, layout: { top, left: 60, right: 60, height: CHIP_H, zIndex: 5 } });
    taken.push(t); seen.add(key);
    changes.push({ code: 'FIGURE_CALLOUT', scene: s.id, entity: id, at: t, value: props.value, unit: props.unit, tone: props.tone, authored: !!f.authored });
  }
  return changes;
}

const EVIDENCE = /^(estudi\w*|investigador\w*|midieron|medimos|analiz\w*|ensayo|participantes|compararon|siguieron|reclutaron|experimento|cientificos)$/;
const SUBJECT_NOUN = /^[a-z]{4,}(os|as|es)$/;
/** Study summary text from input.study (string or {text|participants,duration,design}) or from the captions. */
function studyText(input = {}) {
  const st = input.study;
  if (typeof st === 'string' && st.trim()) return st.trim().slice(0, 48);
  if (st && typeof st === 'object') {
    if (typeof st.text === 'string' && st.text.trim()) return st.text.trim().slice(0, 48);
    const who = Number.isFinite(st.n) || (typeof st.n === 'string' && st.n.trim()) ? `${st.n} ${String(st.population ?? 'personas').trim()}` : st.participants;
    const parts = [who, st.duration, st.design].filter((x) => x !== undefined && x !== null && String(x).trim()).map(String);
    if (parts.length) return parts.join(' · ').slice(0, 48);
  }
  const tokens = (input.captions ?? []).map((c) => String(c.text ?? ''));
  const parts = [];
  for (let i = 0; i < tokens.length && parts.length < 2; i++) {
    if (!EVIDENCE.test(norm(tokens[i]))) continue;
    for (let j = i + 1; j < Math.min(tokens.length, i + 9) && parts.length < 2; j++) {
      const num = parseNumber(tokens, j);
      if (!num || num.value < 2) continue;
      const noun = norm(tokens[j + num.len]);
      const u = unitOf(noun);
      const label = u === 'personas' ? noun : u === 'semanas' || u === 'meses' || u === 'días' || u === 'años' ? u : !u && SUBJECT_NOUN.test(noun) ? noun : null;
      if (label && !parts.some((p) => p.endsWith(label))) parts.push(`${fmt(num.value)} ${label}`);
      j += num.len;
    }
  }
  return parts.length ? parts.join(' · ') : null;
}
// Scenes whose narration window mentions evidence, or that already carry a figure callout.
function evidenceScenes(video, input) {
  const offset = (video.audio?.voice?.startFrame ?? 0) / (video.fps || 30);
  const caps = input.captions ?? [];
  return (video.scenes ?? []).filter((s) => caps.some((c) => EVIDENCE.test(norm(c.text)) && c.startMs / 1000 + offset >= s.start && c.startMs / 1000 + offset < s.end) || (s.entities ?? []).some((e) => e.type === 'figureCallout'));
}
function study(raw, input = {}) {
  const video = raw?.video ?? raw;
  const changes = [];
  if (!video?.scenes?.length) return changes;
  for (const s of video.scenes) if (s.entities) s.entities = s.entities.filter((e) => !String(e.id).startsWith(STUDY));
  const text = studyText(input);
  if (!text) return changes;
  const hookEnd = video.hookText?.end ?? 0;
  let k = 0;
  for (const s of evidenceScenes(video, input)) {
    if ((s.entities ?? []).some((e) => e.type === 'studyChip')) continue;
    const start = r2(Math.max(0, hookEnd - s.start)), end = r2(s.end - s.start);
    if (end - start < 1) continue;
    const id = `${STUDY}${++k}`;
    (s.entities ??= []).push({ id, type: 'studyChip', props: { text, color: s.accent }, start, end });
    if (!s.accent) delete s.entities[s.entities.length - 1].props.color;
    changes.push({ code: 'STUDY_CHIP', scene: s.id, entity: id, text });
  }
  return changes;
}

/** Highest episode number already used by a series name across existing productions (read-only scan). */
function lastEpisode(outDir, name) {
  let max = 0;
  let dirs = [];
  try { dirs = fs.readdirSync(outDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { return 0; }
  for (const d of dirs) {
    try {
      const v = JSON.parse(fs.readFileSync(path.join(outDir, d, 'video.json'), 'utf8'));
      const h = (v.video ?? v).seriesHeader;
      if (h && norm(h.name) === norm(name) && Number.isInteger(h.episode)) max = Math.max(max, h.episode);
    } catch { /* missing or partial production */ }
  }
  return max;
}
function channelSeries(outDir, folder) {
  if (!outDir) return undefined;
  // Multicanal: la serie sale del perfil del canal del proyecto; el canal por defecto sigue usando editorial/channel.json.
  if (folder) {
    try {
      const channels = require('./channels.cjs'), root = path.dirname(outDir), id = channels.folderChannel(root, folder);
      if (id !== channels.DEFAULT_ID) return channels.resolve(root, id)?.series ?? null;
    } catch {}
  }
  try { return JSON.parse(fs.readFileSync(path.join(path.dirname(outDir), 'editorial', 'channel.json'), 'utf8')).series; } catch { return undefined; }
}
function series(raw, input = {}, { outDir, folder } = {}) {
  const video = raw?.video ?? raw;
  if (!video || video.seriesHeader) return [];
  // Channel-level default (non-secret, editable): editorial/channel.json {series:{name,color}} next to out/.
  const cfg = input.series ?? input.channel?.series ?? channelSeries(outDir, folder);
  const name = typeof cfg === 'string' ? cfg : cfg?.name;
  if (typeof name !== 'string' || !name.trim()) return [];
  const header = { name: name.trim().slice(0, 32) };
  const episode = Number.isInteger(cfg?.episode) && cfg.episode > 0 ? cfg.episode : outDir ? lastEpisode(outDir, header.name) + 1 : undefined;
  if (episode) header.episode = episode;
  const topic = cfg?.topic ?? input.topicLabel;
  if (typeof topic === 'string' && topic.trim()) header.topic = topic.trim().slice(0, 24);
  if (typeof cfg?.color === 'string') header.color = cfg.color;
  video.seriesHeader = header;
  return [{ code: 'SERIES_HEADER', after: header }];
}

// figures/study come from director-input; if it does not carry them yet, from the script storyboard saved beside it.
function withScript(input = {}, folder) {
  if (!folder || (input.figures && input.study)) return input;
  let script = null;
  try { script = JSON.parse(fs.readFileSync(path.join(folder, 'script.json'), 'utf8')); } catch { return input; }
  return { ...input, figures: input.figures ?? script?.figures, study: input.study ?? script?.study };
}
// Two figureCallout never overlap on screen: in an A/B comparison the next chip replaces the previous one
// (the previous ends when the next enters). If the previous would stay < MIN_SHOW s, the next one is delayed.
const MIN_SHOW = 0.8;
function separateCallouts(raw) {
  const video = raw?.video ?? raw, changes = [];
  for (const s of video?.scenes ?? []) {
    const d = s.end - s.start;
    const chips = (s.entities ?? []).filter((e) => e.type === 'figureCallout').sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
    for (let i = 1; i < chips.length; i++) {
      const prev = chips[i - 1], next = chips[i];
      const ps = prev.start ?? 0, pe = prev.end ?? d, ns = next.start ?? 0;
      if (ns >= pe) continue;
      if (ns - ps >= MIN_SHOW) { prev.end = r2(ns); changes.push({ code: 'FIGURE_SEQUENCED', scene: s.id, entity: prev.id, before: pe, after: prev.end }); continue; }
      const start = r2(ps + MIN_SHOW);
      if ((next.end ?? d) - start < 0.6) { s.entities = s.entities.filter((e) => e !== next); chips.splice(i--, 1); changes.push({ code: 'FIGURE_DROPPED_OVERLAP', scene: s.id, entity: next.id }); continue; }
      prev.end = start; next.start = start;
      changes.push({ code: 'FIGURE_SEQUENCED', scene: s.id, entity: prev.id, before: pe, after: start, delayed: next.id });
    }
  }
  return changes;
}

// Social payoff stamp: the stamp seals the sentence «tu colega/amigo… pierde N» (social comparison with a quantity),
// never the closing question/CTA. Without a payoff sentence, a stamp sitting on the CTA is removed.
const OWNER = /^(tu|tus|your)$/;
const SOCIAL = /^(colegas?|amig[oa]s?|companer[oa]s?|vecin[oa]s?|herman[oa]s?|pareja|prim[oa]s?|friends?|buddy|mates?|colleagues?|partner)$/;
const CHANGE = /^(pierd\w*|pierde\w*|gan\w*|deja\w*|quema\w*|consigue\w*|loses?|gains?|misses?|burns?)$/;
const CTA = /^(comenta\w*|comentalo|guarda\w*|comparte\w*|sigue\w*|siguem\w*|etiqueta\w*|envia\w*|comment|share|save|follow|tag)$/;
/** Seconds (voice time) where the social payoff sentence starts: owner + friend word, then a change verb and a number within 14 words. */
function payoffAt(captions) {
  const raw = (captions ?? []).map((c) => String(c.text ?? '')), w = raw.map(norm);
  for (let i = 0; i + 1 < w.length; i++) {
    if (!OWNER.test(w[i]) || !SOCIAL.test(w[i + 1])) continue;
    let verb = false;
    for (let j = i + 2; j < Math.min(w.length, i + 16); j++) { if (CHANGE.test(w[j])) { verb = true; continue; } if (verb && parseNumber(raw, j)) return captions[i].startMs / 1000; if (/[.?!]$/.test(raw[j])) break; }
  }
  return null;
}
/** Seconds where the sentence holding the last CTA verb starts, or null. */
function ctaAt(captions) {
  const raw = (captions ?? []).map((c) => String(c.text ?? '')), w = raw.map(norm);
  for (let i = w.length - 1; i >= 0; i--) if (CTA.test(w[i])) { let k = i; while (k > 0 && !/[.?!]$/.test(raw[k - 1]) && i - k < 14) k--; return captions[k].startMs / 1000; }
  return null;
}
function stampPayoff(raw, input = {}) {
  const video = raw?.video ?? raw, changes = [];
  if (!video?.scenes?.length) return changes;
  const offset = (video.audio?.voice?.startFrame ?? 0) / (video.fps || 30);
  const caps = input.captions ?? [];
  const p = payoffAt(caps), c = ctaAt(caps);
  const pay = p === null ? null : r2(p + offset), cta = c === null ? null : r2(c + offset);
  for (const s of video.scenes) for (const e of [...(s.entities ?? [])]) {
    if (e.type !== 'stamp') continue;
    const a = s.start + (e.start ?? 0), b = s.start + (e.end ?? s.end - s.start);
    const onCta = cta !== null && b > cta + 1e-6;
    if (pay !== null && (onCta || Math.abs(a - pay) > 0.6)) {
      const target = sceneAt(video, pay);
      if (!target) continue;
      s.entities = s.entities.filter((x) => x !== e);
      const start = r2(pay - target.start);
      let end = r2(Math.min(target.end - target.start, start + SHOW + 0.4));
      if (cta !== null && cta > pay) end = Math.min(end, r2(cta - target.start));
      if (end - start < 0.6) { changes.push({ code: 'STAMP_DROPPED', entity: e.id, reason: 'payoff too short' }); continue; }
      (target.entities ??= []).push({ ...e, start, end });
      changes.push({ code: 'STAMP_ON_PAYOFF', entity: e.id, scene: target.id, at: pay, before: r2(a) });
    } else if (pay === null && onCta) {
      s.entities = s.entities.filter((x) => x !== e);
      changes.push({ code: 'STAMP_OFF_CTA', entity: e.id, scene: s.id });
    }
  }
  return changes;
}

function direct(raw, input = {}, opts = {}) {
  input = withScript(input, opts.folder);
  const out = [...series(raw, input, opts), ...figures(raw, input), ...separateCallouts(raw), ...study(raw, input), ...stampPayoff(raw, input)];
  // Integrity: with a production folder (or explicit evidence), chips with data must be backed by this project's evidence.
  if (opts.folder || opts.evidence !== undefined) {
    const integrity = require('./evidence-integrity.cjs');
    const ctx = opts.evidence !== undefined ? { evidence: opts.evidence, enabled: opts.researchEnabled ?? true } : integrity.load(opts.folder);
    const removed = integrity.enforce(raw, ctx);
    out.push(...removed);
    if (opts.folder) try { fs.writeFileSync(path.join(opts.folder, 'evidence-integrity.json'), JSON.stringify({ channel: ctx.channel ?? null, researchEnabled: ctx.enabled, sources: ctx.evidence?.sources?.length ?? 0, removed }, null, 2)); } catch { /* log only */ }
  }
  return out;
}

module.exports = { direct, withScript, figures, separateCallouts, stampPayoff, payoffAt, ctaAt, study, series, detectFigures, parseNumber, studyText, lastEpisode };
