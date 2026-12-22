// DOM-free configuration logic shared by the web app and the MCP server:
// part defaults, itemized weight, simulate() input and warnings.
import { t, locale } from './i18n.js';
import { simulate } from './physics.js';
import { DEFAULTS, estimateCellRi, estimateEscRi, estimateMotorRm, estimateMotorIo, propDefaults } from './model-notes.js';

// Capacity and C rating in the name when the model name lacks them (single cells, many Li-ion packs).
function battName(p) {
  const c = p.c_cont ?? (p.maxCurrent_A && p.capacity_mAh ? p.maxCurrent_A / (p.capacity_mAh / 1000) : null);
  return [`${p.brand} ${p.model}`, !/\d\s*m?Ah\b/i.test(p.model) && p.capacity_mAh && `${p.capacity_mAh} mAh`,
    !/\dC\b/i.test(p.model) && c && `${+c.toFixed(c < 10 ? 1 : 0)}C`].filter(Boolean).join(' · ');
}
// Display name of a kind: t(`kind.${kind}`).
export const KINDS = {
  frames: { name: p => `${p.brand} ${p.model}`, cols: ['wheelbase_mm', 'arms', 'weight_g', 'maxProp_in', 'type'] },
  motors: { name: p => `${p.brand} ${p.model} ${p.kv}Kv`, range: ['kv', 'Kv'], cols: ['kv', 'io_A', 'io_V', 'rm_ohm', 'weight_g', 'maxCurrent_A', 'maxPower_W', 'cells', 'stator'] },
  props: { name: p => `${p.brand} ${p.model}`, range: ['diameter_in', 'in'], cols: ['diameter_in', 'pitch_in', 'blades', 'weight_g', 'material', 'family'] },
  batteries: { name: battName, range: ['capacity_mAh', 'mAh'], cols: ['chemistry', 'cells_s', 'cells_p', 'capacity_mAh', 'c_cont', 'weight_g'] },
  escs: { name: p => `${p.brand} ${p.model}`, cols: ['type', 'motorsPerUnit', 'contCurrent_A', 'burstCurrent_A', 'cells', 'weight_g'] },
  electronics: { name: p => `${p.brand} ${p.model}`, cols: ['category', 'weight_g', 'power_W', 'current_A', 'voltage'] },
};

export const fmt = (v, d = 1) => v == null || !Number.isFinite(v) ? '–' : v.toLocaleString(locale, { minimumFractionDigits: d, maximumFractionDigits: d });
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] != null).map(k => [k, o[k]]));

// Same battery with other S/P: capacity grows with P, weight with S x P (per-cell values from the database entry).
// A single cell (18650, 21700...) is just a 1S1P entry, so cells and packs scale alike.
export function scalePack(base, S, P) {
  const s0 = base.cells_s || 1, p0 = base.cells_p || 1;
  return { capacity_mAh: Math.round(base.capacity_mAh / p0 * P), weight_g: +(base.weight_g / (s0 * p0) * S * P).toFixed(1) };
}

// Part values with model defaults filled in for what the datasheet does not publish.
// Estimates (motor Io/Rm, battery and ESC Ri) are not filled in here: evaluate() adds them, so they stay
// empty fields in the UI (shown as estimated) and never end up in a link as if they were measured.
export function partDefaults(kind, p) {
  const v = { ...p };
  if (kind === 'props') Object.assign(v, { ...propDefaults(p), ...pick(p, ['pConst', 'tConst']) });
  if (kind === 'batteries') {
    v.cells_p ??= 1;
    v.cellVoltage_nom ??= DEFAULTS.cellVoltage[p.chemistry] ?? 3.7;
    if (v.c_cont == null && p.maxCurrent_A) v.c_cont = +(p.maxCurrent_A / (p.capacity_mAh / 1000)).toFixed(1);
  }
  if (kind === 'escs') v.motorsPerUnit ??= p.type === '4in1' ? 4 : 1;
  if (kind === 'motors') v.io_V ??= 10;
  return v;
}

/**
 * v = { rotors, design, coax, gear, env, frame, motor, prop, batt, esc } (part field values),
 * opt = { names: {frames,motors,props,batteries,escs}, extras: [{name,qty,weight_g,current_A,power_W}], miscPct, miscFixed }
 */
