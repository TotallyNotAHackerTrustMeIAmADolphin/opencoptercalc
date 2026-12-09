import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { partDefaults, evaluate } from '../js/config.js';

const db = k => JSON.parse(readFileSync(new URL(`../data/${k}.json`, import.meta.url)));
const motors = db('motors');

test('missing Io/Rm are estimated in evaluate, not stored as part values', () => {
  const craze = partDefaults('motors', motors.find(m => m.id === 'crazepony-dx2205-2300kv'));
  assert.equal(craze.rm_ohm, undefined); // stays empty, so it never lands in a link
  const v = { rotors: 6, design: 'standard', coax: false, gear: 1, env: { elevation: 0, tempC: 15, qnh: 1013.25 }, frame: { weight_g: 500, wheelbase_mm: 600 },
    motor: { ...craze }, prop: { diameter_in: 8, pitch_in: 4, blades: 3, weight_g: 10 }, batt: { cells_s: 4, capacity_mAh: 4300, weight_g: 422 }, esc: { contCurrent_A: 30, weight_g: 25 } };
  const r = evaluate(v);
  assert.ok(v.motor.rm_ohm > 0.05 && v.motor.rm_ohm < 0.1, `Rm ${v.motor.rm_ohm}`);
  assert.ok(v.motor.io_A > 0.7 && v.motor.io_A < 1.6, `Io ${v.motor.io_A}`);
  assert.deepEqual(r.fields.estimated.sort(), ['batteries.ri_cell_ohm', 'escs.ri_ohm', 'motors.io_A', 'motors.rm_ohm']);
  assert.ok(r.sim, 'simulation runs on estimates');
  const full = motors.find(m => m.io_A != null && m.rm_ohm != null);
  const d = partDefaults('motors', full);
  assert.equal(d.io_A, full.io_A); assert.equal(d.rm_ohm, full.rm_ohm);
});
