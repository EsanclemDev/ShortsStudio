// Línea de producción de Claude (sin la app): guion JSON → voz → lipsync → props.json de ConfiguredVideo.
// Uso: node tools/claude-studio/build.mjs tools/claude-studio/scripts/<slug>.json
// La voz sólo se genera si no existe ya para ese mismo texto (no se gasta dos veces).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// El .ts vive en un paquete sin "type": Node avisa MODULE_TYPELESS_PACKAGE_JSON al importarlo; se silencia sólo ese aviso y sólo aquí.
const emitWarning = process.emitWarning;
process.emitWarning = (w, o, ...r) => (o?.code ?? r[0]) === 'MODULE_TYPELESS_PACKAGE_JSON' ? undefined : emitWarning.call(process, w, o, ...r);
const { groupSubtitleWords } = await import('../../src/engine/subtitles/subtitleGroups.ts').finally(() => { process.emitWarning = emitWarning; });   // misma agrupación que SubtitleEngine
const ROOT = path.resolve(import.meta.dirname, '../..');
const { captions } = require(path.join(ROOT, 'desktop/audio.cjs'));
const { place, BOUNDS, followBreath } = require(path.join(ROOT, 'desktop/cartoon-organ-placement.cjs'));
const { VOICE_MATEO } = require(path.join(ROOT, 'desktop/channels.cjs'));
const studio = require(path.join(ROOT, 'tools/studio/studio.cjs'));
const { estimateHook, estimateDuration } = require(path.join(ROOT, 'tools/studio/hook-estimate.cjs'));
const { keepGestures } = require(path.join(ROOT, 'desktop/camera-director.cjs'));
const spatial = require(path.join(ROOT, 'desktop/spatial.cjs'));
const CHANNEL = studio.channel('el-cuerpo-en-claro');

const FPS = 30, SIZE = 3.4, MODEL = 'eleven_v4';
// Personaje realista: piernas ×REALISTIC_LEG_SCALE (src/engine/characters/Appearance.ts) → el cuerpo de pie sube (1.45−1)·(HIP_Y−ANKLE_Y); órganos y cámara suben lo mismo.
export const REALISTIC_LEG_SCALE = 1.45, LIFT = ((REALISTIC_LEG_SCALE - 1) * (1.08 - 0.33) - 0.121) * SIZE / 3.4;   // 0.121: SOLE_DROP (RealisticShoe.ts), la suela apoya en el suelo
// climb realista: el personaje pisa siempre un peldaño, así que todo el cuerpo sube STAIR.rise·STAIR.base (BodyPosture.ts) por las piernas ×REALISTIC_LEG_SCALE
export const CLIMB_RISE = REALISTIC_LEG_SCALE * 0.2 * 1 * SIZE / 3.4;
const FLAT_DY = -0.4;   // el muñeco 2D tiene el pecho más bajo que el realista: la cámara baja
const ORGAN_DY = 0.15, ORGAN_DX = 0.04;   // el pecho del torso realista queda más alto que el del cartoon para el que se calibró place()
const ACTION = { talk: 'talk', explain: 'explain', point: 'point', think: 'explain', surprised: 'surprised', wave: 'wave', breathe: 'talk', nod: 'explain', shrug: 'surprised', thumbsUp: 'thumbsUp', flex: 'flex', bicepsCurl: 'bicepsCurl', exhausted: 'exhausted', celebrate: 'celebrate', drink: 'drink', run: 'run', walk: 'walk', climb: 'climb' };
const EXPRESSION = { neutral: 'neutral', happy: 'happy', surprised: 'surprised', worried: 'confused', thinking: 'focused', focused: 'focused' };
const ANIM = { heart: 'heartbeat', lungs: 'breathing', stomach: 'contract', intestines: 'contract', kidneys: 'float', brain: 'float' };
const GROW = { diaphragm: 1, lungs: 1, heart: 1, stomach: 1, kidneys: 1, intestines: 1, brain: 1 };   // tamaño anatómico: la legibilidad la da el acercamiento de cámara (organPush), no agrandar el órgano
const ACCENT = ['#FBBF24', '#38BDF8', '#F472B6', '#34D399', '#A78BFA', '#FB923C'];

const tokens = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

async function voice(script, dir) {
  const narration = script.beats.map(b => b.text).join(' ');
  const hash = crypto.createHash('sha256').update(narration + MODEL + VOICE_MATEO).digest('hex');
  const meta = path.join(dir, 'voice.json');
  if (fs.existsSync(meta) && JSON.parse(fs.readFileSync(meta, 'utf8')).hash === hash) return JSON.parse(fs.readFileSync(path.join(dir, 'captions.json'), 'utf8'));
  const h = estimateHook(narration);   // antes de gastar voz
  if (!h.ok) throw Error('Hook demasiado largo, no se genera voz: ' + h.detail);
  const du = estimateDuration(narration, script.variante); if (!du.ok) throw Error('Guion demasiado largo, no se genera voz: ' + du.detail);
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw Error('Falta ELEVENLABS_API_KEY en el entorno');
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_MATEO}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: narration, model_id: MODEL }), signal: AbortSignal.timeout(120000),
  });
  if (!r.ok) throw Error('ElevenLabs HTTP ' + r.status);
  const j = await r.json();
  const words = captions(j.alignment ?? j.normalized_alignment);
  fs.writeFileSync(path.join(dir, 'voice.mp3'), Buffer.from(j.audio_base64, 'base64'));
  fs.writeFileSync(path.join(dir, 'captions.json'), JSON.stringify(words));
  fs.writeFileSync(meta, JSON.stringify({ hash, model: MODEL, voice: VOICE_MATEO, chars: narration.length, created: new Date().toISOString() }));
  fs.appendFileSync('E:/Operaciones/COST_LEDGER.jsonl', JSON.stringify({ ts: new Date().toISOString(), canal: 'el-cuerpo-en-claro', trabajo: 'claude-studio/' + script.slug, proveedor: 'elevenlabs', tipo: 'real', caracteres: narration.length }) + '\n');
  return words;
}

// Reparte las palabras alineadas entre los beats contando tokens del texto de cada beat.
export function beatTimes(beats, words) {
  let w = 0;
  return beats.map(b => {
    const first = words[Math.min(w, words.length - 1)];
    w += tokens(b.text).length;
    const last = words[Math.min(w, words.length) - 1];
    return { start: first.startMs / 1000, end: last.endMs / 1000 };
  });
}

// Agranda el órgano alrededor de su centro visual: a tamaño anatómico no se lee en un móvil.
function enlarge(key, pl, f) {
  const [mn, mx] = BOUNDS[key], c = mn.map((n, i) => (n + mx[i]) / 2);
  return { ...pl, scale: pl.scale * f, position: pl.position.map((p, i) => p + c[i] * pl.scale * (1 - f) + (i === 2 ? (mx[2] - mn[2]) * pl.scale * (f - 1) / 2 : 0)) };
}

// Personaje 2D (Character3D, SVG viewBox -120,-50,840,1100): órganos dentro del pecho dibujado, por delante del plano. Mismo cálculo que placeOrgan (src/engine/anatomy/AnatomicalPlacement.ts), ampliado a todos los órganos del torso.
// estómago bajo la cúpula izquierda del diafragma (dentro de su ancho, sin asomar por encima): capturas/95-visceras-cupula
// orden de profundidad (z delantero = grosor·escala + .05, todos apoyan atrás en el mismo plano): cúpula > estómago > intestinos; lo fija desktop/flat-organ-order.test.cjs
const FLAT = { brain: ['head', .5, .40, .80, .65], lungs: ['torso', .5, .40, .62, .30], heart: ['torso', .55, .32, .26, .26], diaphragm: ['torso', .5, .52, .80, .10], stomach: ['torso', .59, .68, .36, .22], kidneys: ['torso', .5, .66, .70, .22], intestines: ['torso', .5, .82, .70, .30] };
export function placeFlat(key) {
  const [region, u, v, fw, fh] = FLAT[key], r = region === 'head' ? { x: 140, y: 75, w: 320, h: 290 } : { x: 200, y: 340, w: 200, h: 220 };
  const unit = SIZE / 1100, [mn, mx] = BOUNDS[key], dim = mx.map((n, i) => n - mn[i]), c = mx.map((n, i) => (n + mn[i]) / 2);
  const scale = 1.6 * Math.min(r.w * unit * fw / dim[0], r.h * unit * fh / dim[1]);   // 1,6: la región calibrada es menor que la camiseta dibujada   // 2,2: la región calibrada es más pequeña que la camiseta visible
  const target = [(r.x + u * r.w - 300) * unit, SIZE * .5 - .45 + (500 - r.y - v * r.h) * unit, dim[2] * scale / 2 + .05];
  return { position: target.map((n, i) => n - c[i] * scale), scale };
}
const T = t => Math.floor(t * 1000) / 1000;
// Fin del plano entero de apertura (3D con desplazamiento): kf = [entero, entero, pecho-cabeza o cerca, …]; kf[2] es la llegada al plano siguiente.
export const ORGAN_FADE = 0.35;
export const fullShotEnd = kf => kf[2]?.time ?? kf.at(-1).time;
// Palabra que nombra el órgano (sin acentos): la cámara se acerca justo cuando la voz lo dice.
const ORGAN_WORD = { lungs: /^pulmon/, heart: /^corazon/, stomach: /^estomago/, kidneys: /^rinon/, intestines: /^intestin/, diaphragm: /^diafragma/, brain: /^cerebr/ };
// Plano medio (pecho-cabeza, órgano a tamaño real) y acercamiento al órgano hasta ~1/4 de la altura de pantalla; nunca más cerca de 2,4 (la cara sigue en plano) (FOV vertical 40°).
// Pecho-cabeza: la coronilla (HEAD_TOP, antes de LIFT) queda bajo la franja reservada arriba (topFrac del alto; más con cifra en pantalla)
// y el órgano por encima de los subtítulos (≤ 62 % desde arriba). Con órganos bajos (riñones, intestino) el plano se abre lo justo en vez de cortar la cabeza.
export const HEAD_TOP = 2.7 * SIZE / 3.4;
// 3D realista: de la coronilla (HEAD_TOP) a lo alto de las cejas (RealisticHead: casquete de pelo hasta .71·head, cejas hasta ~.30·head; head .3196). Una franja
// superior puede tapar ese pelo pero no la cara (como el pelo del muñeco 2D). shortcut: medida para appearance adult; recalcular si cambia el pelo o la cabeza.
export const HAIR_3D = 0.13 * SIZE / 3.4;
export const HAIR_FAR = 1.06;   // alejamiento máximo del primer plano 3D para que la cifra tape sólo el pelo (sentadilla e5: 5,0 %; pump e3: 2,6 %)
// Coronilla 3D realista al caminar/correr (ciclo implícito de Locomotion.ts: cadera más baja con rebote e inclinación del tronco hacia delante): envolvente
// superior del ciclo como puntos [Δy, z] respecto a la coronilla de pie (HEAD_TOP), en unidades de personaje; z hacia donde mira (máximos de ambos sobre el ciclo).
// Correr la baja ≥ 0,034 (rebote 0,14) y la adelanta ≤ 0,27; caminar la sube 0,02 (cadera a 1,07). shortcut: medida con cartoonRig (studio-figure-3d.test.cjs la recalcula con tsx); recalcular si cambia BASE de Locomotion.
export const GAIT_CROWN = { run: [[-0.034, 0.270]], walk: [[0.022, 0.084]] };
export const gaitCrown = (action, facing = 0) => (GAIT_CROWN[action] ?? [[0, 0]]).map(([dy, z]) => [z * SIZE / 3.4 * Math.sin(facing), HEAD_TOP + dy * SIZE / 3.4, z * SIZE / 3.4 * Math.cos(facing)]);
// Muñeco 2D (Character3D): plano de alto SIZE centrado en SIZE/2−0,45 que cubre el viewBox y∈[−50,1050]; las puntas del pelo llegan a y≈28 y
// la QA (spatial.actorShape) mide la cabeza hasta 0,94·SIZE−0,45 (y≈16, margen de rebote): se usa esa. En coordenadas de organPush (antes de FLAT_DY).
// Su cabeza es enorme: la franja superior (interfaz de la app, cifra) puede tapar las puntas del pelo pero no la cara, que empieza en la frente (y≈110).
const flatY = y => SIZE * 0.5 - 0.45 + (500 - y) * SIZE / 1100 - FLAT_DY;
// La QA da a la caja del muñeco un fondo de ±0,2·SIZE: la esquina delantera, más cerca de la cámara, proyecta más alta.
export const HEAD_2D = { top: 0.94 * SIZE - 0.45 - FLAT_DY, face: flatY(110), z: 0.2 * SIZE };
// head.top: coronilla (nunca fuera de cuadro); head.face: lo que no puede tapar la franja superior (por defecto, la coronilla); head.z: profundidad de la coronilla;
// head.minH: alto mínimo del plano cerrado (no acercarse más que otro plano dado).
export function organPush(wide, wideLook, center, h, at, d, topFrac = 0.12, { top: headTop = HEAD_TOP, face: faceTop = headTop, z: headZ = center[2], minH = 0 } = {}) {
  const tan = Math.tan(20 * Math.PI / 180), t0 = T(Math.min(Math.max(0.3, at), Math.max(0.3, d - 1.2))), t1 = T(Math.min(d, t0 + 0.9));
  const crown = headTop + tan * Math.max(0, 0.15 + headZ - center[2]);   // el plano se estrecha hacia la cámara: acercamiento final lento (0,15) y coronilla por delante del órgano
  const H0 = 2 * tan * Math.max(2.4, 2 * h / tan), H = topFrac == null ? H0 : Math.max(H0, minH, (faceTop - center[1]) / (0.62 - topFrac), (crown - center[1]) / 0.62), dist = H / (2 * tan);
  const lookY = topFrac == null ? center[1] : Math.max(center[1], faceTop + topFrac * H - H / 2, crown - H / 2);
  center = [center[0], lookY, center[2]];
  const close = [center[0] + wide[0] * 0.15, center[1] + 0.05, center[2] + dist];
  return { mode: 'static', position: wide, lookAt: wideLook, tracks: [
    { property: 'position', keyframes: [{ time: 0, value: wide }, { time: t0, value: wide, easing: 'linear' }, { time: t1, value: close, easing: 'easeInOut' }, ...(t1 < d ? [{ time: T(d), value: close.map((v, k) => k === 2 ? v - 0.15 : v), easing: 'linear' }] : [])] },
    { property: 'lookAt', keyframes: [{ time: 0, value: wideLook }, { time: t0, value: wideLook, easing: 'linear' }, { time: t1, value: center, easing: 'easeInOut' }] }] };
}
// Muñeco 2D: su cara ocupa casi todo el ancho de un plano 9:16 y bajo la barbilla sólo queda ~9 % hasta los subtítulos, así que un órgano en el pecho
// no crece sin tapar la cara (bitácora, iteración 18). Plano a dos columnas: la cámara se acerca y se desplaza, la cara queda en un lado y el
// órgano (o el grupo de órganos) sale del pecho y se amplía en el otro, entre la franja superior y los subtítulos. Coordenadas de organPush.
export const FACE_2D = { half: 160 * SIZE / 1100, hair: 210 * SIZE / 1100, top: flatY(110), chin: flatY(365), hairTop: flatY(28) };   // elipse de la cabeza (rx 160) y puntas del pelo (x≈90..510) del SVG
// Brazos del muñeco 2D por acción: [izquierdo, derecho] = [alcance horizontal desde el eje, y más alta del brazo] en unidades del SVG (Character.tsx),
// con mano (y botella) incluidas, máximos sobre el ciclo de getCharacterPose (src/engine/animations/characterAnimations.ts).
// shortcut: tabla calculada desde las poses (hombro (300±120, 390), brazo (±65, 80), antebrazo (∓30, 70), mano +45); si cambian las poses 2D, recalcular.
// walk/run: cota segura sobre el ciclo de frontalGait (alcance real medido con la perspectiva de la mano handDepth: walk 211/386, run 216/347;
// tools/ai/arm-swing-2d-smoke.ts comprueba que la tabla lo cubre). No se ajusta al medido: el plano se acerca y corta los pies al caminar.
export const ARM_2D = { idle: [[192, 457], [210, 445]], talk: [[192, 457], [302, 367]], thumbsUp: [[192, 457], [326, 291]], wave: [[192, 457], [309, 212]], point: [[192, 457], [270, 213]],
  drink: [[192, 457], [235, 195]], surprised: [[316, 340], [316, 340]], flex: [[261, 194], [261, 194]], bicepsCurl: [[198, 364], [198, 364]], exhausted: [[198, 453], [198, 453]],
  celebrate: [[246, 214], [246, 214]], run: [[251, 323], [251, 323]], walk: [[260, 386], [260, 386]], climb: [[241, 402], [241, 402]], dance: [[326, 233], [316, 282]] };
