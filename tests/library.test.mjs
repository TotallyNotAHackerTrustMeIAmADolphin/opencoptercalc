import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeLibrary } from '../js/config.js';

test('eigene Bibliothek: zusammenführen über die ID, ungültige Teile überspringen', () => {
  const custom = { motors: [{ id: 'm1', brand: 'A', model: 'B', kv: 1000 }] };
  const r = mergeLibrary(custom, {
    motors: [{ id: 'm1', brand: 'A', model: 'B', kv: 1200, custom: true }, { brand: 'X', model: 'Y 2', kv: 900 }, { brand: 'ohne Modell' }],
    unbekannt: [{ brand: 'Q', model: 'R' }],
  });
  assert.deepEqual([r.added, r.replaced, r.skipped], [1, 1, 1]);
  assert.equal(r.custom.motors.length, 2);
  assert.equal(r.custom.motors[0].kv, 1200); assert.equal(r.custom.motors[0].custom, undefined);
  assert.equal(r.custom.motors[1].id, 'custom-x-y-2');
  assert.equal(custom.motors[0].kv, 1000); // input stays untouched
  // the same file twice adds nothing
  assert.equal(mergeLibrary(r.custom, { motors: [{ brand: 'X', model: 'Y 2' }] }).custom.motors.length, 2);
  for (const bad of [null, [], { foo: 1 }, { motors: 'x' }]) assert.throws(() => mergeLibrary({}, bad));
});
