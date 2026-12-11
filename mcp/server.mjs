#!/usr/bin/env node
// OpenCopterCalc MCP server (stdio): parts search and drive simulation for AI assistants.
// Uses the same data/ and js/ modules as the web app.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { KINDS, partDefaults, evaluate, toLink, mergeLibrary, partId } from '../js/config.js';
import { K } from '../js/physics.js';
import { t } from '../js/i18n.js';

const root = new URL('../', import.meta.url);
export const db = Object.fromEntries(Object.keys(KINDS).map(k => {
  const f = new URL(`data/${k}.json`, root);
  return [k, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []];
}));
// Own parts library: a JSON file in the layout of the app's export ({ kind: [parts] }), loaded next to the built-in parts.
// The server can edit it (save_part, delete_part); the web app reads it via "Import library…" or connects it as its library file.
export const libFile = process.env.OCC_CUSTOM_PARTS || join(homedir(), '.opencoptercalc', 'eigene-teile.json');
const readLib = () => existsSync(libFile) ? JSON.parse(readFileSync(libFile, 'utf8')) : {};
const useOwn = (k, p) => { db[k] = [{ ...p, custom: true }, ...db[k].filter(x => !(x.custom && x.id === p.id))]; }; // own part first: same id beats the built-in one
for (const [k, list] of Object.entries(readLib())) if (db[k]) for (const p of list) useOwn(k, p);

export function savePart(k, part) {
  const r = mergeLibrary(readLib(), { [k]: [part] });
  if (r.skipped) return { error: 'brand and model are required' };
  mkdirSync(dirname(libFile), { recursive: true });
  writeFileSync(libFile, JSON.stringify(r.custom, null, 1));
  const p = r.custom[k].find(x => x.id === (part.id || partId(part))); useOwn(k, p);
  return { id: p.id, action: r.added ? 'added' : 'replaced', file: libFile };
}
export function deletePart(k, id) {
  const lib = readLib(), n = lib[k]?.length;
  lib[k] = (lib[k] || []).filter(p => p.id !== id);
  if (lib[k].length === n) return { error: `"${id}" is not an own part` };
  writeFileSync(libFile, JSON.stringify(lib, null, 1));
  db[k] = db[k].filter(p => !(p.custom && p.id === id));
  return { deleted: id, file: libFile };
}

const kind = z.enum(Object.keys(KINDS));
const brief = (k, p) => ({ id: p.id, name: KINDS[k].name(p), ...(p.custom ? { own: true } : {}), ...Object.fromEntries(KINDS[k].cols.filter(c => p[c] != null).map(c => [c, p[c]])) });

export function searchParts({ kind: k, query = '', min = {}, max = {}, limit = 20 }) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = db[k].filter(p => {
    const text = `${KINDS[k].name(p)} ${p.id} ${p.stator || ''}`.toLowerCase();
    return words.every(w => text.includes(w))
      && Object.entries(min).every(([f, v]) => p[f] != null && p[f] >= v)
      && Object.entries(max).every(([f, v]) => p[f] != null && p[f] <= v);
  });
  return { total: hits.length, parts: hits.slice(0, limit).map(p => brief(k, p)) };
}

const APP_URL = 'https://totallynotahackertrustmeiamadolphin.github.io/opencoptercalc/';
// Same groups as the "measured weight" checkboxes in the app (ESCs and electronics are one box there).
const MEAS = { frame: 'frame', motors: 'motors', props: 'props', escs_extras: 'escs,extras', battery: 'battery', misc: 'misc' };
const LINK_KIND = { frame: 'frames', motor: 'motors', prop: 'props', battery: 'batteries', esc: 'escs' };
const packWh = b => b.cells_s && b.capacity_mAh ? b.capacity_mAh / 1000 * (b.cellVoltage_nom || 3.7) * b.cells_s : 0; // as js/app.js
const ROLE = { frame: 'frames', motor: 'motors', prop: 'props', battery: 'batteries', esc: 'escs' };
const V_KEY = { frame: 'frame', motor: 'motor', prop: 'prop', battery: 'batt', esc: 'esc' };