// Brazos de una escena (todas las acciones de su pista) → lado del órgano: el del brazo más bajo (la mano que gesticula no lo pisa); si van parejos, `fallback`.
// Devuelve también lo que sale el muñeco por el lado de la cara (pelo o brazo) y el brazo del lado del órgano, en coordenadas de organPush.
export function asideArms(actions, fallback) {
  const arms = [0, 1].map(j => actions.map(a => ARM_2D[a] ?? ARM_2D.idle).reduce((r, a) => [Math.max(r[0], a[j][0]), Math.min(r[1], a[j][1])], [0, Infinity]));
  const side = Math.abs(arms[0][1] - arms[1][1]) < 30 ? fallback : arms[0][1] > arms[1][1] ? -1 : 1, unit = SIZE / 1100;
  const face = arms[side > 0 ? 0 : 1], organ = arms[side > 0 ? 1 : 0];
  return { side, reach: Math.max(FACE_2D.hair, face[0] * unit), arm: { reach: organ[0] * unit, top: flatY(organ[1]) } };
}
export const ASIDE_OPEN = 1.25;   // medido: 1 → 3/12 escenas ≥ 18 %, 1,15 → 7/12, 1,25 → 9/12 (escaleras, tripa, deshidratación)
export const HOOK_BAND = (620 + 20) / 1920;
// Borde inferior real del hookText vertical (HookTextOverlay: top 220, caja ≥ 400 px; texto en mayúsculas de 84 px si pasa de 26 caracteres, si no 100;
// interlineado 1,08; relleno 18+18 y borde 10) + 20 px de margen, como fracción del alto. Un hook largo pasa de la banda fija y la caja crece hacia abajo.
// shortcut: líneas estimadas a 0,68·fontSize por carácter en 824 px de ancho útil (Arial Black); si cambia el estilo de HookTextOverlay, recalcular.
export function hookBand(text = '') {
  const fs = text.length > 26 ? 84 : 100, max = Math.floor(824 / (0.68 * fs));
  const lines = text.toUpperCase().split(/\s+/).filter(Boolean).reduce((ls, w) => { const l = ls.at(-1); if (l != null && (l + ' ' + w).length <= max) ls[ls.length - 1] = l + ' ' + w; else ls.push(w); return ls; }, []).length;
  return (220 + Math.max(400, lines * fs * 1.08 + 46) + 20) / 1920;
}
// Caja de cifra vertical (FigureCallout, EditorialChips.tsx), medida en Chromium: fila del número 1,026·big (Arial Black, lineHeight 1, más el descenso de la unidad)
// + relleno 10+18 y borde 6+6; rótulo 12 px + 56 px por línea ('Arial' 800 → Arial Black en Windows: 1,41·40, no 1,15) partido por palabras en el hueco
// (left → borde derecho, 920 px) a 30,5 px por carácter (máximo medido de 39 rótulos en mayúsculas con letterSpacing 2) + margen 24 px → franja hasta su borde inferior real.
// shortcut: figureFont copia figureFontSize de EditorialChips.tsx (studio-figure-clear.test.cjs lo compara con el TS); si cambia el estilo de FigureCallout, recalcular.
const figureFont = (value = '', unit) => { const base = value.length > 4 ? 150 : 190, w = n => value.length * 0.72 * n + (unit ? unit.length * 0.82 * 0.42 * n + 14 : 0) + 106; return value ? Math.min(base, Math.floor(base * 860 / w(base))) : 190; };
const labelLines = (label, width) => { const max = Math.floor(width / 30.5); return label.toUpperCase().split(/\s+/).filter(Boolean).reduce((ls, w) => { const l = ls.at(-1); if (l != null && (l + ' ' + w).length <= max) ls[ls.length - 1] = l + ' ' + w; else ls.push(w); return ls; }, []).length; };
export const figureBand = (layout, label = '', value, unit) => (layout.figure.top + Math.ceil(1.026 * figureFont(value, unit)) + 40 + (label ? 12 + 56 * labelLines(label, layout.size[0] - layout.figure.left) : 0) + 24) / layout.size[1];
// Subida vertical (cámara y mirada a la vez, sin girar) para que el punto (0, y, 0) quede bajo la fracción `band` del alto desde arriba en todas las
// poses [posición, mirada] dadas: trasladar en vertical baja el sujeto en el cuadro sin cambiar la profundidad. FOV vertical 40°.
// y: altura de ese punto, o lista de puntos [x, y, z] (las manos adelantadas proyectan más altas).
export function bandLift(poses, y, band, min = 0) {   // min: −Infinity también baja (deja lo alto justo en la franja)
  const tan = Math.tan(20 * Math.PI / 180);
  return Math.max(min, ...(typeof y === 'number' ? [[0, y, 0]] : y).flatMap(q => poses.map(([p, l]) => {
    const f = l.map((n, k) => n - p[k]), nf = Math.hypot(...f), fw = f.map(n => n / nf), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2]));
    const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, k) => n - p[k]);
    const z = d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2], v = 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z / tan / 2;
    return (band - v) * 2 * tan * z / u[1];
  })));
}
// Plano entero con el hookText: retrocede la cámara por su eje de visión (s) lo justo para que, subida k con bandLift, lo alto (coronilla, manos) quede bajo
// `band` y los pies sobre `low` (los subtítulos) en todas las poses [posición, mirada]. Devuelve { s, k }; si no cabe, sólo sube.
// Borde superior de los subtítulos verticales (fracción del alto): `bottom` px sobre el borde y hasta dos líneas de 64 px con su caja.
// shortcut: dos líneas estimadas a 1,25·fontSize; si cambia SubtitleEngine (fontSize, wordsPerGroup), recalcular.
export const subTop = (L, lines = 2) => (L.size[1] - L.subtitles.bottom - lines * 1.25 * 64) / L.size[1];
// Líneas de subtítulos verticales en pantalla entre a y b (s, absolutos): grupos de 3 palabras o fin de frase, con groupSubtitleWords (compartida con SubtitleEngine); 2 si alguno no cabe en una.
// shortcut: ancho a 0,72·64 px por carácter (Arial 900 en mayúsculas) + 18 px entre palabras + 36 de la caja clave, en 880 px (SubtitleStyles); si cambia SubtitleEngine, recalcular.
export function captionLines(words, a, b) {
  const gs = groupSubtitleWords(words);
  return gs.some(g => g[0].startMs / 1000 < b && g.at(-1).endMs / 1000 > a && g.reduce((n, w) => n + w.text.length * 0.72 * 64, 18 * (g.length - 1) + 36) > 880) ? 2 : 1;
}
const back = ([p, l], s) => { const f = l.map((n, k) => n - p[k]), nf = Math.hypot(...f); return p.map((n, k) => n - f[k] / nf * s); };
export function hookFit(poses, tops, feet, band, low = 0.62) {
  const tan = Math.tan(20 * Math.PI / 180);
  const pts = typeof tops === 'number' ? [[0, tops, 0]] : tops, Hmin = (Math.max(...pts.map(q => q[1])) - Math.min(...feet.map(q => q[1]))) / (low - band);
  const s0 = Math.max(0, ...poses.map(([p, l]) => Hmin / (2 * tan) - Math.hypot(...l.map((n, k) => n - p[k]))));   // cámara recta: alto del plano para que quepa entre ambas franjas
  for (let s = Math.floor(s0 / 0.05) * 0.05; s <= s0 + 15; s += 0.05) {
    const moved = poses.map(q => [back(q, s), q[1]]), k = bandLift(moved, tops, band, -Infinity);
    if (moved.every(([p, l]) => feet.every(q => footV(p, l, q, k, tan) <= low))) return { s, k };
  }
  return { s: 0, k: bandLift(poses, tops, band) };
}
const footV = (p, l, q, k, tan) => {   // fracción desde arriba del punto q con la cámara y la mirada subidas k
  p = p.map((n, j) => j === 1 ? n + k : n); l = l.map((n, j) => j === 1 ? n + k : n);
  const f = l.map((n, j) => n - p[j]), fw = f.map(n => n / Math.hypot(...f)), r = [-fw[2], 0, fw[0]].map(n => n / Math.hypot(fw[0], fw[2]));
  const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], d = q.map((n, j) => n - p[j]);
  return 0.5 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]) / tan / 2;
};
// Valor de una pista en t, como KeyframeEngine (easeInOut = smoothstep, step mantiene el anterior).
const sampleKeys = (keys, t) => {
  if (t <= keys[0].time) return keys[0].value;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (t > b.time) continue;
    let p = (t - a.time) / (b.time - a.time);
    if (b.easing === 'step') return a.value; if (b.easing === 'easeIn') p *= p; else if (b.easing === 'easeOut') p = 1 - (1 - p) ** 2; else if (b.easing === 'easeInOut') p = p * p * (3 - 2 * p);
    return a.value.map((v, k) => v + (b.value[k] - v) * p);
  }
  return keys.at(-1).value;
};
// Cámara ajustada al hookText (adj) hasta te y, con un empuje suave de 0,6 s, de vuelta al plano original (orig) para el resto de la escena.
export function hookReturn(orig, adj, te, d) {
  const tb = T(Math.min(d, te + 0.6)), keys = c => c.tracks.find(t => t.property === 'position').keyframes;
  const look = c => c.tracks.find(t => t.property === 'lookAt')?.keyframes ?? [{ time: 0, value: c.lookAt }];
  // tras la vuelta, el tramo original en curso se muestrea por fotograma (lineal entre ellos) para seguir su curva exacta
  const cut = (a, o) => { const nx = o.find(f => f.time > tb), dense = nx ? Array.from({ length: Math.max(0, Math.ceil((nx.time - tb) * FPS) - 1) }, (_, n) => T(tb + (n + 1) / FPS)).map(time => ({ time, value: sampleKeys(o, time), easing: 'linear' })) : [];
    return [...a.filter(f => f.time < te), { time: te, value: sampleKeys(a, te), easing: a.find(f => f.time >= te)?.easing ?? 'linear' },
      { time: tb, value: sampleKeys(o, tb), easing: 'easeInOut' }, ...dense, ...o.filter(f => f.time > tb)]; };
  if (JSON.stringify(adj) === JSON.stringify(orig)) return orig;
  return { ...adj, tracks: [{ property: 'position', keyframes: cut(keys(adj), keys(orig)) }, { property: 'lookAt', keyframes: cut(look(adj), look(orig)) }] };
}
const raise = (camera, dy) => !dy ? camera : { ...camera, position: camera.position.map((v, k) => k === 1 ? v + dy : v), lookAt: camera.lookAt.map((v, k) => k === 1 ? v + dy : v),
  tracks: camera.tracks.map(t => ({ ...t, keyframes: t.keyframes.map(f => ({ ...f, value: f.value.map((v, k) => k === 1 ? v + dy : v) })) })) };   // bajo del hookText vertical (HookTextOverlay: top 220, minHeight 400) con margen
