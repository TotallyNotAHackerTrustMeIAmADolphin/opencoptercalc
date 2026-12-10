import test from 'node:test';
import assert from 'node:assert';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../mcp/server.mjs';

const [ct, st] = InMemoryTransport.createLinkedPair();
await createServer().connect(st);
const client = new Client({ name: 'test', version: '0' });
await client.connect(ct);
const call = async (name, args) => { const r = await client.callTool({ name, arguments: args }); return { ...r, data: JSON.parse(r.content[0].text) }; };

test('MCP: Tools vorhanden', async () => {
  const { tools } = await client.listTools();
  assert.deepStrictEqual(tools.map(t => t.name).sort(), ['delete_part', 'get_part', 'list_own_parts', 'save_part', 'search_parts', 'simulate_build']);
});

test('MCP: search_parts mit Filter', async () => {
  const { data } = await call('search_parts', { kind: 'motors', query: 'mn2212', min: { kv: 900 } });
  assert.ok(data.total >= 1 && data.parts.every(p => p.kv >= 900 && /2212/.test(p.name)));
});

test('MCP: simulate_build F450 wie im Konfigurator', async () => {
  const { data, isError } = await call('simulate_build', {
    frame: { id: 'dji-f450' }, motor: { id: 't-motor-mn2212-v2-0-920kv' }, prop: { id: 'apc-10x4.5mr' },
    battery: { id: 'cnhl-g-plus-4000mah-14-8v-4s-70c-lipo-battery-with-xt90-plug' }, esc: { overrides: { contCurrent_A: 30, weight_g: 25, ri_ohm: 0.008 } },
  });
  assert.ok(!isError, JSON.stringify(data));
  assert.ok(Math.abs(data.weight.reduce((s, i) => s + i.total_g, 0) - data.auw_g) < 1, 'Gewichtsposten summieren sich zum Abfluggewicht');
  assert.ok(data.summary.flight_hover_min > 10 && data.summary.thrust_to_weight > 2, JSON.stringify(data.summary));
});

test('MCP: unbekannte id gibt Fehler', async () => {
  const r = await call('simulate_build', { motor: { id: 'gibts-nicht' } });
  assert.ok(r.isError && /unbekannte id/.test(r.data.errors[0]));
});

test('MCP: Koax-Hexa prüft den Propabstand je Arm, nicht je Motor', async () => {
  const a = { rotors: 12, frame: { overrides: { wheelbase_mm: 3700, weight_g: 50000 } }, motor: { id: 'hobbywing-h15md-45kv' }, prop: { id: 'hobbywing-msc-64x23' }, battery: { id: 'herewin-18s-30000mah-25c-lihv', overrides: { cells_p: 4, capacity_mAh: 120000, weight_g: 40800 } }, esc: { id: 'hobbywing-h15md-24s-esc' } };
  const touch = async coax => (await call('simulate_build', { ...a, coax })).data.warnings.some(w => w.text.startsWith('Props berühren'));
  assert.equal(await touch(true), false); // 6 arms: 1850 mm spacing > 1626 mm prop
  assert.equal(await touch(false), true); // 12 arms: 958 mm spacing
});

test('MCP: gewogenes Gewicht, Akku über Wh/kg und App-Link', async () => {
  const r = (await call('simulate_build', { title: 'Test', rotors: 12, coax: true, measured_weight_g: 300000, extras: [{ name: 'Nutzlast', weight_g: 200000 }],
    frame: { overrides: { wheelbase_mm: 3700 } }, motor: { id: 'hobbywing-h15md-45kv' }, prop: { id: 'hobbywing-msc-64x23' }, esc: { id: 'hobbywing-h15md-18s-esc' },
    battery: { overrides: { cells_s: 18, capacity_mAh: 200000, wh_per_kg: 400 } } })).data;
  assert.equal(r.auw_g, 300000);
  assert.ok(Math.abs(r.battery.energy_density_Wh_kg - 400) < 1, r.battery.energy_density_Wh_kg);
  const q = new URLSearchParams(r.app_link.split('#')[1]);
  assert.equal(q.get('gewogen_g'), '300000');
  assert.equal(q.get('anordnung'), 'coax');
  assert.equal(q.get('motor'), 'hobbywing-h15md-45kv');
  assert.ok(q.get('akku.weight_g') && !q.has('akku.wh_per_kg'));
});

test.after(() => client.close());
