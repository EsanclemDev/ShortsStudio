'use strict';
// Perfiles de canal (multicanal, fase 1). Almacén: .secrets/desktop/channels.json (sin secretos).
// Compatibilidad: el canal por defecto («El cuerpo en claro», id = marca histórica 'elcuerpoenclaro') es el
// canal implícito de todo dato sin channelId (proyectos, out/, métricas, calendario, ingresos, aprendizaje).
// La serie del canal por defecto se sigue leyendo/escribiendo en editorial/channel.json.
// Credenciales: .secrets/social/<channelId>/<platform>/; el canal por defecto usa .secrets/social/<platform>/
// mientras no exista su carpeta por canal. Este módulo nunca lee el contenido de .secrets/social.
const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_ID = 'elcuerpoenclaro';
const PLATFORMS = ['youtube', 'instagram', 'tiktok'];
const FORMATS = ['short', 'long'];
const VOICE_MATEO = 'gpMzl7dbkfC9dIxAqQZT';

const SEED = [
  {
    id: DEFAULT_ID, name: 'El cuerpo en claro', niche: 'Salud y cuerpo humano',
    audience: 'Adultos curiosos por su cuerpo; serie del gimnasio para quienes entrenan',
    series: { name: 'El cuerpo en claro' }, voice: { id: VOICE_MATEO, model: 'eleven_v4', name: 'Mateo' },
    style: 'cartoon3d', formats: ['short'], language: 'es', researchProviders: ['europepmc'],
    colors: { primary: '#0f766e', secondary: '#f8fafc', accent: '#f59e0b' }, category: 'Salud y cuerpo',
  },
  {
    id: 'asiescomofunciona3d', name: 'Así es como funciona 3D', niche: 'Cómo funcionan los objetos cotidianos',
    audience: 'Público general curioso por la tecnología doméstica (microondas, air fryer…)',
    series: null, voice: { id: VOICE_MATEO, model: 'eleven_v4', name: 'Mateo' },
    style: 'mechanism3d', formats: ['short', 'long'], language: 'es', researchProviders: [],
    colors: { primary: '#1d4ed8', secondary: '#f1f5f9', accent: '#f97316' }, category: 'Cómo funciona',
    handles: { youtube: 'https://www.youtube.com/@asiescomofunciona3d' },
  },
];

const file = (root) => path.join(root, '.secrets', 'desktop', 'channels.json');
const editorialFile = (root) => path.join(root, 'editorial', 'channel.json');
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
function writeJson(p, v) { fs.mkdirSync(path.dirname(p), { recursive: true }); const tmp = p + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(v, null, 2) + '\n'); fs.renameSync(tmp, p); }

const ID = /^[a-z0-9][a-z0-9-]{1,39}$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const str = (v, max, name, required = false) => { if (v === undefined || v === null) v = ''; if (typeof v !== 'string' || v.length > max || (required && !v.trim())) throw Error('Campo inválido: ' + name); return v.trim(); };

