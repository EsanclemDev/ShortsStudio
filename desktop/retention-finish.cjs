'use strict';
// Retention finish: deterministic, topic-agnostic passes applied after retention-direction.
// 1) hookText: on-screen hook (3–6 words) from frame 0, readable on mute; top captions start after it.
// 2) planSfx: procedural SFX (public/audio/sfx, generated locally by tools/audio/generate_sfx.py) on cuts, data reveals and payoff; music kept under the voice.
// 3) loopEnding: the last shot settles onto the first shot's composition so the replay is seamless.
// 4) coverFrame / pickCover: deterministic cover (thumbOffset) for the publisher, written as cover.json.
// Nothing here overwrites authored values.
const DATA_TYPES = new Set(['meter', 'energyMeter', 'progressComparison', 'repCounter']);
const SFX = { whoosh: 'audio/sfx/whoosh.wav', pop: 'audio/sfx/pop.wav', impact: 'audio/sfx/impact.wav' };
const VOL = { whoosh: 0.22, pop: 0.28, impact: 0.3 };
const MUSIC_MAX = 0.12; // voice (1.0) must dominate: music ≥ ~18 dB below the voice before mastering
const MAX_SFX = 12, MIN_GAP = 0.6;
const HOOK_MIN = 1.5, HOOK_MAX = 2.5;
const r3 = (x) => Math.round(x * 1000) / 1000;
const words = (t) => String(t ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);

// First sentence of the hook block, trimmed to ≤ 6 words (question mark kept). Returns null when < 3 words.
function hookPhrase(text) {
  const first = String(text ?? '').split(/(?<=[?!.])\s+/)[0] ?? '';
  const question = /[?¿]/.test(first);
  let w = words(first.replace(/[¿?¡!.,;:]+/g, ''));
  if (w.length < 3) return null;
  if (w.length > 6) w = w.slice(0, 6);
  while (w.length > 3 && /^(de|del|la|el|los|las|un|una|y|o|en|a|que|con|por|para|tu|su)$/i.test(w[w.length - 1])) w.pop();
  const body = w.join(' ');
  return question ? `¿${body}?` : body;
}

function hookText(video, request) {
  if (!video || video.hookText) return [];
  const block = (request?.blocks ?? []).find((b) => b?.role === 'hook') ?? request?.blocks?.[0];
  const text = hookPhrase(block?.narration ?? request?.narration);
  if (!text) return [];
  // End: after the hook sentence is spoken (captions), clamped to 1.5–2.5 s.
  const caps = Array.isArray(request?.captions) ? request.captions : [];
  const n = words(text.replace(/[¿?]/g, '')).length;
  const spoken = caps[n - 1] && Number.isFinite(caps[n - 1].endMs) ? caps[n - 1].endMs / 1000 : 2;
  const end = r3(Math.min(HOOK_MAX, Math.max(HOOK_MIN, spoken), video.duration ?? HOOK_MAX));
  video.hookText = { text, start: 0, end };
  return [{ code: 'HOOK_TEXT', text, end }];
}

function planSfx(video) {
  if (!video?.scenes?.length) return [];
  const fps = video.fps ?? 30, changes = [];
  video.audio = video.audio ?? {};
  if (video.audio.music && !(video.audio.music.volume <= MUSIC_MAX)) { changes.push({ code: 'MUSIC_UNDER_VOICE', before: video.audio.music.volume ?? 'default', after: MUSIC_MAX }); video.audio.music.volume = MUSIC_MAX; }
  if (video.audio.effects?.length) return changes; // authored sound design wins
  const scenes = [...video.scenes].sort((a, b) => a.start - b.start), ev = [];
  scenes.forEach((s, i) => {
    if (i > 0) ev.push({ t: Math.max(0, s.start - 0.12), kind: 'whoosh' });
    for (const e of s.entities ?? []) if (DATA_TYPES.has(e.type) || e.type === 'text' && /\d/.test(String(e.props?.text ?? ''))) ev.push({ t: s.start + (e.start ?? 0), kind: 'pop' });
  });
  const last = scenes[scenes.length - 1];
  if (scenes.length > 1) ev.push({ t: last.start + 0.05, kind: 'impact' });
  ev.sort((a, b) => a.t - b.t || a.kind.localeCompare(b.kind));
  const kept = [];
  for (const e of ev) { if (kept.length >= MAX_SFX) break; if (kept.length && e.t - kept[kept.length - 1].t < MIN_GAP) { if (e.kind === 'impact') kept[kept.length - 1] = e; continue; } kept.push(e); }
  const total = Math.round((video.duration ?? last.end) * fps);
  video.audio.effects = kept.map((e) => ({ src: SFX[e.kind], startFrame: Math.min(Math.max(0, total - 1), Math.round(e.t * fps)), volume: VOL[e.kind] }));
  if (kept.length) changes.push({ code: 'SFX_PLANNED', count: kept.length });
  return changes;
}