export function weightItems(v, opt) {
  const rot = v.rotors, items = [], n = opt.names || {};
  const add = (group, label, qty, unit, note) => items.push({ group, label, qty, unit, total: qty * (unit || 0), note, missing: unit == null });
  add('frame', n.frames || t('part.frame'), 1, v.frame.weight_g);
  add('motors', n.motors || t('part.motor'), rot, v.motor.weight_g);
  add('props', n.props || t('part.prop'), rot, v.prop.weight_g);
  const per = v.esc.motorsPerUnit || 1;
  add('escs', n.escs || t('part.esc'), Math.ceil(rot / per), v.esc.weight_g, per > 1 ? t('item.perUnit', { count: per }) : '');
  add('battery', n.batteries || t('part.battery'), 1, v.batt.weight_g);
  for (const e of opt.extras || []) add('extras', e.name, e.qty || 0, e.weight_g);
  // opt.measured = { g, incl: [groups] }: the weighed groups keep their known part weights,
  // and whatever the scale shows beyond them becomes one "rest" item, so the total equals the scale.
  const m = opt.measured?.g != null ? opt.measured : null, inM = g => !!m && m.incl.includes(g);
  const parts = items.reduce((s, i) => s + (inM(i.group) ? 0 : i.total), 0);
  const fixed = opt.miscFixed ?? null, pct = opt.miscPct ?? 5;
  if (!inM('misc')) {
    const misc = fixed ?? parts * pct / 100;
    items.push({ group: 'misc', label: t('item.misc'), qty: 1, unit: misc, total: misc,
      note: fixed != null ? t('item.fixed') : t('item.estimate', { pct, g: fmt(parts, 0) }), estimate: fixed == null });
  }
  if (m) {
    for (const i of items) if (inM(i.group)) Object.assign(i, { missing: false, note: i.missing ? t('item.unknownInRest') : i.note });
    const known = items.reduce((s, i) => s + (inM(i.group) ? i.total : 0), 0), rest = m.g - known;
    items.push({ group: 'measured', label: inM('misc') ? t('item.miscRest') : t('group.measured'), qty: 1, unit: rest, total: rest,
      note: t('item.measured', { g: fmt(m.g, 0), known: fmt(known, 0) }) + (rest < 0 ? t('item.heavier') : ''), negative: rest < 0 });
  }
  return items;
}

