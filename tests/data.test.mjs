import test from 'node:test';
import assert from 'node:assert';
import { readFileSync, existsSync } from 'node:fs';

// Required numeric fields per part kind; everything else is optional.
const REQ = {
  motors: ['kv', 'weight_g'], props: ['diameter_in', 'pitch_in', 'blades'], batteries: ['cells_s', 'capacity_mAh', 'weight_g'],
  escs: ['contCurrent_A', 'weight_g'], frames: ['wheelbase_mm', 'weight_g'], electronics: ['weight_g'],
};
const ids = new Set();
for (const [kind, req] of Object.entries(REQ)) {
  const f = new URL(`../data/${kind}.json`, import.meta.url);
  if (!existsSync(f)) continue;
  test(`data/${kind}.json`, () => {
    const parts = JSON.parse(readFileSync(f, 'utf8'));
    assert.ok(Array.isArray(parts) && parts.length, 'must be a non-empty list');
    for (const p of parts) {
      const at = `${kind}/${p.id}`;
      assert.match(p.id || '', /^[a-z0-9][a-z0-9._-]*$/, `${at}: id only a-z 0-9 . _ -`);
      assert.ok(!ids.has(p.id), `${at}: duplicate id`); ids.add(p.id);
      assert.ok(p.brand && p.model, `${at}: brand and model missing`);
      assert.match(p.source || '', /^https?:\/\//, `${at}: source URL missing`);
      for (const k of req) assert.ok(typeof p[k] === 'number' && (p[k] > 0 || (k === 'weight_g' && p.integrated === true && p[k] === 0)), `${at}: ${k} missing or ≤ 0`); // integrated: weight sits in the power system's motor entry
      for (const [k, v] of Object.entries(p)) if (/_(g|mAh|mm|in|A|V|W|ohm)$|^kv$/.test(k)) assert.ok(typeof v === 'number' && v >= 0, `${at}: ${k} must be a number`);
      if (kind === 'batteries') { // capacity_mAh is the whole pack, so cells_p is not multiplied in
        const whkg = p.cells_s * 3.7 * p.capacity_mAh / p.weight_g;
        assert.ok(whkg > 60 && whkg < (p.chemistry === 'Li-Ion' ? 430 : 260), `${at}: ${whkg.toFixed(0)} Wh/kg implausible`); // 3.7 V basis: Amprius SA504 (390 Wh/kg at its nominal 3.4 V) = 420
      }
    }
  });
}

test('data/drones.json: every part of a ready-made drone exists', async () => {
  const { fromLink } = await import('../js/config.js');
  const has = kind => new Set(JSON.parse(readFileSync(new URL(`../data/${kind}.json`, import.meta.url), 'utf8')).map(p => p.id));
  const parts = Object.fromEntries(Object.keys(REQ).map(k => [k, has(k)]));
  for (const d of JSON.parse(readFileSync(new URL('../data/drones.json', import.meta.url), 'utf8'))) {
    assert.ok(d.id && d.brand && d.model && d.weight_g > 0 && /^https?:\/\//.test(d.source), `${d.id}: id, brand, model, weight_g, source`);
    for (const [kind, p] of Object.entries(fromLink(d.link).parts)) assert.ok(parts[kind].has(p.id), `${d.id}: ${kind} ${p.id} missing`);
    assert.strictEqual(Number(new URLSearchParams(d.link).get('gewogen_g')), d.weight_g, `${d.id}: link weight differs from weight_g`);
    for (const b of [...d.batteries, d.flightTimeBattery].filter(Boolean)) assert.ok(parts.batteries.has(b), `${d.id}: battery ${b} missing`);
  }
});

test('props with a measured fit reproduce their source static Ct/Cp', async () => {
  const { propCoefficients } = await import('../js/physics.js');
  const props = JSON.parse(readFileSync(new URL("../data/props.json", import.meta.url), "utf8"));
  // UIUC apcsf_10x4.7_static_kt0835: mean of the 4 highest-rpm rows
  const p = props.find(x => x.id === 'apc-10x4.7sf');
  const s = propCoefficients({ diameter: 10, pitch: 4.7, blades: 2, pConst: p.pConst, tConst: p.tConst }).stat;
  assert.ok(Math.abs(s.ct - 0.1281) < 0.001 && Math.abs(s.cp - 0.0522) < 0.001, JSON.stringify(s));
  for (const x of props.filter(x => x.pConst != null)) {
    assert.ok(/^https:\/\//.test(x.fitSource), x.id);
    const { fm } = propCoefficients({ diameter: x.diameter_in, pitch: x.pitch_in, blades: x.blades, pConst: x.pConst, tConst: x.tConst });
    assert.ok(fm < 0.85, `${x.id}: figure of merit ${fm.toFixed(2)} is not physical, check the fit`);
  }
});

import { sameSystem } from '../js/config.js';
test('H15 power systems: ESC fits both, props only their own, other parts have no system', () => {
  const get = (k, id) => JSON.parse(readFileSync(new URL(`../data/${k}.json`, import.meta.url), 'utf8')).find(p => p.id === id);
  const plus = get('motors', 'hobbywing-h15md-plus-31kv'), old = get('motors', 'hobbywing-h15md-45kv'), esc = get('escs', 'hobbywing-h15md-24s-esc');
  assert.ok(sameSystem(plus, esc) && sameSystem(old, esc));
  assert.ok(sameSystem(plus, get('props', 'hobbywing-msc-73x21')) && !sameSystem(plus, get('props', 'hobbywing-msc-64x23')));
  assert.ok(!sameSystem(plus, get('escs', 'hobbywing-h15md-18s-esc')));
  assert.ok(!sameSystem(plus, get('props', 'hqprop-8x5x2-light-grey-pc')));
});
