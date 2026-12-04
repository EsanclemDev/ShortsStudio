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
// los puntos (mundo) quedan bajo la caja real en cada frame desde que entra la cifra hasta el final; y: altura (punto en el eje) o lista de puntos
const clearFrom = (sc, band, y) => {
  const fig = sc.entities.find(e => e.type === 'figureCallout'), pos = sc.camera.tracks.find(t => t.property === 'position').keyframes, look = sc.camera.tracks.find(t => t.property === 'lookAt')?.keyframes ?? [{ time: 0, value: sc.camera.lookAt }];
  const pts = typeof y === 'number' ? [[0, y, 0]] : y;
  for (let f = Math.round(fig.start * FPS); f <= Math.floor((sc.end - sc.start) * FPS); f++) {
    const t = f / FPS, v = Math.min(...pts.map(q => frac(sample(pos, t), sample(look, t), q)));
    assert.ok(v >= band - 2 / 1920, `${sc.id} t=${t.toFixed(2)}: cabeza a ${Math.round(v * 1920)} px, caja hasta ${Math.round(band * 1920)} px`);
  }
  assert.ok(sc.end - sc.start - fig.start >= 0.8 - 1e-6, `${sc.id}: la cifra se ve ≥ 0,8 s`);
};
// coronilla 3D (en marcha, su envolvente del ciclo) y cejas, en mundo
const heads = (m, sc) => { const p = sc.entities.find(e => e.id === 'presenter').props, crown = (['run', 'walk'].includes(p.action) ? m.gaitCrown(p.action, p.facing) : [[0, m.HEAD_TOP, 0]]).map(q => [q[0], q[1] + m.LIFT, q[2]]); return { crown, face: crown.map(q => [q[0], q[1] - m.HAIR_3D, q[2]]) }; };
const passes = fn => { try { fn(); return true; } catch { return false; } };

test('cifra 3D vertical: con la caja real la cara nunca la pisa (la coronilla, si cabe) o figureClear avisa; la escena 2 (pulmones) la aplaza al plano cerrado', async () => {
  for (const slug of ['escaleras-reto-25-7-2', 'flato-al-correr']) {
    const { m, script, seen, v } = await build(slug);
    let clear = 0;
    v.scenes.forEach((sc, i) => {
      const b = script.beats[i]; if (!sc.entities.some(e => e.type === 'figureCallout')) return;
      if (seen.some(x => x.startsWith(`cifra ${sc.id}:`))) return;   // aviso explícito: no cabe sin alejar ni dejar la cifra < 0,8 s
      const band = m.figureBand(L, b.figure.label, b.figure.value, b.figure.unit), h = heads(m, sc);
      clearFrom(sc, band, h.face); if (passes(() => clearFrom(sc, band, h.crown))) clear++;
    });
    if (slug === 'flato-al-correr') assert.ok(clear >= 1, `${slug}: escenas con la coronilla libre: ${clear}`);
    const s2 = v.scenes[1].entities.find(e => e.type === 'figureCallout');
    assert.ok(s2.start >= v.scenes[1].camera.tracks[0].keyframes[1].time, `${slug}: la cifra de la escena 2 espera al acercamiento (${s2.start})`);
  }
});

