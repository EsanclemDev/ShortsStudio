'use strict';
// build.mjs → organPush en escenas 3D con marcha: el plano cerrado deja la coronilla del ciclo (gaitCrown), no la de pie, bajo su franja (o, con la cifra
// tapando el pelo, las cejas). Sin voz: palabras sintéticas como studio-figure-3d.test.cjs.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
const FPS = 30, tan = Math.tan(20 * Math.PI / 180);
const sample = (k, t) => { let i = k.findIndex(f => f.time > t); if (i < 0) return k.at(-1).value; if (i === 0) return k[0].value; const a = k[i - 1], b = k[i]; if (b.easing === 'step') return a.value; const u = (t - a.time) / (b.time - a.time), e = b.easing === 'easeInOut' ? u * u * (3 - 2 * u) : u; return a.value.map((v, j) => v + (b.value[j] - v) * e); };
const frac = (p, l, q) => { const f = l.map((n, j) => n - p[j]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2])), u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, j) => n - p[j]); return 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]) / tan / 2; };
const L = require('../tools/studio/studio.cjs').layout('9:16', ['youtube', 'instagram', 'tiktok']);
const build = async slug => {
  const m = await load(), script = JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/claude-studio/scripts', slug + '.json'), 'utf8')); delete script.estilo;
  const words = script.beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 330, endMs: n * 330 + 290 }));
  const warn = console.warn; console.warn = () => {};
  try { return { m, script, v: m.compose(script, words, 'audio/test') }; } finally { console.warn = warn; }
};
// px (sobre 1920) que queda el punto bajo la franja en el peor frame del plano cerrado (desde su llegada hasta el final)
const margin = (sc, band, q) => {
  const pos = sc.camera.tracks.find(t => t.property === 'position').keyframes, look = sc.camera.tracks.find(t => t.property === 'lookAt').keyframes;
  let v = Infinity; for (let f = Math.ceil(pos.at(-2).time * FPS); f <= Math.floor((sc.end - sc.start) * FPS); f++) v = Math.min(v, frac(sample(pos, f / FPS), sample(look, f / FPS), q));
  return (v - band) * 1920;
};

test('3D en marcha con acercamiento: la coronilla del ciclo queda bajo su franja (antes −4/−5 px), o las cejas si la cifra tapa el pelo', async () => {
  const must = { 'escaleras-reto-25-7-2': [2], 'caminata-japonesa': [1, 6], 'flato-al-correr': [], 'ahogo-al-empezar-a-correr': [] };
  for (const slug of Object.keys(must)) {
    const { m, script, v } = await build(slug);
    v.scenes.forEach((sc, i) => {
      const p = sc.entities.find(e => e.id === 'presenter')?.props, b = script.beats[i];
      if (!p || !['run', 'walk'].includes(p.action) || !sc.entities.some(e => e.type === 'anatomy')) return;
      const band = b.figure ? m.figureBand(L, b.figure.label, b.figure.value, b.figure.unit) : i === 0 ? m.hookBand(script.hook) : 0.12;
      const [g] = m.gaitCrown(p.action, p.facing ?? 0), crown = [g[0], g[1] + m.LIFT, g[2]], brows = [g[0], g[1] + m.LIFT - m.HAIR_3D, g[2]];
      const c = margin(sc, band, crown), e = margin(sc, band, brows);
      if (must[slug].includes(i + 1)) assert.ok(c >= -1, `${slug} e${i + 1}: coronilla en marcha a ${c.toFixed(1)} px de la franja`);
      else assert.ok(c >= -1 || e >= -1, `${slug} e${i + 1}: coronilla ${c.toFixed(1)} px, cejas ${e.toFixed(1)} px`);
    });
  }
});