// Weight, simulation and warnings for one configuration. warn entries are [level, text, key], level = info | warn | bad, key = warn.* name.
export function evaluate(v, opt = {}) {
  const items = weightItems(v, opt);
  const auw = items.reduce((s, i) => s + i.total, 0);
  const warn = [];
  // Own parts (no database entry) get the same estimates as database parts for values left empty.
  // [need.* message, key in v, field, part kind]; fields lists 'kind.field' of empty inputs for the UI to highlight.
  const NEED = [['motorKv', 'motor', 'kv', 'motors'], ['motorIo', 'motor', 'io_A', 'motors'], ['motorRm', 'motor', 'rm_ohm', 'motors'],
    ['propDiameter', 'prop', 'diameter_in', 'props'], ['propPitch', 'prop', 'pitch_in', 'props'], ['batteryCells', 'batt', 'cells_s', 'batteries'],
    ['batteryCapacity', 'batt', 'capacity_mAh', 'batteries'], ['batteryRi', 'batt', 'ri_cell_ohm', 'batteries'], ['escRi', 'esc', 'ri_ohm', 'escs']];
  const needList = l => l.map(x => t('need.' + x)).join(', ');
  const fields = { missing: [], estimated: [] };
  const est = [], fill = (key, k, val) => { if (!v[key][k] && val) { v[key][k] = val; const n = NEED.find(x => x[1] === key && x[2] === k); est.push(n[0]); fields.estimated.push(`${n[3]}.${k}`); } };
  fill('esc', 'ri_ohm', estimateEscRi(v.esc.contCurrent_A));
  fill('motor', 'rm_ohm', estimateMotorRm(v.motor.kv, v.motor.weight_g));
  if (!v.motor.io_A) { fill('motor', 'io_A', estimateMotorIo(v.motor.kv, v.motor.weight_g)); if (v.motor.io_A) v.motor.io_V = 10; }
  fill('batt', 'ri_cell_ohm', estimateCellRi(v.batt.capacity_mAh / (v.batt.cells_p || 1), v.batt.chemistry));
  if (est.length) warn.push(['info', t('warn.estimated', { list: needList(est) }), 'estimated']);
  const gaps = NEED.filter(([, key, f]) => !v[key][f]);
  const missing = gaps.map(x => x[0]);
  fields.missing.push(...gaps.map(x => `${x[3]}.${x[2]}`));
  const GROUP_KIND = { frame: 'frames', battery: 'batteries', motors: 'motors', props: 'props', escs: 'escs' };
  for (const it of items) if (it.missing && GROUP_KIND[it.group]) fields.missing.push(`${GROUP_KIND[it.group]}.weight_g`);
  for (const it of items) if (it.missing) warn.push(['warn', t('warn.weightMissing', { item: it.label }), 'weightMissing']);
  let sim = null;
  if (missing.length) warn.unshift(['info', t('warn.missingSim', { list: needList(missing) }), 'missingSim']);
  else {
    const packV = (v.batt.cellVoltage_nom || 3.7) * v.batt.cells_s;
    const accI = (opt.extras || []).reduce((s, e) => s + (e.qty || 0) * (e.current_A ?? (e.power_W ? e.power_W / packV : 0)), 0);
    const input = {
      auw_g: auw, rotors: v.rotors, coax: v.coax, design: v.design, gear: v.gear || 1, accessoryCurrent_A: accI, env: v.env,
      battery: { S: v.batt.cells_s, P: v.batt.cells_p || 1, cellCap_mAh: v.batt.capacity_mAh / (v.batt.cells_p || 1), cellRi_ohm: v.batt.ri_cell_ohm,
        cellV: v.batt.cellVoltage_nom || 3.7, chemistry: v.batt.chemistry, cellVfull: DEFAULTS.cellVoltageFull[v.batt.chemistry], weight_g: v.batt.weight_g, chargeState: v.batt.chargeState || 'full', maxDischarge: (v.batt.maxDischarge ?? 85) / 100 },
      esc: { ri_ohm: v.esc.ri_ohm, contCurrent_A: v.esc.contCurrent_A },
      motor: { kv: v.motor.kv, io: v.motor.io_A, ioV: v.motor.io_V || 10, rm: v.motor.rm_ohm, weight_g: v.motor.weight_g, maxCurrent_A: v.motor.maxCurrent_A, cooling: v.motor.cooling || 'good' },
      prop: { diameter: v.prop.diameter_in, pitch: v.prop.pitch_in, blades: v.prop.blades || 2, pConst: v.prop.pConst || 1.1, tConst: v.prop.tConst || 1.0,
        generic: v.prop.pConst == null || +v.prop.pConst === propDefaults(v.prop).pConst },
      frame: { wheelbase_mm: v.frame.wheelbase_mm },
    };
    sim = simulate(input); sim.input = input;
    warnings(sim, v, warn);
  }
  return { items, auw, missing: missing.map(x => t('need.' + x)), fields, warn, sim };
}

// Highest throttle at which no continuous limit is exceeded on the test-stand curve (motor/ESC: phase current, battery: pack current).
export function throttleLimit(s, v) {
  const lims = [['Imotor', v.motor.maxCurrent_A, 'motor'], ['Imotor', v.esc.contCurrent_A, 'esc'], ['Itotal', v.batt.c_cont * v.batt.capacity_mAh / 1000, 'battery']];
  let best = null;
  for (const [f, lim, who] of lims) {
    if (!(lim > 0)) continue;
    const i = s.curve.findIndex(c => c[f] > lim);
    if (i < 0) continue;
    const a = s.curve[i - 1], b = s.curve[i];
    const d = a ? a.throttle + (lim - a[f]) / (b[f] - a[f]) * (b.throttle - a.throttle) : b.throttle;
    if (!best || d < best.d) best = { d, who };
  }
  return best && { pct: Math.floor(+(best.d * 100).toFixed(1)), who: best.who, d: best.d };
}

