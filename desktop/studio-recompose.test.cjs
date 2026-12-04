'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const load = () => import('../tools/studio/recompose.mjs');
const SLUG = 'escaleras-reto-25-7-2';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'recompose-'));

test('rechaza outDir dentro de tools/claude-studio/out o el de la producción', async () => {
  const { guard } = await load();
  assert.throws(() => guard(SLUG, path.join(ROOT, 'tools/claude-studio/out/x')), /dentro de tools\/claude-studio\/out/);
  assert.throws(() => guard(SLUG, path.join(ROOT, 'tools/claude-studio/out', SLUG)), /dentro de tools\/claude-studio\/out/);
});

test('rechaza outDir con *-publication.json', async () => {
  const { guard } = await load();
  const d = tmp();
  fs.writeFileSync(path.join(d, 'youtube-publication.json'), '{}');
  assert.throws(() => guard(SLUG, d), /publication/);
  fs.rmSync(d, { recursive: true });
});

test('rechaza slug inexistente y argumentos ausentes', async () => {
  const { guard } = await load();
  assert.throws(() => guard('no-existe-xyz', tmp()), /No existe el guion/);
  assert.throws(() => guard(SLUG, ''), /Falta <outDir>/);
});

test('rechaza si la voz no está en caché (sin llamar a ElevenLabs)', async () => {
  const { guard } = await load();
  const root = tmp(), d = tmp();
  fs.mkdirSync(path.join(root, 'tools/claude-studio/scripts'), { recursive: true });
  fs.writeFileSync(path.join(root, 'tools/claude-studio/scripts/s.json'), JSON.stringify({ slug: 's', beats: [{ text: 'hola' }] }));
  assert.throws(() => guard('s', d, root), /no se llama a ElevenLabs/);
  fs.rmSync(root, { recursive: true }); fs.rmSync(d, { recursive: true });
});
