import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toLink, fromLink } from '../js/config.js';

test('readable link: there and back', () => {
  const s = { g: ['6', 'flat', '1', 'standard'], env: ['500', '25', '1013'], misc: ['5', ''], meas: ['600', ['frame', 'escs,extras']],
    extras: [{ name: 'FC; receiver', qty: 1, weight_g: 12 }, { id: 'dji-o4-air-unit-pro', name: 'O4', qty: 1, weight_g: 32, current_A: null, power_W: 10.5 }, { name: 'LED', qty: 2, weight_g: 1, current_A: 0.2 }],
    parts: { frames: { id: undefined, edits: { weight_g: '500' } }, motors: { id: 'crazepony-dx2205-2300kv', edits: { kv: '2300', io_A: '1.4' } } } };
  const link = toLink(s);
  assert.match(link, /rotoren=6&/);
  assert.match(link, /motor=crazepony-dx2205-2300kv/);
  const r = fromLink(link);
  assert.deepEqual(r.g, s.g); assert.deepEqual(r.env, s.env); assert.deepEqual(r.meas, s.meas);
  assert.equal(r.parts.motors.edits.io_A, '1.4'); assert.equal(r.parts.frames.edits.weight_g, '500'); assert.equal(r.parts.frames.id, undefined);
  assert.equal(fromLink(toLink({ ...s, title: 'Hexa 600 & Co' })).title, 'Hexa 600 & Co');
  assert.ok(toLink({ ...s, title: 'X' }).startsWith('titel=X&'));
  assert.equal(r.extras[0].weight_g, 12); assert.equal(r.extras[0].name, 'FC; receiver');
  assert.equal(r.extras[1].power_W, 10.5); assert.equal(r.extras[1].current_A, undefined); assert.equal(r.extras[2].current_A, 0.2);
  // a database part reduced to its id (values come from the database on load) has no weight or current in the link
  const ref = fromLink(toLink({ ...s, extras: [{ id: 'dji-o4-air-unit-pro', name: 'O4', qty: 2 }] })).extras[0];
  assert.deepEqual(ref, { id: 'dji-o4-air-unit-pro', name: 'O4', qty: 2 });
});

test('old base64 link still loads', () => {
  const old = Buffer.from(JSON.stringify({ g: ['4'], env: [], parts: {} })).toString('base64');
  assert.deepEqual(fromLink(old).g, ['4']);
});

test('drone link: only the id and the changes, and back', async () => {
  const { droneLink, expandDroneLink } = await import('../js/config.js');
  const base = 'titel=X&rotoren=4&motor=m1&prop=p1&extra=1;;;gopro;GoPro&gewogen_g=440', defaults = { rotoren: '4', hoehe: '500' };
  assert.equal(droneLink(base, base, 'x', defaults), 'drohne=x');
  const changed = 'titel=X&rotoren=4&motor=m2&prop=p1&hoehe=900&gewogen_g=440';
  const short = droneLink(changed, base, 'x', defaults);
  assert.equal(short, 'drohne=x&motor=m2&hoehe=900&extra=');
  const back = new URLSearchParams(expandDroneLink(short, base));
  assert.equal(back.get('motor'), 'm2'); assert.equal(back.get('hoehe'), '900'); assert.equal(back.has('extra'), false); assert.equal(back.get('prop'), 'p1');
});
