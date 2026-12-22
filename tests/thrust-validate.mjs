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

// Overall efficiency FM * eta = ideal momentum power / electrical power. Below 7" no sample of 15k from
// miniquadtestbench, Strawson and Tyto rigs exceeds 0.52 (p99 0.45-0.55): a listing above 0.55 overstates thrust or understates current.
export const fmEta = t => { const T = t.thrust_g / 1000 * 9.80665, D = t.prop_diameter_in * 0.0254;
  return T ** 1.5 / Math.sqrt(2 * 1.2 * Math.PI * D * D / 4) / (t.power_W ?? t.voltage_V * t.current_A); };
export const implausible = t => t.prop_diameter_in < 7 && fmEta(t) > 0.55;

export function validateAll() {
  return load('./thrust-tests.json').map(t => {
    const p = implausible(t) ? null : predict(t);
    const dev = (a, b) => (a != null && b ? (a / b - 1) * 100 : null);
    return { t, p, dev: p && { thrust: dev(p.thrust_g, t.thrust_g), current: dev(p.I, t.current_A), rpm: dev(p.rpm, t.rpm),
      gw: t.thrust_g && p.I ? dev(p.thrust_g / (t.voltage_V * p.I), t.thrust_g / (t.power_W ?? t.voltage_V * t.current_A)) : null } }; // g/W: the efficiency error, thrust and current errors combined
  });
}

if (process.argv[1]?.endsWith('thrust-validate.mjs')) {
  const rows = validateAll(), f = x => (x == null ? '   –  ' : (x >= 0 ? '+' : '') + x.toFixed(1).padStart(5));
  for (const { t, p, dev } of rows)
    console.log(`${t.motor_id.padEnd(34)} ${t.prop.padEnd(22)} ${String(t.voltage_V).padStart(5)}V ${String(t.throttle_pct).padStart(3)}%  ` +
      (p ? `thrust ${f(dev.thrust)}%  current ${f(dev.current)}%  rpm ${f(dev.rpm)}%  g/W ${f(dev.gw)}%${p.propFromDb ? '' : '  (generic prop)'}`
        : implausible(t) ? `FM·eta ${fmEta(t).toFixed(2)} not physical – skipped` : 'motor without Io/Rm – skipped'));
  const ok = rows.filter(r => r.dev), abs = k => ok.map(r => Math.abs(r.dev[k])).filter(Number.isFinite).sort((a, b) => a - b); // rows without rpm don't count as 0
  const mean = k => abs(k).reduce((a, x) => a + x, 0) / (abs(k).length || 1), med = k => abs(k)[abs(k).length >> 1] ?? NaN;
  console.log(`\n${ok.length}/${rows.length} rows computed. Mean |deviation|: thrust ${mean('thrust').toFixed(1)} %, current ${mean('current').toFixed(1)} %, rpm ${mean('rpm').toFixed(1)} %, g/W ${mean('gw').toFixed(1)} %`);
  console.log(`Median |deviation|: thrust ${med('thrust').toFixed(1)} %, current ${med('current').toFixed(1)} %, rpm ${med('rpm').toFixed(1)} %, g/W ${med('gw').toFixed(1)} %; within ±15 % on thrust and current: ${Math.round(100 * ok.filter(r => Math.abs(r.dev.thrust) <= 15 && Math.abs(r.dev.current) <= 15).length / ok.length)} %`);
}
