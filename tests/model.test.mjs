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
test('discharge simulation is close to capacity/current', () => {
  const b = simulate(base).battery;
  assert.ok(!b.hoverDischarge.collapsed && Math.abs(b.hoverDischarge.min / b.flightHoverMin - 1) < 0.12);
  assert.ok(b.hoverDischarge.endCellV > 3.3 && b.hoverDischarge.endCellV < 3.8);
});
test('coax costs power and static thrust', () => {
  const a = simulate(base), k = simulate({ ...base, coax: true });
  assert.ok(Math.abs(k.hover.pout / a.hover.pout - 1.22) < 0.01);
  assert.ok(k.total.maxThrust_g < a.total.maxThrust_g);
});
test('1S micro motor: no-load loss falls below the Io test speed (Rekon3 hovers at ~55 %, Oscar Liang)', () => {
  const s = simulate({ auw_g: 114, rotors: 4, env: { elevation: 0, tempC: 20 },
    battery: { S: 1, P: 1, cellCap_mAh: 3000, cellRi_ohm: 0.013, cellV: 3.6, maxDischarge: 0.85 },
    esc: { ri_ohm: 0.01 }, motor: { kv: 11600, io: 1.3, ioV: 10, rm: 0.135, weight_g: 4 },
    prop: { diameter: 3, pitch: 1.8, blades: 2, pConst: 1.09, tConst: 1 } });
  assert.ok(s.hover.throttle > 0.45 && s.hover.throttle < 0.65, `hover throttle ${s.hover.throttle.toFixed(2)}`);
});
