'use strict';
// build.mjs → compose(): con bucle (G3) el CTA (G4) se funde y no aparece en el último frame, para que empalme con el frame 0, y sigue legible ≥ 1,5 s;
// el hookText reaparece mientras sale el CTA.
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const load = () => import(pathToFileURL(path.join(__dirname, '../tools/claude-studio/build.mjs')).href);

const wordsOf = beats => beats.flatMap(b => b.text.split(/\s+/)).map((text, n) => ({ text, startMs: n * 300, endMs: n * 300 + 260 }));
const script = extra => ({ slug: 'test', title: 'Test', hook: '¿Por qué pasa?', ...extra, beats: [
  { text: '¿Por qué pasa esto?', action: 'talk' },
  { text: 'Tu corazón late más rápido cuando subes.', organ: 'heart', action: 'explain' },
  { text: 'Y al parar todo vuelve a la calma poco a poco, respira hondo y sigue.', action: 'talk' },
] });
const run = async s => { const { compose } = await load(); return compose(s, wordsOf(s.beats), 'audio/test'); };
// Fotogramas (locales a la escena) en los que se ve la entidad, con la misma regla que TimelineEngine (entityEndFrame).
const shownFrames = (v, sc, e) => { const f = t => Math.round(t * v.fps), n = f(sc.end) - f(sc.start), end = e.end === undefined || e.end >= sc.end - sc.start - 1e-6 ? n : Math.min(n, f(e.end));
  return { from: f(e.start ?? 0), to: end, n }; };

for (const estilo of ['3d', '2d']) {
  test(`G3+G4 ${estilo}: con bucle el CTA no está en el último frame y se ve ≥ 1,5 s`, async () => {
    const v = await run(script({ estilo })), sc = v.scenes.at(-1), cta = sc.entities.find(e => e.id === 'cta');
    const { from, n } = shownFrames(v, sc, cta), tr = cta.tracks?.find(t => t.property === 'opacity');
    assert.ok(tr && cta.props.opacity === 1, 'pista de opacidad del CTA');
    const [k1, k0] = tr.keyframes, last = (n - 1) / v.fps, t0 = from / v.fps;   // claves relativas al inicio de la entidad
    assert.ok(k0.value === 0 && t0 + k0.time <= last + 1e-6 && k0.time <= (cta.end ?? sc.end - sc.start) - t0 + 1e-6, `opacidad 0 en el último frame (${t0 + k0.time} > ${last})`);
    assert.ok(k1.value === 1 && k1.time >= 1.5, `CTA a opacidad completa ${k1.time.toFixed(2)} s`);
    // el hookText del frame 0 vuelve a la vez que sale el CTA (HookTextOverlay: de loopIn al último frame)
    const h = v.hookText, ctaOut = sc.start + t0 + k1.time;
    assert.ok(Math.abs(h.loopIn - ctaOut) < 1.5 / v.fps, `hookText vuelve en ${h.loopIn} (CTA sale en ${ctaOut})`);
    assert.ok(h.loopIn > h.end && h.loopIn < v.duration - 1 / v.fps, 'tras el hook inicial y antes del último frame');
  });

  test(`G4 ${estilo}: sin bucle (loop:false) el CTA llega hasta el final`, async () => {
    const v = await run(script({ estilo, loop: false })), sc = v.scenes.at(-1), cta = sc.entities.find(e => e.id === 'cta');
    assert.strictEqual(cta.end, undefined); assert.ok(!cta.tracks?.some(t => t.property === 'opacity'));
    assert.strictEqual(v.hookText.loopIn, undefined);
  });
}
