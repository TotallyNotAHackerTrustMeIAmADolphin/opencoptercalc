// Compares the model with manufacturer test-stand data (tests/thrust-tests.json): one motor, one prop,
// fixed supply voltage, given throttle. Run: node tests/thrust-validate.mjs
import { readFileSync } from 'node:fs';
import { simulate } from '../js/physics.js';
import { partDefaults } from '../js/config.js';

const load = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const motors = load('../data/motors.json'), props = load('../data/props.json');

export function predict(t) {
  const m = motors.find(p => p.id === t.motor_id);
  if (!m || m.io_A == null || m.rm_ohm == null) return null; // needs the full motor model
  const dbProp = props.find(p => p.diameter_in === t.prop_diameter_in && p.pitch_in === t.prop_pitch_in && (p.blades ?? 2) === (t.prop_blades ?? 2));
  const pv = partDefaults('props', dbProp || { diameter_in: t.prop_diameter_in, pitch_in: t.prop_pitch_in, blades: t.prop_blades ?? 2, material: 'carbon' });
  const s = simulate({
    auw_g: 1, rotors: 1, env: { elevation: 0, tempC: 25 },
    battery: { S: 1, P: 1, cellCap_mAh: 1e6, cellRi_ohm: 0, cellV: t.voltage_V, chargeState: 'normal' },
    esc: { ri_ohm: 0 }, motor: { kv: m.kv, io: m.io_A, ioV: m.io_V || 10, rm: m.rm_ohm, weight_g: m.weight_g },
    prop: { diameter: pv.diameter_in, pitch: pv.pitch_in, blades: pv.blades ?? 2, pConst: pv.pConst, tConst: pv.tConst, generic: dbProp?.pConst == null },
  });
  const d = (t.throttle_pct ?? 100) / 100;
  const p = d >= 0.999 ? { thrust_g: s.max.thrust_g, I: s.max.I, rpm: s.max.rpm }
    : (() => { const c = s.curve.reduce((a, b) => Math.abs(b.throttle - d) < Math.abs(a.throttle - d) ? b : a); return { thrust_g: c.thrust_g, I: c.Itotal, rpm: c.rpm }; })();
  return { ...p, propFromDb: !!dbProp };
}

export function validateAll() {
  return load('./thrust-tests.json').map(t => {
    const p = predict(t);
    const dev = (a, b) => (a != null && b ? (a / b - 1) * 100 : null);
    return { t, p, dev: p && { thrust: dev(p.thrust_g, t.thrust_g), current: dev(p.I, t.current_A), rpm: dev(p.rpm, t.rpm) } };
  });
}

if (process.argv[1]?.endsWith('thrust-validate.mjs')) {
  const rows = validateAll(), f = x => (x == null ? '   –  ' : (x >= 0 ? '+' : '') + x.toFixed(1).padStart(5));
  for (const { t, p, dev } of rows)
    console.log(`${t.motor_id.padEnd(34)} ${t.prop.padEnd(22)} ${String(t.voltage_V).padStart(5)}V ${String(t.throttle_pct).padStart(3)}%  ` +
      (p ? `thrust ${f(dev.thrust)}%  current ${f(dev.current)}%  rpm ${f(dev.rpm)}%${p.propFromDb ? '' : '  (generic prop)'}` : 'motor without Io/Rm – skipped'));
  const ok = rows.filter(r => r.dev), mean = k => ok.reduce((a, r) => a + Math.abs(r.dev[k] ?? 0), 0) / (ok.length || 1);
  console.log(`\n${ok.length}/${rows.length} rows computed. Mean |deviation|: thrust ${mean('thrust').toFixed(1)} %, current ${mean('current').toFixed(1)} %, rpm ${mean('rpm').toFixed(1)} %`);
}
