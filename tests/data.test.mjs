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
    assert.ok(Array.isArray(parts) && parts.length, 'muss eine nicht-leere Liste sein');
    for (const p of parts) {
      const at = `${kind}/${p.id}`;
      assert.match(p.id || '', /^[a-z0-9][a-z0-9._-]*$/, `${at}: id nur a-z 0-9 . _ -`);
      assert.ok(!ids.has(p.id), `${at}: doppelte id`); ids.add(p.id);
      assert.ok(p.brand && p.model, `${at}: brand und model fehlen`);
      assert.match(p.source || '', /^https?:\/\//, `${at}: source-URL fehlt`);
      for (const k of req) assert.ok(typeof p[k] === 'number' && (p[k] > 0 || (k === 'weight_g' && p.integrated === true && p[k] === 0)), `${at}: ${k} fehlt oder ≤ 0`); // integrated: weight sits in the power system's motor entry
      for (const [k, v] of Object.entries(p)) if (/_(g|mAh|mm|in|A|V|W|ohm)$|^kv$/.test(k)) assert.ok(typeof v === 'number' && v >= 0, `${at}: ${k} muss Zahl sein`);
      if (kind === 'batteries') { // capacity_mAh is the whole pack, so cells_p is not multiplied in
        const whkg = p.cells_s * 3.7 * p.capacity_mAh / p.weight_g;
        assert.ok(whkg > 60 && whkg < (p.chemistry === 'Li-Ion' ? 380 : 260), `${at}: ${whkg.toFixed(0)} Wh/kg unplausibel`);
      }
    }
  });
}

test('props with a measured fit reproduce their source static Ct/Cp', async () => {
  const { propCoefficients } = await import('../js/physics.js');
  const props = JSON.parse(readFileSync(new URL("../data/props.json", import.meta.url), "utf8"));
  // UIUC apcsf_10x4.7_static_kt0835: mean of the 4 highest-rpm rows
  const p = props.find(x => x.id === 'apc-10x4.7sf');
  const s = propCoefficients({ diameter: 10, pitch: 4.7, blades: 2, pConst: p.pConst, tConst: p.tConst }).stat;
  assert.ok(Math.abs(s.ct - 0.1281) < 0.001 && Math.abs(s.cp - 0.0522) < 0.001, JSON.stringify(s));
  for (const x of props.filter(x => x.pConst != null)) assert.ok(/^https:\/\//.test(x.fitSource), x.id);
});
