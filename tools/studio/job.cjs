'use strict';
// ContentJob: una ficha por pieza con estado explícito (docs/rediseno/01-arquitectura.md §3.1 y §4).
const fs = require('node:fs'), path = require('node:path');
const { STUDIO, lock } = require('./studio.cjs');
const JOBS = process.env.STUDIO_JOBS_DIR || path.join(STUDIO, 'jobs');

const STATES = ['idea', 'research', 'script', 'script_review', 'voice', 'direction', 'visual_qa', 'render', 'audit', 'seo', 'scheduled', 'published', 'measured'];
const TERMINAL = ['measured', 'blocked', 'cancelled'];
// Transiciones permitidas: hacia delante de una en una, retrocesos de corrección y bloqueo/cancelación desde cualquier estado.
const BACK = { script_review: ['script'], visual_qa: ['direction'], audit: ['direction'], render: ['direction'], seo: ['direction'] };   // tras el SEO aún se puede volver a dirección (repite QA, render y auditoría)
function allowed(from, to) {
  if (to === 'blocked' || to === 'cancelled') return !TERMINAL.includes(from);
  if (from === 'blocked') return STATES.includes(to);   // desbloqueo manual a un estado concreto
  const i = STATES.indexOf(from), j = STATES.indexOf(to);
  return (i >= 0 && j === i + 1) || (BACK[from] ?? []).includes(to);
}

const SHORT = { 'el-cuerpo-en-claro': 'cuerpo', asiescomofunciona3d: 'acf3d', 'los-obsoletos': 'obs' };
const jobId = (channel, slug, date = new Date()) => `${SHORT[channel] ?? channel}-${date.toISOString().slice(0, 10).replace(/-/g, '')}-${slug}`;
const file = id => path.join(JOBS, id, 'job.json');

function create({ channel, slug, format = 'short', origin = null, outDir, script, by = 'claude', date }) {
  if (!/^[a-z0-9][a-z0-9-]{1,80}$/.test(slug)) throw Error('slug inválido: ' + slug);
  const id = jobId(channel, slug, date);
  if (fs.existsSync(file(id))) throw Error('La ficha ya existe: ' + id);
  const now = new Date().toISOString();
  const job = { schemaVersion: 1, jobId: id, channel, format, slug, origin, outDir, script, state: 'idea', stages: {}, publications: {}, metrics: {}, history: [{ at: now, from: null, to: 'idea', by }] };
  fs.mkdirSync(path.dirname(file(id)), { recursive: true });
  save(job, { backup: false });
  return job;
}
const load = id => JSON.parse(fs.readFileSync(file(id), 'utf8'));
const list = () => fs.existsSync(JOBS) ? fs.readdirSync(JOBS).filter(d => fs.existsSync(file(d))).map(load) : [];

// Escritura atómica con lock caducable y copia previa en history/ (nunca se borra nada).
function save(job, { backup = true } = {}) {
  const f = file(job.jobId), release = lock(f);
  try {
    if (backup && fs.existsSync(f)) {
      const h = path.join(path.dirname(f), 'history'); fs.mkdirSync(h, { recursive: true });
      fs.copyFileSync(f, path.join(h, new Date().toISOString().replace(/[:.]/g, '-') + '.json'));
    }
    fs.writeFileSync(f + '.tmp', JSON.stringify(job, null, 1)); fs.renameSync(f + '.tmp', f);
  } finally { release(); }
  return job;
}

function transition(job, to, { by = 'claude', note } = {}) {
  if (!allowed(job.state, to)) throw Error(`Transición no permitida: ${job.state} → ${to}`);
  job.history.push({ at: new Date().toISOString(), from: job.state, to, by, ...(note ? { note } : {}) });
  job.state = to; return job;
}
function stage(job, name, data) { job.stages[name] = { ...(job.stages[name] ?? {}), ...data, at: new Date().toISOString() }; return job; }

module.exports = { JOBS, STATES, TERMINAL, allowed, jobId, create, load, list, save, transition, stage, file };
