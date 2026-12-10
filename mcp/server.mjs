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

const root = new URL('../', import.meta.url);
export const db = Object.fromEntries(Object.keys(KINDS).map(k => {
  const f = new URL(`data/${k}.json`, root);
  return [k, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []];
}));
// Own parts library: a JSON file in the layout of the app's export ({ kind: [parts] }), loaded next to the built-in parts.
// The server can edit it (save_part, delete_part); the web app reads it via "Bibliothek importieren".
export const libFile = process.env.OCC_CUSTOM_PARTS || join(homedir(), '.opencoptercalc', 'eigene-teile.json');
const readLib = () => existsSync(libFile) ? JSON.parse(readFileSync(libFile, 'utf8')) : {};
const useOwn = (k, p) => { db[k] = [{ ...p, custom: true }, ...db[k].filter(x => !(x.custom && x.id === p.id))]; }; // own part first: same id beats the built-in one
for (const [k, list] of Object.entries(readLib())) if (db[k]) for (const p of list) useOwn(k, p);

export function savePart(k, part) {
  const r = mergeLibrary(readLib(), { [k]: [part] });
  if (r.skipped) return { error: 'brand und model sind Pflicht' };
  mkdirSync(dirname(libFile), { recursive: true });
  writeFileSync(libFile, JSON.stringify(r.custom, null, 1));
  const p = r.custom[k].find(x => x.id === (part.id || partId(part))); useOwn(k, p);
  return { id: p.id, action: r.added ? 'neu' : 'ersetzt', file: libFile };
}
export function deletePart(k, id) {
  const lib = readLib(), n = lib[k]?.length;
  lib[k] = (lib[k] || []).filter(p => p.id !== id);
  if (lib[k].length === n) return { error: `"${id}" ist kein eigenes Teil` };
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
// Same groups as the "gewogen mit" checkboxes in the app (regler and elektronik are one box there).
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
    if (spec.id && !p) errors.push(`${role}: unbekannte id "${spec.id}" (search_parts nutzen)`);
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
    if (e.id && !p) errors.push(`extras: unbekannte id "${e.id}"`);
    return { name: e.name || (p ? KINDS.electronics.name(p) : 'Nutzlast'), qty: e.qty ?? 1, weight_g: e.weight_g ?? p?.weight_g ?? 0,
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
  id: z.string().optional().describe('Teile-ID aus search_parts'),
  overrides: z.record(z.string(), z.union([z.number(), z.string()])).optional()
    .describe('Feldwerte, die das Datenblatt ersetzen oder ergänzen, z. B. {"rm_ohm":0.1} oder {"weight_g":250}. Akku zusätzlich {"wh_per_kg":400}: setzt das Packgewicht aus Kapazität × Spannung / Energiedichte.'),
}).optional();

