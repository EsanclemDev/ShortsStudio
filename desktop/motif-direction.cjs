'use strict';
// Motif direction: deterministic, topic-agnostic rules learned from comparing external and engine productions.
// 1) placeOverlays: data layers (meters, comparisons, numeric text) stay inside their scene and sit in the free
//    screen band that does not cover the main subject (actor/organ) nor the subtitle/hookText band.
// 2) motif: when the video is about a gait (correr, caminar…), the same cartoon3d presenter keeps that gait in every
//    scene whose actor has no authored performance; scenes that drop the recurring motif are reported (warning).
// 3) loopPose: the last scene's stride ends in the same gait phase as the first frame, so the loop replay is seamless.
const spatial = require('./spatial.cjs');
const { inferLocomotion, canonical } = require('./posture-intent.cjs');

const W = 1080, H = 1920, TEXT_TOP = 180;
const DATA = new Set(['meter', 'energyMeter', 'progressComparison', 'repCounter', 'diagram', 'chart', 'curve', 'graph']);
const QUIET = new Set([undefined, 'idle', 'talk', 'explain']);
const r2 = (x) => Math.round(x * 100) / 100;
const dur = (s) => s.end - s.start;
const isData = (e) => DATA.has(e.type) || e.type === 'text' && /\d/.test(String(e.props?.text ?? ''));
const live = (e) => (e.props?.opacity ?? 1) >= 0.15;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
// Screen y in [0,1] from the top (vertical FOV 40°), or null behind the camera.
function screenY(cam, p) {
  const back = unit(sub(cam.position, cam.lookAt)), right = unit(cross([0, 1, 0], back)), up = cross(back, right);
  const v = sub(p, cam.position), z = -dot(v, back);
  return z <= 0.05 ? null : 0.5 - dot(v, up) / (Math.tan(Math.PI / 9) * z) / 2;
}
// Camera poses the subject is seen from during the scene (static pose and every keyframe).
function cameraPoses(cam) {
  if (!Array.isArray(cam?.position) || !Array.isArray(cam?.lookAt)) return [];
  const pos = cam.tracks?.find((t) => t.property === 'position')?.keyframes?.map((k) => k.value) ?? [];
  const look = cam.tracks?.find((t) => t.property === 'lookAt')?.keyframes?.map((k) => k.value) ?? [];
  const out = [{ position: cam.position, lookAt: cam.lookAt }];
  for (let i = 0; i < Math.max(pos.length, look.length); i++) out.push({ position: pos[i] ?? pos[pos.length - 1] ?? cam.position, lookAt: look[i] ?? look[look.length - 1] ?? cam.lookAt });
  return out.filter((c) => Array.isArray(c.position) && Array.isArray(c.lookAt));
}
function subjectPoints(e) {
  if (e.type === 'character') return spatial.actorWorld(e, 'body', true);
  const p = e.props?.position;
  if (!Array.isArray(p)) return [];
  const r = (e.props?.scale ?? 1) * 0.6;
  return [[p[0], p[1] - r, p[2]], [p[0], p[1] + r, p[2]]];
}
// Vertical screen span [top, bottom] (0–1) covered by the main subjects, or null if it cannot be projected.
function subjectSpan(s) {
  const subjects = (s.entities ?? []).filter((e) => live(e) && (e.type === 'character' || e.type === 'anatomy' || e.type === 'generated'));
  const poses = cameraPoses(s.camera);
  if (!subjects.length || !poses.length) return null;
  let top = Infinity, bottom = -Infinity;
  for (const c of poses) for (const e of subjects) for (const p of subjectPoints(e)) {
    const y = screenY(c, p);
    if (y === null) continue;
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  return Number.isFinite(top) ? [Math.max(0, top), Math.min(1, bottom)] : null;
}
// Reserved bands: subtitles/hookText at the top (or subtitles at the bottom) plus the platform safe zone.
function reserved(video) {
  const t = video?.subtitles;
  const topText = Math.max(t?.position === 'top' ? (t.top ?? 220) + 300 : 0, video?.hookText ? TEXT_TOP + 200 : 0, 0.06 * H);
  const bottomText = Math.max(t && t.position !== 'top' ? 0.30 * H : 0, 0.20 * H);
  return { top: topText / H, bottom: 1 - bottomText / H };
}

function placeOverlays(raw) {
  const video = raw?.video ?? raw;
  const changes = [];
  const band = reserved(video);
  for (const s of video?.scenes ?? []) {
    const d = dur(s);
    if (!(d > 0)) continue;
    const data = (s.entities ?? []).filter(isData);
    if (!data.length) continue;
    // Scene-limited: a data layer never outlives its scene.
    for (const e of data) {
      if (Number.isFinite(e.start) && e.start >= d) { changes.push({ scene: s.id, entity: e.id, code: 'OVERLAY_SCENE_CLAMP', before: e.start, after: 0 }); e.start = 0; }
      if (Number.isFinite(e.end) && e.end > d) { changes.push({ scene: s.id, entity: e.id, code: 'OVERLAY_SCENE_CLAMP', before: e.end, after: r2(d) }); e.end = r2(d); }
    }
    const span = subjectSpan(s);
    if (!span) continue;
    const above = [band.top, Math.max(band.top, span[0])], below = [Math.min(band.bottom, span[1]), band.bottom];
    const free = (z) => Math.max(0, z[1] - z[0]);
    const zone = free(above) >= free(below) ? above : below;
    const room = free(zone) * H;
    if (room < 120) { changes.push({ scene: s.id, code: 'OVERLAY_NO_FREE_ZONE', warning: true, subject: span.map(r2) }); continue; }
    const groups = new Map();
    for (const e of data) { const k = e.group ?? e.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
    const slot = Math.floor(room / Math.max(1, groups.size));
    let i = 0;
    for (const [, items] of groups) {
      const height = Math.max(120, Math.min(320, slot - 16));
      const top = Math.round(zone[0] * H + i * slot + 8);
      const layout = { ...(items[0].layout ?? {}), top, left: 90, right: 90, height };
      delete layout.bottom;
      i++;
      const lt = items[0].layout?.top, lb = items[0].layout?.bottom;
      const curTop = Number.isFinite(lt) ? lt : Number.isFinite(lb) ? H - lb - (items[0].layout?.height ?? 200) : items[0].type === 'text' ? TEXT_TOP : H - 480 - 200;
      const curBottom = curTop + (items[0].layout?.height ?? 200);
      const overlaps = curTop < span[1] * H && curBottom > span[0] * H || curTop < band.top * H || curBottom > band.bottom * H;
      if (!overlaps) continue;
      for (const e of items) e.layout = { ...layout };
      changes.push({ scene: s.id, entity: items[0].id, code: 'OVERLAY_FREE_ZONE', before: { top: curTop }, after: { top, height }, subject: span.map(r2) });
    }
  }
  return changes;
}

const authored = (p) => p.locomotion || p.bodyTouch || p.handTarget || p.workout || p.postureFrom || p.posture && p.posture !== 'stand' || !QUIET.has(p.action);
function motif(video, input = {}) {
  const scenes = video?.scenes ?? [];
  const text = canonical([video?.title, input?.title, ...(input?.blocks ?? []).map((b) => `${b.narration ?? ''} ${b.visualIntent ?? ''}`)].filter(Boolean).join(' '));
  const actorsOf = (s) => (s.entities ?? []).filter((e) => e.type === 'character' && live(e));
  const moving = scenes.flatMap((s) => actorsOf(s).filter((e) => e.props?.locomotion?.gait && !e.props.locomotion.stopAt));
  const topicGait = inferLocomotion(text)?.gait;
  if (!topicGait && !moving.length) return [];
  const gait = moving[0]?.props.locomotion.gait ?? topicGait;
  const changes = [];
  const last = [...scenes].sort((a, b) => b.start - a.start)[0];
  for (const s of scenes) {
    const actors = actorsOf(s);
    if (!actors.length) {
      if (!s.anatomicalJourney) changes.push({ scene: s.id, code: 'MOTIF_MISSING', warning: true, message: 'Tema de acción corporal sin el presentador recurrente en esta escena' });
      continue;
    }
    if (actors.some((e) => e.props?.visualStyle !== 'cartoon3d')) { changes.push({ scene: s.id, code: 'MOTIF_STYLE', warning: true, message: 'El presentador recurrente debe ser cartoon3d' }); continue; }
    if (actors.length !== 1 || s === last) continue;
    const e = actors[0], p = e.props;
    if (authored(p) || (e.tracks ?? []).some((t) => t.property === 'action')) continue;
    delete p.posture;
    p.locomotion = { gait, start: 0, travel: 'inPlace' };
    if (p.action === 'explain' || p.action === 'talk') p.action = 'idle';
    if (p.facing === undefined) p.facing = 1.5708;
    changes.push({ scene: s.id, entity: e.id, code: 'MOTIF_GAIT', after: gait });
  }
  return changes;
}

// The cycle phase is (t - start) * cadence / 120 strides (Locomotion.ts). The first scene starts at phase 0;
// the last scene's cadence is nudged (≤ 8 %) so it ends on a whole number of strides.
const BASE_CADENCE = { walk: 110, jog: 160, run: 175 };
function loopPose(raw) {
  const video = raw?.video ?? raw;
  const scenes = [...(video?.scenes ?? [])].sort((a, b) => a.start - b.start);
  if (scenes.length < 2) return [];
  const loco = (s) => (s.entities ?? []).filter((e) => e.type === 'character').map((e) => e.props?.locomotion).find(Boolean);
  const a = loco(scenes[0]), b = loco(scenes[scenes.length - 1]);
  if (!a || !b || a.gait !== b.gait || (a.start ?? 0) > 0 || b.slowMotion?.length || a.slowMotion?.length) return [];
  const d = dur(scenes[scenes.length - 1]), T = Math.min(b.end ?? d, d) - (b.start ?? 0);
  if (!(T > 0.5) || (b.end ?? d) < d - 1e-3) return [];
  const c0 = b.cadence ?? (b.speed && b.strideLength ? b.speed * 120 / b.strideLength : BASE_CADENCE[b.gait]);
  const n = Math.max(1, Math.round(T * c0 / 120)), c = 120 * n / T;
  if (Math.abs(c - c0) / c0 > 0.08 || c < 40 || c > 220) return [];
  if (Math.abs(c - c0) < 1e-6) return [];
  if (b.speed && b.strideLength === undefined) b.strideLength = r2(b.speed * 120 / c0);
  b.cadence = r2(c);
  return [{ scene: scenes[scenes.length - 1].id, code: 'LOOP_POSE', before: r2(c0), after: b.cadence, strides: n }];
}

module.exports = { placeOverlays, motif, loopPose, subjectSpan, reserved, isData };