export const pushStart = (at, d) => T(Math.min(Math.max(0.3, at), Math.max(0.3, d - 1.2)));   // el acercamiento empieza con la palabra del órgano, con al menos 1,2 s de plano cerrado
// box: caja [mn, mx] del grupo de órganos en el pecho; side: +1 órgano a la derecha, −1 a la izquierda; f: alto del órgano buscado (fracción del plano).
// reach: lo que sale el muñeco por el lado de la cara (pelo o brazo; queda dentro con margen); arm: brazo del lado del órgano {reach, top} (el órgano no lo pisa).
// top: lo más alto del muñeco que la franja no puede tapar (la frente; con cifra, las puntas del pelo). maxH: alto máximo del plano final (nunca más abierto).
export function organAside(wide, wideLook, box, at, d, topFrac = 0.12, side = 1, f = 0.2, { reach = FACE_2D.hair, arm = null, top = FACE_2D.top, maxH = Infinity } = {}) {
  const tan = Math.tan(20 * Math.PI / 180), A = 9 / 16, m = 0.04, gap = 0.04, low = 0.62, t0 = pushStart(at, d), t1 = T(Math.min(d, t0 + 0.9));
  const [mn, mx] = box, w = mx[0] - mn[0], h = mx[1] - mn[1], depth = mx[2] - mn[2], c0 = mn.map((n, i) => (n + mx[i]) / 2), Hwide = 2 * tan * wide[2];
  const layout = H => {
    const Z = H / (2 * tan), hz = z => tan * (Z - z), W = z => 2 * A * hz(z);   // medio alto y ancho del plano a la profundidad z
    const lookY = Math.max(HEAD_2D.top - hz(HEAD_2D.z), top + topFrac * H - H / 2), xs = A * H * (0.5 - m) - reach;   // coronilla dentro y cara bajo la franja; contorno del lado de la cara a un margen del borde
    const u = (x, z) => 0.5 + (x - xs) / W(z), v = (y, z) => 0.5 - (y - lookY) / (2 * hz(z));   // x medido hacia el lado del órgano
    // el órgano empieza tras la cara y queda por encima del brazo de su lado, o empieza tras ese brazo con toda la banda libre: la opción que más lo amplía
    const fit = (x0, lo) => {
      const uFace = u(x0 + gap, 0);
      let k = 0, zf = 0.05;
      for (let n = 0; n < 6; n++) {   // la cara delantera del órgano está más cerca y proyecta más grande (punto fijo: converge en pocas vueltas)
        k = Math.max(0, Math.min((1 - m - uFace) * W(zf) / w, (lo - topFrac - 1.5 * gap) * 2 * hz(zf) / h));
        zf = 0.05 + depth * k;
      }
      return { k, zf, uFace, lo };
    };
    const opts = [fit(FACE_2D.half, arm && arm.reach > FACE_2D.half ? Math.min(low, v(arm.top, 0) - gap) : low), ...(arm ? [fit(Math.max(FACE_2D.half, arm.reach), low)] : [])];
    const { k, zf, uFace, lo } = opts.reduce((a, b) => b.k > a.k ? b : a);
    const zc = 0.05 + depth * k / 2, half = h * k / (4 * hz(zf));
    const vc = Math.min(Math.max((v(FACE_2D.top, 0) + v(FACE_2D.chin, 0)) / 2, topFrac + 1.5 * gap + half), lo - half);   // a la altura de la cara, dentro de la banda libre
    const c = [side * (xs + ((uFace + 1 - m) / 2 - 0.5) * W(zf)), lookY - (vc - 0.5) * 2 * hz(zf), zc];   // colocado en el plano delantero: ahí está su contorno más grande
    return { Z, xc: side * xs, lookY, k, c, frac: h * k / (2 * hz(zc)) };
  };
  // el plano más cerrado en el que el órgano llega a f del alto; si no llega, el que más lo amplía (no es monótono: brazos altos). Puede abrirse
  // hasta ASIDE_OPEN veces el plano de partida: la cámara se desplaza de lado y el órgano crece, aunque retroceda un poco.
  // y nunca tan cerrado que, con `top` bajo la franja, la barbilla caiga en los subtítulos (cara a z=0: v = topFrac + (top − y)/H)
  const n0 = Math.max(0, Math.ceil(((top - FACE_2D.chin) / (low - topFrac) - 2.4) / 0.05 - 1e-9));   // sobre la misma rejilla de 0,05 desde 2,4
  let L = layout(2.4 + 0.05 * n0);
  for (let n = n0 + 1, Hmax = Math.min(maxH, Hwide * ASIDE_OPEN); L.frac < f && 2.4 + 0.05 * (n - 1) < Hmax; n++) { const c = layout(Math.min(Hmax, 2.4 + 0.05 * n)); if (c.frac > L.frac) L = c; }
  const close = [L.xc, L.lookY, L.Z + 0.15], end = [L.xc, L.lookY, L.Z], look = [L.xc, L.lookY, 0];   // acercamiento final lento: la medida se hace en el plano final, el más cerrado
  const camera = { mode: 'static', position: wide, lookAt: wideLook, tracks: [
    { property: 'position', keyframes: [{ time: 0, value: wide }, { time: t0, value: wide, easing: 'linear' }, { time: t1, value: close, easing: 'easeInOut' }, ...(t1 < d ? [{ time: T(d), value: end, easing: 'linear' }] : [])] },
    { property: 'lookAt', keyframes: [{ time: 0, value: wideLook }, { time: t0, value: wideLook, easing: 'linear' }, { time: t1, value: look, easing: 'easeInOut' }] }] };
  // cada órgano del grupo escala k alrededor del centro del grupo y va al centro de la columna
  return { camera, t0, t1, k: L.k, frac: L.frac, H: 2 * tan * L.Z, move: p => L.c.map((n, i) => n + (p[i] - c0[i]) * L.k) };
}
// Plano con acercamiento; si dura más de 4,5 s, corte seco a mitad a un contraplano más cerrado del otro lado (ritmo ~4 s por plano).
// El cerebro dentro de la cabeza asoma por el cráneo; como los órganos del torso, se muestra flotando junto a la sien, como un inserto.
function brainFront() {
  const p = place('brain', [0, 0, 0], SIZE), f = 0.6, [mn, mx] = BOUNDS.brain;
  const c = mn.map((n, i) => (n + mx[i]) / 2);
  return { ...p, scale: p.scale * f, position: [p.position[0] + c[0] * p.scale * (1 - f) + 0.6, p.position[1] + c[1] * p.scale * (1 - f) - 0.25, 0.7] };
}

// Lo más alto que alcanzan las manos del personaje articulado en cualquiera de las acciones de su pista (modelo espacial de la QA, coordenadas de mundo).
const handPoints = e => [...new Set([e.props.action, ...e.tracks.flatMap(t => t.keyframes.map(k => k.value))]).values()].flatMap(action => {
  const a = spatial.actorAt({ ...e, props: { ...e.props, action }, tracks: [] }, 0), head = new Set(a.head.map(String));
  return a.upper.filter(p => !head.has(String(p)));
});
const handsTop = e => Math.max(...handPoints(e).map(p => p[1]));
// Borde bajo (pre-LIFT, de pie) de los grupos de MuscleRig del tronco: el plano medio sin órgano puede dejarlos tras los subtítulos.
// shortcut: alturas copiadas de MuscleRig.ts (abdominals 1,30 menos el vientre; lumbar 1,18; pectorals 1,86 − ancho); si cambia el rig, recalcular. Las piernas no caben en un plano medio: van a plano entero (legsLit).
// Hook V4.1: en la escena 1 el toque, la hinchazón y los músculos ya están activos en el primer fotograma (CartoonCharacter3D.preroll), sin esperar la transición.
export const PREROLL = 1.5;
// beat.jolt (periodo 0,6–3 s): saltito vertical brusco y repetido del personaje desde el fotograma 0 (hipo, sobresalto, escalofrío). Sube 0,08 en 2 frames y baja en 5 (más alto, el pelo entra en la caja del gancho).
// ruta de un efecto dentro de public/audio/sfx: sin subir de carpeta ni rutas absolutas
export const sfxPath = p => { if (!/^[\w-]+(\/[\w-]+)*\.(wav|mp3|ogg)$/.test(p)) throw Error('sfx no válido: ' + p); return p; };
// Sonido automático sacado de la escena compuesta: whoosh en cada cambio de beat (alterna dos para no repetir), pop al salir un emote, tic al salir una cifra.
export function autoSfx(scenes, fps) {
  const at = t => Math.max(0, Math.round(t * fps));
  return scenes.flatMap((sc, i) => [
    ...(i ? [{ src: i % 2 ? 'audio/sfx/whoosh.wav' : 'audio/sfx/cc0/01_whoosh_swing.wav', volume: 0.3, startFrame: at(sc.start) - 2 }] : []),
    ...sc.entities.filter(e => e.type === 'character' && e.props.emote).map(e => ({ src: 'audio/sfx/pop.wav', volume: 0.35, startFrame: at(sc.start + (e.start ?? 0) + (e.props.emoteAt ?? 0)) })),
    ...sc.entities.filter(e => e.type === 'figureCallout').map(e => ({ src: 'audio/sfx/click.wav', volume: 0.4, startFrame: at(sc.start + (e.start ?? 0)) })),
  ]);
}
// Escenario ilustrado (2D): beat.place o script.place = nombre de public/images/escenarios/<nombre>.jpg (generado con IA, ver GUIONES.md)
export const placePath = name => {
  const p = 'images/escenarios/' + name + '.jpg';
  if (!/^[\w-]+$/.test(name) || !fs.existsSync(path.join(ROOT, 'public', p))) throw Error('escenario no encontrado: ' + name);
  return p;
};
export function joltKeys(p, period, d, h = 0.08) {
  const per = Math.min(3, Math.max(0.6, period)), k = [{ time: 0, value: p }], up = [p[0], p[1] + h, p[2]];
  for (let t = 0; t + 0.25 <= d; t += per) k.push(...(t > 0 ? [{ time: T(t), value: p, easing: 'linear' }] : []), { time: T(t + 0.07), value: up, easing: 'easeOut' }, { time: T(t + 0.24), value: p, easing: 'easeIn' });
  return k;
}
export const TORSO_MUSCLE_LOW = { abdominals: 1.22, lumbar: 1.12, pectorals: 1.6 };
// Plano estático (shot) con músculos del tronco iluminados: retrocede s (≤ 2,5) y sube/baja k lo mínimo para que lo más bajo de esos músculos (lows)
// quede sobre `low` (subtítulos) y lo alto (tops: coronilla) bajo `band`, en todas las poses. Si ya cabía, o no cabe ni a 2,5, devuelve la cámara igual.
// Beat con músculos de pierna iluminados: el plano medio los corta (bajo el encuadre o tras los subtítulos) → plano entero con los pies, como al correr.
export const LEG_MUSCLES = new Set(['quadriceps', 'hamstrings', 'glutes', 'calves', 'tibialis', 'adductors']);
// Borde bajo (pre-LIFT, de pie) de la parte que debe leerse de cada grupo de pierna. shortcut: estimado de cadera 1,24 y rodilla ≈0,62 (piernas realistas ×1,45); recalibrar si cambia el rig.
export const LEG_MUSCLE_LOW = { glutes: 0.95, adductors: 0.8, quadriceps: 0.75, hamstrings: 0.75, calves: 0.2, tibialis: 0.2 };
export const legsLit = b => (b.muscles ?? []).some(m => LEG_MUSCLES.has(m));
export function muscleFit(camera, lows, tops, band, low) {
  const posesOf = c => c.tracks[0].keyframes.map(f => [f.value, c.lookAt]), poses = posesOf(camera);
  const fit = ps => ({ down: Math.min(...ps.flatMap(q => lows.map(p => bandLift([q], [p], low, -Infinity)))), up: bandLift(ps, tops, band, -Infinity) });
  if (fit(poses).down >= -1e-6) return camera;
  for (let s = 0; s <= 2.5 + 1e-9; s += 0.05) {
    if (fit(poses.map(q => [back(q, s), q[1]])).up > fit(poses.map(q => [back(q, s), q[1]])).down) continue;
    const pos = v => back([v, camera.lookAt], s);
    let c = { ...camera, position: pos(camera.position), tracks: camera.tracks.map(t => t.property !== 'position' ? t : { ...t, keyframes: t.keyframes.map(f => ({ ...f, value: pos(f.value) })) }) };
    // bandLift linealiza (la cámara mira algo hacia abajo y subirla cambia la profundidad): se afina hasta que lows y tops caben
    for (let n = 0; n < 6; n++) { const { down, up } = fit(posesOf(c)), k = Math.min(Math.max(0, up), down); if (Math.abs(k) < 1e-6) break; c = raise(c, k); }
    return c;
  }
  return camera;
}
const shot = (from, to, lookAt, d) => {
  const kf = [{ time: 0, value: from }];
  if (d > 4.5) {
    const h = T(d / 2), alt = [-(to[0] || 0.6) * 1.3, to[1], from[2]], end = [alt[0] * 0.8, alt[1], to[2]];
    kf.push({ time: T(h - 0.034), value: to, easing: 'easeInOut' }, { time: h, value: alt, easing: 'step' }, { time: T(d), value: end, easing: 'easeInOut' });
  } else kf.push({ time: T(d), value: to, easing: 'easeInOut' });
  return { mode: 'static', position: from, lookAt, tracks: [{ property: 'position', keyframes: kf }] };
};

// Variedad de planos: firma de una pose relativa al sujeto (distancia, azimut respecto a su facing, elevación). Dos beats seguidos con la misma
// firma (|Δd| < 15 %, |Δaz| < 20°, |Δel| < 8°) se leen como el mismo plano (director, pump-biceps: «planos medios muy parecidos entre beats»).
export const shotSig = (p, l, facing = 0) => { const d = p.map((v, k) => v - l[k]); return { dist: Math.hypot(...d), az: Math.atan2(d[0], d[2]) - facing, el: Math.atan2(d[1], Math.hypot(d[0], d[2])) }; };
export const sameShot = (a, b) => Math.abs(a.dist - b.dist) < 0.15 * Math.max(a.dist, b.dist) && Math.abs(a.az - b.az) < 20 * Math.PI / 180 && Math.abs(a.el - b.el) < 8 * Math.PI / 180;
const orbit = (p, c, a) => [c[0] + (p[0] - c[0]) * Math.cos(a) + (p[2] - c[2]) * Math.sin(a), p[1], c[2] - (p[0] - c[0]) * Math.sin(a) + (p[2] - c[2]) * Math.cos(a)];   // gira p alrededor del eje vertical de c
// desplazamiento con órgano: el plano entero (pies incluidos) dura al menos FULL_HOLD s antes del acercamiento (con 0,43 s el paso no se leía: perder-grasa-bascula, beat 4)
export const FULL_HOLD = 1.6;
const VARY_AZ = 0.45, VARY_BACK = 1.3, VARY_UP = 0.45, VARY_CLOSE = 0.75;   // 3/4 (~26°), americano (×1,3 de distancia, cámara 0,45 más alta: ligera elevación) o medio corto (×0,75)
// Plano (de, a, mirada) que no repite el del beat anterior (firmas de su inicio y su fin): el propuesto, el 3/4 hacia el lado contrario al anterior (o hacia el mismo)
// el americano con ligera elevación o el medio corto. En 2D (un plano) sólo cambia el tamaño.
// orbitOnly (desplazamiento): sólo el giro, que mantiene los pies donde estaban; flat sin giro.
// 2D vertical tras hookFit: picado o contrapicado de VARY_EL (> 8° de sameShot) girando p alrededor del eje horizontal de c (misma distancia)
const VARY_EL = 10 * Math.PI / 180;
const tilt = (p, c, a) => { const d = p.map((v, k) => v - c[k]), r = Math.hypot(...d), h = Math.hypot(d[0], d[2]), el = Math.atan2(d[1], h) + a; return [c[0] + d[0] / h * r * Math.cos(el), c[1] + r * Math.sin(el), c[2] + d[2] / h * r * Math.cos(el)]; };
const varyShot = ([from, to, look], prev, flat, orbitOnly = false) => {
  if (!prev) return [from, to, look];
  const s = prev.at(-1).az > 0 ? -1 : 1, pull = p => look.map((c, k) => c + (p[k] - c) * VARY_BACK + (k === 1 ? VARY_UP : 0)), near = p => look.map((c, k) => c + (p[k] - c) * VARY_CLOSE);
  const cands = [[from, to], ...(flat ? [] : [s, -s].map(a => [orbit(from, look, a * VARY_AZ), orbit(to, look, a * VARY_AZ)])), ...(orbitOnly ? [] : [[pull(from), pull(to)], [near(from), near(to)]])];
  return [...(cands.find(([f]) => !prev.some(q => sameShot(shotSig(f, look), q))) ?? cands.at(-1)), look];
};

