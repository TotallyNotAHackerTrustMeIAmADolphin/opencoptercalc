import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scalePack } from '../js/config.js';

test('other S/P: capacity scales with P, weight with S × P (cells and packs alike)', () => {
  const cell = { cells_s: 1, cells_p: 1, capacity_mAh: 4500, weight_g: 70 };
  assert.deepEqual(scalePack(cell, 4, 2), { capacity_mAh: 9000, weight_g: 560 });
  const pack = { cells_s: 4, cells_p: 1, capacity_mAh: 4300, weight_g: 422 };
  assert.deepEqual(scalePack(pack, 4, 1), { capacity_mAh: 4300, weight_g: 422 });
  assert.deepEqual(scalePack(pack, 6, 2), { capacity_mAh: 8600, weight_g: 1266 });
});
