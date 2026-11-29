'use strict';
// Una producción pendiente (quality_blocked, provider_blocked…) de un canal debe seguir siendo gestionable
// aunque el canal activo sea otro: las operaciones por id de proyecto usan el canal del propio proyecto.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const channels = require('./channels.cjs');

const NEW = 'asiescomofunciona3d', DEF = channels.DEFAULT_ID;
function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'channels-pending-'));
  fs.mkdirSync(path.join(root, 'editorial'), { recursive: true });
  fs.writeFileSync(path.join(root, 'editorial', 'channel.json'), JSON.stringify({ series: { name: 'El cuerpo en claro' } }));
  let active = DEF;
  const { store } = require('./store.cjs');
  const db = store(path.join(root, '.secrets', 'desktop', 'studio.sqlite'), { channel: () => active });
  for (const c of channels.list(root)) db.ensureBrand(c.id, c.name, c.language, c.niche);
  return { root, db, setActive: (c) => { active = c; } };
}

for (const [owner, other] of [[NEW, DEF], [DEF, NEW]]) {
  test(`proyecto de ${owner} sigue accesible por id con el canal activo ${other}`, () => {
    const { root, db, setActive } = setup();
    try {
      setActive(owner);
      const id = db.ideas.convert(db.ideas.save({ title: 'Por qué crujen las rodillas', category: 'Salud', notes: '', priority: 3 }));
      assert.equal(db.scripts.project(id).title, 'Por qué crujen las rodillas');
      db.scripts.save(id, { narration: 'Hola', seconds: 30 });
      setActive(other);
      // La lista del canal activo no lo muestra (aislamiento)…
      assert.equal(db.ideas.list().projects.some((p) => p.id === id), false);
      // …pero reanudarlo por id no peta y usa SU canal.
      assert.equal(db.scripts.project(id).brand, owner);
      assert.equal(db.scripts.load(id).narration, 'Hola');
      db.scripts.save(id, { narration: 'Adiós', seconds: 30 });
      assert.equal(channels.withDefaults(root, { project: id }, channels.projectChannel(root, id)).config.channel, owner);
      assert.equal(db.brand(owner).id, owner);
      assert.equal(db.brand().id, other);
      assert.throws(() => db.scripts.project('00000000-0000-4000-8000-000000000000'), /Proyecto inexistente/);
    } finally { db.close(); }
  });
}