// G2: la escena 1 arranca ya en el plano cerrado del órgano (sin plano general previo) y sigue con el acercamiento lento final.
const closeStart = (cam, d) => {
  const pos = cam.tracks.find(t => t.property === 'position').keyframes, look = cam.tracks.find(t => t.property === 'lookAt')?.keyframes;
  const n = pos.findIndex(f => f.time > 0 && f.easing === 'easeInOut'), close = pos[n].value, rest = pos.slice(n + 1), lookAt = look ? sampleKeys(look, pos[n].time) : cam.lookAt;
  return { ...cam, position: close, lookAt, tracks: [{ property: 'position', keyframes: [{ time: 0, value: close }, ...(rest.length ? rest : [{ time: T(d), value: close.map((v, k) => k === 2 ? v - 0.15 : v), easing: 'linear' }])] },
    { property: 'lookAt', keyframes: [{ time: 0, value: lookAt }] }] };
};
// G4: cierre que invita a compartir, sin promesas (texto en pantalla, capa screen). shortcut: líneas estimadas a 0,6·fontSize por carácter (Arial 900); si cambia TextOverlay, recalcular.
export const CTA_FONT = 84;   // cercano a la cifra (figureCallout ~100-190 px); con caja para leerse sobre cualquier fondo
const CTA_PAD = 28 + 6;      // relleno horizontal + borde de la caja
// Alto real de la caja (TextOverlay): Arial 900 → Arial Black, interlineado normal 1,41·fontSize (medido: 4 líneas = 470 px + 52) + relleno 20+20 y borde 6+6.
const CTA_LINE = 1.41, CTA_BOX = 2 * 20 + 2 * 6;
export const CTA_GAP = 24;   // aire mínimo entre la caja del CTA y lo más alto de la cabeza (pelo incluido) o la mano
export const CTA_SIDE = 60;  // margen lateral mínimo seguro de la caja en la franja alta (vertical)
export const ctaText = script => 'Envíaselo a quien ' + (script.shareTo ?? 'lo necesite');
const ctaLines = (text, width) => { const max = Math.floor(width / (0.6 * CTA_FONT)); return text.split(/\s+/).reduce((ls, w) => { const l = ls.at(-1); if (l != null && (l + ' ' + w).length <= max) ls[ls.length - 1] = l + ' ' + w; else ls.push(w); return ls; }, []).length; };
// Borde inferior (px) de la caja del CTA con su `top` y el ancho de su hueco (`width`, px)
export const ctaBottom = (text, top, width) => top + ctaLines(text, width - 2 * CTA_PAD) * CTA_FONT * CTA_LINE + CTA_BOX;

// G3: la última escena acaba en la pose inicial de la escena 1 (últimos 0,6 s, easeInOut): al reiniciar el vídeo el corte no salta.
// Se aplica tras keepGestures. Si en esa pose la mano del gesto quedaría cortada (3D, plano cerrado), el brazo vuelve a reposo justo antes
// de la vuelta (el gesto se ve entero con la cámara de la escena) y el bucle sigue exacto. Sólo si eso no basta (gesto de < 1 s antes de recogerlo,
// locomoción o mano en reposo cortada) se prioriza la mano: pose más cercana donde cabe (keepGestures) y un leve salto al reiniciar.
const camKeys = (c, p) => c.tracks?.find(t => t.property === p)?.keyframes ?? [{ time: 0, value: p === 'position' ? c.position : c.lookAt }];
const REST = 0.35;   // = ACTION_BLEND_SECONDS (PropertyResolver.ts): el brazo llega a reposo justo cuando empieza la vuelta
// G4: el CTA sólo se ve mientras lo alto de la cabeza (pelo incluido) y las manos `pts` (mundo) quedan bajo su franja `band` (borde inferior de la caja + CTA_GAP)
// con la cámara final de la escena (vuelta del bucle incluida). La cámara cinematográfica suaviza con una gaussiana σ ≤ 0,16 s sin retraso: un frame vale
// si lo valen todos los de ±2σ. Si la cabeza entra en la franja mientras se ve, el CTA se muestra en el último tramo libre que da CTA_READ s legibles (o en el
// más largo): entra antes si hace falta y se funde (0,3 s) antes de que la cabeza llegue. Devuelve el instante de corte (s, relativo a la escena) o null.
export const CTA_READ = 2;   // s de CTA legible (opaco) que se busca al recolocarlo
// Frames (0..n) en los que los puntos `pts` (mundo) quedan bajo la franja `band` con la cámara final, ±2σ del suavizado incluidos (G4 y cifra 2D)
const clearFrames = (scene, band, pts) => {
  const d = (Math.round(scene.end * 1000) - Math.round(scene.start * 1000)) / 1000, n = Math.floor(d * FPS), tan = Math.tan(20 * Math.PI / 180), pos = camKeys(scene.camera, 'position'), look = camKeys(scene.camera, 'lookAt');
  const raw = Array.from({ length: n + 1 }, (_, f) => { const p = sampleKeys(pos, f / FPS), l = sampleKeys(look, f / FPS); return pts.every(q => footV(p, l, q, 0, tan) >= band - 2 / 1920); });   // 2 px: bandLift deja lo alto justo en la franja en las claves y entre ellas sube ≤ 1 px
  const w = Math.ceil(0.33 * FPS); return raw.map((_, f) => raw.slice(Math.max(0, f - w), f + w + 1).every(Boolean));
};
export function ctaClear(scene, band, pts) {
  const cta = scene.entities.find(e => e.id === 'cta'); if (!cta) return null;
  const d = (Math.round(scene.end * 1000) - Math.round(scene.start * 1000)) / 1000, n = Math.floor(d * FPS), pos = camKeys(scene.camera, 'position'), look = camKeys(scene.camera, 'lookAt');
  const ok = clearFrames(scene, band, pts);
  const s0 = Math.round((cta.start ?? 0) * FPS), opk = cta.tracks?.find(t => t.property === 'opacity')?.keyframes, e0 = opk?.at(-1).value === 0 ? Math.round(((cta.start ?? 0) + opk.at(-1).time) * FPS) : n + 1;
  if (ok.slice(s0, e0).every(Boolean)) return null;
  const runs = []; ok.forEach((v, f) => { if (!v) return; if (runs.at(-1)?.[1] === f) runs.at(-1)[1]++; else runs.push([f, f + 1]); });   // tramos libres [a, b) en frames
  const need = Math.ceil((0.3 + CTA_READ) * FPS), run = runs.findLast(r => r[1] - r[0] >= need) ?? runs.reduce((a, r) => r[1] - r[0] >= a[1] - a[0] ? r : a, [0, 0]);   // el último que basta; si no, el más largo
  if (run[1] === run[0]) { scene.entities.splice(scene.entities.indexOf(cta), 1); console.warn('CTA: la cabeza ocupa su franja en toda la escena; se quita'); return 0; }
  const tail = run[1] > n, end = tail ? Math.min(e0, n + 1) / FPS : run[1] / FPS, start = T(Math.max(run[0] / FPS, Math.min(cta.start ?? 0, end - 0.3 - CTA_READ)));   // tramo hasta el final: mantiene su fundido (bucle G3)
  if (end - 0.3 - start < 1.5) console.warn(`CTA: sólo ${(end - 0.3 - start).toFixed(2)} s legibles sin tocar la cabeza (${start.toFixed(2)}–${end.toFixed(2)} s)`);
  const keys = tail ? opk?.map(k => ({ ...k, time: T(k.time + (cta.start ?? 0) - start) })) : [{ time: T(Math.max(0, end - 0.3 - start)), value: 1 }, { time: T(Math.max(1 / FPS, end - start)), value: 0, easing: 'easeInOut' }];
  // el point del cierre entra con el CTA (si se adelanta, se adelanta con él), pero sólo desde el frame en que su mano cabe con la cámara final (keepGestures
  // frame a frame en el tramo adelantado: en 3D, con la cámara aún cerrada, se cortaba). Los gestos intermedios no se borran: ceden al point mientras el CTA
  // se lee (≥ 1 s) y siguen después si les quedan ≥ 0,6 s y su mano también cabe; si no, se quitan.
  const who = scene.entities.find(e => e.type === 'character'), act = who?.tracks?.find(t => t.property === 'action'), pk = act?.keyframes.find(f => f.value === 'point' && Math.abs(f.time - (cta.start ?? 0)) < 1e-3);
  if (pk && start < pk.time) {
    const cut = (a, f) => !!keepGestures({ ...scene, camera: { ...scene.camera, position: sampleKeys(pos, f / FPS), lookAt: sampleKeys(look, f / FPS), tracks: [] },
      entities: scene.entities.map(e => e === who ? { ...e, props: { ...e.props, action: a }, tracks: e.tracks.filter(x => x !== act) } : e) }, 9 / 16, true);
    const fits = (a, f0, f1) => { for (let f = f0; f < f1; f++) if (cut(a, f)) return false; return true; };
    let pf = Math.round(pk.time * FPS); while (pf > Math.round(start * FPS) && !cut('point', pf - 1)) pf--;
    const pT = T(pf / FPS), old = pk.time;
    if (pT < old) {
      const W = T(Math.max(pT + 1, end - 0.3)), ks = act.keyframes.filter(f => f !== pk);
      act.keyframes = [pk, ...ks.flatMap((f, j) => {
        if (f.time < pT || f.time > old) return [f];
        const next = ks[j + 1]?.time ?? d, t = T(Math.max(f.time, W));
        return next - t >= 0.6 && fits(f.value, Math.round(t * FPS), Math.round(next * FPS)) ? [{ ...f, time: t }] : [];
      })];
      pk.time = pT; act.keyframes.sort((a, b) => a.time - b.time);
      if (act.keyframes[0] === pk) who.props.action = 'point';
    }
  }
  cta.start = start; cta.props.opacity = 1;
  cta.tracks = [...(cta.tracks ?? []).filter(t => t.property !== 'opacity'), ...(keys ? [{ property: 'opacity', keyframes: keys }] : [])];
  return end;
}
// Cifra 2D vertical: como el CTA, su caja (alto real, figureBand) sólo se ve con el pelo bajo su franja con la cámara final, frame a frame. El acercamiento
// (organAside/organPush, wow) arranca con el pelo arriba: la cifra entra en el primer frame desde el que queda libre hasta el final de la escena.
// Devuelve el retraso (s) o null; si así quedaría < 0,8 s en pantalla, no se mueve y avisa.
// figureSpan: primer frame f desde el que la cifra se ve con lo alto de la cabeza fuera de su caja hasta el final; fits si así queda ≥ 0,8 s.
export function figureSpan(scene, band, pts) {
  const fig = scene.entities.find(e => e.type === 'figureCallout'); if (!fig) return { fits: true };
  const ok = clearFrames(scene, band, pts), s0 = Math.round(fig.start * FPS), f = Math.max(s0, ok.lastIndexOf(false) + 1);
  return { fig, s0, f, fits: f === s0 || ok.length - f >= 0.8 * FPS };
}
export function figureClear(scene, band, pts) {
  const { fig, s0, f, fits } = figureSpan(scene, band, pts); if (!fig || f === s0) return null;
  if (!fits) { console.warn(`cifra ${scene.id}: el pelo pisa su caja hasta ${(f / FPS).toFixed(2)} s; se deja en ${fig.start} s`); return null; }
  const was = fig.start; fig.start = T(f / FPS); return T(fig.start - was);
}
// Último inicio del acercamiento (0,9 s) en 2D vertical con cifra: tras él quedan 0,8 s de cifra más la ventana de clearFrames (0,33 s), así figureClear
// siempre encuentra hueco (flato e4: acababa 0,76 s antes del final y la cifra pisaba el pelo). Escenas que ya lo tenían no cambian.
export const FIG_PUSH_END = d => d - 0.9 - 0.8 - 0.34;
// Distancia mínima cámara-centro del personaje 2D en la escena (por escena, no por frame: textura constante sin parpadeo).
// shortcut: sólo mira los keyframes de posición (entre dos keyframes la cámara podría acercarse algo más); basta mientras los planos sean dolly rectos.
export function textureDistance(scene) {
  const poses = camKeys(scene.camera, 'position').map(f => f.value);
  for (const e of scene.entities) if (e.type === 'character' && e.props.visualStyle === 'cartoon2d') {
    const c = (e.props.position ?? [0, 0, 0]).map((v, k) => k === 1 ? v + (e.props.size ?? 1) / 2 : v);
    e.props.minCameraDistance = Math.round(Math.min(...poses.map(p => Math.hypot(...p.map((v, k) => v - c[k])))) * 100) / 100;
  }
}
export function loopBack(first, last) {
  last.accent = first.accent;   // G3: el entorno y la luz del último plano empalman con el frame 0 (con ACCENT[i % n] el fondo cambiaba de color en el bucle)
  let pose = ['position', 'lookAt'].map(p => sampleKeys(camKeys(first.camera, p), 0));
  const d = (Math.round(last.end * 1000) - Math.round(last.start * 1000)) / 1000, t0 = T(Math.max(0, d - 0.6));
  // G3+G4: el CTA se funde en los últimos 0,3 s (cámara ya quieta en la pose del frame 0) si sigue legible ≥ 1,5 s; el frame 0 no lo lleva.
  const cta = last.entities.find(e => e.id === 'cta'), ctaOut = T(d - 0.3);
  if (cta && ctaOut - (cta.start ?? 0) >= 1.5) { cta.props.opacity = 1; (cta.tracks ??= []).push({ property: 'opacity', keyframes: [{ time: T(ctaOut - (cta.start ?? 0)), value: 1 }, { time: T(d - 1 / FPS - (cta.start ?? 0)), value: 0, easing: 'easeInOut' }] }); }   // claves relativas a la entidad
  const probe = { ...last, camera: { ...last.camera, position: pose[0], lookAt: pose[1], tracks: [] } };
  let fix = keepGestures(probe, 9 / 16);
  // la inercia de la cámara cinematográfica (gaussiana σ ≤ 0,16 s) se queda corta si la llegada acaba en d: llega 0,33 s (2σ) antes del último frame, con la misma duración (0,6 s)
  const c1t = T(Math.max(0, d - 1 / FPS - 0.33)), c0t = T(Math.max(0, c1t - 0.6));
  const path = pose => ['position', 'lookAt'].map((property, j) => { const k = camKeys(last.camera, property);
    return { property, keyframes: [...k.filter(f => f.time < c0t), { time: c0t, value: sampleKeys(k, c0t), easing: k.find(f => f.time >= c0t)?.easing ?? 'linear' }, ...(c1t > c0t ? [{ time: c1t, value: pose[j], easing: 'easeInOut' }] : []), { time: d, value: pose[j], easing: 'linear' }] }; });
  // ¿la mano de la acción `a` queda cortada en algún frame de la vuelta? Los extremos pueden encuadrarla y el giro intermedio (position y lookAt
  // interpolados por separado) cortarla: keepGestures sólo mira poses quietas, así que se comprueba frame a frame.
  const who = last.entities.find(e => e.type === 'character' && e.props?.visualStyle === 'cartoon3d'), act = who?.tracks?.find(t => t.property === 'action');
  const swept = (a, tr = path(pose)) => Array.from({ length: Math.round((d - c0t) * FPS) + 1 }, (_, n) => Math.min(d, c0t + n / FPS)).some(t => keepGestures({ ...last,
    camera: { ...last.camera, position: sampleKeys(tr[0].keyframes, t), lookAt: sampleKeys(tr[1].keyframes, t), tracks: [] }, entities: last.entities.map(e => e === who ? { ...e, props: { ...e.props, action: a }, tracks: e.tracks.filter(x => x !== act) } : e) }, 9 / 16, true));
  const rest = T(c0t - REST), held = act?.keyframes.at(-1).value;   // el brazo llega a reposo justo cuando empieza la vuelta (c0t), no a mitad de giro
  if (act && (fix || swept(held)) && act.keyframes.at(-1).time <= rest - 1 && !['idle', 'walk', 'run', 'climb'].includes(held)
    && !keepGestures({ ...probe, entities: last.entities.map(e => e === who ? { ...e, props: { ...e.props, action: 'idle' }, tracks: e.tracks.filter(t => t !== act) } : e) }, 9 / 16) && !swept('idle')) {
    act.keyframes.push({ time: rest, value: 'idle', easing: 'step' }); fix = null;
  }
  if (fix) { pose = [probe.camera.position, probe.camera.lookAt]; console.warn(`bucle: en la pose inicial la mano de ${last.id} quedaría cortada; acaba alejada ×${fix.dolly} (desplazada ${fix.truck})`); }
  const tracks = path(pose);
  last.camera = { ...last.camera, tracks: [...tracks, ...(last.camera.tracks ?? []).filter(t => t.property !== 'position' && t.property !== 'lookAt')] };
  // Pose del personaje: con la cámara exacta, la acción del frame 0 de la escena 1 entra con su fundido (REST) y lo termina en el último frame.
  // Sólo si no es locomoción, el `point` del cierre sigue ≥ 1 s y la mano cabe con la cámara de la vuelta en cada frame desde media mezcla; si no, como antes.
  const c0 = first.entities.find(e => e.type === 'character'), c1 = last.entities.find(e => e.type === 'character'), a1 = c1?.tracks?.find(t => t.property === 'action');
  const goal = c0 && (c0.tracks?.find(t => t.property === 'action')?.keyframes.findLast(f => f.time <= 0)?.value ?? c0.props?.action), tk = T(d - 1 / FPS - REST);
  const fits = t => !keepGestures({ ...last, camera: { ...last.camera, position: sampleKeys(tracks[0].keyframes, t), lookAt: sampleKeys(tracks[1].keyframes, t), tracks: [] },
    entities: last.entities.map(e => e === c1 ? { ...e, props: { ...e.props, action: goal }, tracks: e.tracks.filter(x => x !== a1) } : e) }, 9 / 16);
  // 2D: caminar/correr es de frente y en el sitio, y restPhase (abajo) lleva el ciclo a su fase de t=0: también empalma (trepar no: la escalera sigue su reloj)
  const flat = c1?.props?.visualStyle !== 'cartoon3d', loco = flat ? ['climb'] : ['walk', 'run', 'climb'];
  if (!fix && a1 && goal && !loco.includes(goal) && a1.keyframes.at(-1).value !== goal && a1.keyframes.at(-1).time < tk) {
    const k = a1.keyframes, pt = k.findLastIndex(f => f.value === 'point');
    if ((pt < 0 || (k[pt + 1]?.time ?? tk) - k[pt].time >= 1) && Array.from({ length: Math.ceil(REST / 2 * FPS) + 1 }, (_, n) => Math.min(d, tk + REST / 2 + n / FPS)).every(fits))
      k.push({ time: tk, value: goal, easing: 'step' });
  }
  // Cara: la expresión del frame 0 de la escena 1 entra con el mismo fundido (pista expression) y lo termina en el último frame.
  // Sólo con expresión explícita (2D: sólo si el guion la pide; si no, la cara la deriva la acción). La cara no afecta al encuadre, así que no depende de `fix`.
  const e0 = c0 && (c0.tracks?.find(t => t.property === 'expression')?.keyframes.findLast(f => f.time <= 0)?.value ?? c0.props.expression);
  if (e0 && c1?.props?.expression && tk > 0) {
    let ex = (c1.tracks ??= []).find(t => t.property === 'expression');
    if (!ex) c1.tracks.push(ex = { property: 'expression', keyframes: [{ time: 0, value: c1.props.expression }] });
    if (ex.keyframes.at(-1).value !== e0) ex.keyframes = [...ex.keyframes.filter(f => f.time < tk), { time: tk, value: e0, easing: 'step' }];
  }
  // Órgano: el del frame 0 de la escena 1 vuelve con un fundido en los últimos 0,6 s (misma postura y sin órgano propio), quieto en su pose de t=0
  const posture = c => c && JSON.stringify([c.props.posture, c.props.postureCycle, c.props.position]);
  // si el cuerpo mira a otro lado (caminar en 3/4), el órgano gira con él alrededor de la raíz para seguir sobre el torso
  const f = (c1?.props?.facing ?? 0) - (c0?.props?.facing ?? 0), r = c1?.props?.position ?? [0, 0, 0];
  const turn = p => !f ? p : [(p[0] - r[0]) * Math.cos(f) + (p[2] - r[2]) * Math.sin(f) + r[0], p[1], -(p[0] - r[0]) * Math.sin(f) + (p[2] - r[2]) * Math.cos(f) + r[2]];
  if (!last.entities.some(e => e.type === 'anatomy') && posture(c0) === posture(c1))
    for (const o of first.entities.filter(e => e.type === 'anatomy' && e.start === 0))
      last.entities.push({ ...o, id: o.id + '-loop', start: t0, props: { ...o.props, opacity: 0, ...(f ? { position: turn(o.props.position), rotation: [0, (o.props.rotation?.[1] ?? 0) + f, 0] } : {}) },
        tracks: [...(o.tracks ?? []).filter(t => t.property !== 'opacity').map(t => ({ property: t.property, keyframes: [{ time: 0, value: t.property === 'position' ? turn(sampleKeys(t.keyframes, 0)) : sampleKeys(t.keyframes, 0) }] })),
          { property: 'opacity', keyframes: [{ time: 0, value: 0 }, { time: T(d - t0), value: o.props.opacity ?? 1, easing: 'easeInOut' }] }] });
  // micro-movimiento de reposo (rebote, respiración, cabeza, mirada; en 2D, toda la pose: ciclo de marcha, parpadeo, squash) vuelve a su fase de t=0 en el último frame: el corte del bucle no salta
  if (c1 && tk > 0) { c1.props.restPhase = 0; (c1.tracks ??= []).push({ property: 'restPhase', keyframes: [{ time: t0, value: 0 }, { time: T(d - 1 / FPS), value: 1, easing: 'easeInOut' }] }); }
  return !fix;
}

