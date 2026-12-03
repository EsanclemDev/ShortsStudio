'use strict';
// Parte objetiva (40/100) de la rúbrica visual@1. Reutiliza frame-evidence (píxeles) y scene-metrics (encuadre por proyección).
const path = require('node:path');
const { layout } = require('./studio.cjs');
const fe = require('../../desktop/frame-evidence.cjs');
const sm = require('../../desktop/scene-metrics.cjs');

// Texto fuera de la franja que tapan las plataformas destino. Devuelve los fallos concretos.
function safeZoneFailures(video, L) {
  const c = L.covered, fails = [], s = video.subtitles;
  if (s) {
    if ((s.position ?? 'bottom') === 'bottom' && (s.bottom ?? 350) < c.bottom) fails.push(`subtítulos a ${s.bottom ?? 350}px del borde inferior (< ${c.bottom})`);
    if (s.position === 'top' && (s.top ?? 300) < c.top) fails.push(`subtítulos a ${s.top}px del borde superior (< ${c.top})`);
  }
  if (video.seriesHeader) fails.push('seriesHeader en la franja superior tapada');
  if (video.hookText && video.width < video.height && 220 < c.top) fails.push('hook dentro de la franja superior');
  for (const sc of video.scenes) for (const e of sc.entities) {
    const l = e.layout; if (!l || !['figureCallout', 'studyChip', 'stamp', 'text'].includes(e.type)) continue;
    if (l.top !== undefined && l.top < c.top) fails.push(`${sc.id}/${e.id}: top ${l.top} < ${c.top}`);
    if (l.left !== undefined && l.left < c.left) fails.push(`${sc.id}/${e.id}: left ${l.left} < ${c.left}`);
  }
  return fails;
}

// La cabeza no se corta: ninguna muestra con el borde superior cortado ni sujeto fuera de cuadro.
function framing(video) {
  const m = sm.measureVideo(video), scenes = m.scenes.filter(s => s.evaluated);
  const bad = scenes.filter(s => s.outOfFrame > 0 || s.samples.some(x => x.outOfFrame || (x.edges || []).includes('top')));
  return { fraction: scenes.length ? 1 - bad.length / scenes.length : 0, bad: bad.map(s => s.scene) };
}

/** Fin de la pregunta del hook: end de la palabra que cierra la primera frase (la 1.ª o 2.ª si ésta es la que acaba en '?'); falla si pasa de 1,5 s. Palabras: subtitles.words o public/<subtitles.src> (startMs/endMs). */
function hookTiming(video) {
  let words = video.subtitles?.words;
  if (!words && video.subtitles?.src) { try { words = JSON.parse(require('node:fs').readFileSync(path.resolve(__dirname, '../../public', video.subtitles.src), 'utf8')); } catch { /* sin fichero: se informa abajo */ } }
  if (!words?.length) return video.hookText?.text ? { ok: false, end: null, detail: 'sin tiempos de palabras' } : { ok: true, end: null, detail: 'sin locución' };
  const ends = words.filter(w => /[.?!…]["»)]*$/.test(w.text)).slice(0, 2), w = ends.find(x => /\?/.test(x.text)) ?? ends[0] ?? words.at(-1);
  const end = w.endMs / 1000;
  return { ok: end <= 1.5, end, detail: end <= 1.5 ? `el hook acaba en ${end.toFixed(2)} s` : `la pregunta del hook acaba en ${end.toFixed(2)} s (> 1,5 s)` };
}

/** @returns {{score:number, max:40, criteria:Record<string,{points:number,max:number,detail:any}>}} */
function objective({ video, vcDir, platforms, aspect }) {
  const L = layout(aspect ?? (video.width < video.height ? '9:16' : '16:9'), platforms);
  const report = require(path.resolve(vcDir, 'visual-report.json'));
  // visual-check ya escaneó estos frames; informes antiguos sin filas se reescanean.
  const px = report.pixelEvidence?.available && Array.isArray(report.pixelEvidence.rows) ? report.pixelEvidence : fe.scan(vcDir, report.frames), pxIssues = px.available ? fe.assess(px.rows) : [{ code: 'PIXEL_UNAVAILABLE' }];
  const black = pxIssues.filter(i => /^PIXEL_/.test(i.code ?? ''));
  const zones = safeZoneFailures(video, L), fr = framing(video);
  const fs = video.subtitles?.fontSize ?? 78, legible = fs >= 56 && video.subtitles?.emphasis === 'box';
  const criteria = {
    noBlack: { points: black.length ? 0 : 10, max: 10, detail: black.map(i => `${i.code} ${i.scene ?? ''}`) },
    safeZones: { points: Math.max(0, 10 - 3 * zones.length), max: 10, detail: zones },
    subjectFraming: { points: Math.round(10 * fr.fraction), max: 10, detail: fr.bad },
    legibility: { points: legible ? 10 : fs >= 48 ? 5 : 0, max: 10, detail: { fontSize: fs, emphasis: video.subtitles?.emphasis } },
  };
  return { score: Object.values(criteria).reduce((a, c) => a + c.points, 0), max: 40, criteria, checks: { hookTiming: hookTiming(video) }, layout: L.covered };
}

module.exports = { objective, hookTiming, safeZoneFailures, framing };

// CLI: node tools/studio/qa.cjs objective <props.json> <visual-check-dir> [plataformas,csv]
if (require.main === module) {
  const [cmd, propsFile, vcDir, plats] = process.argv.slice(2);
  if (cmd !== 'objective' || !propsFile || !vcDir) { console.error('Uso: node tools/studio/qa.cjs objective <props.json> <visual-check-dir> [youtube,instagram,tiktok]'); process.exit(2); }
  const props = JSON.parse(require('node:fs').readFileSync(propsFile, 'utf8'));
  const r = objective({ video: props.video ?? props, vcDir, platforms: (plats ?? 'youtube,instagram,tiktok').split(',') });
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.score === r.max && r.checks.hookTiming.ok ? 0 : 1);
}
