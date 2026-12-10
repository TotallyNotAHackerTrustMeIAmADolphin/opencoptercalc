import test from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.OCC_CUSTOM_PARTS = join(mkdtempSync(join(tmpdir(), 'occ-')), 'teile.json'); // before the import: the server reads it on load
const { savePart, deletePart, searchParts, simulateBuild, libFile } = await import('../mcp/server.mjs');

test('MCP: eigene Bibliothek anlegen, ersetzen, nutzen, löschen', () => {
  const m = { brand: 'Test', model: 'M1', kv: 900, weight_g: 120 };
  assert.deepEqual(savePart('motors', m), { id: 'custom-test-m1', action: 'neu', file: libFile });
  assert.equal(savePart('motors', { ...m, weight_g: 130 }).action, 'ersetzt');
  assert.equal(JSON.parse(readFileSync(libFile, 'utf8')).motors[0].weight_g, 130); // same layout as the app export
  assert.deepEqual(searchParts({ kind: 'motors', query: 'test m1' }).parts[0], { id: 'custom-test-m1', name: 'Test M1 900Kv', own: true, kv: 900, weight_g: 130 });
  const r = simulateBuild({ motor: { id: 'custom-test-m1' } });
  const q = new URLSearchParams(r.app_link.split('#')[1]);
  assert.ok(!q.has('motor') && q.get('motor.kv') === '900'); // the browser may not know the part: values, not the id
  assert.ok(savePart('motors', { kv: 1 }).error);
  assert.ok(deletePart('motors', 'custom-test-m1').deleted);
  assert.ok(deletePart('motors', 'custom-test-m1').error);
  assert.equal(searchParts({ kind: 'motors', query: 'test m1' }).total, 0);
});