// Resolve {id, overrides} per role into the field values the app would show, and track what is estimated.
export function simulateBuild(a) {
  const v = { rotors: a.rotors ?? 4, design: a.design ?? 'standard', coax: !!a.coax, gear: a.gear ?? 1,
    env: { elevation: a.env?.elevation_m ?? 500, tempC: a.env?.temp_C ?? 25, qnh: a.env?.qnh_hPa ?? 1013 } }; // page defaults of the app
  const edits = {};
  const names = {}, estimated = [], errors = [];
  for (const [role, k] of Object.entries(ROLE)) {
    const spec = a[role] || {};
    const p = spec.id ? db[k].find(x => x.id === spec.id) : null;
    if (spec.id && !p) errors.push(`${role}: unknown id "${spec.id}" (use search_parts)`);
    const base = p ? partDefaults(k, p) : {};
    if (p) for (const f of Object.keys(base)) if (p[f] == null && !(f in (spec.overrides || {}))) estimated.push(`${role}.${f}`);
    const { wh_per_kg, ...own } = spec.overrides || {};
    v[V_KEY[role]] = { ...base, ...own };
    if (role === 'battery' && wh_per_kg) own.weight_g = v.batt.weight_g = Math.round(packWh(v.batt) / wh_per_kg * 1000);
    const { id, brand, model, source, notes, custom, ...fields } = p?.custom ? p : {};
    edits[LINK_KIND[role]] = p?.custom ? { edits: { ...fields, ...own } } : { id: spec.id, edits: own }; // own parts: values instead of the id, the browser may not know it
    if (p) names[k] = KINDS[k].name(p);
  }
  if (errors.length) return { errors };
  const extras = (a.extras || []).map(e => {
    const p = e.id ? db.electronics.find(x => x.id === e.id) : null;
    if (e.id && !p) errors.push(`extras: unknown id "${e.id}"`);
    return { name: e.name || (p ? KINDS.electronics.name(p) : t('extras.payload')), qty: e.qty ?? 1, weight_g: e.weight_g ?? p?.weight_g ?? 0,
      current_A: e.current_A ?? p?.current_A, power_W: e.power_W ?? p?.power_W, ...(p ? { id: p.id } : {}) };
  });
  if (errors.length) return { errors };
  const groups = a.measured_groups ?? Object.keys(MEAS);
  const measured = a.measured_weight_g != null ? { g: a.measured_weight_g, incl: groups.flatMap(g => MEAS[g].split(',')) } : null;
  const r = evaluate(v, { names, extras, miscPct: a.misc_pct ?? 5, miscFixed: a.misc_fixed_g ?? null, measured });
  // Undefined values stay out of the link, so the app falls back to the same page defaults as above.
  const app_link = APP_URL + '#' + toLink({ title: a.title, g: [a.rotors, a.coax ? 'coax' : undefined, a.gear, a.design], env: [a.env?.elevation_m, a.env?.temp_C, a.env?.qnh_hPa],
    misc: [a.misc_pct, a.misc_fixed_g], meas: measured ? [a.measured_weight_g, groups.map(g => MEAS[g])] : [], extras, parts: edits });
  const round = x => typeof x === 'number' ? +x.toPrecision(4) : x;
  const pt = q => q && Object.fromEntries(['I', 'v', 'rpm', 'pin', 'pout', 'eff', 'thrust_g', 'temp', 'throttle'].filter(f => q[f] != null).map(f => [f, round(q[f])]));
  const s = r.sim;
  return {
    app_link,
    auw_g: round(r.auw),
    weight: r.items.map(i => ({ item: i.label, group: i.group, qty: i.qty, each_g: round(i.unit), total_g: round(i.total), share_pct: round(i.total / r.auw * 100), ...(i.note ? { note: i.note } : {}), ...(i.estimate ? { estimated: true } : {}), ...(i.missing ? { missing: true } : {}) })),
    warnings: r.warn.map(([level, text]) => ({ level, text })),
    estimated_fields: estimated,
    ...(s ? {
      summary: {
        flight_hover_min: round(s.battery.flightHoverMin), flight_mixed_min: round(s.battery.flightMixedMin), flight_full_throttle_min: round(s.battery.flightMaxMin),
        thrust_to_weight: round(s.total.thrustWeight), hover_throttle_pct: round(s.hover.throttle * 100), hover_current_total_A: round(s.total.hoverI),
        max_current_total_A: round(s.total.maxI), battery_load_C: round(s.battery.loadC), efficiency_hover_g_per_W: round(s.total.gPerW),
        motor_temp_full_throttle_C: round(s.max.temp), max_tilt_deg: round(s.flight.tiltMaxDeg), top_speed_kmh: round(s.flight.vmaxKmh),
        climb_rate_ms: round(s.flight.roc), max_payload_g: round(s.flight.payloadMax_g), range_km: round(s.flight.rangeKm),
        best_range_speed_kmh: round(s.flight.rangeSpeedKmh), best_endurance_speed_kmh: round(s.flight.enduranceKmh), flight_best_endurance_min: round(s.flight.enduranceMin),
        flight_hover_discharge_sim_min: round(s.battery.hoverDischarge.min), hover_end_cell_V: round(s.battery.hoverDischarge.endCellV),
      },
      motor: { hover: pt(s.hover), full_throttle: pt(s.max), best_efficiency: pt(s.opt) },
      battery: { voltage_under_load_V: round(s.battery.vLoad), energy_Wh: round(s.battery.energyWh), energy_density_Wh_kg: v.batt.weight_g ? round(s.battery.energyWh / v.batt.weight_g * 1000) : null, usable_mAh: round(s.battery.usable_mAh), pack_ri_mohm: round(s.battery.riPack * 1000) },
    } : { missing_for_simulation: r.missing }),
  };
}