export function createServer() {
  const server = new McpServer({ name: 'opencoptercalc', version: '0.2.0' });
  const json = o => ({ content: [{ type: 'text', text: JSON.stringify(o, null, 1) }] });

  server.registerTool('search_parts', {
    title: 'Teile suchen',
    description: 'Durchsucht die Teile-Bibliothek (Rahmen, Motoren, Propeller, Akkus, Regler, Elektronik). Volltext über Marke/Modell plus numerische Filter.',
    inputSchema: {
      kind, query: z.string().optional().describe('Suchwörter, alle müssen vorkommen, z. B. "t-motor 2207"'),
      min: z.record(z.string(), z.number()).optional().describe('Untergrenzen je Feld, z. B. {"kv":1700,"cells_s":6}'),
      max: z.record(z.string(), z.number()).optional().describe('Obergrenzen je Feld, z. B. {"weight_g":35}'),
      limit: z.number().int().min(1).max(200).optional(),
    },
  }, a => json(searchParts(a)));

  server.registerTool('get_part', {
    title: 'Teil anzeigen',
    description: 'Alle Datenblattwerte eines Teils inkl. Quelle, dazu die Werte, die das Rechenmodell für fehlende Angaben schätzt.',
    inputSchema: { kind, id: z.string() },
  }, ({ kind: k, id }) => {
    const p = db[k].find(x => x.id === id);
    if (!p) return { ...json({ error: `unbekannte id "${id}"` }), isError: true };
    const d = partDefaults(k, p);
    return json({ part: p, model_estimates: Object.fromEntries(Object.keys(d).filter(f => p[f] == null).map(f => [f, d[f]])) });
  });

  server.registerTool('simulate_build', {
    title: 'Antrieb simulieren',
    description: 'Berechnet eine Multicopter-Konfiguration wie der Web-Konfigurator: aufgeschlüsseltes Abfluggewicht, Flugzeiten, Schub/Gewicht, Schwebegas, Ströme, Temperaturen, Geschwindigkeit, Steigrate und Warnungen. Teile per id (aus search_parts) und/oder overrides angeben. app_link öffnet dieselbe Konfiguration in der Web-App.',
    inputSchema: {
      title: z.string().optional().describe('Titel für app_link'),
      rotors: z.number().int().min(3).max(16).optional().describe('Anzahl Motoren insgesamt, Standard 4. Koax-Hexa = 12.'),
      design: z.enum(Object.keys(K.design)).optional().describe('Bauform für den Luftwiderstand'),
      coax: z.boolean().optional().describe('je Arm zwei Motoren übereinander (22 % mehr Leistung)'), gear: z.number().positive().optional(),
      env: z.object({ elevation_m: z.number().optional(), temp_C: z.number().optional(), qnh_hPa: z.number().optional() }).optional()
        .describe('Standard wie in der App: 500 m, 25 °C, 1013 hPa'),
      frame: partSpec, motor: partSpec, prop: partSpec, battery: partSpec, esc: partSpec,
      extras: z.array(z.object({ id: z.string().optional(), name: z.string().optional(), qty: z.number().optional(), weight_g: z.number().optional(), current_A: z.number().optional(), power_W: z.number().optional() }))
        .optional().describe('Elektronik (id aus search_parts kind=electronics) oder freie Nutzlast {name, weight_g}'),
      misc_pct: z.number().optional().describe('Kabel/Stecker/Schrauben als % des Teilegewichts, Standard 5'),
      misc_fixed_g: z.number().optional().describe('stattdessen fester Wert in g'),
      measured_weight_g: z.number().optional().describe('gewogenes Abfluggewicht: der Rest zu den bekannten Teilen wird eine eigene Zeile, das Abfluggewicht ist genau dieser Wert'),
      measured_groups: z.array(z.enum(Object.keys(MEAS))).optional().describe('was beim Wiegen dran war, Standard alles'),
    },
  }, a => { const r = simulateBuild(a); return r.errors ? { ...json(r), isError: true } : json(r); });

  const partInput = z.record(z.string(), z.union([z.number(), z.string(), z.boolean()]))
    .describe('Datenblattwerte. Pflicht: brand, model. Feldnamen wie bei get_part, z. B. Motor {"brand":"X","model":"Y","kv":900,"weight_g":120,"source":"https://…"}');
  server.registerTool('save_part', {
    title: 'Eigenes Teil speichern',
    description: `Legt ein Teil in der eigenen Bibliothek an oder ersetzt es (gleiche id). Ohne id wird sie aus Marke und Modell gebildet. Die Datei (${libFile}) lässt sich in der Web-App unter „Bibliothek importieren“ laden. Das Teil ist sofort in search_parts und simulate_build verfügbar.`,
    inputSchema: { kind, part: partInput },
  }, ({ kind: k, part }) => { const r = savePart(k, part); return r.error ? { ...json(r), isError: true } : json(r); });

  server.registerTool('delete_part', {
    title: 'Eigenes Teil löschen',
    description: 'Entfernt ein Teil aus der eigenen Bibliothek. Eingebaute Teile lassen sich nicht löschen.',
    inputSchema: { kind, id: z.string() },
  }, ({ kind: k, id }) => { const r = deletePart(k, id); return r.error ? { ...json(r), isError: true } : json(r); });

  server.registerTool('list_own_parts', {
    title: 'Eigene Bibliothek anzeigen',
    description: 'Alle eigenen Teile und der Pfad der Bibliotheksdatei.',
    inputSchema: {},
  }, () => json({ file: libFile, parts: readLib() }));

  return server;
}

export const runStdio = () => createServer().connect(new StdioServerTransport());