// hookFit (plano entero: el del hookText en la escena 1 y el de apertura de las escenas con desplazamiento): hookY incluye la coronilla del ciclo junto a la de pie.
// Antes la de marcha entraba 11–15 px en la franja (ahogo e3, caminata e2/e6) y 9 px bajo la cifra (escaleras e2, perder-grasa e4).
const fullHold = sc => { const pos = sc.camera.tracks.find(t => t.property === 'position').keyframes; return pos[1] && pos[1].value.every((v, j) => v === pos[0].value[j]) ? pos[1].time : 0; };
const holdMargin = (sc, band, q, t1) => {
  const pos = sc.camera.tracks.find(t => t.property === 'position').keyframes, look = sc.camera.tracks.find(t => t.property === 'lookAt')?.keyframes ?? [{ time: 0, value: sc.camera.lookAt }];
  let v = Infinity; for (let f = 0; f <= Math.floor(t1 * FPS); f++) v = Math.min(v, frac(sample(pos, f / FPS), sample(look, f / FPS), q));
  return (v - band) * 1920;
};
const dist = sc => { const p = sc.camera.tracks[0].keyframes[0].value, l = sc.camera.tracks.find(t => t.property === 'lookAt')?.keyframes[0].value ?? sc.camera.lookAt; return Math.hypot(...p.map((v, j) => v - l[j])); };

test('hookFit en marcha: el plano entero deja la coronilla del ciclo bajo su franja; sólo aleja o sube y las escenas sin marcha no cambian', async () => {
  const slugs = ['ahogo-al-empezar-a-correr', 'caminata-japonesa', 'escaleras-reto-25-7-2', 'flato-al-correr', 'perder-grasa-bascula'];
  let checked = 0;
  for (const slug of slugs) {
    const { m, script, v } = await build(slug);
    // referencia: la misma composición con la coronilla del ciclo igual a la de pie (comportamiento previo a la marcha)
    const saved = { ...m.GAIT_CROWN }; let ref;
    try { m.GAIT_CROWN.run = [[0, 0]]; m.GAIT_CROWN.walk = [[0, 0]]; ref = (await build(slug)).v; } finally { Object.assign(m.GAIT_CROWN, saved); }
    v.scenes.forEach((sc, i) => {
      const p = sc.entities.find(e => e.id === 'presenter')?.props;
      // el cierre con bucle (loopBack) acaba en el plano de la escena 1: si ésta va en marcha, lo hereda
      const loopsGait = i === v.scenes.length - 1 && ['run', 'walk'].includes(v.scenes[0].entities.find(e => e.id === 'presenter')?.props.action);
      if (!p || !['run', 'walk'].includes(p.action)) return loopsGait || assert.deepStrictEqual(sc, ref.scenes[i], `${slug} e${i + 1} (${p?.action}): sin marcha, idéntica`);
      assert.ok(dist(sc) >= dist(ref.scenes[i]) - 1e-9, `${slug} e${i + 1}: el plano entero no se acerca`);
      const t1 = i === 0 && !sc.entities.some(e => e.type === 'anatomy') ? v.hookText.end : fullHold(sc); if (!t1) return;
      const [g] = m.gaitCrown(p.action, p.facing ?? 0), crown = [g[0], g[1] + m.LIFT, g[2]], stand = [0, m.HEAD_TOP + m.LIFT, 0];
      // franja del plano entero: la del hook en la escena 1; si no, la de partida (0,12) o la de la cifra (0,27): la más baja que deje la coronilla de pie encima
      const bands = i === 0 ? [m.hookBand(script.hook)] : [0.12, 0.27], band = Math.max(...bands.filter(b => holdMargin(ref.scenes[i], b, stand, t1) >= -1));
      const c = holdMargin(sc, band, crown, t1); checked++;
      assert.ok(c >= -1, `${slug} e${i + 1}: coronilla del ciclo a ${c.toFixed(1)} px de la franja ${Math.round(band * 1920)} px`);
    });
  }
  assert.ok(checked >= 6, `planos enteros en marcha comprobados: ${checked}`);
});