// ---------- own parts library ----------
export const partId = p => 'custom-' + `${p.brand}-${p.model}`.toLowerCase().replace(/[^a-z0-9.]+/g, '-');
// Merges an uploaded library ({ frames: [...], motors: [...], … }) into the own parts; a part with the same id replaces the old one.
// Returns the new own parts plus counts; parts without brand and model are skipped. Throws on a file of the wrong shape.
export function mergeLibrary(custom, add) {
  if (!add || typeof add !== 'object' || Array.isArray(add) || !Object.keys(KINDS).some(k => Array.isArray(add[k]))) throw new Error('no library');
  const out = { ...custom }; let added = 0, replaced = 0, skipped = 0;
  for (const k of Object.keys(KINDS)) for (const raw of Array.isArray(add[k]) ? add[k] : []) {
    if (!raw || typeof raw !== 'object' || !raw.brand || !raw.model) { skipped++; continue; }
    const { custom: _, ...p } = raw; p.id ||= partId(p);
    const list = out[k] = [...(out[k] || [])], i = list.findIndex(x => x.id === p.id);
    if (i < 0) { list.push(p); added++; } else { list[i] = p; replaced++; }
  }
  return { custom: out, added, replaced, skipped };
}

// Matcher: the current build with one part of `kind` swapped for p. ok = hovers at <= 65 % throttle, thrust/weight >= 2,
// full throttle within burst ratings (datasheet or 2x continuous), props fit the frame, battery within motor/ESC cell rating.
// Parts sold as one power system share a `system` tag (string or list); the ESC of H15 and H15 Plus carries both.
export const sameSystem = (a, b) => { const x = [].concat(a?.system ?? []); return [].concat(b?.system ?? []).some(s => x.includes(s)); };
const V_KEY = { frames: 'frame', motors: 'motor', props: 'prop', batteries: 'batt', escs: 'esc' };
const W_GROUP = { frames: 'frame', motors: 'motors', props: 'props', batteries: 'battery', escs: 'escs' };
export function matchPart(v, opt, kind, p) {
  const k = V_KEY[kind], v2 = { ...v, [k]: partDefaults(kind, p) };
  let o = opt;
  if (opt.measured?.incl.includes(W_GROUP[kind])) { // weighed build: the scale reading changes by the swapped part's weight
    const w = x => weightItems(x, {}).find(i => i.group === W_GROUP[kind]).total;
    o = { ...opt, measured: { ...opt.measured, g: opt.measured.g + w(v2) - w(v) } };
  }
  const r = evaluate(v2, o), s = r.sim;
  if (!s) return null;
  const tw = s.total.thrustWeight;
  // Frame size unknown: props larger than the chosen one count as not fitting.
  const maxD = v.frame.maxProp_in + PROP_TOL || (!v.frame.wheelbase_mm && v.prop.diameter_in) || Infinity;
  // Full throttle is short: allowed up to the datasheet burst value, else twice the continuous rating (rule of thumb).
  const { motor: m, esc: e, batt: b } = v2, under = (x, lim) => !(lim > 0) || x <= lim;
  const burstOk = under(s.max.Imotor, 2 * m.maxCurrent_A) && under(s.max.pin, 2 * m.maxPower_W)
    && under(s.max.Imotor, e.burstCurrent_A || 2 * e.contCurrent_A) && under(s.battery.loadC, b.c_burst || 2 * b.c_cont);
  const ok = s.hover.feasible && s.hover.throttle <= 0.65 && tw >= 2 && v2.prop.diameter_in <= maxD && burstOk
    && !r.warn.some(([l, , key]) => l === 'bad' && !FULL_THROTTLE_WARN.includes(key));
  return { min: s.battery.flightHoverMin, tw, ok };
}