// End keyframes must never pass the scene duration (VideoValidator), so round down.
const floor3 = (x) => Math.floor(x * 1000 + 1e-9) / 1000;
const envKey = (s) => JSON.stringify(s?.environment ?? null);
function loopEnding(video) {
  const scenes = [...(video?.scenes ?? [])].sort((a, b) => a.start - b.start);
  if (scenes.length < 2) return [];
  const first = scenes[0], last = scenes[scenes.length - 1];
  const fc = first.camera, lc = last.camera;
  if (!fc?.position || !lc?.position || last.anatomicalJourney || envKey(first) !== envKey(last)) return [];
  const d = last.end - last.start;
  const tracks = lc.tracks ?? [];
  if (tracks.some((t) => t.property === 'position' && t.keyframes?.some((k) => k.time > d - 1.2))) return [];
  const settle = Math.min(1.2, d / 2), t0 = r3(d - settle);
  const pos = tracks.find((t) => t.property === 'position');
  const look = fc.lookAt ?? lc.lookAt;
  const next = tracks.filter((t) => t.property !== 'position' && t.property !== 'lookAt');
  const startPos = pos ? pos.keyframes.filter((k) => k.time <= t0) : [{ time: 0, value: lc.position }];
  const from = (startPos[startPos.length - 1] ?? { value: lc.position }).value;
  next.push({ property: 'position', keyframes: [...startPos.length ? startPos : [{ time: 0, value: lc.position }], ...(t0 > (startPos[startPos.length - 1]?.time ?? 0) ? [{ time: t0, value: from }] : []), { time: floor3(d), value: fc.position, easing: 'easeInOut' }] });
  if (look && lc.lookAt) next.push({ property: 'lookAt', keyframes: [{ time: 0, value: lc.lookAt }, { time: t0, value: lc.lookAt }, { time: floor3(d), value: look, easing: 'easeInOut' }] });
  last.camera = { ...lc, tracks: next };
  return [{ scene: last.id, code: 'LOOP_ENDING', to: fc.position }];
}

// Default cover: scene 1 at the hook text midpoint (subject visible from frame 0, hook text on screen).
function coverFrame(video) {
  const fps = video?.fps ?? 30;
  const t = video?.hookText ? (video.hookText.start + video.hookText.end) / 2 : Math.min(1, (video?.duration ?? 1) / 2);
  const frame = Math.round(t * fps);
  return { frame, timeSec: r3(frame / fps), thumbOffsetMs: Math.round(frame / fps * 1000), reason: video?.hookText ? 'hookText' : 'opening', text: video?.hookText?.text ?? null };
}

// Optional refinement from objective pixel metrics: [{time, luma, contrast, edges, subtitleOccupancy}] (0–1).
function pickCover(candidates) {
  const score = (c) => (c.luma >= 0.2 && c.luma <= 0.75 ? 1 : 0) * 2 + (c.contrast ?? 0) * 2 + (c.edges ?? 0) - (c.subtitleOccupancy ?? 0);
  const ok = (candidates ?? []).filter((c) => Number.isFinite(c?.time) && Number.isFinite(c?.luma));
  if (!ok.length) return null;
  return ok.reduce((a, b) => (score(b) > score(a) + 1e-9 ? b : a));
}

function finish(raw, request) {
  const video = raw?.video ?? raw;
  if (!Array.isArray(video?.scenes)) return { changes: [], cover: null };
  const changes = [...hookText(video, request), ...planSfx(video), ...loopEnding(video), ...require('./motif-direction.cjs').loopPose(video)];
  return { changes, cover: coverFrame(video) };
}

module.exports = { finish, hookText, hookPhrase, planSfx, loopEnding, coverFrame, pickCover, MUSIC_MAX };
