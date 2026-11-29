'use strict';
// Retention direction: deterministic, topic-agnostic repairs applied after camera framing.
// 1) firstFrameInAction: scene 1 opens with the camera already moving, the topic subject visible and the actor mid-gesture.
// Entity tracks are relative to the entity start (TimelineEngine.resolveFrame).
// 2) antiStatic: an actor never holds the same action/gaze for more than ~2 s.
// 3) themeAccent: one accent colour per video, seeded by the title hash (no unseeded randomness).
const ACCENTS = ['#22d3ee', '#f59e0b', '#a3e635', '#f472b6', '#38bdf8', '#fb7185', '#34d399', '#facc15'];
const GESTURES_3D = ['explain', 'think', 'point', 'explain', 'talk'];
const GESTURES_2D = ['talk', 'point', 'thumbsUp', 'talk'];
const QUIET = new Set([undefined, 'idle', 'talk']);
const HOLD = 2;

const r3 = (v) => v.map((x) => Math.round(x * 1000) / 1000);
function hash(text) { let h = 2166136261; for (const c of String(text ?? '')) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
const accentFor = (title) => ACCENTS[hash(title) % ACCENTS.length];
const dur = (s) => s.end - s.start;
const hasTrack = (e, prop) => (e.tracks ?? []).some((t) => t.property === prop);
const isActor = (e) => e.type === 'character';
const isSubject = (e) => !['character', 'text', 'particles'].includes(e.type);

function themeAccent(video) {
  const accent = accentFor(video?.title ?? video?.id);
  const changes = [];
  for (const s of video?.scenes ?? []) if (s.accent === undefined) { s.accent = accent; changes.push({ scene: s.id, code: 'THEME_ACCENT', after: accent }); }
  return changes;
}

// Camera: start slightly offset from the director's framing and settle onto it with easeOut (non-zero speed at frame 0).
function movingCamera(s) {
  const cam = s.camera ?? {};
  if (cam.tracks?.some((t) => t.property === 'position')) return null;
  const target = cam.lookAt ?? (cam.target ? [cam.target[0], cam.target[1] + 1.7, cam.target[2]] : [0, 1.7, 0]);
  const end = cam.position ?? (cam.target ? [cam.target[0], cam.target[1] + 2.8, cam.target[2] + 8] : [0, 2.8, 8]);
  const d = [end[0] - target[0], end[1] - target[1], end[2] - target[2]];
  const dist = Math.hypot(...d) || 1;
  // lateral unit vector (perpendicular to view on the ground plane)
  const lat = Math.hypot(d[0], d[2]) > 1e-6 ? [d[2] / Math.hypot(d[0], d[2]), 0, -d[0] / Math.hypot(d[0], d[2])] : [1, 0, 0];
  const start = r3([end[0] + lat[0] * dist * 0.05 + (d[0] / dist) * dist * 0.04, end[1] + (d[1] / dist) * dist * 0.04, end[2] + lat[2] * dist * 0.05 + (d[2] / dist) * dist * 0.04]);
  const settle = Math.min(3, dur(s));
  s.camera = { ...cam, position: end, lookAt: target, tracks: [...(cam.tracks ?? []), { property: 'position', keyframes: [{ time: 0, value: start }, { time: settle, value: r3(end), easing: 'easeOut' }] }] };
  delete s.camera.mode; delete s.camera.target; delete s.camera.duration;
  return { scene: s.id, code: 'FIRST_FRAME_CAMERA_MOVING', from: start, to: r3(end) };
}

function firstFrameInAction(video) {
  const scenes = [...(video?.scenes ?? [])].sort((a, b) => a.start - b.start);
  const s = scenes[0];
  if (!s || !(dur(s) > 0)) return [];
  const changes = [];
  if (!s.anatomicalJourney) { const c = movingCamera(s); if (c) changes.push(c); }
  const subjects = (s.entities ?? []).filter(isSubject);
  if (subjects.length && !subjects.some((e) => (e.start ?? 0) === 0)) {
    const e = subjects.reduce((a, b) => ((a.start ?? 0) <= (b.start ?? 0) ? a : b));
    changes.push({ scene: s.id, entity: e.id, code: 'FIRST_FRAME_SUBJECT', before: e.start, after: 0 });
    e.start = 0;
  }
  for (const e of subjects) {
    if ((e.start ?? 0) !== 0) continue;
    const op = (e.tracks ?? []).find((t) => t.property === 'opacity');
    if (op && op.keyframes[0].time === 0 && typeof op.keyframes[0].value === 'number' && op.keyframes[0].value < 0.6) { changes.push({ scene: s.id, entity: e.id, code: 'FIRST_FRAME_SUBJECT_OPACITY', before: op.keyframes[0].value, after: 0.6 }); op.keyframes[0].value = 0.6; }
  }
  for (const e of (s.entities ?? []).filter(isActor)) {
    if ((e.start ?? 0) !== 0 || hasTrack(e, 'action') || !QUIET.has(e.props?.action) || e.props?.posture || e.props?.postureFrom || e.props?.bodyTouch || e.props?.locomotion) continue;
    const next = e.props?.visualStyle === 'cartoon3d' ? 'explain' : 'point';
    changes.push({ scene: s.id, entity: e.id, code: 'FIRST_FRAME_ACTION', before: e.props?.action ?? 'idle', after: next });
    e.props = { ...e.props, action: next };
  }
  return changes;
}

function antiStatic(video) {
  const changes = [];
  for (const s of video?.scenes ?? []) for (const e of (s.entities ?? []).filter(isActor)) {
    const a = e.start ?? 0, b = e.end ?? dur(s);
    const p = e.props ?? {};
    if (b - a <= HOLD + 0.5 || hasTrack(e, 'action') || !QUIET.has(p.action) && p.action !== 'explain' && p.action !== 'point') continue;
    if (p.posture || p.postureFrom || p.bodyTouch || p.handTarget || p.workout || p.locomotion) continue; // authored performance (a gait cycle drives arms and legs)
    const cartoon = p.visualStyle === 'cartoon3d';
    const cycle = cartoon ? GESTURES_3D : GESTURES_2D;
    const first = p.action && cycle.includes(p.action) ? cycle.indexOf(p.action) : 0;
    const keys = [];
    for (let t = 0, i = 0; t < b - a - 0.4; t += HOLD, i++) keys.push({ time: Math.round(t * 1000) / 1000, value: cycle[(first + i) % cycle.length], easing: 'step' });
    keys[0] = { time: keys[0].time, value: keys[0].value };
    e.props = { ...p, action: p.action ?? keys[0].value };
    e.tracks = [...(e.tracks ?? []), { property: 'action', keyframes: keys }];
    if (cartoon && !hasTrack(e, 'facing')) {
      const f0 = Number.isFinite(p.facing) ? p.facing : 0;
      const fk = [];
      for (let t = 0, i = 0; t <= b - a + 1e-9; t += HOLD, i++) fk.push({ time: Math.round(t * 1000) / 1000, value: Math.round((f0 + (i % 2 ? 0.22 : 0)) * 1000) / 1000, ...(i ? { easing: 'easeInOut' } : {}) });
      if (fk.length > 1) { e.props.facing = f0; e.tracks.push({ property: 'facing', keyframes: fk }); }
    }
    changes.push({ scene: s.id, entity: e.id, code: 'ANTI_STATIC', beats: keys.length });
  }
  return changes;
}

function direct(raw) {
  const video = raw?.video ?? raw;
  if (!Array.isArray(video?.scenes)) return [];
  return [...themeAccent(video), ...firstFrameInAction(video), ...antiStatic(video)];
}

module.exports = { direct, firstFrameInAction, antiStatic, themeAccent, accentFor, hash, ACCENTS };