function validate(v) {
  if (!v || typeof v !== 'object') throw Error('Perfil de canal inválido');
  if (typeof v.id !== 'string' || !ID.test(v.id)) throw Error('Id de canal inválido (minúsculas, números y guiones)');
  const seriesName = typeof v.series === 'string' ? v.series : v.series?.name;
  const series = seriesName && String(seriesName).trim() ? { name: str(seriesName, 32, 'serie'), ...(v.series?.color && COLOR.test(v.series.color) ? { color: v.series.color } : {}) } : null;
  const voiceId = str(v.voice?.id, 100, 'voz', true), model = str(v.voice?.model, 100, 'modelo de voz', true);
  if (!/^[\w.-]+$/.test(voiceId) || !/^[\w.-]+$/.test(model)) throw Error('Voz o modelo inválido');
  const style = str(v.style, 40, 'estilo', true); if (!/^[\w-]+$/.test(style)) throw Error('Estilo inválido');
  const formats = Array.isArray(v.formats) ? [...new Set(v.formats)] : [];
  if (!formats.length || formats.some((f) => !FORMATS.includes(f))) throw Error('Formatos inválidos');
  if (!['es', 'en'].includes(v.language)) throw Error('Idioma inválido');
  const researchProviders = Array.isArray(v.researchProviders) ? v.researchProviders.map((p) => str(p, 40, 'proveedor')).filter(Boolean).slice(0, 10) : [];
  const colors = {};
  for (const k of ['primary', 'secondary', 'accent']) if (v.colors?.[k] !== undefined && v.colors[k] !== '') { if (!COLOR.test(v.colors[k])) throw Error('Color inválido: ' + k); colors[k] = v.colors[k]; }
  const handles = {};
  for (const p of PLATFORMS) if (typeof v.handles?.[p] === 'string' && v.handles[p].trim()) handles[p] = str(v.handles[p], 200, 'cuenta ' + p);
  return {
    id: v.id, name: str(v.name, 100, 'nombre', true), niche: str(v.niche, 200, 'nicho'), audience: str(v.audience, 500, 'público'),
    series, voice: { id: voiceId, model, ...(v.voice?.name ? { name: str(v.voice.name, 60, 'nombre de voz') } : {}) },
    style, formats, language: v.language, researchProviders, colors, category: str(v.category || v.niche || 'General', 80, 'categoría') || 'General', handles, rescue: v.rescue === true,
  };
}

// Lee el almacén; si no existe lo siembra (migración) sin tocar ningún dato histórico.
function load(root) {
  let data = readJson(file(root));
  if (!data || !Array.isArray(data.channels)) {
    const seed = structuredClone(SEED);
    const legacy = readJson(editorialFile(root))?.series;
    if (legacy?.name) seed[0].series = { ...legacy };
    data = { schemaVersion: 1, active: DEFAULT_ID, channels: seed, migratedAt: new Date().toISOString() };
    writeJson(file(root), data);
  }
  if (!data.channels.some((c) => c.id === DEFAULT_ID)) data.channels.unshift(structuredClone(SEED[0]));
  // editorial/channel.json sigue siendo la fuente de la serie del canal por defecto.
  const legacy = readJson(editorialFile(root));
  if (legacy && 'series' in legacy) data.channels = data.channels.map((c) => c.id === DEFAULT_ID ? { ...c, series: legacy.series?.name ? { ...legacy.series } : null } : c);
  if (!data.channels.some((c) => c.id === data.active)) data.active = DEFAULT_ID;
  return data;
}
const list = (root) => load(root).channels;
const get = (root, id) => list(root).find((c) => c.id === id) ?? null;
// Canal implícito: cualquier dato sin channelId pertenece al canal por defecto.
const resolve = (root, id) => get(root, id || DEFAULT_ID) ?? get(root, DEFAULT_ID);
const active = (root) => load(root).active;
function setActive(root, id) { const d = load(root); if (!d.channels.some((c) => c.id === id)) throw Error('Canal inexistente'); d.active = id; writeJson(file(root), d); return id; }
function save(root, v) {
  const p = validate(v), d = load(root);
  const i = d.channels.findIndex((c) => c.id === p.id);
  if (i < 0) d.channels.push(p); else d.channels[i] = p;
  writeJson(file(root), d);
  if (p.id === DEFAULT_ID) { const e = readJson(editorialFile(root)) ?? {}; if (p.series) e.series = p.series; else delete e.series; writeJson(editorialFile(root), e); }
  return p;
}
const belongs = (recordChannel, channelId) => (recordChannel || DEFAULT_ID) === (channelId || DEFAULT_ID);

