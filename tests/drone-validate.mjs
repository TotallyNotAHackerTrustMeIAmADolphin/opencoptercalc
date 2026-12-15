// Evaluates the ready-made drones (data/drones.json) the way the app does and compares with their published flight times.
// Run: node tests/drone-validate.mjs
import { readFileSync } from 'node:fs';
import { evaluate, fromLink, partDefaults } from '../js/config.js';

const load = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const lib = Object.fromEntries(['frames', 'motors', 'props', 'batteries', 'escs', 'electronics'].map(k => [k, load(`../data/${k}.json`)]));
const KEY = { frames: 'frame', motors: 'motor', props: 'prop', batteries: 'batt', escs: 'esc' };

// Same inputs as the page: library part with the link's edits on top, page defaults for everything the link leaves out.
export function droneInput(d) {
  const s = fromLink(d.link), n = x => (x == null || x === '' ? undefined : +x);
  const v = { rotors: n(s.g[0]) ?? 4, coax: s.g[1] === 'coax', gear: n(s.g[2]) || 1, design: s.g[3] ?? 'standard',
    env: { elevation: n(s.env[0]) ?? 500, tempC: n(s.env[1]) ?? 25, qnh: n(s.env[2]) ?? 1013 } };
  for (const [kind, key] of Object.entries(KEY)) {
    const p = s.parts[kind], base = p?.id ? partDefaults(kind, lib[kind].find(x => x.id === p.id)) : {};
    v[key] = { ...base, ...Object.fromEntries(Object.entries(p?.edits || {}).map(([f, x]) => [f, isNaN(+x) ? x : +x])) };
  }
  const extras = s.extras.map(e => {
    const p = e.id && lib.electronics.find(x => x.id === e.id);
    const db = p ? { weight_g: p.weight_g ?? 0, current_A: p.current_A ?? (p.power_W ? null : 0), power_W: p.power_W ?? null } : {};
    return { ...db, ...e };
  });
  const opt = { extras, miscPct: n(s.misc[0]) ?? 5, miscFixed: n(s.misc[1]) ?? null,
    measured: n(s.meas[0]) == null ? null : { g: n(s.meas[0]), incl: (s.meas[1] ?? ['frame', 'motors', 'props', 'escs', 'battery', 'extras', 'misc']).flatMap(x => x.split(',')) } };
  return { v, opt };
}

export function validateDrones() {
  return load('../data/drones.json').map(d => {
    const { v, opt } = droneInput(d), r = evaluate(v, opt), s = r.sim;
    return { d, auw: r.auw, hoverThrottle: s?.hover.throttle, hoverMin: s?.battery.flightHoverMin, mixedMin: s?.battery.flightMixedMin };
  });
}

if (process.argv[1]?.endsWith('drone-validate.mjs')) {
  const f = (x, k = 1) => (x == null ? '–' : x.toFixed(k));
  for (const r of validateDrones())
    console.log(`${r.d.id.padEnd(34)} ${f(r.auw, 0).padStart(5)} g  published ${String(r.d.flightTime_min).padStart(5)} min | hover ${f(r.hoverMin).padStart(5)} min  mixed ${f(r.mixedMin).padStart(5)} min  hover throttle ${f(r.hoverThrottle * 100, 0)} %`);
}
