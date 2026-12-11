import { t, has } from './i18n.js';

// Hover help texts (title attributes) from the catalogs: inputs under help.field.<element id or data-f>
// (kind-specific 'kind.field' first), results under help.<label key>.
export const resultHelp = key => has('help.' + key) ? t('help.' + key) : '';

// Sets title on every input label that has none yet.
export function applyFieldHelp(root = document) {
  const help = k => has('help.field.' + k) ? t('help.field.' + k) : '';
  for (const lab of root.querySelectorAll('label')) {
    const el = lab.querySelector('[data-f], [id]');
    if (!el || lab.title) continue;
    const kind = lab.closest('[data-kind]')?.dataset.kind, f = el.dataset.f;
    const text = f ? help(`${kind}.${f}`) || help(f) : help(el.id);
    if (text) lab.title = text;
  }
}
