// Key-based messages: t('res.takeoffWeight'), t('warn.motorCurrent', { a: 155.9, max: 130 }).
// One catalog per language in locales/<code>.js; English is the source and the fallback for missing keys.
// Static HTML carries data-i18n (text), data-i18n-html (markup), data-i18n-title and data-i18n-placeholder; applyI18n() fills them.
// Switching the language reloads the page (the configuration lives in the URL hash).
import en from '../locales/en.js';

// Every available language: code → name in that language. Add a catalog in locales/ and a line here.
export const LOCALES = { en: 'English', de: 'Deutsch' };
// Intl locale per language (number and date format).
const INTL = { en: 'en-US', de: 'de-DE' };

const LS_LANG = 'occ.lang';
const store = typeof localStorage !== 'undefined' ? localStorage : null;
// Saved choice → first browser language we have → English. Node (tests, MCP server) gets English: Node 21+ has a navigator with the OS locale, so check for a document.
function detect() {
  const saved = store?.getItem(LS_LANG);
  if (saved && LOCALES[saved]) return saved;
  if (typeof document !== 'undefined') for (const l of globalThis.navigator?.languages || []) { const c = l.toLowerCase().split('-')[0]; if (LOCALES[c]) return c; }
  return 'en';
}
export const lang = detect();
export const locale = INTL[lang] || lang;
const catalog = lang === 'en' ? en : (await import(`../locales/${lang}.js`)).default;

const reported = new Set();
// Message for key, placeholders {name} filled from params; an object message { one, other, … } is picked by params.count.
export function t(key, params = {}) {
  let m = catalog[key];
  if (m == null) {
    m = en[key];
    if (!reported.has(key)) { reported.add(key); console.warn(m == null ? `i18n: unknown key ${key}` : `i18n: ${lang} lacks ${key}`); }
    if (m == null) return key;
  }
  if (typeof m === 'object') m = m[new Intl.PluralRules(locale).select(params.count ?? 0)] ?? m.other;
  return m.replace(/\{(\w+)\}/g, (s, k) => (k in params ? String(params[k]) : s));
}
export const has = key => key in catalog || key in en;

// Fills every data-i18n* element below root.
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
}

// Translates the static page and adds the language picker to the header.
export function initI18n() {
  document.documentElement.lang = lang;
  applyI18n();
  const sel = Object.assign(document.createElement('select'), { className: 'lang', title: t('nav.language') });
  sel.setAttribute('aria-label', t('nav.language'));
  sel.innerHTML = Object.entries(LOCALES).map(([c, n]) => `<option value="${c}"${c === lang ? ' selected' : ''}>${n}</option>`).join('');
  sel.onchange = () => { store?.setItem(LS_LANG, sel.value); location.reload(); };
  document.querySelector('nav').append(sel);
}