test('cifra 3D con rótulo de dos líneas sobre primer plano de corazón (sentadilla e5, pump e3): tapa el pelo pero no la cara, sin aviso y sin alejar > HAIR_FAR', async () => {
  for (const [slug, n] of [['sentadilla-que-trabaja-de-verdad', 5], ['pump-biceps', 3]]) {
    const { m, script, seen, v } = await build(slug), sc = v.scenes[n - 1], b = script.beats[n - 1], band = m.figureBand(L, b.figure.label, b.figure.value, b.figure.unit), h = heads(m, sc);
    assert.deepStrictEqual(seen.filter(x => x.startsWith(`cifra ${sc.id}:`)), [], `${slug} e${n}: sin aviso`);
    clearFrom(sc, band, h.face);
    assert.ok(!passes(() => clearFrom(sc, band, h.crown)), `${slug} e${n}: la coronilla no cabía (sigue siendo el caso que se mide)`);
    // el plano cerrado se conserva: como mucho HAIR_FAR más lejos que con la misma cifra sin rótulo (la coronilla cabe alejando ≤ 2 %)
    const plain = JSON.parse(JSON.stringify(script)); delete plain.beats[n - 1].figure.label;
    const words = plain.beats.flatMap(x => x.text.split(/\s+/)).map((text, k) => ({ text, startMs: k * 330, endMs: k * 330 + 290 }));
    const warn = console.warn; console.warn = () => {}; let ref; try { ref = m.compose(plain, words, 'audio/test').scenes[n - 1]; } finally { console.warn = warn; }
    const far = c => { const p = c.tracks[0].keyframes[2].value, l = c.tracks[1].keyframes[2].value; return Math.hypot(...p.map((x, k) => x - l[k])); };
    assert.ok(far(sc.camera) <= m.HAIR_FAR * far(ref.camera) + 1e-9, `${slug} e${n}: alejamiento ${(far(sc.camera) / far(ref.camera)).toFixed(3)}`);
  }
});

test('GAIT_CROWN: envolvente de la coronilla del rig realista al correr y caminar (cartoonRig + realisticLegs, vía tsx)', async () => {
  const { execFileSync } = require('node:child_process'), root = path.join(__dirname, '..');
  const code = `import {cartoonRig,realisticLegs,realisticBackGap,LIMB_R} from './src/engine/characters/CartoonCharacter3D';import {bodyLook,REALISTIC_LEG_SCALE as K} from './src/engine/characters/Appearance';import {headCenterY,upperToLocal} from './src/engine/characters/BodyPosture';
const ap={realism:'realistic',age:'adult'},look=bodyLook(ap),kR=LIMB_R*look.limb*look.thigh*.78,gap=realisticBackGap(bodyLook({}).torso[1],look.torso[1]),c=headCenterY(look.head)+look.neck+.71*look.head;
const at=(action,s)=>{const r=cartoonRig({action,posture:'stand',appearance:ap},{t:s,ts:s,sceneT:s}),{legLift}=realisticLegs(r.pose,K,r.groundK??1,0,kR,gap),p=upperToLocal([0,c,0],r.upper);return [p[1]+legLift,p[2]];};
const out={stand:at('idle',0)[0]};for(const a of ['run','walk'])out[a]=Array.from({length:601},(_,f)=>at(a,f/300));console.log(JSON.stringify(out));`;
  const r = JSON.parse(execFileSync(process.execPath, [path.join(root, 'node_modules/tsx/dist/cli.mjs'), '-e', code], { cwd: root, encoding: 'utf8' }));
  const m = await load();
  for (const a of ['run', 'walk']) {
    const env = m.GAIT_CROWN[a].map(([dy, z]) => [r.stand + dy, z]);
    // ningún punto del ciclo queda por encima o por delante de la envolvente (1 mm), y la tabla es justa: su alto y su adelanto se alcanzan en el ciclo (5 mm)
    for (const [y, z] of r[a]) assert.ok(env.some(([ey, ez]) => y <= ey + 1e-3 && z <= ez + 1e-3), `${a}: (${y.toFixed(3)}, ${z.toFixed(3)}) fuera de la envolvente`);
    const ys = r[a].map(q => q[0]), zs = r[a].map(q => q[1]);
    assert.ok(Math.abs(Math.max(...env.map(q => q[0])) - Math.max(...ys)) < 5e-3 && Math.abs(Math.max(...env.map(q => q[1])) - Math.max(...zs)) < 5e-3, `${a}: envolvente justa`);
  }
  assert.ok(Math.abs(r.stand - (m.HEAD_TOP + m.LIFT)) < 0.01, `de pie: coronilla ${r.stand.toFixed(3)} = HEAD_TOP + LIFT`);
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
