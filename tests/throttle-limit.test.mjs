import test from 'node:test';
import assert from 'node:assert/strict';
import { throttleLimit } from '../js/config.js';

const curve = [0.5, 0.6, 0.7, 0.8].map(d => ({ throttle: d, Itotal: d * 200 - 40, Imotor: d * 60 }));
const v = (motor, esc, c) => ({ motor: { maxCurrent_A: motor }, esc: { contCurrent_A: esc }, batt: { c_cont: c, capacity_mAh: 10000 } });

test('weakest limit wins, interpolated between curve points', () => {
  assert.deepEqual(throttleLimit({ curve }, v(100, 100, 10)), { pct: 70, who: 'Akku' }); // 100 A at d = 0.7
  assert.deepEqual(throttleLimit({ curve }, v(39, 100, 20)), { pct: 65, who: 'Motor' }); // 39 A at d = 0.65
});
test('no recommendation when nothing is exceeded', () => {
  assert.equal(throttleLimit({ curve }, v(100, 100, 50)), null);
});
