import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import en from '../locales/en.js';

const others = Object.fromEntries(await Promise.all(readdirSync(new URL('../locales/', import.meta.url)).filter(f => f !== 'en.js')
  .map(async f => [f.replace('.js', ''), (await import(`../locales/${f}`)).default])));
const placeholders = m => [...new Set((typeof m === 'object' ? Object.values(m).join(' ') : m).match(/\{\w+\}/g) || [])].sort();

test('every locale has a registry entry and exactly the English keys', async () => {
  const { LOCALES } = await import('../js/i18n.js');
  assert.deepEqual(Object.keys(LOCALES).sort(), ['en', ...Object.keys(others)].sort());
  for (const [code, cat] of Object.entries(others)) {
    assert.deepEqual(Object.keys(en).filter(k => !(k in cat)), [], `${code}: missing keys`);
    assert.deepEqual(Object.keys(cat).filter(k => !(k in en)), [], `${code}: keys not in en`);
  }
});

test('placeholders and plural forms match between locales', () => {
  for (const [code, cat] of Object.entries(others)) for (const [k, m] of Object.entries(en)) {
    assert.deepEqual(placeholders(cat[k]), placeholders(m), `${code} ${k}`);
    assert.equal(typeof cat[k], typeof m, `${code} ${k}: plural form`);
  }
});

test('no unknown or unused keys in the sources', () => {
  const src = ['index.html', ...['app', 'config', 'help', 'model-notes', 'i18n'].map(f => `js/${f}.js`), 'mcp/server.mjs']
    .map(f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
  const used = new Set([...src.matchAll(/\bt\('([\w.]+\w)'(?! \+)/g), ...src.matchAll(/data-i18n(?:-\w+)?="([\w.]+)"/g)].map(m => m[1]));
  for (const k of used) assert.ok(k in en, `unknown key ${k}`);
  // keys built at run time: t('kind.' + k), t('help.' + key), …
  const dynamic = /^(help|kind|group|limit|need|warn\.cellRating|math|custom|res|det|part|lib\.field|saved|chart)\./;
  for (const k of Object.keys(en)) assert.ok(used.has(k) || dynamic.test(k) || src.includes(`'${k}'`), `unused key ${k}`);
});

test('German mode: interpolation, plurals, fallback and number format', async () => {
  globalThis.localStorage = { getItem: () => 'de' };
  const { t, lang, locale } = await import('../js/i18n.js?de');
  assert.equal(lang, 'de'); assert.equal(locale, 'de-DE');
  assert.equal(t('res.takeoffWeight'), 'Abfluggewicht');
  assert.equal(t('warn.motorCurrent', { a: '155,9', max: 130 }), 'Motorstrom bei Vollgas 155,9 A > Motor-Maximum 130 A.');
  assert.equal(t('warn.estimated', { list: [t('need.escRi'), t('need.batteryRi')].join(', ') }), 'Geschätzt, weil nicht eingetragen: Regler-Widerstand, Akku Ri.');
  assert.equal(t('item.perUnit', { count: 1 }), '1 Motor je Einheit');
  assert.equal(t('item.perUnit', { count: 4 }), '4 Motoren je Einheit');
  assert.equal(t('lib.drones', { count: 7 }), 'Fertige Drohnen (7)');
  assert.equal(t('warn.propsTouch', { d: 1 }), 'Props berühren sich: Ø 1 mm > Motorabstand {arm} mm.'); // a missing param stays visible
  assert.equal(t('no.such.key'), 'no.such.key');
  assert.equal((1234.5).toLocaleString(locale), '1.234,5');
});

test('English is the default without a saved choice (Node, MCP server)', async () => {
  delete globalThis.localStorage;
  const { t, lang } = await import('../js/i18n.js?node');
  assert.equal(lang, 'en');
  assert.equal(t('warn.motorCurrent', { a: 155.9, max: 130 }), 'Motor current at full throttle 155.9 A > motor maximum 130 A.');
  assert.equal(t('item.perUnit', { count: 2 }), '2 motors per unit');
});
