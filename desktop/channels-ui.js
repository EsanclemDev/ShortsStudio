// Multicanal (fase 1): selector de canal en el menú lateral y gestión de canales en Configuración.
// El filtrado lo hace el proceso principal: proyectos, ideas, biblioteca, publicación, calendario, monetización y
// rendimiento devuelven sólo datos del canal activo. Aquí sólo se cambia el canal activo y se recarga.
(function () {
  const PLATFORM_NAMES = { youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok' };
  const FORMAT_NAMES = { short: 'Shorts verticales 9:16', long: 'Vídeo largo 16:9 (próxima fase)' };
  let overview = null;
  const mk = (parent, tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; parent?.append(n); return n; };
  const notice = (t) => { const n = document.getElementById('notice'); if (n) n.textContent = t; };

  async function refreshOverview() { overview = await window.studio.channels(); return overview; }

  function renderSwitch() {
    const host = document.getElementById('channel-switch');
    if (!host || !overview) return;
    host.replaceChildren();
    const label = mk(host, 'label', 'Canal');
    label.htmlFor = 'channel-select';
    const select = mk(host, 'select');
    select.id = 'channel-select';
    select.setAttribute('aria-label', 'Canal activo');
    for (const c of overview.channels) { const o = mk(select, 'option', c.name); o.value = c.id; }
    select.value = overview.active;
    select.onchange = async () => {
      select.disabled = true;
      try {
        await window.studio.channelSelect(select.value);
        await refreshOverview();
        const footer = document.querySelector('aside footer');
        if (footer) footer.textContent = 'Motor local · ' + (overview.channels.find((c) => c.id === overview.active)?.name ?? '');
        if (typeof load === 'function') await load();
        notice('Canal activo: ' + select.options[select.selectedIndex].text);
      } catch (e) { notice(e.message); select.value = overview.active; } finally { select.disabled = false; }
    };
    const footer = document.querySelector('aside footer');
    if (footer) footer.textContent = 'Motor local · ' + (overview.channels.find((c) => c.id === overview.active)?.name ?? '');
  }

  // Generación: preselecciona voz y modelo del perfil del canal cuando el catálogo los ofrece.
  function applyGenerationDefaults() {
    const ch = overview?.channels.find((c) => c.id === overview.active);
    const host = document.getElementById('auto-production');
    if (!ch || !host || host.hidden) return;
    for (const s of host.querySelectorAll('select')) {
      if (s.dataset.channelApplied === ch.id || s.disabled) continue;
      const values = [...s.options].map((o) => o.value);
      for (const v of [ch.voice?.id, ch.voice?.model]) if (v && values.includes(v)) { s.value = v; s.dataset.channelApplied = ch.id; }
    }
  }

  function field(form, name, label, value, type = 'text') {
    mk(form, 'label', label);
    const i = mk(form, type === 'textarea' ? 'textarea' : 'input');
    if (type !== 'textarea') i.type = type;
    i.name = name; i.value = value ?? '';
    return i;
  }

  function channelForm(parent, c, isNew) {
    const f = mk(parent, 'form', undefined, 'card');
    mk(f, 'h3', isNew ? 'Nuevo canal' : 'Editar «' + c.name + '»');
    const id = field(f, 'id', 'Identificador (minúsculas y guiones)', c.id); id.readOnly = !isNew; id.required = true;
    field(f, 'name', 'Nombre', c.name).required = true;
    field(f, 'niche', 'Nicho', c.niche);
    field(f, 'category', 'Categoría de ideas', c.category);
    field(f, 'audience', 'Público', c.audience, 'textarea');
    field(f, 'series', 'Serie (cabecera; vacío = sin serie)', c.series?.name ?? '');
    field(f, 'voiceId', 'Voz (ID de ElevenLabs)', c.voice?.id).required = true;
    field(f, 'voiceName', 'Nombre de la voz', c.voice?.name ?? '');
    field(f, 'voiceModel', 'Modelo de voz', c.voice?.model).required = true;
    field(f, 'style', 'Estilo visual (id)', c.style).required = true;
    mk(f, 'label', 'Idioma');
    const lang = mk(f, 'select'); lang.name = 'language';
    for (const [v, t] of [['es', 'Español'], ['en', 'Inglés']]) { const o = mk(lang, 'option', t); o.value = v; }
    lang.value = c.language ?? 'es';
    const fs = mk(f, 'fieldset'); mk(fs, 'legend', 'Formatos');
    for (const [v, t] of Object.entries(FORMAT_NAMES)) { const l = mk(fs, 'label'); const cb = mk(l, 'input'); cb.type = 'checkbox'; cb.name = 'format'; cb.value = v; cb.checked = (c.formats ?? ['short']).includes(v); l.append(' ' + t); }
    field(f, 'research', 'Proveedores de investigación preferidos (separados por coma)', (c.researchProviders ?? []).join(', '));
    for (const [k, t] of [['primary', 'Color principal'], ['secondary', 'Color secundario'], ['accent', 'Color de acento']]) field(f, 'color-' + k, t, c.colors?.[k] ?? '#000000', 'color');
    for (const p of Object.keys(PLATFORM_NAMES)) field(f, 'handle-' + p, 'Cuenta pública de ' + PLATFORM_NAMES[p] + ' (URL)', c.handles?.[p] ?? '');
    { const l = mk(f, 'label'); const cb = mk(l, 'input'); cb.type = 'checkbox'; cb.name = 'rescue'; cb.checked = c.rescue === true; l.append(' Rescate Claude (último intento con Claude Code si la producción queda bloqueada con ≥ 75/75)'); }
    const b = mk(f, 'button', 'Guardar canal'); b.type = 'submit';
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const d = new FormData(f);
      const v = {
        id: String(d.get('id')).trim(), name: d.get('name'), niche: d.get('niche'), category: d.get('category'), audience: d.get('audience'),
        series: String(d.get('series') ?? '').trim() ? { name: String(d.get('series')).trim() } : null,
        voice: { id: String(d.get('voiceId')).trim(), model: String(d.get('voiceModel')).trim(), name: String(d.get('voiceName') ?? '').trim() || undefined },
        style: String(d.get('style')).trim(), language: d.get('language'), formats: d.getAll('format'),
        researchProviders: String(d.get('research') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
        colors: { primary: d.get('color-primary'), secondary: d.get('color-secondary'), accent: d.get('color-accent') },
        rescue: d.get('rescue') === 'on',
        handles: Object.fromEntries(Object.keys(PLATFORM_NAMES).map((p) => [p, String(d.get('handle-' + p) ?? '')])),
      };
      b.disabled = true;
      try { await window.studio.channelSave(v); notice('Canal guardado'); await refreshOverview(); renderSwitch(); renderSettings(); } catch (e) { notice(e.message); } finally { b.disabled = false; }
    };
  }

  function accountsCard(parent, c) {
    const card = mk(parent, 'div', undefined, 'card');
    mk(card, 'h3', 'Cuentas sociales de «' + c.name + '»');
    mk(card, 'p', 'Cada canal publica sólo en sus propias cuentas. Las credenciales se guardan en la carpeta indicada y nunca se comparten entre canales.');
    for (const a of c.accounts ?? []) {
      const row = mk(card, 'div', undefined, 'toolbar');
      mk(row, 'strong', PLATFORM_NAMES[a.platform]);
      mk(row, 'span', a.account ? 'Conectada: ' + a.account.name : 'Sin conectar', 'tag');
      mk(row, 'small', a.folder + (a.legacy ? ' (ruta histórica)' : ''));
      const run = async (fn, okText) => { try { await fn(); notice(okText); await refreshOverview(); renderSettings(); } catch (e) { notice(e.message); } };
      if (a.platform !== 'instagram') { const b = mk(row, 'button', a.account ? 'Reconectar' : 'Conectar'); b.type = 'button'; b.onclick = () => { notice('Abriendo la autorización de ' + PLATFORM_NAMES[a.platform] + ' en el navegador… elige la cuenta de este canal.'); b.disabled = true; run(() => window.studio.channelConnect(c.id, a.platform), 'Cuenta conectada'); }; }
      else { const b = mk(row, 'button', 'Comprobar'); b.type = 'button'; b.onclick = () => run(async () => {}, a.account ? 'Instagram conectado' : 'Guarda token.json de Meta en ' + a.folder); }
      const f = mk(row, 'button', 'Abrir carpeta'); f.type = 'button'; f.onclick = () => run(() => window.studio.channelFolder(c.id, a.platform), 'Carpeta abierta');
      if (a.account) { const d = mk(row, 'button', 'Desconectar'); d.type = 'button'; d.onclick = () => { if (!confirm('¿Desconectar ' + PLATFORM_NAMES[a.platform] + ' de «' + c.name + '»? La carpeta de credenciales se renombra (no se borra).')) return; run(() => window.studio.channelDisconnect(c.id, a.platform, true), 'Cuenta desconectada'); }; }
    }
  }

  function renderSettings() {
    if (typeof page === 'undefined' || page !== 'Configuración' || !overview) return;
    const content = document.getElementById('content');
    if (!content) return;
    content.querySelector('#channels-settings')?.remove();
    const box = mk(content, 'section'); box.id = 'channels-settings';
    mk(box, 'h2', 'Canales');
    const current = overview.channels.find((c) => c.id === overview.active);
    if (current) { accountsCard(box, current); channelForm(box, current, false); }
    const add = mk(box, 'button', 'Crear canal nuevo'); add.type = 'button';
    add.onclick = () => { add.remove(); channelForm(box, { id: '', name: '', formats: ['short'], language: 'es', voice: { id: current?.voice?.id ?? '', model: current?.voice?.model ?? '' }, style: 'auto' }, true); };
  }

  const previous = typeof render === 'function' ? render : null;
  if (previous) {
    // eslint-disable-next-line no-global-assign
    render = function () { const r = previous.apply(this, arguments); try { renderSettings(); applyGenerationDefaults(); } catch {} return r; };
  }
  new MutationObserver(() => applyGenerationDefaults()).observe(document.body, { subtree: true, childList: true });
  refreshOverview().then(() => { renderSwitch(); renderSettings(); }).catch((e) => notice('Canales: ' + e.message));
})();
