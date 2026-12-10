// Fits pConst/tConst of a prop from manufacturer test-stand rows (tests/thrust-tests.json) with measured rpm.
// Ct, Cp at test-stand points are the model's static coefficients; shaft power = (motor current - Io) * rpm / Kv.
// Run: node tests/prop-fit.mjs [minDiameter_in]   (prints one fit per prop, geometric mean over its rows)
import { readFileSync } from 'node:fs';
import { K, G, airDensity } from '../js/physics.js';
import { estimateMotorIo } from '../js/model-notes.js';

const load = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const motors = load('../data/motors.json'), tests = load('./thrust-tests.json');
const rho = airDensity({ elevation: 0, tempC: 25 }); // same air as tests/thrust-validate.mjs

export function fitRow(t) {
  const m = motors.find(p => p.id === t.motor_id);
  if (!m || !t.rpm || !t.current_A) return null;
  const n = t.rpm / 60, D = t.prop_diameter_in * 0.0254, d = (t.throttle_pct ?? 100) / 100;
  const io0 = m.io_A ?? estimateMotorIo(m.kv, m.weight_g), ioV = m.io_A != null ? (m.io_V || 10) : 10;
  const io = io0 * Math.pow(t.rpm / (m.kv * ioV), K.ioExp);
  const pShaft = (t.current_A / d - io) * t.rpm / m.kv; // PWM: motor current = battery current / duty
  const ctS = t.thrust_g / 1000 * G / (rho * n * n * D ** 4), cpS = pShaft / (rho * n ** 3 * D ** 5);
  const ct = ctS / K.staticCt, cp = cpS / K.staticCp, pd = t.prop_pitch_in / t.prop_diameter_in;
  const tConst = ct / (K.ct0 * pd ** (2 / 3) * ((t.prop_blades ?? 2) / 2) ** K.bladeExpCt);
  const fm = ct ** 1.5 / (cp * Math.sqrt(Math.PI / 2));
  return { tConst, pConst: K.fm0 * tConst ** 1.5 / fm, eta: pShaft / (t.voltage_V * t.current_A) };
}

if (process.argv[1]?.endsWith('prop-fit.mjs')) {
  const min = +(process.argv[2] || 0), by = {};
  for (const t of tests) if (t.prop_diameter_in >= min) { const f = fitRow(t); if (f) (by[t.prop] ??= []).push({ ...f, t }); }
  const gm = (a, k) => Math.exp(a.reduce((s, r) => s + Math.log(r[k]), 0) / a.length);
  for (const [prop, rows] of Object.entries(by)) {
    const spread = k => Math.max(...rows.map(r => r[k])) / Math.min(...rows.map(r => r[k]));
    console.log(`${prop.padEnd(30)} n=${rows.length}  tConst ${gm(rows, 'tConst').toFixed(3)} (x${spread('tConst').toFixed(2)})  pConst ${gm(rows, 'pConst').toFixed(3)} (x${spread('pConst').toFixed(2)})  eta ${rows.map(r => r.eta.toFixed(2)).join('/')}  ${[...new Set(rows.map(r => r.t.motor_id))].join(',')}`);
  }
}
