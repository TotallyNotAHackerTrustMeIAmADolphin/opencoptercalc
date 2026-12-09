import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weightItems } from '../js/config.js';

const v = { rotors: 6, frame: { weight_g: 400 }, motor: { weight_g: 30 }, prop: { weight_g: 10 }, esc: { weight_g: 15 }, batt: { weight_g: 420 } };
const sum = items => items.reduce((s, i) => s + i.total, 0);

test('gewogenes Gewicht ersetzt die angehakten Gruppen', () => {
  // weighed frame + electronics + cables, motors/props/battery from parts
  const it = weightItems(v, { miscPct: 5, measured: { g: 600, incl: ['frame', 'escs', 'extras', 'misc'] } });
  assert.equal(sum(it), 600 + 6 * 30 + 6 * 10 + 420);
  // everything weighed: AUW equals the scale
  assert.equal(sum(weightItems(v, { measured: { g: 1500, incl: ['frame', 'escs', 'extras', 'misc', 'motors', 'props', 'battery'] } })), 1500);
  // missing frame weight is no warning when the frame was weighed
  assert.ok(!weightItems({ ...v, frame: {} }, { measured: { g: 500, incl: ['frame'] } }).some(i => i.missing));
  // weighed groups keep their part weights; the rest of the scale reading is one item
  const all = weightItems(v, { measured: { g: 2900, incl: ['frame', 'escs', 'extras', 'misc', 'motors', 'props', 'battery'] } });
  assert.equal(all.find(i => i.group === 'motors').total, 180);
  assert.equal(all.find(i => i.group === 'measured').total, 2900 - (400 + 180 + 60 + 90 + 420));
  assert.ok(!all.some(i => i.group === 'misc'));
});
