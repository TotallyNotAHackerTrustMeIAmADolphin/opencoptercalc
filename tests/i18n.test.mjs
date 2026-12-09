import test from 'node:test';
import assert from 'node:assert/strict';

test('English mode translates fixed and number-bearing texts, keeps whitespace and unknown text', async () => {
  globalThis.localStorage = { getItem: () => 'en' };
  const { tr, lang } = await import('../js/i18n.js');
  assert.equal(lang, 'en');
  assert.equal(tr('  Abfluggewicht\n'), '  Takeoff weight\n');
  assert.equal(tr('⛔ Motorstrom bei Vollgas 155.9 A > Motor-Maximum 130 A.'), '⛔ Motor current at full throttle 155.9 A > motor maximum 130 A.');
  assert.equal(tr('ℹ️ Geschätzt, weil nicht eingetragen: Regler-Widerstand, Akku Ri.'), 'ℹ️ Estimated because not entered: ESC resistance, battery Ri.');
  assert.equal(tr('Rahmen: 1,234 g'), 'Frame: 1,234 g');
  assert.equal(tr('Motoren (242)'), 'Motors (242)');
  assert.equal(tr('T-Motor G40x13.1'), 'T-Motor G40x13.1');
});
