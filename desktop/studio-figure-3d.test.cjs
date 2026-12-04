'use strict';
// build.mjs: caja real de la cifra (figureBand) también en 3D vertical, y acercamiento adelantado (FIG_PUSH_END) cuando la cifra 2D no tendría hueco. Sin voz.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
const FPS = 30, tan = Math.tan(20 * Math.PI / 180);
const sample = (k, t) => { let i = k.findIndex(f => f.time > t); if (i < 0) return k.at(-1).value; if (i === 0) return k[0].value; const a = k[i - 1], b = k[i]; if (b.easing === 'step') return a.value; const u = (t - a.time) / (b.time - a.time), e = b.easing === 'easeInOut' ? u * u * (3 - 2 * u) : u; return a.value.map((v, j) => v + (b.value[j] - v) * e); };
const frac = (p, l, q) => { const f = l.map((n, j) => n - p[j]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2])), u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, j) => n - p[j]); return 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]) / tan / 2; };
const L = require('../tools/studio/studio.cjs').layout('9:16', ['youtube', 'instagram', 'tiktok']);
const build = async (slug, estilo) => {
  const m = await load(), script = JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/claude-studio/scripts', slug + '.json'), 'utf8'));
  if (estilo) script.estilo = estilo; else delete script.estilo;
  const words = script.beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 330, endMs: n * 330 + 290 }));
  const warn = console.warn, seen = []; console.warn = msg => seen.push(String(msg));
  try { return { m, script, seen, v: m.compose(script, words, 'audio/test') }; } finally { console.warn = warn; }
};
// lo alto de la cabeza (y del mundo) queda bajo la caja real en cada frame desde que entra la cifra hasta el final
const clearFrom = (sc, band, y) => {
  const fig = sc.entities.find(e => e.type === 'figureCallout'), pos = sc.camera.tracks.find(t => t.property === 'position').keyframes, look = sc.camera.tracks.find(t => t.property === 'lookAt')?.keyframes ?? [{ time: 0, value: sc.camera.lookAt }];
  for (let f = Math.round(fig.start * FPS); f <= Math.floor((sc.end - sc.start) * FPS); f++) {
    const t = f / FPS, v = frac(sample(pos, t), sample(look, t), [0, y, 0]);
    assert.ok(v >= band - 2 / 1920, `${sc.id} t=${t.toFixed(2)}: cabeza a ${Math.round(v * 1920)} px, caja hasta ${Math.round(band * 1920)} px`);
  }
  assert.ok(sc.end - sc.start - fig.start >= 0.8 - 1e-6, `${sc.id}: la cifra se ve ≥ 0,8 s`);
};

test('cifra 3D vertical: con la caja real la coronilla no la pisa o figureClear avisa; la escena 2 (pulmones) la aplaza al plano cerrado', async () => {
  for (const slug of ['escaleras-reto-25-7-2', 'flato-al-correr']) {
    const { m, script, seen, v } = await build(slug);
    let clear = 0;
    v.scenes.forEach((sc, i) => {
      const b = script.beats[i]; if (!sc.entities.some(e => e.type === 'figureCallout')) return;
      if (seen.some(x => x.startsWith(`cifra ${sc.id}:`))) return;   // aviso explícito: no cabe sin alejar > 2 % ni dejar la cifra < 0,8 s
      clearFrom(sc, m.figureBand(L, b.figure.label, b.figure.value, b.figure.unit), m.HEAD_TOP + m.LIFT); clear++;
    });
    assert.ok(clear >= 1, `${slug}: escenas con cifra libres: ${clear}`);
    const s2 = v.scenes[1].entities.find(e => e.type === 'figureCallout');
    assert.ok(s2.start >= v.scenes[1].camera.tracks[0].keyframes[1].time, `${slug}: la cifra de la escena 2 espera al acercamiento (${s2.start})`);
  }
});

test('cifra 2D sin hueco (flato e4): el acercamiento empieza antes (FIG_PUSH_END) y la cifra se ve ≥ 0,8 s con el pelo fuera; las escenas con hueco no cambian', async () => {
  const { m, script, seen, v } = await build('flato-al-correr', '2d');
  assert.deepStrictEqual(seen.filter(x => x.startsWith('cifra')), [], 'sin avisos de cifra');
  const sc = v.scenes[3], d = sc.end - sc.start;
  assert.strictEqual(sc.camera.tracks[0].keyframes[1].time, Math.round(m.FIG_PUSH_END(d) * 1000) / 1000, 'escena 4: acercamiento adelantado');
  v.scenes.forEach((s, i) => { const b = script.beats[i]; if (s.entities.some(e => e.type === 'figureCallout')) clearFrom(s, m.figureBand(L, b.figure.label, b.figure.value, b.figure.unit), m.FACE_2D.hairTop - 0.4); });
  // caminata 2D: la escena 1 acerca después de FIG_PUSH_END pero su cifra ya cabía: no se adelanta
  const c = await build('caminata-japonesa', '2d'), s1 = c.v.scenes[0];
  assert.ok(s1.camera.tracks[0].keyframes[1].time > c.m.FIG_PUSH_END(s1.end - s1.start) + 0.5, 'caminata e1 sin adelantar');
});
