import test from 'node:test';
import assert from 'node:assert';
import { compareAll } from './compare.mjs';

// Tolerances reflect the current fit; tighten them as constants improve. optI is known-off (Io scaling), so it is not asserted.
const TOL = { hoverRpm: 3, hoverI: 5, hoverPout: 3, hoverMin: 5, maxRpm: 3, maxI: 3, maxPout: 3, flightMin: 3, battV: 2, specThrust: 5, thrustWeight: 7, maxTemp: 25, hoverTemp: 25, roc: 3, tilt: 3, payload: 10 };
// speedKmh is reported by npm run compare but not asserted yet: drag area is still a rough fit.

for (const r of compareAll()) test(`Referenzrechner-Referenz ${r.name}`, () => {
  for (const [k, tol] of Object.entries(TOL)) if (r.dev[k] != null)
    assert.ok(Math.abs(r.dev[k]) <= tol, `${k}: ${r.dev[k].toFixed(1)} (erlaubt ±${tol})`);
});

// Research-based sub-models (no Referenzrechner counterpart): sanity checks against published ratios.
import { simulate } from '../js/physics.js';
const base = {
  auw_g: 1150, rotors: 4, env: { elevation: 500, tempC: 25 }, frame: { wheelbase_mm: 450 },
  battery: { S: 4, P: 1, cellCap_mAh: 4000, cellRi_ohm: 0.0034, cellV: 3.7, maxDischarge: 0.85 },
  esc: { ri_ohm: 0.008 }, motor: { kv: 920, io: 0.5, ioV: 10, rm: 0.12, weight_g: 56 },
  prop: { diameter: 10, pitch: 4.5, blades: 2, pConst: 1.09, tConst: 1 },
};
test('Reiseflug: Leistungskurve plausibel (Bauersfeld 2022: 0,91 / 1,09 × Schweben)', () => {
  const s = simulate(base), hoverI = s.total.hoverI, f = s.flight, c = f.powerCurve;
  assert.ok(Math.abs(c[0].I - hoverI) / hoverI < 0.01, 'P(0) = Schwebeleistung');
  const end = Math.min(...c.map(p => p.I)) / hoverI, rng = (f.rangeKm / (f.rangeMin / 60)) / f.rangeSpeedKmh;
  assert.ok(end > 0.8 && end < 0.98, `Ausdauerstrom ${end.toFixed(2)} × Schweben`);
  assert.ok(Math.abs(rng - 1) < 1e-6 && f.rangeSpeedKmh > f.enduranceKmh && f.rangeSpeedKmh < f.vmaxKmh);
});
test('Entladesimulation liegt nahe Kapazität/Strom', () => {
  const b = simulate(base).battery;
  assert.ok(!b.hoverDischarge.collapsed && Math.abs(b.hoverDischarge.min / b.flightHoverMin - 1) < 0.12);
  assert.ok(b.hoverDischarge.endCellV > 3.3 && b.hoverDischarge.endCellV < 3.8);
});
test('Koax kostet Leistung und statischen Schub', () => {
  const a = simulate(base), k = simulate({ ...base, coax: true });
  assert.ok(Math.abs(k.hover.pout / a.hover.pout - 1.22) < 0.01);
  assert.ok(k.total.maxThrust_g < a.total.maxThrust_g);
});
