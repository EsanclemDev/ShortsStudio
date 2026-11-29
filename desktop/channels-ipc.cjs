'use strict';
// IPC de canales: perfiles, canal activo y cuentas sociales por canal.
// Conectar reutiliza los flujos OAuth existentes (tools/social/connect.ts, tiktok/cli.ts connect) apuntando a la carpeta del canal.
// Nunca lee el contenido de .secrets/social: sólo comprueba existencia, crea carpetas o las renombra al desconectar.
const fs = require('node:fs');
const path = require('node:path');
const { spawn: nodeSpawn } = require('node:child_process');

const OAUTH_HOSTS = { youtube: ['accounts.google.com'], tiktok: ['www.tiktok.com'] };

function connectArgs(root, platform) {
  const tsx = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  if (platform === 'youtube') return [tsx, path.join(root, 'tools', 'social', 'connect.ts')];
  if (platform === 'tiktok') return [tsx, path.join(root, 'tools', 'social', 'tiktok', 'cli.ts'), 'connect'];
  return null;
}
// Sólo se abre en el navegador una URL de autorización del proveedor esperado.
function authUrl(text, platform) {
  for (const m of String(text).matchAll(/https:\/\/[^\s"']+/g)) { try { const u = new URL(m[0]); if ((OAUTH_HOSTS[platform] ?? []).includes(u.hostname)) return u.href; } catch {} }
  return null;
}

function create({ root, channels, db, identity, accounts, isBusy = () => false, openExternal = () => {}, spawn = nodeSpawn, now = () => Date.now() }) {
  let connecting = null;
  async function overview() {
    const list = channels.list(root), act = channels.active(root);
    return { active: act, channels: await Promise.all(list.map(async (c) => ({ ...c, accounts: (await accounts(c.id)).map((a) => ({ platform: a.platform, account: a.account, folder: path.relative(root, channels.socialDir(root, c.id, a.platform)).split(path.sep).join('/'), legacy: c.id === channels.DEFAULT_ID && channels.socialDir(root, c.id, a.platform) === path.join(root, '.secrets', 'social', a.platform) })) }))), connecting };
  }
  function select(id) { if (isBusy()) throw Error('Espera a que termine la publicación o la producción en curso'); const c = channels.get(root, id); if (!c) throw Error('Canal inexistente'); db.ensureBrand(c.id, c.name, c.language, c.niche); return channels.setActive(root, id); }
  function save(v) { const p = channels.save(root, v); db.ensureBrand(p.id, p.name, p.language, p.niche); if (channels.active(root) === p.id) db.saveBrand({ name: p.name, language: p.language, theme: p.niche.slice(0, 500) }); return p; }
  async function connect(id, platform) {
    if (connecting) throw Error('Ya hay una conexión en curso');
    if (isBusy()) throw Error('Espera a que termine la publicación o la producción en curso');
    if (!channels.get(root, id)) throw Error('Canal inexistente');
    const args = connectArgs(root, platform);
    const dir = channels.socialDir(root, id, platform);
    if (!args) { fs.mkdirSync(dir, { recursive: true }); throw Error('Instagram no tiene flujo OAuth en la app: guarda el token de Meta (token.json) en ' + path.relative(root, dir) + ' y pulsa «Comprobar».'); }
    fs.mkdirSync(dir, { recursive: true });
    connecting = { channel: id, platform, startedAt: new Date(now()).toISOString() };
    try {
      await new Promise((ok, fail) => {
        const child = spawn(process.execPath, args, { cwd: root, env: { ...process.env, ...channels.socialEnv(root, id, platform), ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true });
        let opened = false, out = '';
        const timer = setTimeout(() => { try { child.kill(); } catch {} fail(Error('Tiempo de conexión agotado')); }, 330000);
        const onData = (b) => { out = (out + b).slice(-4000); const u = !opened && authUrl(out, platform); if (u) { opened = true; openExternal(u); } };
        child.stdout?.on('data', onData); child.stderr?.on('data', (b) => { out = (out + b).slice(-4000); });
        child.on('error', (e) => { clearTimeout(timer); fail(e); });
        child.on('exit', (code) => { clearTimeout(timer); code === 0 ? ok() : fail(Error('No se completó la conexión (' + platform + '). Revisa que exista client.json de la app OAuth.')); });
      });
    } finally { connecting = null; }
    return { platform, account: await identity(platform, id) };
  }
  // Desconectar = renombrar la carpeta (nunca se borra): se puede deshacer renombrándola de nuevo.
  function disconnect(id, platform, confirmed) {
    if (confirmed !== true) throw Error('Falta la confirmación explícita');
    if (isBusy()) throw Error('Espera a que termine la publicación o la producción en curso');
    if (!channels.get(root, id)) throw Error('Canal inexistente');
    const dir = channels.socialDir(root, id, platform);
    if (!fs.existsSync(dir)) return { platform, moved: null };
    const target = dir + '.disconnected-' + new Date(now()).toISOString().replace(/[:.]/g, '-');
    fs.renameSync(dir, target);
    return { platform, moved: path.relative(root, target).split(path.sep).join('/') };
  }
  return { overview, select, save, connect, disconnect };
}

function register({ handle, root, channels, db, identity, accounts, isBusy, openExternal, openPath }) {
  const api = create({ root, channels, db, identity, accounts, isBusy, openExternal: openExternal ?? ((u) => require('electron').shell.openExternal(u)) });
  handle('studio:channels', () => api.overview());
  handle('studio:channel-select', (id) => api.select(id));
  handle('studio:channel-save', (v) => api.save(v));
  handle('studio:channel-connect', (id, platform) => api.connect(id, platform));
  handle('studio:channel-disconnect', (id, platform, confirmed) => api.disconnect(id, platform, confirmed));
  handle('studio:channel-folder', async (id, platform) => { if (!channels.get(root, id)) throw Error('Canal inexistente'); const dir = channels.socialDir(root, id, platform); fs.mkdirSync(dir, { recursive: true }); const e = await openPath(dir); if (e) throw Error(e); });
  return api;
}

module.exports = { create, register, authUrl, connectArgs };