// Over-limit warnings at full throttle: a part candidate may still pass when it stays within its burst rating.
// Measured prop sizes (3018 = 3.01") still count as the nominal size the frame is rated for.
const PROP_TOL = 0.05;
const FULL_THROTTLE_WARN = ['motorCurrent', 'motorPower', 'escCurrent', 'batteryLoad'];
function warnings(s, v, w) {
  const m = v.motor;
  if (!s.hover.feasible) w.push(['bad', t('warn.cannotHover'), 'cannotHover']);
  else if (s.hover.throttle > 0.8) w.push(['bad', t('warn.noReserve', { pct: fmt(s.hover.throttle * 100, 0) }), 'noReserve']);
  else if (s.hover.throttle > 0.65) w.push(['warn', t('warn.littleReserve', { pct: fmt(s.hover.throttle * 100, 0) }), 'littleReserve']);
  if (s.battery.hoverDischarge.maxTempC > 60) w.push(['warn', t('warn.packHot', { c: fmt(s.battery.hoverDischarge.maxTempC, 0) }), 'packHot']);
  if (s.total.thrustWeight < 2) w.push(['warn', t('warn.thrustWeight', { tw: fmt(s.total.thrustWeight, 2) }), 'thrustWeight']);
  if (m.maxCurrent_A && s.max.Imotor > m.maxCurrent_A) w.push(['bad', t('warn.motorCurrent', { a: fmt(s.max.Imotor), max: m.maxCurrent_A }), 'motorCurrent']);
  if (m.maxPower_W && s.max.pin > m.maxPower_W) w.push(['bad', t('warn.motorPower', { w: fmt(s.max.pin, 0), max: m.maxPower_W }), 'motorPower']);
  if (v.esc.contCurrent_A && s.max.Imotor > v.esc.contCurrent_A) w.push(['bad', t('warn.escCurrent', { a: fmt(s.max.Imotor), max: v.esc.contCurrent_A }), 'escCurrent']);
  if (v.batt.c_cont && s.battery.loadC > v.batt.c_cont) w.push(['bad', t('warn.batteryLoad', { c: fmt(s.battery.loadC), max: v.batt.c_cont }), 'batteryLoad']);
  for (const [who, cells] of [['motor', m.cells], ['esc', v.esc.cells]]) {
    const max = cells && Math.max(...String(cells).match(/\d+/g) || []);
    if (max && v.batt.cells_s > max) w.push(['bad', t('warn.cellRating.' + who, { s: v.batt.cells_s, cells }), 'cellRating']);
  }
  for (const [x, y] of [['motor', 'esc'], ['motor', 'prop']]) // only when both carry a system: a part without one is not judged
    if (v[x].system && v[y].system && !sameSystem(v[x], v[y])) w.push(['warn', t('warn.systemMix', { a: t('part.' + x), b: t('part.' + y) }), 'systemMix']);
  const b = v.batt;
  if (b.packS && (b.cells_s % b.packS || (b.cells_p || 1) % b.packP)) w.push(['warn', t('warn.packSteps', { s: b.cells_s, p: b.cells_p || 1, ps: b.packS, pp: b.packP }), 'packSteps']);
  const tl = throttleLimit(s, v);
  if (tl) w.push(['warn', t('warn.throttleLimit', { pct: tl.pct, who: t('limit.' + tl.who) }), 'throttleLimit']);
  if (s.max.temp > 80) w.push(['warn', t('warn.motorTemp', { t: fmt(s.max.temp, 0) }), 'motorTemp']);
  const wb = v.frame.wheelbase_mm, D = v.prop.diameter_in;
  if (v.frame.maxProp_in && D > v.frame.maxProp_in + PROP_TOL) w.push(['bad', t('warn.propTooLarge', { d: D, max: v.frame.maxProp_in }), 'propTooLarge']);
  else if (wb && D) {
    const arm = wb / 2 * Math.sin(Math.PI / (v.coax ? v.rotors / 2 : v.rotors)) * 2; // spacing between neighbouring arms (coax: two motors per arm)
    if (D * 25.4 > arm) w.push(['bad', t('warn.propsTouch', { d: fmt(D * 25.4, 0), arm: fmt(arm, 0) }), 'propsTouch']);
  }
}

// ---------- share link: readable key=value hash (old base64-JSON links still load) ----------
// The keys stay German (rahmen, akku, gewogen_mit, …): they are the link format, and changing them would break shared links.
const LINK_KINDS = { frames: 'rahmen', motors: 'motor', props: 'prop', batteries: 'akku', escs: 'regler' };
const LINK_TOP = [['rotoren', s => s.g, 0], ['anordnung', s => s.g, 1], ['getriebe', s => s.g, 2], ['bauform', s => s.g, 3],
  ['hoehe', s => s.env, 0], ['temp', s => s.env, 1], ['qnh', s => s.env, 2], ['kleinteile_pct', s => s.misc, 0], ['kleinteile_g', s => s.misc, 1], ['gewogen_g', s => s.meas, 0]];