// G7: momento wow a mitad. Escena round(n/2) (nunca la 1 ni la última, ≥ 3 escenas, sólo vertical); sin órgano en ella, la intermedia con órgano más cercana.
// −1 si no hay ninguna o script.wow === false.
export const WOW = 1.3;
export function wowScene(script) {
  const n = script.beats.length, mid = Math.round(n / 2) - 1, ok = i => script.beats[i].organ && (!script.beats[i].posture || script.beats[i].posture === 'stand');
  if (script.format === 'long' || script.wow === false || n < 3) return -1;
  return Array.from({ length: n - 2 }, (_, k) => k + 1).filter(ok).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b)[0] ?? -1;
}
// Pulso del órgano: la pista acaba en `to` en z (fin del acercamiento); ahí llega a `peak`, lo mantiene y vuelve a `to` en b (tiempos de la entidad).
const wowPulse = (kf, peak, b) => {
  const z = kf.at(-1).time, to = kf.at(-1).value;
  return [...kf.slice(0, -1), { ...kf.at(-1), value: peak }, ...(b - z >= 0.5 ? [{ time: T(Math.max(z, b - 0.4)), value: peak, easing: 'linear' }, { time: T(b), value: to, easing: 'easeInOut' }] : [])];
};
// Coronilla real del personaje articulado (modelo espacial de la QA) en cualquiera de sus acciones, en coordenadas de mundo.
const crownTop = e => Math.max(...[...new Set([e.props.action, ...e.tracks.flatMap(t => t.keyframes.map(k => k.value))])].flatMap(action => spatial.actorAt({ ...e, props: { ...e.props, action }, tracks: [] }, 0).head.map(p => p[1])));

// beat.muscles: grupos de MuscleRig que se iluminan (latido) durante todo el beat; sólo 3D. beat.swell (0–0,6): además se hinchan (pump, hinchazón)
export function beatMuscles(b, d) {
  const swell = b.swell > 0 ? { swell: Math.min(0.6, b.swell) } : {};
  return b.muscles?.length ? { muscles: b.muscles.slice(0, 8).map(group => ({ group, intensity: 0.9, pulse: true, start: 0, end: d, ...swell })) } : {};
}

