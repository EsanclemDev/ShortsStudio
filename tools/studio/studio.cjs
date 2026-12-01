'use strict';
// Fuente de verdad del estudio (docs/rediseno/01-arquitectura.md §3): canales, zonas seguras y rúbricas.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const ROOT = path.resolve(__dirname, '../..'), STUDIO = path.join(ROOT, 'studio');
const OPS_DIR = process.env.STUDIO_OPS_DIR || 'E:/Operaciones';
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));

function channel(id) {
  const dir = path.join(STUDIO, 'channels');
  for (const f of fs.readdirSync(dir)) { const c = readJson(path.join(dir, f)); if (c.id === id || c.legacyIds?.includes(id)) return c; }
  throw Error('Canal desconocido: ' + id);
}
const rubric = (id, version) => readJson(path.join(STUDIO, 'rubrics', `${id}@${version}.json`));

// Unión de zonas tapadas por las plataformas destino → posiciones de los overlays y caja del sujeto.
function layout(aspect, platforms, zones = readJson(path.join(STUDIO, 'safe-zones.json'))) {
  const z = zones[aspect]; if (!z) throw Error('Aspecto sin zonas seguras: ' + aspect);
  const list = platforms.filter(p => z[p]); if (!list.length) throw Error('Ninguna plataforma con zonas para ' + aspect);
  const u = Object.fromEntries(['top', 'bottom', 'left', 'right'].map(k => [k, Math.max(...list.map(p => z[p][k]))]));
  const [w, h] = z.size, vertical = h > w;
  return {
    aspect, size: [w, h], covered: u,
    subtitles: { position: 'bottom', bottom: u.bottom },
    hook: { top: u.top },
    figure: vertical ? { top: u.top + 40, left: u.left + 120 } : { top: Math.round(h * 0.28), left: Math.round(w * 0.6) },
    subjectBox: { top: u.top, bottom: h - u.bottom, left: u.left, right: w - u.right },
  };
}

// Lock con caducidad: un proceso muerto no deja bloqueado el fichero para siempre.
function lock(file, { ttlMs = 30 * 60_000 } = {}) {
  const lf = file + '.lock', me = { pid: process.pid, host: os.hostname(), at: Date.now(), ttlMs };
  try { fs.writeFileSync(lf, JSON.stringify(me), { flag: 'wx' }); }
  catch (e) {
    if (e.code !== 'EEXIST') throw e;
    let cur; try { cur = readJson(lf); } catch { cur = null; }   // lock heredado (vacío o formato viejo)
    const alive = cur && cur.host === me.host && (() => { try { process.kill(cur.pid, 0); return true; } catch { return false; } })();
    const expired = !cur || Date.now() - cur.at > (cur.ttlMs ?? ttlMs);
    if (!(expired && !alive)) throw Error('Bloqueado por otro proceso: ' + lf);
    fs.writeFileSync(lf, JSON.stringify(me));   // recupera un lock vencido y huérfano
  }
  return () => { try { if (readJson(lf).pid === me.pid) fs.unlinkSync(lf); } catch {} };
}

// Coste: registro de anexión con unidades y tope diario de voz por canal.
function voiceCharsToday(channelId, ledger = path.join(OPS_DIR, 'COST_LEDGER.jsonl'), now = new Date()) {
  if (!fs.existsSync(ledger)) return 0;
  const day = now.toISOString().slice(0, 10), ids = [channelId, ...channel(channelId).legacyIds];
  return fs.readFileSync(ledger, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } })
    .filter(e => e && e.proveedor === 'elevenlabs' && String(e.ts).startsWith(day) && ids.includes(e.canal))
    .reduce((s, e) => s + (e.caracteres || 0), 0);
}
function assertVoiceBudget(channelId, chars, opts) {
  const max = channel(channelId).budget.voiceCharsPerDay, used = voiceCharsToday(channelId, opts?.ledger, opts?.now);
  if (used + chars > max) throw Error(`Presupuesto de voz superado (${used}+${chars} > ${max} caracteres hoy)`);
  return { used, max };
}
function recordCost(entry, ledger = path.join(OPS_DIR, 'COST_LEDGER.jsonl')) {
  fs.appendFileSync(ledger, JSON.stringify({ ts: new Date().toISOString(), tipo: 'real', ...entry }) + '\n');
}

module.exports = { ROOT, STUDIO, OPS_DIR, channel, rubric, layout, lock, voiceCharsToday, assertVoiceBudget, recordCost };
