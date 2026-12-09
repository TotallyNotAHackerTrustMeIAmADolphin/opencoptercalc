import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { partDefaults } from '../js/config.js';

const motors = JSON.parse(readFileSync(new URL('../data/motors.json', import.meta.url)));

test('missing Io/Rm are estimated, published values are kept', () => {
  const craze = partDefaults('motors', motors.find(m => m.id === 'crazepony-dx2205-2300kv'));
  assert.ok(craze.rm_ohm > 0.05 && craze.rm_ohm < 0.1, `Rm ${craze.rm_ohm}`);
  assert.ok(craze.io_A > 0.7 && craze.io_A < 1.6, `Io ${craze.io_A}`);
  assert.equal(craze.io_V, 10);
  const full = motors.find(m => m.io_A != null && m.rm_ohm != null);
  const d = partDefaults('motors', full);
  assert.equal(d.io_A, full.io_A); assert.equal(d.rm_ohm, full.rm_ohm);
});