export function compose(script, words, audioBase) {
  const wowAt = wowScene(script);
  const times = beatTimes(script.beats, words);
  if (times[0].end > 1.5) console.warn(`hook: la primera frase acaba en ${times[0].end.toFixed(2)} s (> 1,5 s); acórtala para enganchar desde el principio`);
  const hookEnd = Math.min(2.5, times[0].end + 0.3, (times[1] ? Math.round((times[1].start - 0.1) * 1000) / 1000 : 99) - 0.05);
  const long = script.format === 'long', flat = script.estilo === '2d';   // flat: muñeco 2D (cartoon2d) con los mismos planos   // vídeo horizontal 16:9 para YouTube (no Short)
  const fmt = CHANNEL.formats[long ? 'long' : 'short'], L = studio.layout(fmt.aspect, fmt.platforms);   // zonas seguras de las plataformas destino (studio/safe-zones.json)
  const duration = Math.ceil((words.at(-1).endMs / 1000 + 0.8) * FPS) / FPS;
  let prevSig = null, ctaHead = null; const figHeads = new Map();   // firmas (inicio, fin) del plano del beat anterior: variedad de planos
  // hookEnd 0: la misma escena sin hookText (sólo para la firma de variedad de planos)
  const beatScene = (beat, i, hookEnd, early = false) => {   // early: acercamiento adelantado para que la cifra tenga hueco (FIG_PUSH_END)
    let b = beat;
    const start = i === 0 ? 0 : times[i].start - 0.1;
    const end = i === script.beats.length - 1 ? duration : times[i + 1].start - 0.1;
    const first = i === 0, cta = i === script.beats.length - 1 && !long && script.cta !== false, wow = i === wowAt;   // G7: momento wow   // G2: escena 1; G4: cierre para compartir (sólo vertical)
    const d = (Math.round(end * 1000) - Math.round(start * 1000)) / 1000;   // sin end, las entidades duran exactamente su escena
    // narrador en off: el personaje actúa pero no habla (sin talk ni lipsync); los gestos de hablar pasan a gesto/reposo
    const off = script.narrador === 'off', OFF = { talk: 'idle', explain: 'point' };
    const action = off ? (OFF[ACTION[b.action] ?? 'talk'] ?? ACTION[b.action]) : ACTION[b.action] ?? 'talk';
    const moving = ['climb', 'run', 'walk'].includes(action);
    const wide = moving || (!flat && !b.organ && legsLit(b));   // plano entero: acción de piernas o músculos de pierna iluminados
    const sustained = moving || ['bicepsCurl', 'bicepsCurlFatigue'].includes(action);   // las repeticiones no se cortan a mitad de beat: si alterna con reposo, el gesto no se lee
    const act2d = a => ['reach', 'tickle', 'selfTickle', 'laugh', 'think', 'explain', 'point'].includes(a) ? (off ? 'idle' : 'talk') : a;   // en 2D la mano que señala se lee como otro gesto
    // de frente, la zancada va en profundidad y no se lee (medido: movimiento 1,8–3,1): tres cuartos (0,5 rad) hacia el lado libre del encuadre
    // (vertical: la izquierda, la derecha la tapan los botones; 16:9: a la derecha, el personaje va en el tercio izquierdo). Los órganos giran con él.
    // al subir, el personaje realista sube escalones que ascienden hacia donde mira: casi de perfil para que no le tapen los pies (sin órganos)
    const free = long ? 1 : Math.sign(L.covered.left - L.covered.right) || (i % 2 ? -1 : 1);
    const facing = flat ? 0 : action === 'climb' ? (b.organ ? 0 : 1.3 * (i % 2 ? -1 : 1)) : moving ? 0.5 * free : 0;
    const rotY = ([x, y, z]) => [x * Math.cos(facing) + z * Math.sin(facing), y, -x * Math.sin(facing) + z * Math.cos(facing)];   // = spatial.actorAt: giro alrededor de la raíz del personaje
    const presenter = flat ? {
      id: 'presenter', type: 'character', start: 0,
      props: { visualStyle: 'cartoon2d', action: act2d(action), ...(EXPRESSION[b.expression] ? { expression: EXPRESSION[b.expression] } : {}), size: SIZE, position: [0, 0, 0], appearance: { lineStyle: 'clean', ...(script.bodyStyle === 'stick' ? { bodyStyle: 'stick' } : {}) } },   // 2D profesional: línea limpia, sombra en 2 tonos y squash & stretch
      tracks: [{ property: 'action', keyframes: [{ time: 0, value: act2d(action) }, ...(d > 3 && !moving ? [{ time: d / 2, value: act2d(action) === 'idle' ? 'thumbsUp' : 'idle', easing: 'step' }] : [])] }],
    } : {
      id: 'presenter', type: 'character', start: 0,
      props: { visualStyle: 'cartoon3d', action, ...(b.posture ? { posture: b.posture } : {}), ...(b.touch ? { bodyTouch: b.touch } : {}), ...(first && !b.reps && (b.touch || b.swell > 0 || b.muscles?.length) ? { preroll: PREROLL } : {}), ...(b.reps ? { postureCycle: { from: 'stand', to: b.posture ?? 'squat', period: b.reps } } : {}), ...beatMuscles(b, d), expression: EXPRESSION[b.expression] ?? 'neutral', facing, size: SIZE, position: [0, 0, 0],
        // pantalón corto en todo el vídeo si algún beat ilumina músculos de pierna: con pantalón largo el gemelo o el cuádriceps no se ven
        appearance: { realism: 'realistic', age: 'adult', build: 'average', hairStyle: 'short', facialHair: 'none', legwear: script.beats.some(legsLit) ? 'shorts' : 'pants', shirtColor: '#DC2626', outfitColor: '#DC2626' } },
      // alterna el gesto pedido con «talk» para que el personaje nunca quede estático (las acciones de desplazamiento ya se mueven: se mantienen)
      tracks: [{ property: 'action', keyframes: [{ time: 0, value: action }, ...(d > 3 && !sustained ? [{ time: d / 2, value: off ? (action === 'idle' ? 'point' : 'idle') : action === 'talk' ? 'explain' : 'talk', easing: 'step' }] : [])] }],
    };
    const entities = [presenter];
    if (b.jolt && !moving && presenter.props.position) presenter.tracks.push({ property: 'position', keyframes: joltKeys(presenter.props.position, b.jolt, d) });   // respingo repetido (hipo, sobresalto) visible sin audio
    // beat.emote (2D y 3D): símbolo de cómic sobre la cabeza (! ? sudor enfado…) desde beat.emoteAt s, para leer la emoción sin audio (Emote.tsx)
    if (b.emote) Object.assign(presenter.props, { emote: b.emote, ...((b.emoteAt ?? (i ? 0.35 : 0)) ? { emoteAt: b.emoteAt ?? 0.35 } : {}), ...(!flat && b.figure ? { emoteSide: true } : {}) });   // 3D: la caja de la cifra (encima del lienzo) taparía el emote sobre la cabeza   // tras el barrido de entrada: primero whoosh, luego pop
    // beat.joltText («¡HIC!»): onomatopeya de cómic en cada respingo, en el hueco entre la caja del gancho y el órgano, para que el gancho se lea sin audio
    if (b.jolt && b.joltText && !moving) joltKeys([0, 0, 0], b.jolt, d).filter(k => k.value[1] > 0).forEach((k, n) => entities.push({ id: 'sfx' + n, type: 'sfxText', start: T(Math.max(0, k.time - 0.07)), end: T(Math.min(d, k.time + 0.4)), props: { text: b.joltText, angle: n % 2 ? 10 : -12, durationInFrames: Math.round(0.47 * FPS) }, layout: { top: Math.round(L.size[1] * 0.305), left: Math.round(L.size[0] * (flat ? 0.48 : 0.56)), width: Math.round(L.size[0] * (flat ? 0.5 : 0.42)) } }));   // en 3D la cabeza queda más alta: más a la derecha para no tapar la cara
    let ctaBand = 0;
    if (cta) {   // G4: termina señalando a cámara (también en 2D: aquí point no pasa por act2d) con el texto para compartir en la franja alta, bajo la cifra si la hay
      const ctaAt = T(Math.max(0, d - 2.5)), kf = presenter.tracks[0].keyframes.filter(f => f.time < ctaAt);
      presenter.tracks[0].keyframes = kf.length ? [...kf, { time: ctaAt, value: 'point', easing: 'step' }] : [{ time: 0, value: 'point' }];
      if (!kf.length) presenter.props.action = 'point';
      const top = b.figure ? Math.round(figureBand(L, b.figure.label, b.figure.value, b.figure.unit) * L.size[1]) : L.figure.top, text = ctaText(script);
      ctaBand = (ctaBottom(text, top, L.size[0] - L.covered.left - L.covered.right) + CTA_GAP) / L.size[1];
      // 2D vertical: el índice del point (mano derecha, −30°) caía a la derecha del centro de la caja; se corre la caja hacia la mano con el mismo ancho
      // (sin partir más el texto) hasta CTA_SIDE: arriba la UI derecha de Shorts/Reels no tapa. shortcut: desplazamiento máximo, no el exacto del rayo; medido en escaleras 2D (capturas/87-cta-2d-caja), recalcular si cambia el plano del cierre o ARM_2D.point.
      const shift = flat ? Math.max(0, L.covered.right - CTA_SIDE) : 0;
      entities.push({ id: 'cta', type: 'text', start: ctaAt, props: { text, color: '#FFFFFF', fontSize: CTA_FONT, box: '#FACC15' }, layout: { top, left: L.covered.left + shift, right: L.covered.right - shift } });
    }
    if (b.figure) {
      // cifra grande sincronizada con la palabra que la dice; dura hasta el final de la escena
      const w = b.figure.at && words.find(x => x.startMs / 1000 >= start && tokens(x.text)[0] === tokens(b.figure.at)[0]);
      const at = Math.max(0.15, w ? w.startMs / 1000 - start : 0.4);
      if (at < d - 0.8) entities.push({ id: 'figure', type: 'figureCallout', start: T(at),
        props: { value: b.figure.value, ...(b.figure.unit ? { unit: b.figure.unit } : {}), ...(b.figure.label ? { label: b.figure.label } : {}), tone: b.figure.tone ?? 'neutral' },
        layout: L.figure });   // fuera de la franja tapada; en 16:9, en el tercio derecho junto al personaje
    }
    let camera, wowC = null, wowT = null, hairUnder = false;   // hairUnder: la cifra 3D puede tapar el pelo (HAIR_3D), no la cara   // G7: centro del protagonista (x, z del pulso) e inicio del acercamiento
    // agachado/sentado la cabeza baja ~0,9; con cifra en pantalla se deja hueco arriba bajando al sujeto en el encuadre
    // elevación (rise: climb pisa siempre un peldaño): sube todo el cuerpo, pies incluidos, así que hookFit sube el encuadre en vez de alejar la cámara
    const rise = !flat && action === 'climb' ? CLIMB_RISE : 0, dy = ({ squat: -0.9, kneel: -0.8, sit: -0.9, hinge: -0.5, lie: -1.6 }[b.posture] ?? 0) * (b.reps ? 0.5 : 1) + rise, top = b.figure || (i === 0 && b.posture) ? 0.35 : 0;
    // con el hookText en pantalla, la coronilla (en 2D, la frente o, con cifra o CTA, el pelo) y las manos alzadas quedan bajo su borde real (posturas: la cabeza baja dy)
    // 3D en marcha: también la coronilla del ciclo (gaitCrown), junto a la de pie: hookFit/bandLift toman el máximo, así que sólo alejan o suben (nunca acercan).
    // Medido (full shot de caminata e2/e6, ahogo e3): la de marcha entraba 11–15 px en la franja; flato e1 (hook, correr) ya cabía (+2 px).
    const hookOn = !long && !!script.hook && hookEnd > start, hookY = () => flat ? (b.figure || cta ? FACE_2D.hairTop : FACE_2D.top) : [[0, HEAD_TOP, 0], ...(moving ? gaitCrown(action, facing) : [])].map(p => [p[0], p[1] + (b.reps ? 0 : dy), p[2]]).concat(handPoints(presenter).map(p => [p[0], p[1] - LIFT + rise, p[2]]));
    // músculos iluminados del beat (tabla de bordes bajos): sobre los subtítulos, con la coronilla bajo la franja de arriba (hook, cifra o CTA)
    const fitLit = (cam, table) => { const lows = !flat && !long ? (b.muscles ?? []).filter(m => table[m] != null).map(m => [0, table[m] + dy, 0]) : []; return !lows.length ? cam : muscleFit(cam, lows, [[0, HEAD_TOP + (b.reps ? 0 : dy), 0]],
      Math.max(0.12, hookOn ? hookBand(script.hook) : 0, ctaBand, b.figure ? figureBand(L, b.figure.label, b.figure.value, b.figure.unit) : 0), subTop(L, captionLines(words, start, end)) - 24 / L.size[1]); };
    const side = [0, 0.9, -0.9][i % 3] * (flat ? 0.3 : 1);   // el 2D es un plano: de lado se deforma   // alterna ángulo entre escenas para que no se repita el plano
    if (b.organ && b.posture && b.posture !== 'stand') {
      // shortcut: place() coloca órganos para el personaje de pie; en otras posturas flotarían. Mejorar anclando al torso del rig.
      if (hookEnd) console.warn(`beat ${i + 1}: órgano omitido por postura ${b.posture}`); b = { ...b, organ: null };
    }
    if (first && !b.organ) {   // G2: sin órgano, el gancho es el movimiento: nunca reposo en el frame 0
      const kf = presenter.tracks[0].keyframes;
      if (kf[0].value === 'idle') { if (kf[1] && kf[1].value !== 'idle') [kf[0].value, kf[1].value] = [kf[1].value, kf[0].value]; else kf[0].value = flat ? 'thumbsUp' : 'point'; presenter.props.action = kf[0].value; }
    }
    if (b.organ) {
      // organ admite uno o varios (p. ej. ["lungs","diaphragm"]); la animación pedida se aplica al último (el protagonista)
      const organs = [b.organ].flat();
      organs.forEach((o, k) => entities.push({ id: 'organ-' + o, type: 'anatomy', start: first ? 0 : Math.min(0.3, d / 4),
        props: { type: o, animation: (k === organs.length - 1 && b.organAnimation) || ANIM[o] || 'float', ...(flat ? placeFlat(o) : o === 'brain' ? brainFront() : enlarge(o, place(o, [0, 0, 0], SIZE), GROW[o] ?? 1.5)) } }));
      followBreath(entities);   // el corazón baja con el centro tendinoso si el diafragma respira (escalas de reposo: aside y wowPulse escalan ambos igual)
      // primer plano del órgano sobre el torso; el sujeto queda en la mitad superior, libre de la franja de subtítulos
      // el protagonista es el último órgano; centro y alto en coordenadas de cámara (antes de LIFT/FLAT_DY, que se suman a la cámara después)
      const o = organs.at(-1), pl = entities.at(-1).props, [mn, mx] = BOUNDS[o];
      const center = rotY(mx.map((n, k) => pl.position[k] + (n + mn[k]) / 2 * pl.scale)).map((v, k) => v + (flat ? (k === 1 ? -FLAT_DY : 0) : (k === 1 ? ORGAN_DY : k === 0 ? ORGAN_DX : 0)));
      if (facing) for (const e of entities) if (e.type === 'anatomy') Object.assign(e.props, { position: rotY(e.props.position), rotation: [0, facing, 0] });   // sobre el torso girado
      const w = words.find(x => x.startMs / 1000 >= start && x.startMs / 1000 < end && ORGAN_WORD[o]?.test(tokens(x.text)[0] ?? ''));
      const wide = [side * 0.22, 2.5 + dy, 5.4], wideLook = [0, (i === 0 ? 2.45 : 2.2) + dy + top, 0], fig = wow && entities.find(e => e.type === 'figureCallout'), at = Math.min(early ? FIG_PUSH_END(d) : Infinity, Math.max(!flat && moving && !first ? FULL_HOLD : 0, fig ? fig.start : w ? w.startMs / 1000 - start : d * 0.3)), topFrac = Math.max(ctaBand, b.figure ? (flat && !long ? figureBand(L, b.figure.label, b.figure.value, b.figure.unit) : 0.27) : 0.12), top2D = (b.figure || cta) && !long ? FACE_2D.hairTop : FACE_2D.top;   // 2D con cifra: el pelo queda bajo la caja y su rótulo
      // variedad: si el plano de partida repite el del beat anterior, abre en 3/4 hacia el otro lado (organPush cierra casi de frente igual); en 2D (sin giro) cambia el tamaño.
      // Los retoques posteriores del plano de partida (16:9, LIFT) son traslaciones y no cambian la firma; hookFit del 2D vertical (aleja) sí: queda sin comparar tras él.
      if (!first && prevSig) wide.splice(0, 3, ...varyShot([wide, wide, wideLook], prevSig.map(q => ({ ...q, az: q.az + facing })), flat)[0]);
      if (flat && !long && b.figure) { const k = bandLift([[wide, wideLook]], FACE_2D.hairTop, topFrac); wide[1] += k; wideLook[1] += k; }   // también el plano de partida
      if (hookOn) { const k = bandLift([[wide, wideLook]], hookY(), hookBand(script.hook)); wide[1] += k; wideLook[1] += k; }   // plano de partida bajo el hookText
      if (flat && !long && script.organLayout !== 'center') {   // por defecto en 2D vertical (organLayout: 'center' lo desactiva): órgano ≥ 18 % del alto en 27/32 escenas medidas frente a 2/32 en el pecho
        // 2D vertical: el grupo de órganos sale del pecho y se amplía junto a la cara mientras la cámara se acerca (organAside)
        const parts = entities.filter(e => e.type === 'anatomy'), lift = p => p.map((v, k) => k === 1 ? v - FLAT_DY : v);
        const corners = parts.flatMap(e => BOUNDS[e.props.type].map(b => lift(b.map((n, k) => e.props.position[k] + n * e.props.scale))));
        const box = [0, 1].map(j => [0, 1, 2].map(k => (j ? Math.max : Math.min)(...corners.map(p => p[k]))));
        const t0 = pushStart(at, d), band = (first ? hookOn : hookEnd - start > t0) ? Math.max(topFrac, hookBand(script.hook)) : topFrac;   // escena 1: el plano cerrado ya se ve con el hookText   // el órgano no entra en la banda del hookText mientras se ve
        // plano de partida (hasta t0): el órgano en reposo en el pecho queda sobre los subtítulos y, si el personaje se desplaza (caminar, correr, subir),
        // también los pies; si no cabe, la cámara retrocede lo justo con el pelo bajo la franja (hookFit; con la frente, las puntas se cortan). La escena 1 arranca ya en el plano cerrado (closeStart).
        // La franja de arriba es la de lo que ya está en pantalla antes de t0 (una cifra que llega después no encoge el plano de partida).
        const need = [[[[box[0][0], box[0][1], box[1][2]], [box[1][0], box[0][1], box[1][2]]], 0.62], ...(moving ? [[[[0, flatY(1050), 0]], subTop(L)]] : [])];
        const shown = id => (entities.find(e => e.id === id)?.start ?? Infinity) < t0, band0 = Math.max(0.12, hookOn ? hookBand(script.hook) : 0, shown('figure') || shown('cta') ? topFrac : 0);
        if (!first && !need.every(([q, low]) => q.every(p => footV(wide, wideLook, p, 0, Math.tan(20 * Math.PI / 180)) <= low))) {
          const { s, k } = need.map(([q, low]) => hookFit([[wide, wideLook]], FACE_2D.hairTop, q, band0, low)).reduce((a, b) => b.s > a.s ? b : a);   // el más abierto: con el pelo fijo en la franja, lo de debajo sube y cabe en ambos
          const p = back([wide, wideLook], s); wide.splice(0, 3, p[0], p[1] + k, p[2]); wideLook[1] += k;
        }
        // variedad tras hookFit: lleva todas las escenas a la misma distancia mínima y el plano repetía el anterior (ahogo 2→3, caminata 4→5). Abrir empequeñece
        // al personaje (iteración 62) y un 3/4 no cambia nada (billboard que mira a cámara y suelo circular): se cambia la elevación (picado/contrapicado) a la misma distancia.
        const prevQ = !first && prevSig && prevSig.map(q => ({ ...q, az: q.az + facing })), repeats = (w, l) => prevQ.some(q => sameShot(shotSig(w, l), q));
        if (prevQ && repeats(wide, wideLook)) for (const a of [1, -1].map(n => n * (prevQ[0].el > 0 ? -1 : 1) * VARY_EL)) {   // primero, al lado contrario del anterior
          const w = tilt(wide, wideLook, a), { s, k } = need.map(([q, low]) => hookFit([[w, wideLook]], FACE_2D.hairTop, q, band0, low)).reduce((x, y) => y.s > x.s ? y : x);
          const p = back([w, wideLook], s), nw = [p[0], p[1] + k, p[2]], nl = wideLook.map((v, j) => j === 1 ? v + k : v);
          // el personaje no empequeñece (≤ 2 % más lejos) y la cámara no baja del suelo (vería el disco de CinematicFloor por debajo)
          if (s > 0.02 * Math.hypot(...w.map((v, j) => v - wideLook[j])) || nw[1] + FLAT_DY < 0.1 || repeats(nw, nl)) continue;
          wide.splice(0, 3, ...nw); wideLook.splice(0, 3, ...nl); break;
        }
        const kf0 = presenter.tracks[0].keyframes;
        // el gesto se hace en el plano de partida y el plano cerrado queda en reposo (brazos bajos: el contorno del lado de la cara ya no es el brazo
        // alzado y la columna del órgano crece). Con el gesto ≥ 0,9 s; si el pedido era reposo, el gesto alterno va antes.
        if (!first && !cta && kf0.length === 2 && t0 >= 0.9 && (kf0[1].value !== 'idle' || t0 < kf0[1].time)) presenter.tracks[0].keyframes = kf0[1].value === 'idle' ? [kf0[0], { ...kf0[1], time: t0 }] : [{ ...kf0[0], value: kf0[1].value }, { ...kf0[1], time: t0, value: 'idle' }];
        const kf1 = presenter.tracks[0].keyframes, acts = kf1.filter((f, n) => first || f.time >= t0 || !(kf1[n + 1]?.time <= t0)).map(f => f.value);   // gestos durante el acercamiento y el plano cerrado
        const arms = asideArms([...new Set(acts)], i % 2 ? -1 : 1);   // lado opuesto a la mano que gesticula (medido: con la mano baja de talk también sale mayor que encima de ella)
        // G7: la columna se calcula para el órgano en su pico (×WOW), así el pulso no pisa la cara (FACE_2D) ni sale del plano; el plano final no es más
        // abierto que el de la escena sin wow (maxH) y, dentro de ese límite, es el que más amplía el pico (f = ∞). Antes se abría (z 4,8 → 6,3).
        const c0 = box[0].map((n, k) => (n + box[1][k]) / 2), wbox = wow ? box.map(p => p.map((n, k) => c0[k] + (n - c0[k]) * WOW)) : box;
        const opts = { ...arms, top: top2D }, aside = wow ? organAside(wide, wideLook, wbox, at, d, band, arms.side, Infinity, { ...opts, maxH: organAside(wide, wideLook, box, at, d, band, arms.side, 0.2, opts).H })
          : organAside(wide, wideLook, box, at, d, band, arms.side, 0.2, opts);
        camera = aside.camera;
        for (const e of parts) {
          // un órgano que en reposo tapa la cara (cerebro: placeFlat lo pone sobre la cabeza, mayor que ella) no aparece hasta que se nombra: brota pequeño y sale a su columna
          const [bmn, bmx] = BOUNDS[e.props.type], rest = lift(bmn.map((n, k) => e.props.position[k] + (n + bmx[k]) / 2 * e.props.scale));
          const late = rest[1] > FACE_2D.chin && Math.abs(rest[0]) < FACE_2D.half;
          if (late && !first) e.start = aside.t0;
          const a = T(aside.t0 - e.start), z = T(aside.t1 - e.start), p0 = e.props.position, sc = e.props.scale;   // tiempos de pista relativos a la entidad
          const kf = (from, to) => first ? [{ time: 0, value: to }] : [{ time: 0, value: from }, ...(a > 0 ? [{ time: a, value: from, easing: 'linear' }] : []), { time: z, value: to, easing: 'easeInOut' }];
          e.tracks = [{ property: 'position', keyframes: kf(p0, aside.move(lift(p0)).map((v, k) => k === 1 ? v + FLAT_DY : v)) }, { property: 'scale', keyframes: kf(late ? sc * 0.1 : sc, sc * aside.k) }];
          if (!first && e.start > 0) { const op = e.props.opacity ?? 1; e.props.opacity = 0; e.tracks.push({ property: 'opacity', keyframes: [{ time: 0, value: 0 }, { time: T(ORGAN_FADE), value: op, easing: 'easeOut' }] }); }   // órgano que aparece a mitad de escena: mismo fundido que en 3D
          if (wow) {   // G7: pulso ×WOW alrededor del centro de la columna, desde el acercamiento hasta ~2,2 s después de su inicio
            const lc = aside.move(c0), to = e.tracks[0].keyframes.at(-1).value, b = T(Math.min(d, aside.t0 + 2.2) - e.start);
            e.tracks = [{ property: 'position', keyframes: wowPulse(e.tracks[0].keyframes, to.map((v, k) => (k === 1 ? lc[k] + FLAT_DY : lc[k]) + (v - (k === 1 ? lc[k] + FLAT_DY : lc[k])) * WOW), b) },
              { property: 'scale', keyframes: wowPulse(e.tracks[1].keyframes, sc * aside.k * WOW, b) }, ...e.tracks.filter(t => t.property === 'opacity')];
          }
        }
      } else {
        // con el hookText aún en pantalla al acercarse, la coronilla y las manos alzadas quedan bajo su borde real (en 2D las manos nunca pasan de la frente: ARM_2D)
        const hook = first ? hookOn : !long && hookEnd - start > pushStart(at, d), head = flat ? { ...HEAD_2D, face: top2D } : { top: hook || cta ? Math.max(HEAD_TOP, handsTop(presenter) - LIFT) : HEAD_TOP };   // G4: la mano que señala tampoco entra en la franja del texto
        // 3D en marcha: organPush encuadra la coronilla de pie, pero la del ciclo (gaitCrown) va adelantada y en el plano cerrado (que acaba 0,15 más cerca)
        // proyecta más alta. Si con la pose final la de marcha (o sus cejas, dy = HAIR_3D) entra en la franja t, se baja la cara de organPush (face) lo que falta,
        // medido con footV: nunca acerca la cámara; sin marcha, o si ya cabía, el plano no cambia. Medido: caminar escaleras e2 −4 px bajo la caja de la cifra.
        const gc = !flat && moving ? gaitCrown(action, facing)[0] : null, tan20 = Math.tan(20 * Math.PI / 180);
        const gaitPush = (t, opts, dy = 0) => {
          let c = organPush(wide, wideLook, center, (mx[1] - mn[1]) * pl.scale, at, d, t, opts); if (!gc || t == null) return c;
          const q = [gc[0], gc[1] - dy, gc[2]]; let face = opts?.face ?? opts?.top ?? HEAD_TOP;
          for (let n = 0; n < 8; n++) {
            const p = c.tracks[0].keyframes.at(-1).value, f = footV(p, c.tracks[1].keyframes.at(-1).value, q, 0, tan20);
            if (f >= t - 1e-4) break;
            face += (t - f) * 2 * tan20 * Math.hypot(...p.map((v, j) => v - q[j])) + 1e-3;
            c = organPush(wide, wideLook, center, (mx[1] - mn[1]) * pl.scale, at, d, t, { ...opts, face });
          }
          return c;
        };
        // G7 sin cifra ni hookText: plano más cerrado, con la coronilla real (modelo de la QA) bajo una franja mínima; con cifra se mantiene su banda (no tapa la cara)
        const wowClose = wow && !flat && !b.figure && !hook;
        const push = t => gaitPush(wowClose ? 0.03 : hook ? Math.max(t, hookBand(script.hook)) : t, wowClose ? { top: crownTop(presenter) - LIFT } : flat || hook || cta ? head : undefined);
        camera = push(topFrac);
        // 3D vertical con cifra: la franja fija (0,27) queda por encima de la caja real (figureBand); se baja hacia ella mientras el plano cerrado no se aleje > 2 %
        // (con el órgano a ≤ 62 % no cabe elevar el encuadre: el resto lo resuelve o avisa figureClear). Medido: llegar a la caja alejaba 3–20 %.
        if (!flat && !long && b.figure) {
          const far = c => Math.hypot(...[0, 1, 2].map(k => c.tracks[0].keyframes[2].value[k] - c.tracks[1].keyframes[2].value[k])), d0 = far(camera);
          const real = Math.max(ctaBand, figureBand(L, b.figure.label, b.figure.value, b.figure.unit));
          let reached = false; for (let t = real; t > topFrac; t -= 0.005) { const c = push(t); if (far(c) <= 1.02 * d0) { camera = c; reached = t === real; break; } }
          // si la coronilla no cabe bajo la caja real, la franja puede tapar el pelo (HAIR_3D) pero no la cara, como el pelo del muñeco 2D: figureClear mira las cejas y,
          // si la cara aún entra en la caja con este plano, se rehace con la cara bajo la caja real (alejando ≤ HAIR_FAR). Medido en los primeros
          // planos de corazón con rótulo de dos líneas (sentadilla e5, pump e3): sin pelo bajo la caja había que alejar 20–23 %; con el rótulo en una línea, 9–11 %
          // (y no cabe: 34–36 caracteres en un hueco de 30); con el órgano hasta el 70 % del alto en vez del 62 %, 16–18 %; tapando el pelo, 2,6 y 5,0 % (HAIR_FAR).
          // Nunca más cerca que el plano ya elegido (minH), así no tapa más pelo del necesario. Las escenas cuya coronilla ya cabía no cambian.
          const k2 = camera.tracks[0].keyframes.at(-1).value, l2 = camera.tracks[1].keyframes[2].value, tan = Math.tan(20 * Math.PI / 180);
          hairUnder = !reached && !hook && !cta && !wowClose;
          if (hairUnder && footV(k2, l2, [0, HEAD_TOP - HAIR_3D, 0], 0, tan) < real) {
            const hair = gaitPush(real, { top: HEAD_TOP, face: HEAD_TOP - HAIR_3D, minH: 2 * tan * Math.abs(camera.tracks[0].keyframes[2].value[2] - l2[2]) }, HAIR_3D);
            if (far(hair) <= HAIR_FAR * d0) camera = hair; else hairUnder = false;
          }
        }
        // 3D con desplazamiento (no la escena 1, G2): abre en plano entero —pies sobre los subtítulos, cabeza y manos bajo la franja— ~1 s o hasta el acercamiento
        // (como hookFit en 2D); si el órgano se nombra más tarde (> 2,2 s; antes, el plano entero dura hasta el acercamiento y no hay dos movimientos seguidos), vuelve en 0,6 s al plano pecho-cabeza de partida y el acercamiento sigue igual.
        if (!flat && moving && !first) {
          // franja de arriba: sólo la de lo que ya está en pantalla mientras dura el plano entero (hasta que la cámara llega al plano siguiente); una cifra que llega después no lo encoge
          const k1 = camera.tracks[0].keyframes[1].time, t1 = T(Math.min(FULL_HOLD, k1)), until = k1 > t1 + 1.2 ? T(t1 + 0.6) : camera.tracks[0].keyframes[2]?.time ?? d;
          const shown = id => (entities.find(e => e.id === id)?.start ?? Infinity) < until, band = Math.max(0.12, hookOn ? hookBand(script.hook) : 0, shown('figure') || shown('cta') ? topFrac : 0);
          // abajo, igual: los pies sobre las líneas de subtítulos que se ven en ese tramo (una línea deja ~4 % más de alto), con 24 px de aire: medido, sin él la suela roza la caja de la palabra clave
          const { s, k } = hookFit([[wide, wideLook]], hookY(), [[0, rise - LIFT, 0]], band, subTop(L, captionLines(words, start, start + until)) - 24 / L.size[1]), p = back([wide, wideLook], s);
          const full = { position: [p[0], p[1] + k, p[2]], lookAt: wideLook.map((v, j) => j === 1 ? v + k : v) };
          // variedad: girar alrededor del eje vertical de la mirada (pasa por los pies) no cambia el encuadre vertical, pies incluidos
          full.position = varyShot([full.position, full.position, full.lookAt], prevSig && prevSig.map(q => ({ ...q, az: q.az + facing })), false, true)[0];
          camera.tracks = camera.tracks.map(t => {
            const kf = t.keyframes, a = full[t.property], tf = T(Math.min(FULL_HOLD, kf[1].time));   // kf[1]: inicio del acercamiento (t0)
            return { ...t, keyframes: kf[1].time > tf + 1.2 ? [{ time: 0, value: a }, { time: tf, value: a, easing: 'linear' }, { time: T(tf + 0.6), value: kf[0].value, easing: 'easeInOut' }, ...kf.slice(1)] : [{ time: 0, value: a }, { ...kf[1], value: a }, ...kf.slice(2)] };
          });
          Object.assign(camera, full);
          // en el plano entero el órgano, por delante del pecho, se despega del torso (paralaje: flota junto al cuello): entra al llegar al plano siguiente
          const inChest = fullShotEnd(camera.tracks[0].keyframes);
          for (const e of entities) if (e.type === 'anatomy') {
            e.start = Math.max(e.start, inChest);
            const op = e.props.opacity ?? 1;   // entra con fundido (no de golpe): opacidad 0 → op en ORGAN_FADE s
            e.props.opacity = 0; (e.tracks ??= []).push({ property: 'opacity', keyframes: [{ time: 0, value: 0 }, { time: T(ORGAN_FADE), value: op, easing: 'easeOut' }] });
          }
        }
        if (wow) { wowC = center; wowT = pushStart(at, d); }
      }
      if (first) camera = closeStart(camera, d);   // casi frontal: el órgano va por delante del pecho y en ángulo se despega del cuello (paralaje). Pecho-cabeza: cara y órgano a la vez (personaje realista: más cerca, la cara es más pequeña)
    } else if (wide) {
      camera = !moving ? fitLit(shot(...varyShot([[side, 1.75 + dy, 7.6], [side * 0.6, 1.7 + dy, 6.9], [0, 1.6 + dy + top, 0]], prevSig, flat, true), d), LEG_MUSCLE_LOW)   // músculos de pierna sin andar: lo iluminado sobre los subtítulos
        : action === 'climb' ? shot([side * 0.5, 1.7 + dy, 10.2], [side * 0.3, 1.65 + dy, 9.4], [0, (flat ? 2.15 : 1.25) + dy + top, 0], d)   // subir: cuerpo entero y peldaños bajo los pies
        : shot(...varyShot([[side, 1.75 + dy, 7.6], [side * 0.6, 1.7 + dy, 6.9], [0, 1.6 + dy + top, 0]], prevSig && prevSig.map(q => ({ ...q, az: q.az + facing })), flat, true), d);   // plano general: la acción de piernas se ve entera, pies incluidos
    } else {
      camera = shot(...varyShot([[side, 2.55 + dy, 6.3], [side * 0.6, 2.5 + dy, 5.3], [0, (i === 0 ? 2.55 : 2.3) + dy + top, 0]], prevSig, flat), d);   // plano medio cintura-cabeza con acercamiento (sin repetir el del beat anterior)
      // músculos del tronco iluminados (abdomen, lumbar, pecho): sobre los subtítulos, con la coronilla bajo la franja de arriba (hook, cifra o CTA)
      camera = fitLit(camera, TORSO_MUSCLE_LOW);
    }
    if (first && !b.organ) camera.tracks[0].keyframes[1].easing = 'easeOut';   // G2: la cámara ya se desplaza en el primer frame (easeInOut arranca parado)
    if (hookOn && !b.organ) {   // sin órgano: las poses visibles con el hook (hasta la primera que llega a su final) quedan bajo su borde
      const orig = camera;
      const kf = camera.tracks[0].keyframes, n = kf.findIndex(f => f.time >= hookEnd - start), poses = kf.slice(0, n < 0 ? kf.length : n + 1).map(f => [f.value, camera.lookAt]);
      if (wide) {   // plano entero: además los pies quedan sobre los subtítulos, así que la cámara retrocede en vez de sólo subir
        const { s, k } = hookFit(poses, hookY(), [[0, flat ? flatY(1050) : rise - LIFT, 0]], hookBand(script.hook), subTop(L));
        const pos = v => back([v, camera.lookAt], s);
        camera = raise({ ...camera, position: pos(camera.position), tracks: camera.tracks.map(t => t.property !== 'position' ? t : { ...t, keyframes: t.keyframes.map(f => ({ ...f, value: pos(f.value) })) }) }, k);
      } else camera = raise(camera, bandLift(poses, hookY(), hookBand(script.hook)));
      camera = hookReturn(orig, camera, T(hookEnd - start), d);
    }
    // 2D vertical con cifra y sin órgano: el pelo queda bajo la caja y su rótulo en todas las poses del plano (de pie: el alto máximo, también entre repeticiones)
    if (cta && !b.organ) { const look = camera.tracks.find(t => t.property === 'lookAt')?.keyframes; camera = raise(camera, bandLift(camera.tracks[0].keyframes.map(f => [f.value, look ? sampleKeys(look, f.time) : camera.lookAt]), hookY(), ctaBand)); }   // G4: cabeza y mano bajo el texto
    if (flat && !long && b.figure && !b.organ) camera = raise(camera, bandLift(camera.tracks[0].keyframes.map(f => [f.value, camera.lookAt]), FACE_2D.hairTop, figureBand(L, b.figure.label, b.figure.value, b.figure.unit)));
    // 16:9: la cámara se desplaza a la derecha (sin girar) y el personaje queda en el tercio izquierdo
    if (long) camera = { ...camera, position: camera.position.map((v, k) => k ? v : v + 1.6), lookAt: camera.lookAt.map((v, k) => k ? v : v + 1.6),
      tracks: camera.tracks.map(t => ({ ...t, keyframes: t.keyframes.map(f => ({ ...f, value: f.value.map((v, k) => k ? v : v + 1.6) })) })) };
    const up = flat ? FLAT_DY : LIFT;
    camera = { ...camera, position: camera.position.map((v, k) => k === 1 ? v + up : v), lookAt: camera.lookAt.map((v, k) => k === 1 ? v + up : v),
      tracks: camera.tracks.map(t => ({ ...t, keyframes: t.keyframes.map(f => ({ ...f, value: Array.isArray(f.value) ? f.value.map((v, k) => k === 1 ? v + up : v) : f.value })) })) };
    if (cta) ctaHead = { band: ctaBand, pts: (typeof hookY() === 'number' ? [[0, hookY(), 0]] : hookY()).map(q => q.map((v, k) => k === 1 ? v + up : v)) };   // G4: lo alto de la cabeza y las manos, en mundo
    const figHead = !long && b.figure && entities.some(e => e.type === 'figureCallout') && [figureBand(L, b.figure.label, b.figure.value, b.figure.unit), ...[0, HAIR_3D].map(h => (flat ? [[0, FACE_2D.hairTop, 0]] : (moving ? gaitCrown(action, facing) : [[0, HEAD_TOP, 0]]).map(p => [p[0], p[1] + (b.reps ? 0 : dy) - (hairUnder ? HAIR_3D : h), p[2]])).map(p => [p[0], p[1] + up, p[2]]))];   // 3D: la coronilla (como hookY; en marcha, su envolvente del ciclo) y las cejas (con hairUnder, ambas las cejas)
    if (!flat) for (const e of entities) if (e.type === 'anatomy' && e.props.position) e.props.position = e.props.position.map((v, k) => k === 1 ? v + LIFT + ORGAN_DY : k === 0 ? v + ORGAN_DX : v);
    // G7: el grupo crece ×WOW con el acercamiento desde su borde alto (medido: alrededor del centro la tráquea tapa la cara) y se adelanta (no se hunde en el pecho)
    const organsNow = entities.filter(x => x.type === 'anatomy'), groupTop = wowC && Math.max(...organsNow.map(e => e.props.position[1] + BOUNDS[e.props.type][1][1] * e.props.scale));
    if (wowC) for (const e of organsNow) {
      const c = [wowC[0], groupTop, wowC[2]], p = e.props.position, s = e.props.scale, [bmn, bmx] = BOUNDS[e.props.type];
      const a = T(Math.max(0, wowT - e.start)), z = T(Math.max(a + ORGAN_FADE, Math.min(d, wowT + 0.9) - e.start)),   /* órgano que entra al acabar el acercamiento (desplazamiento): crece mientras aparece, sin claves en el mismo instante */ b = T(Math.min(d, wowT + 2.2) - e.start), still = v => [{ time: 0, value: v }, ...(a > 0 ? [{ time: a, value: v, easing: 'linear' }] : []), { time: z, value: v, easing: 'easeInOut' }];
      const peak = p.map((v, k) => c[k] + (v - c[k]) * WOW + (k === 2 ? (bmx[2] - bmn[2]) * s * (WOW - 1) / 2 : 0));
      e.tracks = [{ property: 'position', keyframes: wowPulse(still(p), peak, b) }, { property: 'scale', keyframes: wowPulse(still(s), s * WOW, b) }, ...(e.tracks ?? []).filter(t => t.property === 'opacity')];
    }
    const scene = { id: 'scene-' + (i + 1), start: Math.round(start * 1000) / 1000, end: Math.round(end * 1000) / 1000, presentation: 'clean', look: 'cinematic',
      accent: ACCENT[i % ACCENT.length], environment: 'studio', camera, ...(script.parallax ? { parallax: true } : {}), ...((b.backdrop ?? script.backdrop) ? { backdrop: b.backdrop ?? script.backdrop } : {}), ...((b.place ?? script.place) ? { backdropImage: placePath(b.place ?? script.place) } : {}),   // capas de profundidad (ParallaxLayers)
      transition: { type: 'cut', durationInFrames: 1 }, entities };
    if (figHead) figHeads.set(scene, figHead);
    keepGestures(scene, long ? 16 / 9 : 9 / 16);   // la mano que señala o saluda nunca queda cortada: aleja la cámara lo mínimo
    // con el hookText el plano cambia según su franja: el beat siguiente se compara con el de la misma escena sin hook, así no varía según el hook
    // (organ-push-framing: «la escena sin hook no cambia con el hook»)
    if (hookEnd) { const plain = hookOn ? beatScene(beat, i, 0, early) : scene; prevSig = [0, d].map(t => shotSig(...['position', 'lookAt'].map(p => sampleKeys(camKeys(plain.camera, p), t)), facing)); }
    return scene;
  };
  const scenes = script.beats.map((beat, i) => {
    const sig = prevSig, sc = beatScene(beat, i, hookEnd);
    if (!figHeads.has(sc) || figureSpan(sc, ...figHeads.get(sc)).fits) return sc;
    // la cifra no tendría ≥ 0,8 s con la cabeza fuera de su caja: se rehace la escena con el acercamiento adelantado y sólo se queda si así cabe
    const kept = [prevSig, ctaHead]; prevSig = sig;
    const early = beatScene(beat, i, hookEnd, true);
    if (figureSpan(early, ...figHeads.get(early)).fits) return early;
    [prevSig, ctaHead] = kept;
    // 3D: si la coronilla no deja hueco, la caja puede tapar el pelo pero no la cara (cejas; HAIR_3D), como en el primer plano con hairUnder
    const [band, , face] = figHeads.get(sc); if (!flat && figureSpan(sc, band, face).fits) figHeads.set(sc, [band, face]);
    return sc;
  });
  for (const sc of scenes.slice(1)) sc.transition = { type: 'whip', durationInFrames: 5 };   // barrido rápido al entrar cada beat (TransitionEngine), con su whoosh en autoSfx
  const loop = !long && script.loop !== false && scenes.length > 1;
  if (loop) loopBack(scenes[0], scenes.at(-1));   // G3 (sólo vertical; loop:false lo quita)
  if (ctaHead) ctaClear(scenes.at(-1), ctaHead.band, ctaHead.pts);   // G4: tras el último retoque de cámara (bucle incluido)
  for (const sc of scenes) if (figHeads.has(sc)) figureClear(sc, ...figHeads.get(sc));   // cifra 2D: también con la cámara final
  if (flat) for (const sc of scenes) textureDistance(sc);   // textura 2D según el plano más cerrado de la escena (tras el último retoque de cámara)
  const video = {
    schemaVersion: 1, id: 'claude-' + script.slug, title: script.title, fps: FPS, width: long ? 1920 : 1080, height: long ? 1080 : 1920, duration,
    audio: { voice: { src: audioBase + '/voice.mp3', volume: 1, startFrame: 0 }, music: { src: 'audio/music/curiosity.wav', volume: 0.08, startFrame: 0, loop: true },
      effects: [...autoSfx(scenes, FPS),
        ...script.beats.filter(b => b.sfx).map(b => { const w = words.find(x => tokens(x.text)[0] === tokens(b.sfx.word)[0]); return w && { src: 'audio/sfx/' + b.sfx.src, volume: 0.5, startFrame: Math.round(w.startMs / 1000 * FPS) }; }).filter(Boolean),
        // beat.joltSfx (p. ej. 'cc0/03_slap_hit.wav'): el sonido suena en el pico de cada respingo (escena = beat, como en el resto de compose)
        ...script.beats.flatMap((b, i) => b.jolt && b.joltSfx && scenes[i] ? joltKeys([0, 0, 0], b.jolt, scenes[i].end - scenes[i].start).filter(k => k.value[1] > 0).map(k => ({ src: 'audio/sfx/' + sfxPath(b.joltSfx), volume: 0.4, startFrame: Math.round((scenes[i].start + k.time - 0.07) * FPS) })) : [])] },
    subtitles: { src: audioBase + '/captions.json', wordsPerGroup: 3, fontSize: long ? 56 : 64, bottom: L.subtitles.bottom, color: '#FFFFFF', activeColor: '#FBBF24', position: 'bottom', emphasis: 'box', keywords: script.keywords ?? [] },
    ...(script.narrador === 'off' ? {} : { lipsync: audioBase + '/lipsync.json' }),
    // G3: con bucle, el hookText vuelve en los mismos 0,3 s en que sale el CTA y el último frame acaba como el frame 0
    hookText: { text: script.hook, start: 0, end: hookEnd, color: '#FBBF24', ...(loop && scenes.at(-1).end - 0.3 > hookEnd ? { loopIn: T(scenes.at(-1).end - 0.3) } : {}) },
    // sin seriesHeader: la franja superior (~0–220 px) la tapan los títulos «Reels»/«Shorts» de las apps
    scenes,
  };
  return video;
}

