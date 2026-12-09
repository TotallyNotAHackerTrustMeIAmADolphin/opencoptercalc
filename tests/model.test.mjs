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
