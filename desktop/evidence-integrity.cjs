'use strict';
// Evidence integrity: deterministic, topic-agnostic guard for on-screen evidence (studyChip, figureCallout).
// A chip that states a number or a study is only kept when (1) the project's channel uses research providers,
// (2) the project's evidence report exists for the same project, and (3) every number of the chip appears literally
// (with its unit when it is a percentage) in the abstract of a source pertinent to the researched topic; a study chip
// takes all its numbers from that same source. Everything removed is logged with its reason.
const fs = require('node:fs');
const path = require('node:path');
const research = require('./research.cjs');

const MIN_RELEVANCE = 0.75;
const TYPES = new Set(['studyChip', 'figureCallout']);
const numbersOf = (s) => [...String(s ?? '').matchAll(/(\d+(?:[.,]\d+)?)\s*(%|por ?ciento|percent)?/gi)].map((m) => ({ value: m[1].replace(',', '.'), percent: !!m[2] }));

/** A channel can carry study chips and figures only when it declares research providers and is not a mechanism channel. */
function researchEnabled(channel) {
  if (!channel || typeof channel !== 'object') return true;
  if (channel.style === 'mechanism3d') return false;
  return Array.isArray(channel.researchProviders) ? channel.researchProviders.length > 0 : true;
}

function projectId(folder) {
  const m = /^desktop-([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})-/.exec(path.basename(String(folder ?? '')));
  return m ? m[1] : null;
}
function channelOf(root, folder) {
  try { const CH = require('./channels.cjs'); return CH.resolve(root, CH.folderChannel(root, folder)) ?? null; } catch { return null; }
}
/** Loads the evidence of the production in `folder` (out/desktop-<project>-<uuid>). Never another project's cache. */
function load(folder) {
  const root = path.dirname(path.dirname(path.resolve(String(folder ?? '.'))));
  const id = projectId(folder);
  const channel = channelOf(root, folder);
  let evidence = null;
  if (id) try { evidence = JSON.parse(fs.readFileSync(path.join(root, '.secrets', 'desktop', 'research', id + '.json'), 'utf8')); } catch { evidence = null; }
  return { evidence, enabled: researchEnabled(channel), channel: channel?.id ?? null };
}

function literal(abstract, n) {
  const t = String(abstract ?? '').replace(/,(?=\d)/g, '.');
  const v = n.value.replace(/\.0+$/, '').replace(/\./g, '\\.');
  const unit = n.percent ? String.raw`\s?(?:%|percent|per cent)` : '';
  return new RegExp(String.raw`(?<![\d.])${v}(?:\.0+)?(?![\d])` + unit, 'i').test(t);
}
function pertinentSources(evidence, topic) {
  const q = String(topic ?? evidence?.query ?? '').trim();
  return (evidence?.sources ?? []).filter((s) => s?.url && s?.abstract && (!q || research.relevance(s, q) >= MIN_RELEVANCE));
}
function chipText(e) {
  const p = e.props ?? {};
  return e.type === 'studyChip' ? String(p.text ?? '') : [p.value, p.unit, p.label, p.delta].filter((x) => x != null).join(' ');
}
const unitPercent = (e) => e.type === 'figureCallout' && /%|por ?ciento|percent/i.test(String(e.props?.unit ?? '') + String(e.props?.value ?? ''));

/** Reason why a chip is not backed by the evidence, or null when it is. Pure. */
function unsupported(e, { evidence, enabled = true, topic } = {}) {
  const text = chipText(e);
  let nums = numbersOf(e.type === 'figureCallout' ? String(e.props?.value ?? '') + ' ' + String(e.props?.delta ?? '') : text);
  if (e.type === 'figureCallout' && unitPercent(e)) nums = nums.map((n) => ({ ...n, percent: true }));
  if (!nums.length) return null; // plain label, not a claim with data
  if (!enabled) return 'CHANNEL_WITHOUT_RESEARCH';
  if (!evidence?.sources?.length) return 'NO_PROJECT_EVIDENCE';
  const sources = pertinentSources(evidence, topic);
  if (!sources.length) return 'NO_PERTINENT_SOURCE';
  // Every number of the chip must come from one and the same pertinent source (chips may be translated, numbers never).
  const backed = sources.some((s) => nums.every((n) => literal(s.abstract, n)));
  if (backed) return null;
  const anywhere = (evidence.sources ?? []).some((s) => nums.every((n) => literal(s.abstract, n)));
  return anywhere ? 'SOURCE_NOT_PERTINENT' : e.type === 'studyChip' ? 'STUDY_NOT_IN_EVIDENCE' : 'FIGURE_NOT_IN_EVIDENCE';
}

/** Removes study chips and figure callouts not backed by the project evidence. Returns the change list. */
function enforce(raw, ctx = {}) {
  const video = raw?.video ?? raw, changes = [];
  for (const s of video?.scenes ?? []) {
    if (!s.entities) continue;
    s.entities = s.entities.filter((e) => {
      if (!TYPES.has(e?.type)) return true;
      const reason = unsupported(e, ctx);
      if (!reason) return true;
      changes.push({ code: 'EVIDENCE_CHIP_REMOVED', scene: s.id, entity: e.id, type: e.type, text: chipText(e).slice(0, 120), reason });
      return false;
    });
  }
  return changes;
}

module.exports = { researchEnabled, load, enforce, unsupported, pertinentSources, projectId, MIN_RELEVANCE };
