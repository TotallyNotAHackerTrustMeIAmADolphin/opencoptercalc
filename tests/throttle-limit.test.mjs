import test from 'node:test';
import assert from 'node:assert/strict';
import { throttleLimit } from '../js/config.js';

const curve = [0.5, 0.6, 0.7, 0.8].map(d => ({ throttle: d, Itotal: d * 200 - 40, Imotor: d * 60 }));
const v = (motor, esc, c) => ({ motor: { maxCurrent_A: motor }, esc: { contCurrent_A: esc }, batt: { c_cont: c, capacity_mAh: 10000 } });

test('weakest limit wins, interpolated between curve points', () => {
  assert.partialDeepStrictEqual(throttleLimit({ curve }, v(100, 100, 10)), { pct: 70, who: 'battery' }); // 100 A at d = 0.7
  assert.partialDeepStrictEqual(throttleLimit({ curve }, v(39, 100, 20)), { pct: 65, who: 'motor' }); // 39 A at d = 0.65
});
test('no recommendation when nothing is exceeded', () => {
  assert.equal(throttleLimit({ curve }, v(100, 100, 50)), null);
});

import { matchPart } from '../js/config.js';
import { readFileSync } from 'node:fs';
import { partDefaults } from '../js/config.js';
const db = k => JSON.parse(readFileSync(new URL(`../data/${k}.json`, import.meta.url)));
const pick = (k, id) => partDefaults(k, db(k).find(p => p.id === id));
test('matcher: 8" quad with F90 — own battery within burst, 12S pack and bigger props fail', () => {
  const v = { rotors: 4, design: 'standard', coax: false, gear: 1, env: { elevation: 0, tempC: 15, qnh: 1013 }, frame: { weight_g: 186 },
    motor: pick('motors', 't-motor-t-hobby-f90-1300kv'), prop: pick('props', 'hqprop-8x5x2-light-grey-pc'),
    batt: pick('batteries', 'racepow-ultra-powercore-10000mah-6s2p-21700'), esc: pick('escs', 'tbs-lucid-8s-60a-4in1') };
  const opt = { miscFixed: 263 };
  assert.equal(matchPart(v, opt, 'batteries', db('batteries').find(p => p.id === 'racepow-ultra-powercore-10000mah-6s2p-21700')).ok, true); // 14.6 C at full throttle < 20 C burst
  assert.equal(matchPart(v, opt, 'batteries', db('batteries').find(p => p.id === 'upgrade-energy-red-v4-10000mah-6s2p-amprius-li-ion-battery-xt60')).ok, true);
  assert.equal(matchPart(v, opt, 'batteries', db('batteries').find(p => p.cells_s === 12)).ok, false);
  assert.equal(matchPart(v, opt, 'props', db('props').find(p => p.diameter_in >= 15)).ok, false);
});