if (process.argv[1] === import.meta.filename) {
  const file = process.argv[2];
  const script = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (process.argv.includes('--2d')) script.estilo = '2d';
  const audioBase = 'audio/claude-studio/' + script.slug;
  const dir = path.join(ROOT, 'public', audioBase);
  fs.mkdirSync(dir, { recursive: true });
  const words = await voice(script, dir);
  const lip = path.join(dir, 'lipsync.json');
  if (!fs.existsSync(lip)) execFileSync(path.join(ROOT, '.venv/Scripts/python.exe'), [path.join(ROOT, 'tools/audio/generate_lipsync.py'), path.join(dir, 'voice.mp3'), '-o', lip, '--fps', String(FPS)], { stdio: 'inherit' });
  const video = compose(script, words, audioBase);
  const out = path.join(ROOT, 'tools/claude-studio/out', script.slug + (script.estilo === '2d' ? '-2d' : ''));
  fs.mkdirSync(out, { recursive: true });
  const props = path.join(out, 'props.json');
  fs.writeFileSync(props, JSON.stringify({ video }, null, 2));
  // por fichero: en línea de comandos un vídeo largo supera el límite de Windows (ENAMETOOLONG)
  execFileSync(process.execPath, [path.join(ROOT, 'node_modules/tsx/dist/cli.mjs'), '-e', `import {validateVideo} from './src/engine/director/VideoValidator';import fs from 'node:fs';validateVideo(JSON.parse(fs.readFileSync(${JSON.stringify(props)},'utf8')).video)`], { cwd: ROOT, stdio: 'inherit' });   // lanza si el vídeo no es válido
  console.log('props →', path.join(out, 'props.json'), `${video.duration}s, ${video.scenes.length} escenas`);
}