// defaults: page default per LINK_TOP key; values equal to it stay out of the link
export function toLink(s, defaults = {}) {
  const q = new URLSearchParams();
  if (s.title) q.set('titel', s.title);
  for (const [k, get, i] of LINK_TOP) { const v = get(s)?.[i]; if (v != null && v !== '' && String(v) !== String(defaults[k] ?? '')) q.set(k, v); }
  if (s.meas?.[0]) q.set('gewogen_mit', s.meas[1].join('+'));
  for (const e of s.extras || []) q.append('extra', [e.qty, e.weight_g ?? '', e.current_A ?? (e.power_W ? e.power_W + 'W' : ''), e.id ?? '', e.name].join(';'));
  for (const [kind, p] of Object.entries(s.parts || {})) {
    const k = LINK_KINDS[kind];
    if (p.id) q.set(k, p.id);
    for (const [f, v] of Object.entries(p.edits || {})) if (v != null && v !== '') q.set(`${k}.${f}`, v);
  }
  return linkText(q);
}
// spaces as %20: a literal '+' means '+' in these links (gewogen_mit groups)
const linkText = q => q.toString().replace(/\+/g, '%20').replace(/%2C/g, ',').replace(/%2B/g, '+');
const linkParams = hash => new URLSearchParams(hash.replace(/\+/g, '%2B'));

// A link to a ready-made drone says drohne=<id> plus what differs from the drone's own link (base).
// A key the drone has but the link drops is written empty (extra=, motor.kv=). defaults as in toLink.
export function droneLink(link, base, id, defaults = {}) {
  const a = linkParams(link), b = linkParams(base), q = new URLSearchParams({ drohne: id });
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    const va = a.getAll(k), vb = b.getAll(k), d = k in defaults ? [String(defaults[k])] : [];
    if (JSON.stringify(va.length ? va : d) === JSON.stringify(vb.length ? vb : d)) continue;
    if (va.length) for (const v of va) q.append(k, v); else q.append(k, '');
  }
  return linkText(q);
}
// The reverse: the drone's link (base) with the keys of link put over it; an empty value removes the key.
export function expandDroneLink(link, base) {
  const a = linkParams(link), q = linkParams(base);
  for (const k of new Set(a.keys())) { if (k === 'drohne') continue; q.delete(k); for (const v of a.getAll(k)) if (v !== '') q.append(k, v); }
  return linkText(q);
}

// Cooling used to be stored with German values; links made before the switch to English still carry them.
export const LEGACY_COOLING = { 'sehr gut': 'very good', gut: 'good', mittel: 'medium', gering: 'poor', schlecht: 'bad' };
export function fromLink(hash) {
  if (/^eyJ/.test(hash)) return JSON.parse(decodeURIComponent(escape(atob(hash))));
  const q = new URLSearchParams(hash.replace(/\+/g, '%2B')), s = { g: [], env: [], misc: [], meas: [], extras: [], parts: {} };
  s.title = q.get('titel') ?? '';
  for (const [k, get, i] of LINK_TOP) get(s)[i] = q.get(k) ?? undefined; // absent → page default
  s.meas[1] = q.has('gewogen_mit') ? q.get('gewogen_mit').split('+').filter(Boolean) : null;
  s.extras = q.getAll('extra').map(x => { const [qty, w, a, id, ...n] = x.split(';'), name = n.join(';'); return { ...(id ? { id } : {}), name, qty: +qty, ...(w !== '' ? { weight_g: +w } : {}), ...(a.endsWith('W') ? { power_W: +a.slice(0, -1) } : a ? { current_A: +a } : {}) }; }); // '10.5W' = watts, else amps
  for (const [kind, k] of Object.entries(LINK_KINDS)) {
    const edits = {};
    for (const [key, v] of q) if (key.startsWith(k + '.')) edits[key.slice(k.length + 1)] = v;
    if (edits.cooling in LEGACY_COOLING) edits.cooling = LEGACY_COOLING[edits.cooling];
    if (q.has(k) || Object.keys(edits).length) s.parts[kind] = { id: q.get(k) || undefined, edits };
  }
  return s;
}