const partSpec = z.object({
  id: z.string().optional().describe('part id from search_parts'),
  overrides: z.record(z.string(), z.union([z.number(), z.string()])).optional()
    .describe('field values that replace or add to the datasheet, e.g. {"rm_ohm":0.1} or {"weight_g":250}. Battery also {"wh_per_kg":400}: sets the pack weight from capacity × voltage / energy density.'),
}).optional();

export function createServer() {
  const server = new McpServer({ name: 'opencoptercalc', version: '0.2.0' });
  const json = o => ({ content: [{ type: 'text', text: JSON.stringify(o, null, 1) }] });

  server.registerTool('search_parts', {
    title: 'Search parts',
    description: 'Searches the parts library (frames, motors, props, batteries, ESCs, electronics). Full text over brand/model plus numeric filters.',
    inputSchema: {
      kind, query: z.string().optional().describe('search words, all must match, e.g. "t-motor 2207"'),
      min: z.record(z.string(), z.number()).optional().describe('lower bounds per field, e.g. {"kv":1700,"cells_s":6}'),
      max: z.record(z.string(), z.number()).optional().describe('upper bounds per field, e.g. {"weight_g":35}'),
      limit: z.number().int().min(1).max(200).optional(),
    },
  }, a => json(searchParts(a)));

  server.registerTool('get_part', {
    title: 'Show part',
    description: 'All datasheet values of a part including its source, plus the values the model estimates for missing data.',
    inputSchema: { kind, id: z.string() },
  }, ({ kind: k, id }) => {
    const p = db[k].find(x => x.id === id);
    if (!p) return { ...json({ error: `unknown id "${id}"` }), isError: true };
    const d = partDefaults(k, p);
    return json({ part: p, model_estimates: Object.fromEntries(Object.keys(d).filter(f => p[f] == null).map(f => [f, d[f]])) });
  });

  server.registerTool('simulate_build', {
    title: 'Simulate drive',
    description: 'Calculates a multicopter configuration like the web configurator: itemized takeoff weight, flight times, thrust/weight, hover throttle, currents, temperatures, speed, climb rate and warnings. Give parts by id (from search_parts) and/or overrides. app_link opens the same configuration in the web app.',
    inputSchema: {
      title: z.string().optional().describe('title for app_link'),
      rotors: z.number().int().min(3).max(16).optional().describe('total number of motors, default 4. Coax hexa = 12.'),
      design: z.enum(Object.keys(K.design)).optional().describe('body shape for the drag'),
      coax: z.boolean().optional().describe('two motors stacked per arm (22 % more power)'), gear: z.number().positive().optional(),
      env: z.object({ elevation_m: z.number().optional(), temp_C: z.number().optional(), qnh_hPa: z.number().optional() }).optional()
        .describe('defaults as in the app: 500 m, 25 °C, 1013 hPa'),
      frame: partSpec, motor: partSpec, prop: partSpec, battery: partSpec, esc: partSpec,
      extras: z.array(z.object({ id: z.string().optional(), name: z.string().optional(), qty: z.number().optional(), weight_g: z.number().optional(), current_A: z.number().optional(), power_W: z.number().optional() }))
        .optional().describe('electronics (id from search_parts kind=electronics) or free payload {name, weight_g}'),
      misc_pct: z.number().optional().describe('wires/connectors/screws as % of the parts weight, default 5'),
      misc_fixed_g: z.number().optional().describe('a fixed value in g instead'),
      measured_weight_g: z.number().optional().describe('measured takeoff weight: what remains beyond the known parts becomes its own item, and the takeoff weight is exactly this value'),
      measured_groups: z.array(z.enum(Object.keys(MEAS))).optional().describe('what was on the scale, default everything'),
    },
  }, a => { const r = simulateBuild(a); return r.errors ? { ...json(r), isError: true } : json(r); });

  const partInput = z.record(z.string(), z.union([z.number(), z.string(), z.boolean()]))
    .describe('datasheet values. Required: brand, model. Field names as in get_part, e.g. motor {"brand":"X","model":"Y","kv":900,"weight_g":120,"source":"https://…"}');
  server.registerTool('save_part', {
    title: 'Save own part',
    description: `Adds a part to the own library or replaces it (same id). Without an id it is built from brand and model. The file (${libFile}) can be loaded in the web app with "Import library…". The part is available in search_parts and simulate_build right away.`,
    inputSchema: { kind, part: partInput },
  }, ({ kind: k, part }) => { const r = savePart(k, part); return r.error ? { ...json(r), isError: true } : json(r); });

  server.registerTool('delete_part', {
    title: 'Delete own part',
    description: 'Removes a part from the own library. Built-in parts cannot be deleted.',
    inputSchema: { kind, id: z.string() },
  }, ({ kind: k, id }) => { const r = deletePart(k, id); return r.error ? { ...json(r), isError: true } : json(r); });

  server.registerTool('list_own_parts', {
    title: 'Show own library',
    description: 'All own parts and the path of the library file.',
    inputSchema: {},
  }, () => json({ file: libFile, parts: readLib() }));

  return server;
}

export const runStdio = () => createServer().connect(new StdioServerTransport());
