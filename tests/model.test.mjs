import test from 'node:test';
import assert from 'node:assert';
// Research-based sub-models: sanity checks against published ratios.
import { simulate } from '../js/physics.js';
const base = {
  auw_g: 1150, rotors: 4, env: { elevation: 500, tempC: 25 }, frame: { wheelbase_mm: 450 },
  battery: { S: 4, P: 1, cellCap_mAh: 4000, cellRi_ohm: 0.0034, cellV: 3.7, maxDischarge: 0.85 },
  esc: { ri_ohm: 0.008 }, motor: { kv: 920, io: 0.5, ioV: 10, rm: 0.12, weight_g: 56 },
  prop: { diameter: 10, pitch: 4.5, blades: 2, pConst: 1.09, tConst: 1 },
};
test('cruise: power curve plausible (Bauersfeld 2022: 0.91 / 1.09 × hover)', () => {
  const s = simulate(base), hoverI = s.total.hoverI, f = s.flight, c = f.powerCurve;
  assert.ok(Math.abs(c[0].I - hoverI) / hoverI < 0.01, 'P(0) = hover power');
  const end = Math.min(...c.map(p => p.I)) / hoverI, rng = (f.rangeKm / (f.rangeMin / 60)) / f.rangeSpeedKmh;
  assert.ok(end > 0.8 && end < 0.98, `endurance current ${end.toFixed(2)} × hover`);
  assert.ok(Math.abs(rng - 1) < 1e-6 && f.rangeSpeedKmh > f.enduranceKmh && f.rangeSpeedKmh < f.vmaxKmh);
});
test('headline times come from the discharge simulation, which ends at a sane cell voltage', () => {
  const s = simulate(base), b = s.battery;
  assert.ok(!b.hoverDischarge.collapsed && b.flightHoverMin === b.hoverDischarge.min && b.flightMixedMin === b.mixedDischarge.min);
  assert.ok(Math.abs(b.hoverDischarge.min / (b.usable_mAh / 1000 / s.total.hoverI * 60) - 1) < 0.15);
  assert.ok(b.hoverDischarge.endCellV > 3.3 && b.hoverDischarge.endCellV < 3.8);
});
test('every chemistry takes off at its charge end voltage; Li-ion curve is not the LiPo one', () => {
  const run = (chemistry, cellVfull) => simulate({ ...base, battery: { ...base.battery, chemistry, cellVfull } });
  for (const [c, v] of [['LiPo', 4.2], ['LiHV', 4.35], ['Li-Ion', 4.2]]) assert.ok(Math.abs(run(c, v).battery.voc / 4 - v) < 1e-9, c);
  const d = c => run(c, 4.2).battery.hoverDischarge.trace[Math.floor(run(c, 4.2).battery.hoverDischarge.trace.length / 2)].cellV;
  assert.ok(Math.abs(d('Li-Ion') - d('LiPo')) > 0.02);
});
test('a lower start charge state shortens the flight', () => {
  const t = chargeState => simulate({ ...base, battery: { ...base.battery, chemistry: 'LiPo', cellVfull: 4.2, chargeState } }).battery.flightHoverMin;
  assert.ok(t('full') > t('normal') || t('full') >= t('normal')); assert.ok(t(3.7) < t('full'));
});
test('coax costs power and static thrust', () => {
  const a = simulate(base), k = simulate({ ...base, coax: true });
  assert.ok(Math.abs(k.hover.pout / a.hover.pout - 1.22) < 0.01);
  assert.ok(k.total.maxThrust_g < a.total.maxThrust_g);
});
test('1S micro drones: hover time close to the published flight time (no-load loss below the Io test speed)', () => {
  const air = simulate({ auw_g: 25.6, rotors: 4, design: 'ducted', env: { elevation: 500, tempC: 25 },
    battery: { S: 1, P: 1, cellCap_mAh: 320, cellRi_ohm: 0.042, cellV: 3.8, maxDischarge: 0.85 },
    esc: { ri_ohm: 0.01 }, motor: { kv: 36000, io: 1.09, ioV: 10, rm: 0.1047, weight_g: 1.59 },
    prop: { diameter: 1.22, pitch: 0.7, blades: 3, pConst: 1.568, tConst: 1.497 } });
  const rek = simulate({ auw_g: 112.2, rotors: 4, env: { elevation: 500, tempC: 25 },
    battery: { S: 1, P: 1, cellCap_mAh: 3120, cellRi_ohm: 0.0192, cellV: 3.6, maxDischarge: 0.85 },
    esc: { ri_ohm: 0.01 }, motor: { kv: 11600, io: 1.3, ioV: 10, rm: 0.135, weight_g: 4 },
    prop: { diameter: 3.01, pitch: 1.4, blades: 2, pConst: 1.09, tConst: 1 } });
  // BetaFPV Air65 II Champion: 4.67 min flight; HGLRC Rekon3: about 15 min. Hover lasts a bit longer than flying.
  for (const [s, spec] of [[air, 4.67], [rek, 15]]) {
    const r = s.battery.flightHoverMin / spec;
    assert.ok(r > 0.9 && r < 1.5, `hover ${s.battery.flightHoverMin.toFixed(1)} min vs ${spec} min`);
  }
});
test('cold pack: less capacity and more sag, 25 °C unchanged, warm no worse than 25 °C', () => {
  const at = tempC => simulate({ ...base, env: { ...base.env, tempC } }).battery;
  assert.ok(at(-10).flightHoverMin < at(25).flightHoverMin * 0.8 && at(-10).riPack > at(25).riPack * 2);
  // air density also changes with temperature, so compare capacity and resistance, not time
  assert.ok(at(0).usable_mAh < at(15).usable_mAh && at(15).usable_mAh === at(25).usable_mAh && at(40).usable_mAh <= at(25).usable_mAh);
  assert.ok(at(40).riPack < at(25).riPack);
});
test('pack temperature: heats with load, cold pack warms up and gains time', () => {
  const run = (tempC, weight_g) => simulate({ ...base, env: { ...base.env, tempC }, battery: { ...base.battery, weight_g } }).battery;
  const w = run(25, 400).hoverDischarge, none = run(25, undefined).hoverDischarge;
  assert.ok(w.endTempC > 26 && w.endTempC < 90 && none.endTempC === 25);
  assert.ok(run(-10, 400).flightHoverMin > run(-10, undefined).flightHoverMin);
});
