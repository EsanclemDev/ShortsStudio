'use strict';
// build.mjs: G4 (gestos tras adelantar el CTA, ctaClear) y caja real de la cifra 2D (figureBand + figureClear), sin voz.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);
const { keepGestures } = require('./camera-director.cjs');
const FPS = 30, tan = Math.tan(20 * Math.PI / 180);
const sample = (k, t) => { let i = k.findIndex(f => f.time > t); if (i < 0) return k.at(-1).value; if (i === 0) return k[0].value; const a = k[i - 1], b = k[i]; if (b.easing === 'step') return a.value; const u = (t - a.time) / (b.time - a.time), e = b.easing === 'easeInOut' ? u * u * (3 - 2 * u) : u; return a.value.map((v, j) => v + (b.value[j] - v) * e); };
const frac = (p, l, q) => { const f = l.map((n, j) => n - p[j]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2])), u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, j) => n - p[j]); return 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]) / tan / 2; };
const L = require('../tools/studio/studio.cjs').layout('9:16', ['youtube', 'instagram', 'tiktok']);

// Escena de cierre de 6 s: la cámara empieza pegada al personaje (la mano del point no cabe), se aleja a los 2,2–3 s y a los 4,6 s sube y mira hacia abajo,
// lo que saca de su franja un punto de control lejano (q): el CTA (en 3,5 s) se adelanta al tramo libre anterior.
const closing = (style, keys) => ({ id: 'scene-9', start: 10, end: 16, entities: [
  { id: 'presenter', type: 'character', start: 0, props: { visualStyle: style, action: keys[0].value, size: 3.4, position: [0, 0, 0] }, tracks: [{ property: 'action', keyframes: keys }] },
  { id: 'cta', type: 'text', start: 3.5, props: { text: 'Envíaselo a quien lo necesite', fontSize: 84 }, layout: { top: 260 } }],
  camera: { mode: 'static', position: [0, 1.6, 1.5], lookAt: [0, 1.6, 0], tracks: [{ property: 'position', keyframes: [{ time: 0, value: [0, 1.6, 1.5] }, { time: 2.2, value: [0, 1.6, 1.5], easing: 'linear' },
    { time: 3, value: [0, 1.6, 7], easing: 'easeInOut' }, { time: 4.6, value: [0, 1.6, 7], easing: 'linear' }, { time: 5.2, value: [0, 6, 7], easing: 'easeInOut' }, { time: 6, value: [0, 6, 7], easing: 'linear' }] }] } });
const Q = [[0, 2, -20]], BAND = 0.3;
const handCut = (sc, a, t) => !!keepGestures({ ...sc, camera: { ...sc.camera, position: sample(sc.camera.tracks[0].keyframes, t), tracks: [] },
  entities: sc.entities.map(e => e.type === 'character' ? { ...e, props: { ...e.props, action: a }, tracks: [] } : e) }, 9 / 16, true);

test('G4 2D: adelantar el point no borra el gesto intermedio; cede mientras se lee el CTA y sigue después', async () => {
  const { ctaClear } = await load();
  const sc = closing('cartoon2d', [{ time: 0, value: 'idle' }, { time: 3.2, value: 'thumbsUp', easing: 'step' }, { time: 3.5, value: 'point', easing: 'step' }]);
  const end = ctaClear(sc, BAND, Q), cta = sc.entities.find(e => e.id === 'cta'), k = sc.entities[0].tracks[0].keyframes;
  assert.ok(cta.start < 3.5 && end > cta.start, `el CTA se adelanta (${cta.start})`);
  const pt = k.find(f => f.value === 'point'), up = k.find(f => f.value === 'thumbsUp');
  assert.strictEqual(pt.time, cta.start, '2D: el point entra con el CTA');
  assert.ok(up, 'el thumbsUp sigue');
  assert.ok(up.time >= pt.time + 1 && up.time >= end - 0.3 - 1e-9, `cede al point mientras el CTA se lee (${up.time})`);
  assert.ok(6 - up.time >= 0.6, 'le quedan ≥ 0,6 s');
  assert.deepStrictEqual(k.map(f => f.time), [...k.map(f => f.time)].sort((a, b) => a - b), 'claves ordenadas');
});

test('G4: un gesto intermedio que de verdad se solapa (le quedarían < 0,6 s) se quita', async () => {
  const { ctaClear } = await load();
  const sc = closing('cartoon2d', [{ time: 0, value: 'idle' }, { time: 3.2, value: 'thumbsUp', easing: 'step' }, { time: 3.5, value: 'point', easing: 'step' }, { time: 4.5, value: 'idle', easing: 'step' }]);
  ctaClear(sc, BAND, Q);
  const k = sc.entities[0].tracks[0].keyframes;
  assert.deepStrictEqual(k.map(f => f.value), ['idle', 'point', 'idle'], JSON.stringify(k));
});