// Credenciales por canal; el canal por defecto conserva la ruta histórica si no tiene carpeta propia.
function socialBase(root, channelId) { return path.join(root, '.secrets', 'social', channelId || DEFAULT_ID); }
function socialDir(root, channelId, platform, exists = fs.existsSync) {
  if (!PLATFORMS.includes(platform)) throw Error('Plataforma inválida');
  const id = channelId || DEFAULT_ID;
  if (!ID.test(id)) throw Error('Canal inválido');
  const own = path.join(socialBase(root, id), platform);
  if (id === DEFAULT_ID && !exists(own)) return path.join(root, '.secrets', 'social', platform);
  return own;
}
// Carpeta con client.json (app OAuth): la propia del canal si existe; si no, la del canal por defecto.
function clientDir(root, channelId, platform, exists = fs.existsSync) {
  const own = socialDir(root, channelId, platform, exists);
  return exists(path.join(own, 'client.json')) ? own : socialDir(root, DEFAULT_ID, platform, exists);
}
const socialEnv = (root, channelId, platform, exists) => ({ SHORTS_SOCIAL_DIR: socialDir(root, channelId, platform, exists), SHORTS_SOCIAL_CLIENT_DIR: clientDir(root, channelId, platform, exists), SHORTS_CHANNEL: channelId || DEFAULT_ID });

// Canal de un proyecto: projects.brand en studio.sqlite (los proyectos históricos tienen la marca por defecto).
function projectChannel(root, projectId) {
  if (typeof projectId !== 'string' || !/^[a-f0-9-]{36}$/.test(projectId)) return DEFAULT_ID;
  const db = path.join(root, '.secrets', 'desktop', 'studio.sqlite');
  if (!fs.existsSync(db)) return DEFAULT_ID;
  let h;
  try { const { DatabaseSync } = require('node:sqlite'); h = new DatabaseSync(db, { readOnly: true }); return h.prepare('SELECT brand FROM projects WHERE id=?').get(projectId)?.brand || DEFAULT_ID; } catch { return DEFAULT_ID; } finally { try { h?.close(); } catch {} }
}
const projectOfVideo = (videoId) => /^desktop-([a-f0-9-]{36})-[a-f0-9-]{36}$/.exec(String(videoId ?? ''))?.[1] ?? null;
// Producciones out/: desktop-<proyecto>-<uuid> → canal del proyecto; el resto (históricas a mano) → canal por defecto.
function videoChannel(root, videoId, lookup = (p) => projectChannel(root, p)) { const p = projectOfVideo(videoId); return p ? lookup(p) : DEFAULT_ID; }
const folderChannel = (root, folder, lookup) => videoChannel(root, path.basename(String(folder ?? '')), lookup);
const filter = (items, channelId, channelOf) => (items ?? []).filter((x) => belongs(channelOf(x), channelId));

// Defaults del pipeline a partir del perfil (los valores explícitos del trabajo siempre ganan).
function pipelineDefaults(profile) {
  const p = profile ?? SEED[0];
  return { channel: p.id, voice: p.voice?.id, model: p.voice?.model, style: p.style, series: p.series ?? undefined, language: p.language, category: p.category ?? p.niche ?? 'General', format: p.formats?.[0] ?? 'short', rescue: p.rescue === true };
}
function withDefaults(root, v = {}, projectChannelId) {
  const profile = resolve(root, v.channel || projectChannelId || active(root));
  if (v.channel && !get(root, v.channel)) throw Error('Canal inexistente: ' + v.channel);
  if (projectChannelId && v.channel && projectChannelId !== v.channel) throw Error('El proyecto pertenece a otro canal');
  const d = pipelineDefaults(profile), out = { ...v };
  for (const k of ['voice', 'model', 'style']) if (out[k] === undefined || out[k] === null || out[k] === '') out[k] = d[k];
  if (typeof out.rescue !== 'boolean') out.rescue = d.rescue;
  out.channel = profile.id;
  return { config: out, profile };
}

module.exports = { DEFAULT_ID, PLATFORMS, FORMATS, VOICE_MATEO, SEED, file, load, list, get, resolve, active, setActive, save, validate, belongs, socialBase, socialDir, clientDir, socialEnv, projectChannel, projectOfVideo, videoChannel, folderChannel, filter, pipelineDefaults, withDefaults };