test('G4 3D: el point adelantado sólo entra cuando su mano cabe con la cámara final (keepGestures frame a frame)', async () => {
  const { ctaClear } = await load();
  const sc = closing('cartoon3d', [{ time: 0, value: 'talk' }, { time: 3.2, value: 'explain', easing: 'step' }, { time: 3.5, value: 'point', easing: 'step' }]);
  ctaClear(sc, BAND, Q);
  const cta = sc.entities.find(e => e.id === 'cta'), k = sc.entities[0].tracks[0].keyframes, n = k.findIndex(f => f.value === 'point'), pt = k[n];
  assert.ok(handCut(sc, 'point', cta.start), 'premisa: en el inicio del CTA la cámara aún está pegada y la mano no cabe');
  assert.ok(pt.time > cta.start && pt.time < 3.5, `el point entra más tarde que el CTA y antes que antes (${cta.start} → ${pt.time})`);
  for (let t = pt.time; t < (k[n + 1]?.time ?? 6); t += 1 / FPS) assert.ok(!handCut(sc, 'point', t), `mano del point cortada en ${t.toFixed(2)} s`);
  const ex = k.find(f => f.value === 'explain');
  assert.ok(ex && ex.time >= pt.time + 1, 'el gesto intermedio sigue tras el point');
  for (let t = ex.time; t < 6; t += 1 / FPS) assert.ok(!handCut(sc, 'explain', t), `mano del gesto intermedio cortada en ${t.toFixed(2)} s`);
});

test('figureBand: alto real de la caja (medido en Chromium: Arial Black, rótulo a 56 px por línea) y figureFontSize sincronizado con EditorialChips.tsx', async () => {
  const { figureBand } = await load();
  const ts = fs.readFileSync(path.join(__dirname, '../src/engine/effects/screen/EditorialChips.tsx'), 'utf8').match(/export const figureFontSize=([\s\S]*?\n\};)/);
  assert.ok(ts, 'figureFontSize en EditorialChips.tsx');
  const fontTs = new Function('return ' + ts[1].replace(/:\s*number|:\s*string/g, '').replace(/unit\?/, 'unit').replace(/;\s*$/, ''))();
  for (const [v, u] of [['9', '%'], ['246', 'personas'], ['8.000', 'pasos/día'], ['-24', '%'], ['1,4', 'kg'], ['70–85', '%']])
    assert.strictEqual(Math.round(figureBand(L, '', v, u) * 1920), L.figure.top + Math.ceil(1.026 * fontTs(v, u)) + 40 + 24, `${v} ${u}`);
  // medidas reales (caja del número 190 px → 235; 150 → 194) y líneas del rótulo en 920 px
  assert.strictEqual(Math.round(figureBand(L, '', '9', '%') * 1920) - 24 - L.figure.top, 235);
  assert.strictEqual(Math.round(figureBand(L, '', '12345') * 1920) - 24 - L.figure.top, 194);
  for (const [label, lines] of [['Capacidad aeróbica al caminar', 1], ['Caminata continua: mejora menor', 2], ['mortalidad total en corredores', 1], ['El peso sube el finde, baja entre semana', 2], ['Persona de 70 kg', 1]])
    assert.strictEqual(Math.round((figureBand(L, label, '9', '%') - figureBand(L, '', '9', '%')) * 1920), 12 + 56 * lines, label);
});

test('cifra 2D (caminata, escena con acercamiento): el pelo no pisa la caja real de la cifra en ningún frame en que se ve', async () => {
  const { compose, figureBand, FACE_2D } = await load();
  const script = JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/claude-studio/scripts/caminata-japonesa.json'), 'utf8'));
  const words = script.beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 330, endMs: n * 330 + 290 }));
  const warn = console.warn, seen = []; console.warn = m => seen.push(String(m));
  let v; try { v = compose(script, words, 'audio/test'); } finally { console.warn = warn; }
  let checked = 0, moved = 0;
  v.scenes.forEach((sc, i) => {
    const fig = sc.entities.find(e => e.type === 'figureCallout'), b = script.beats[i]; if (!fig) return;
    if (seen.some(m => m.startsWith(`cifra ${sc.id}:`))) return;   // aviso explícito: no cabe sin acortar la cifra a < 0,8 s
    const band = figureBand(L, b.figure.label, b.figure.value, b.figure.unit), pos = sc.camera.tracks.find(t => t.property === 'position').keyframes, look = sc.camera.tracks.find(t => t.property === 'lookAt')?.keyframes ?? [{ time: 0, value: sc.camera.lookAt }];
    const at = Math.max(0.15, (words.find(w => w.startMs / 1000 >= sc.start && w.text.replace(/\D/g, '') === b.figure.at.replace(/\D/g, ''))?.startMs ?? 0) / 1000 - sc.start);
    if (fig.start > at + 1e-6) moved++;
    for (let f = Math.round(fig.start * FPS); f <= Math.floor((sc.end - sc.start) * FPS); f++) {
      const t = f / FPS, y = frac(sample(pos, t), sample(look, t), [0, FACE_2D.hairTop - 0.4, 0]);
      assert.ok(y >= band - 2 / 1920, `${sc.id} t=${t.toFixed(2)}: pelo a ${Math.round(y * 1920)} px, caja hasta ${Math.round(band * 1920)} px`);
    }
    checked++;
  });
  assert.ok(checked >= 4, `escenas con cifra comprobadas: ${checked}`);
  assert.ok(moved >= 1, 'alguna cifra espera a que el acercamiento deje libre su caja');
});
