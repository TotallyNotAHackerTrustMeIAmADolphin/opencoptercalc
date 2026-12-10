import { simulate } from './physics.js';
import { DEFAULTS, aboutHtml } from './model-notes.js';
import { KINDS, fmt, partDefaults, evaluate, matchPart, toLink, fromLink, scalePack, partId, mergeLibrary, throttleLimit } from './config.js';
import { RESULT_HELP, applyFieldHelp } from './help.js';
import { tr, locale, initI18n } from './i18n.js';

const REPO = 'https://github.com/TotallyNotAHackerTrustMeIAmADolphin/opencoptercalc';
const LS_CUSTOM = 'occ.customParts', LS_SAVED = 'occ.savedConfigs', LS_OWN_ONLY = 'occ.ownLibraryOnly';

const db = {};
let drones = []; // ready-made drones: name + share link of their parts (data/drones.json)
const $ =(s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const num = v => (v === '' || v == null || Number.isNaN(+v)) ? null : +v;

// ---------- data ----------
async function loadDB() {
  await readLibFile();
  const custom = JSON.parse(localStorage.getItem(LS_CUSTOM) || '{}');
  await Promise.all([...Object.keys(KINDS).map(async k => {
    let list = []; // no-cache = revalidate: the parts data changes more often than the page
    if (localStorage.getItem(LS_OWN_ONLY) !== '1') try { list = await (await fetch(`data/${k}.json${new URL(import.meta.url).search}`, { cache: 'no-cache' })).json(); } catch (e) { console.warn('no data for', k, e); }
    db[k] = [...list, ...(custom[k] || []).map(p => ({ ...p, custom: true }))];
    db[k].sort((a, b) => KINDS[k].name(a).localeCompare(KINDS[k].name(b), 'de', { numeric: true }));
  }), (async () => { try { drones = await (await fetch(`data/drones.json${new URL(import.meta.url).search}`, { cache: 'no-cache' })).json(); } catch (e) { console.warn('no drones', e); } })()]);
}
const findPart = (kind, id) => db[kind]?.find(p => p.id === id);

// ---------- configurator state ----------
const state = { parts: {}, extras: [] };

// Own list instead of a native <select>: some browsers close the native popup right away, and this way search and list are one field.
// onPick(null) = "eigene Werte".
function makePicker(container, kind, onPick, customLabel = '✎ Eigene Werte (frei eingeben)') {
  const [rf, unit] = KINDS[kind].range || [];
  container.innerHTML = `<div class="combo"><input type="search" placeholder="suchen oder auswählen…${rf ? ` (Bereich z. B. ${{ kv: '1200-1600', diameter_in: '7-9', capacity_mAh: '4000-6000' }[rf]} ${unit}${kind === 'batteries' ? ', 4-6s' : ''})` : ''}" autocomplete="off"><div class="combo-list" hidden></div></div>`;
  const [inp, list] = [$('input', container), $('.combo-list', container)];
  let shown = '', hi = 0, items = [], fit = null, onlyFit = false;
  const label = p => KINDS[kind].name(p) + (p.custom ? ' (eigen)' : '');
  // "a-b" with a <= b filters the kind's range field (Kv, prop diameter, capacity); "8040-3" stays a text search.
  const test = (p, w) => {
    const m = rf && w.replace(/,/g, '.').match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);
    if (m && +m[1] <= +m[2]) return p[rf] >= +m[1] && p[rf] <= +m[2];
    const c = kind === 'batteries' && w.match(/^(\d+)(?:-(\d+))?s$/); // "6s" or "4-6s": cell count
    if (c) return p.cells_s >= +c[1] && p.cells_s <= +(c[2] ?? c[1]);
    return label(p).toLowerCase().includes(w) || String(p.stator || '').includes(w);
  };
  const render = () => {
    const q = inp.value === shown ? [] : inp.value.toLowerCase().split(/\s+/).filter(Boolean);
    let found = db[kind].filter(p => q.every(w => test(p, w)));
    if (fit && onlyFit) found = found.filter(p => fit.get(p)?.ok).sort((a, b) => fit.get(b).min - fit.get(a).min);
    items = [null, ...found];
    hi = Math.min(hi, items.length - 1);
    const tag = p => { const r = fit?.get(p); return r ? ` <span class="fit ${r.ok ? 'ok' : 'bad'}">${fmt(r.min, 0)} min · ${fmt(r.tw, 1)}:1</span>` : ''; };
    list.innerHTML = (fit ? `<div class="fit-toggle" data-t>${onlyFit ? '☑' : '☐'} nur passende zu den anderen Teilen, nach Flugzeit sortiert</div>` : '')
      + items.map((p, i) => `<div class="${i === hi ? 'hi' : ''}${p ? '' : ' custom'}" data-i="${i}">${p ? label(p) + tag(p) : customLabel}</div>`).join('')
      + (items.length === 1 ? '<div class="none">kein Treffer</div>' : '');
    list.hidden = false;
    list.children[hi]?.scrollIntoView({ block: 'nearest' });
  };
  const pick = i => { const p = items[i]; inp.value = shown = p ? label(p) : customLabel; list.hidden = true; inp.blur(); onPick(p ?? null); };
  inp.addEventListener('focus', () => { hi = 0; fit = matchAll(kind); render(); inp.select(); });
  inp.addEventListener('input', () => { hi = 0; render(); });
  inp.addEventListener('blur', () => { list.hidden = true; inp.value = shown; });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { hi = Math.max(0, Math.min(items.length - 1, hi + (e.key === 'ArrowDown' ? 1 : -1))); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { pick(hi); e.preventDefault(); }
    else if (e.key === 'Escape') inp.blur();
  });
  list.addEventListener('mousedown', e => {
    e.preventDefault();
    if (e.target.closest('[data-t]')) { onlyFit = !onlyFit; hi = 0; render(); return; }
    const d = e.target.closest('[data-i]'); if (d) pick(+d.dataset.i);
  });
  return { set: (id, custom) => { const p = findPart(kind, id); inp.value = shown = p ? label(p) : custom ? customLabel : ''; } };
}

// "eigener Wert…" for fixed dropdowns: a number field appears next to the select; selVal() returns that number.
function addCustomOption(sel, title) {
  sel.insertAdjacentHTML('beforeend', '<option value="custom">eigener Wert…</option>');
  const inp = Object.assign(document.createElement('input'), { type: 'number', step: 'any', className: 'custom-val', title, placeholder: title, hidden: true });
  sel.after(inp);
  sel.addEventListener('change', () => { inp.hidden = sel.value !== 'custom'; if (!inp.hidden) inp.focus(); });
  inp.addEventListener('input', () => sel.dispatchEvent(new Event('input', { bubbles: true })));
}
const selVal = sel => sel.value === 'custom' ? num(sel.nextElementSibling.value) : sel.value;
function setSel(sel, v) {
  if (v == null) return;
  const box = sel.nextElementSibling?.classList.contains('custom-val') ? sel.nextElementSibling : null;
  if (v !== 'custom' && [...sel.options].some(o => o.value === String(v))) { sel.value = v; if (box) box.hidden = true; return; }
  if (box) { sel.value = 'custom'; box.value = v; box.hidden = false; }
}

function initPartCards() {
  for (const card of $$('.card.part')) {
    const kind = card.dataset.kind;
    const src = document.createElement('div'); src.className = 'src';
    $('.fields', card).before(src);
    const apply = (p, keepEdits) => {
      const base = p ? partDefaults(kind, p) : {};
      state.parts[kind] = { id: p?.id || null, base };
      for (const inp of $$('[data-f]', card)) {
        const f = inp.dataset.f;
        if (!keepEdits) inp.value = base[f] ?? pageDefault(inp);
        inp.classList.remove('edited'); inp._own = false;
      }
      src.innerHTML = !p ? (keepEdits ? 'eigene Werte, ohne Herstellerquelle' : '') : `Quelle: ${p.source ? `<a href="${p.source}" target="_blank" rel="noopener">Herstellerangabe</a>` : 'keine'}${p.custom ? ' · eigenes Teil' : ''}${kind === 'motors' && (p.io_A == null || p.rm_ohm == null) ? ' · <span class="tag est">Io/Rm geschätzt</span> aus Kv und Gewicht' : ''}`;
      recompute();
    };
    const picker = makePicker($('.picker', card), kind, p => apply(p, !p));
    card._set = (id, values) => {
      const p = findPart(kind, id); picker.set(id || '', !p && values); apply(p);
      if (values) for (const inp of $$('[data-f]', card)) if (values[inp.dataset.f] != null) { if (inp.tagName === 'SELECT') setSel(inp, values[inp.dataset.f]); else inp.value = values[inp.dataset.f]; markEdited(card, inp); }
      recompute();
    };
    for (const inp of $$('[data-f]', card)) inp.addEventListener('input', () => {
      if (kind === 'batteries') { if (/^cells_[sp]$/.test(inp.dataset.f)) rescalePack(card); else inp._own = true; }
      markEdited(card, inp); recompute();
    });
  }
  // Wh/kg is not stored: it shows capacity × voltage / weight, and typing one sets the pack weight from it.
  $('#batt-whkg').addEventListener('input', e => {
    const b = last?.v.batt, d = num(e.target.value), w = $('.card.part[data-kind="batteries"] [data-f="weight_g"]');
    if (!d || !packWh(b)) return;
    w.value = Math.round(packWh(b) / d * 1000); w._own = true; markEdited(w.closest('.card'), w); recompute();
  });
}
const packWh = b => b?.cells_s && b.capacity_mAh ? b.capacity_mAh / 1000 * (b.cellVoltage_nom || 3.7) * b.cells_s : 0;
// S or P changed: pack capacity and weight follow, unless the user typed their own values there.
function rescalePack(card) {
  const base = state.parts.batteries?.base, f = n => $(`[data-f="${n}"]`, card);
  const S = num(f('cells_s').value), P = num(f('cells_p').value) || 1;
  if (!base || !S) return;
  const out = scalePack(base, S, P);
  for (const n of ['capacity_mAh', 'weight_g']) if (base[n] && !f(n)._own) { f(n).value = out[n]; markEdited(card, f(n)); }
}
function markEdited(card, inp) {
  const base = state.parts[card.dataset.kind]?.base || {};
  inp.classList.toggle('edited', base[inp.dataset.f] != null && String(base[inp.dataset.f]) !== inp.value);
}
// Form fields win; database values without a field (e.g. the cell rating "5-6S") come along for the checks.
function readCard(kind) {
  const card = $(`.card.part[data-kind="${kind}"]`), v = { ...state.parts[kind]?.base };
  for (const inp of $$('[data-f]', card)) v[inp.dataset.f] = inp.tagName === 'SELECT' ? selVal(inp) : num(inp.value);
  return v;
}

// ---------- extras (electronics, payload) ----------
const dbExtra = p => ({ id: p.id, name: KINDS.electronics.name(p), qty: 1, weight_g: p.weight_g ?? 0,
  current_A: p.current_A ?? (p.power_W ? null : 0), power_W: p.power_W ?? null, source: p.source });
// Links and saved configs keep only what differs from the database part; the rest is taken from the database on load.
function extrasForSave() {
  return state.extras.map(e => {
    const p = e.id && findPart('electronics', e.id); if (!p || p.custom) return e; // own parts live only in this browser: keep all values
    const d = dbExtra(p), x = { id: e.id, name: e.name, qty: e.qty };
    if (e.weight_g !== d.weight_g) x.weight_g = e.weight_g;
    if (e.current_A !== d.current_A || e.power_W !== d.power_W) Object.assign(x, { current_A: e.current_A, power_W: e.power_W });
    return x;
  });
}
function extrasFromSave(list) {
  return (list || []).map(e => {
    const p = e.id && findPart('electronics', e.id); if (!p || p.custom) return { ...e, weight_g: e.weight_g ?? 0 };
    const own = e.current_A != null || e.power_W != null;
    return { ...dbExtra(p), qty: e.qty ?? 1, ...(e.weight_g != null ? { weight_g: e.weight_g } : {}), ...(own ? { current_A: e.current_A ?? null, power_W: e.power_W ?? null } : {}) };
  });
}
function initExtras() {
  makePicker($('#extras-picker'), 'electronics', p => {
    if (!p) { $('#extras-add-custom').click(); return; }
    state.extras.push(dbExtra(p));
    renderExtras(); recompute();
  });
  $('#extras-add-custom').onclick = () => { state.extras.push({ name: tr('Nutzlast'), qty: 1, weight_g: 100, current_A: 0 }); renderExtras(); recompute(); };
}
function renderExtras() {
  $('#extras-table tbody').innerHTML = state.extras.map((e, i) => `<tr>
    <td>${e.id ? e.name + (e.source ? ` <a href="${e.source}" target="_blank" rel="noopener">↗</a>` : '') : `<input data-i="${i}" data-k="name" value="${e.name}">`}</td>
    <td><span class="ml">Anz.</span><input type="number" min="0" data-i="${i}" data-k="qty" value="${e.qty}"></td>
    <td><span class="ml">g/Stück</span><input type="number" step="0.1" data-i="${i}" data-k="weight_g" value="${e.weight_g}"></td>
    <td><span class="ml">Strom [A]</span><input type="number" step="0.01" data-i="${i}" data-k="current_A" value="${e.current_A ?? ''}"></td>
    <td><span class="ml">Leistung [W]</span><input type="number" step="0.1" data-i="${i}" data-k="power_W" value="${e.power_W ?? ''}"></td>
    <td><button class="small" data-del="${i}">✕</button></td></tr>`).join('');
  for (const inp of $$('#extras-table input')) inp.oninput = () => {
    const e = state.extras[inp.dataset.i], k = inp.dataset.k; e[k] = k === 'name' ? inp.value : num(inp.value);
    const other = { power_W: 'current_A', current_A: 'power_W' }[k]; // enter one of A / W, the other follows from the pack voltage
    if (other && e[k] != null) { e[other] = null; $(`#extras-table [data-i="${inp.dataset.i}"][data-k="${other}"]`).value = ''; }
    recompute();
  };
  for (const b of $$('#extras-table [data-del]')) b.onclick = () => { state.extras.splice(+b.dataset.del, 1); renderExtras(); recompute(); };
}

// ---------- weight ----------
const COLORS = { frame: '#5c6bc0', motors: '#c62828', props: '#ef6c00', escs: '#8e24aa', battery: '#2e7d32', extras: '#00838f', misc: '#9e9e9e', measured: '#455a64' };
const partName = kind => { const p = state.parts[kind]; return p?.id ? KINDS[kind].name(findPart(kind, p.id) || {}) : null; };

function renderWeight(items, auw, sim) {
  const groups = {};
  for (const i of items) groups[i.group] = (groups[i.group] || 0) + i.total;
  const names = { frame: 'Rahmen', motors: 'Motoren', props: 'Propeller', escs: 'Regler', battery: 'Akku', extras: 'Elektronik & Nutzlast', misc: 'Kleinteile', measured: 'Rest der Messung' };
  const bar = Object.entries(groups).filter(([, g]) => g > 0).map(([k, g]) =>
    `<div style="width:${g / auw * 100}%;background:${COLORS[k]}" title="${names[k]}: ${fmt(g, 0)} g"></div>`).join('');
  const rows = items.map(i => `<tr><td><span class="swatch" style="background:${COLORS[i.group]}"></span>${i.label}
      ${i.missing ? '<span class="tag est">Gewicht fehlt</span>' : ''}${i.estimate ? '<span class="tag est">geschätzt</span>' : ''}
      ${i.note ? `<div class="src">${i.note}</div>` : ''}</td>
    <td class="num">${i.qty}</td><td class="num">${fmt(i.unit, 1)}</td><td class="num"><b${i.negative ? ' class="neg"' : ''}>${fmt(i.total, 0)}</b></td><td class="num">${fmt(i.total / auw * 100, 1)} %</td></tr>`).join('');
  const drive = (groups.motors || 0) + (groups.props || 0) + (groups.escs || 0);
  $('#weight').innerHTML = `<div class="wbar">${bar}</div>
    <table><thead><tr><th>Posten</th><th class="num">Anz.</th><th class="num">g/Stück</th><th class="num">Summe [g]</th><th class="num">Anteil</th></tr></thead>
    <tbody>${rows}</tbody><tfoot><tr><th>Abfluggewicht</th><th></th><th></th><th class="num">${fmt(auw, 0)}</th><th class="num">100 %</th></tr></tfoot></table>
    <p class="src">Antrieb (Motoren + Props + Regler): ${fmt(drive, 0)} g · Akku: ${fmt(groups.battery || 0, 0)} g (${fmt((groups.battery || 0) / auw * 100, 0)} %) ·
    Jedes Gramm mehr kostet im Schwebeflug ca. ${sim ? fmt(sim.hover.pin * sim.input.rotors / auw * 1.5, 2) : '–'} W.</p>`;
}

// ---------- compute ----------
const measured = () => { const g = num($('#meas-g').value); return g == null ? null : { g, incl: $$('#meas-incl input:checked').flatMap(c => c.value.split(',')) }; };
let last = null;
function collect() {
  return {
    rotors: Math.max(1, Math.round(selVal($('#g-rotors')) || 4)), design: selVal($('#g-design')) ?? 'standard', coax: $('#g-coax').value === 'coax', gear: num($('#g-gear').value) || 1,
    env: { elevation: num($('#env-elev').value) ?? 0, tempC: num($('#env-temp').value) ?? 15, qnh: num($('#env-qnh').value) ?? 1013.25 },
    frame: readCard('frames'), motor: readCard('motors'), prop: readCard('props'), batt: readCard('batteries'), esc: readCard('escs'),
  };
}

const evalOpts = () => ({ names: Object.fromEntries(Object.keys(KINDS).map(k => [k, partName(k)])), extras: state.extras,
  miscPct: num($('#misc-pct').value) || 0, miscFixed: num($('#misc-fixed').value), measured: measured() });
// Matcher for prop, motor and battery lists: each candidate simulated with the other parts as currently chosen.
function matchAll(kind) {
  if (!['motors', 'props', 'batteries'].includes(kind) || !last?.sim) return null;
  const v = collect(), opt = evalOpts();
  return new Map(db[kind].map(p => { try { return [p, matchPart(v, opt, kind, p)]; } catch { return [p, null]; } }));
}

function recompute() {
  if (!db.motors) return;
  const v = collect();
  const { items, auw, warn, sim, fields } = evaluate(v, evalOpts());
  last = { v, items, auw, sim };
  // red = needed but empty, dashed = left empty and estimated (value shown as placeholder)
  const vKey = { frames: 'frame', motors: 'motor', props: 'prop', batteries: 'batt', escs: 'esc' };
  for (const card of $$('.card.part')) for (const inp of $$('input[data-f]', card)) {
    const key = `${card.dataset.kind}.${inp.dataset.f}`, est = fields.estimated.includes(key);
    inp.classList.toggle('missing', fields.missing.includes(key));
    inp.classList.toggle('estimated', est);
    inp.placeholder = est ? `≈ ${v[vKey[card.dataset.kind]][inp.dataset.f]} (geschätzt)` : '';
  }
  const packV = v.batt?.cells_s ? (v.batt.cellVoltage_nom || 3.7) * v.batt.cells_s : null; // amps from watts, as config.js does
  for (const inp of $$('#extras-table [data-k="current_A"], #extras-table [data-k="power_W"]')) {
    const e = state.extras[inp.dataset.i], w = inp.dataset.k === 'power_W';
    inp.placeholder = !packV || e[inp.dataset.k] != null ? '' : w ? (e.current_A ? `≈ ${fmt(e.current_A * packV, 1)}` : '') : (e.power_W ? `≈ ${fmt(e.power_W / packV, 2)}` : '');
  }
  const wk = $('#batt-whkg');
  if (document.activeElement !== wk) wk.value = packWh(v.batt) && v.batt.weight_g ? Math.round(packWh(v.batt) / v.batt.weight_g * 1000) : '';
  renderWeight(items, auw, sim);
  renderKpis(sim, auw);
  renderDetails(sim);
  drawCharts(sim);
  $('#warnings').innerHTML = warn.map(([c, t]) => `<div class="${c}">${c === 'bad' ? '⛔' : c === 'warn' ? '⚠️' : 'ℹ️'} ${t}</div>`).join('');
  const title = $('#g-title').value.trim();
  document.title = (title ? title + ' – ' : '') + tr('OpenCopterCalc – Multikopter-Konfigurator & Simulator');
  saveHash();
}

const tip = l => { const t = RESULT_HELP[l.split(' · ')[0]]; return t ? ` title="${esc(t)}"` : ''; };
function kpi(l, v, cls = '') { return `<div class="kpi ${cls}"${tip(l)}><div class="v">${v}</div><div class="l">${l}</div></div>`; }
// Full-throttle current against the weakest of motor, ESC and battery limits (same checks as the ⛔ warnings).
function maxCurrentKpi(s) {
  const { motor, esc, batt } = last.v, rot = s.input.rotors;
  const limits = [[motor.maxCurrent_A * rot, 'Motoren'], [esc.contCurrent_A * rot, 'Regler'], [batt.c_cont * batt.capacity_mAh / 1000, 'Akku']]
    .filter(([a]) => a > 0).sort((a, b) => a[0] - b[0]);
  const [lim, who] = limits[0] || [];
  const cls = !lim ? '' : s.total.maxI > lim ? 'bad' : s.total.maxI > 0.9 * lim ? 'warn' : 'ok';
  return kpi(`Strom Vollgas (gesamt)${lim ? ` · max. ${fmt(lim, 0)} A (${who})` : ''}`, fmt(s.total.maxI) + ' A', cls);
}
function renderKpis(s, auw) {
  if (!s) { $('#kpis').innerHTML = kpi('Abfluggewicht', fmt(auw, 0) + ' g'); return; }
  const h = s.hover;
  $('#kpis').innerHTML = [
    kpi('Abfluggewicht', fmt(auw, 0) + ' g'),
    kpi('Flugzeit Schweben', fmt(s.battery.flightHoverMin) + ' min', s.battery.flightHoverMin > 8 ? 'ok' : 'warn'),
    kpi('Flugzeit gemischt', fmt(s.battery.flightMixedMin) + ' min'),
    kpi('Flugzeit Vollgas', fmt(s.battery.flightMaxMin) + ' min'),
    kpi('Schub/Gewicht', fmt(s.total.thrustWeight, 2) + ' : 1', s.total.thrustWeight >= 2 ? 'ok' : s.total.thrustWeight >= 1.5 ? 'warn' : 'bad'),
    kpi('Schwebegas', fmt(h.throttle * 100, 0) + ' %', h.throttle < 0.65 ? 'ok' : h.throttle < 0.8 ? 'warn' : 'bad'),
    kpi('Strom Schweben (gesamt)', fmt(s.total.hoverI) + ' A'),
    maxCurrentKpi(s),
    kpi('Effizienz Schweben', fmt(s.total.gPerW, 2) + ' g/W'),
    kpi('Motortemp. Vollgas', fmt(s.max.temp, 0) + ' °C', s.max.temp < 80 ? 'ok' : 'warn'),
    kpi('max. Geschwindigkeit', fmt(s.flight.vmaxKmh, 0) + ' km/h'),
    kpi('Steigrate', fmt(s.flight.roc, 1) + ' m/s'),
  ].join('');
}

function renderDetails(s) {
  if (!s) { $('#details').innerHTML = ''; return; }
  const t = (title, rows) => `<div><h3>${title}</h3><table>${rows.map(([l, v, u]) => `<tr${tip(l)}><td>${l}</td><td class="num">${v}</td><td>${u}</td></tr>`).join('')}</table></div>`;
  const mot = (p, extra = []) => [['Strom', fmt(p.I, 2), 'A'], ['Spannung', fmt(p.v, 2), 'V'], ['Drehzahl', fmt(p.rpm, 0), 'U/min'],
    ['el. Leistung', fmt(p.pin, 1), 'W'], ['mech. Leistung', fmt(p.pout, 1), 'W'], ['Wirkungsgrad', fmt(p.eff * 100, 1), '%'], ...extra];
  const b = s.battery;
  $('#details').innerHTML = `<div class="details">
    ${t('Akku', [['Last', fmt(b.loadC, 2), 'C'], ['Spannung unter Last', fmt(b.vLoad, 2), 'V'], ['Nennspannung', fmt(b.vNom, 2), 'V'], ['Energie', fmt(b.energyWh, 1), 'Wh'],
      ['nutzbare Kapazität', fmt(b.usable_mAh, 0), 'mAh'], ['Ri Pack', fmt(b.riPack * 1000, 1), 'mΩ'],
      ['Schweben, Entladesimulation', fmt(b.hoverDischarge.min), 'min'], ['Zellspannung am Ende (Schweben)', fmt(b.hoverDischarge.endCellV, 2), 'V']])}
    ${t('Motor @ Schweben', mot(s.hover, [['Gas (linear)', fmt(s.hover.throttle * 100, 0), '%'], ['Schub/Motor', fmt(s.hover.thrust_g, 0), 'g'], ['Temperatur', fmt(s.hover.temp, 0), '°C'], ['spez. Schub', fmt(s.hover.thrust_g / s.hover.pin, 2), 'g/W']]))}
    ${t('Motor @ Vollgas', mot(s.max, [['Schub/Motor (statisch)', fmt(s.max.thrust_g, 0), 'g'], ['Temperatur', fmt(s.max.temp, 0), '°C']]))}
    ${t('Motor @ bester Wirkungsgrad', mot(s.opt))}
    ${t('Gesamt', [['Schwebe-Leistung', fmt(s.total.hoverPin, 0), 'W'], ['Vollgas-Leistung', fmt(s.total.maxPin, 0), 'W'], ['max. Schub', fmt(s.total.maxThrust_g, 0), 'g'],
      ['max. Zuladung', fmt(s.flight.payloadMax_g, 0), 'g'], ['Rotorfläche', fmt(s.discArea_dm2, 2), 'dm²'], ['Luftdichte', fmt(s.rho, 3), 'kg/m³']])}
    ${t('Flug', [['max. Neigung', fmt(s.flight.tiltMaxDeg, 0), '°'], ['max. Geschwindigkeit', fmt(s.flight.vmaxKmh, 0), 'km/h'], ['Steigrate', fmt(s.flight.roc, 1), 'm/s'],
      ['beste Ausdauer bei', fmt(s.flight.enduranceKmh, 0), 'km/h'], ['Flugzeit dabei', fmt(s.flight.enduranceMin), 'min'],
      ['beste Reichweite bei', fmt(s.flight.rangeSpeedKmh, 0), 'km/h'], ['Reichweite', fmt(s.flight.rangeKm, 1), 'km']])}
  </div>`;
}

// ---------- charts (SVG: sharp at any zoom and in print) ----------
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// series: { label, color, pts: [[x, y]], axis (0 left, 1 right; default: first series left, others right), y0, dash }
// opt: { marks: [{ x, label, color }] vertical lines, band: [x0, x1] shaded range, yLabels: [left, right] axis titles (default: the axis' only series) }
function chart(el, series, xLabel, emptyNote, opt = {}) {
  // viewBox in on-screen pixels so text keeps its size; the SVG stays sharp when zoomed or printed.
  const W = el.clientWidth || 640, H = Math.round(Math.min(340, Math.max(230, W * 0.47))), L = W < 500 ? 54 : 70, R = L, T = 22, B = 40;
  let o = '';
  const txt = (x, y, t, anchor, color = '#6b7686', extra = '') =>
    o += `<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="middle" fill="${color}"${extra}>${esc(t)}</text>`;
  series = series.filter(s => s.pts.some(p => Number.isFinite(p[1]))); // a series without values would give NaN axes
  if (!series.length && emptyNote) txt(W / 2, H / 2, tr(emptyNote), 'middle');
  if (series.length) {
    const xs = series[0].pts.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
    const X = x => L + (x - x0) / (x1 - x0 || 1) * (W - L - R);
    if (opt.band) o += `<rect x="${X(opt.band[0])}" y="${T}" width="${Math.max(1, X(opt.band[1]) - X(opt.band[0]))}" height="${H - T - B}" fill="#16a34a" fill-opacity=".1"/>`;
    for (let i = 0; i <= 4; i++) { const y = T + (H - T - B) * i / 4; o += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#eef1f5"/>`; }
    // x ticks on round numbers (1, 2, 2.5, 5 × 10^n), about 5 of them
    const rx = (x1 - x0) / 5 || 1, ex = 10 ** Math.floor(Math.log10(rx)), sx = [1, 2, 2.5, 5, 10].map(m => m * ex).find(st => st >= rx * 0.8);
    for (let x = Math.ceil(x0 / sx - 1e-9) * sx || 0; x <= x1 + 1e-9; x += sx) txt(X(x), H - B + 14, fmt(x, sx < 1 ? (sx < 0.1 ? 2 : 1) : 0), 'middle');
    txt((L + W - R) / 2, H - 10, xLabel, 'middle');
    const axisOf = (s, i) => s.axis ?? Math.min(i, 1);
    [0, 1].forEach(ax => {
      const group = series.filter((s, i) => axisOf(s, i) === ax);
      if (!group.length) return;
      const ys = group.flatMap(s => s.pts.map(p => p[1])).filter(Number.isFinite), lo = Math.min(...group.map(s => s.y0 ?? 0));
      const raw = (Math.max(...ys) - lo) * 1.02 / 4 || 0.25;
      const e = 10 ** Math.floor(Math.log10(raw)), y1 = 4 * [1, 2, 2.5, 5, 10].map(m => m * e).find(st => st >= raw); // round axis steps (span above lo)
      const Y = y => H - B - (y - lo) / y1 * (H - T - B);
      for (const s of group) {
        let d = '', pen = false;
        for (const [x, y] of s.pts) { if (Number.isFinite(y)) { d += (pen ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1); pen = true; } else pen = false; }
        o += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ' stroke-dasharray="6 4"' : ''}/>`;
      }
      const tickColor = group.length === 1 ? group[0].color : '#6b7686';
      const title = opt.yLabels?.[ax] ?? (group.length === 1 ? group[0].label : ''), tx = ax === 0 ? 9 : W - 9, ty = (T + H - B) / 2;
      if (title) txt(tx, ty, title, 'middle', tickColor, ` font-weight="600" transform="rotate(${ax === 0 ? -90 : 90} ${tx} ${ty})"`);
      for (let i = 0; i <= 4; i++) txt(ax === 0 ? L - 8 : W - R + 8, Y(lo + y1 * i / 4), fmt(lo + y1 * i / 4, y1 < 10 ? (y1 < 2 ? 2 : 1) : 0), ax === 0 ? 'end' : 'start', tickColor);
    });
    (opt.marks || []).filter(m => m.x >= x0 && m.x <= x1).forEach((m, i) => {
      const x = X(m.x), right = x > (L + W - R) / 2;
      o += `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" stroke="${m.color}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      txt(right ? x - 5 : x + 5, T + 8 + i * 15, m.label, right ? 'end' : 'start', m.color, ' font-weight="600" font-size="11"'); // one row per mark: close marks would overlap
    });
  }
  const legend = series.map(s => `<span><i style="background:${s.color}${s.dash ? ';opacity:.6' : ''}"></i>${esc(s.label)}</span>`).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(series.map(s => s.label).join(', '))}" font-family="Segoe UI, system-ui, sans-serif" font-size="11.5">${o}</svg>` +
    (legend ? `<div class="legend">${legend}</div>` : '');
}
function drawCharts(s) {
  const ct = $('#chart-throttle'), cp = $('#chart-payload'), cc = $('#chart-cruise'), cm = $('#chart-motor');
  if (!s) { [ct, cp, cc, cm].forEach(c => chart(c, [])); return; }
  // Range: flight time and distance over cruise speed; the band marks speeds within 5 % of the best range.
  const pc = s.flight.powerCurve, usable = s.battery.usable_mAh / 1000, f = s.flight;
  const km = pc.map(p => p.V * 3.6 * usable / p.I), best = Math.max(...km), inBand = pc.filter((p, i) => km[i] >= best * 0.95).map(p => p.V * 3.6);
  chart(cc, [{ label: 'Flugzeit [min]', color: '#16a34a', pts: pc.map(p => [p.V * 3.6, usable / p.I * 60]) },
             { label: 'Reichweite [km]', color: '#d97706', pts: pc.map((p, i) => [p.V * 3.6, km[i]]) }], 'Geschwindigkeit [km/h]', 'Kein Vorwärtsflug möglich',
        { band: inBand.length ? [Math.min(...inBand), Math.max(...inBand)] : null,
          marks: [{ x: f.rangeSpeedKmh, label: 'beste Reichweite', color: '#d97706' }, { x: f.enduranceKmh, label: 'längste Flugzeit', color: '#16a34a' },
                  { x: f.vmaxKmh, label: 'max. Geschwindigkeit', color: '#64748b' }] });
  // Motor at full-throttle voltage over current, like a motor test bench sweep.
  const mc = s.motorCurve, mm = s.input.motor, peak = mc.reduce((a, b) => (b.eff > a.eff ? b : a));
  chart(cm, [{ label: 'el. Leistung [W]', color: '#2563eb', axis: 0, pts: mc.map(p => [p.I, p.pin]) },
             { label: 'Wellenleistung [W]', color: '#0891b2', axis: 0, pts: mc.map(p => [p.I, p.pout]) },
             { label: 'Verlustleistung [W]', color: '#ea580c', axis: 0, pts: mc.map(p => [p.I, p.loss]) },
             { label: 'Wirkungsgrad [%]', color: '#16a34a', axis: 1, pts: mc.map(p => [p.I, p.eff * 100]) },
             { label: 'Gehäusetemp. [°C]', color: '#9333ea', axis: 1, pts: mc.map(p => [p.I, p.temp]) },
             { label: 'kritische Temp. 80 °C', color: '#dc2626', axis: 1, dash: true, pts: mc.map(p => [p.I, 80]) }], 'Motorstrom [A]', '',
        { yLabels: ['Leistung [W]', 'Wirkungsgrad [%] · Temp. [°C]'], marks: [{ x: s.max.Imotor, label: 'Volllast', color: '#2563eb' }, { x: peak.I, label: 'bester Wirkungsgrad', color: '#16a34a' },
                  { x: mm.maxCurrent_A, label: 'max. Strom', color: '#dc2626' }] });
  const tc = s.curve, lim = throttleLimit(s, last.v);
  chart(ct, [{ label: 'Schub gesamt [g]', color: '#ea580c', pts: tc.map(p => [p.throttle * 100, p.thrust_g * s.input.rotors]) },
             { label: 'Strom gesamt [A]', color: '#2563eb', pts: tc.map(p => [p.throttle * 100, p.Itotal]) }], 'Gas [%]', '',
        { marks: [{ x: s.hover.throttle * 100, label: 'Schweben', color: '#16a34a' },
                  ...(lim ? [{ x: lim.d * 100, label: `Dauerlimit ${lim.who}`, color: '#dc2626' }] : [])] });
  const pts = [];
  const maxPay = Math.max(50, s.flight.payloadMax_g);
  for (let i = 0; i <= 20; i++) {
    const pay = maxPay * i / 20, r = simulate({ ...s.input, auw_g: s.input.auw_g + pay }), ok = r.hover.feasible && r.hover.throttle <= 0.8;
    pts.push([pay, ok ? r.battery.flightHoverMin : NaN, ok ? r.hover.throttle * 100 : NaN]);
  }
  chart(cp, [{ label: 'Schwebeflugzeit [min]', color: '#16a34a', pts },
             { label: 'Schwebegas [%]', color: '#64748b', pts: pts.map(p => [p[0], p[2]]) }], 'zusätzliche Zuladung [g] (bis 80 % Schwebegas)', 'Schon ohne Zuladung über 80 % Schwebegas');
}

// ---------- persistence: share link + local saves ----------
// value a field has in the HTML (selected option / value attribute): the link leaves it out
function pageDefault(inp) { return inp.tagName === 'SELECT' ? ([...inp.options].find(o => o.defaultSelected) || inp.options[0])?.value ?? '' : inp.defaultValue; }
function snapshot() {
  const s = { title: $('#g-title').value.trim(), g: [selVal($('#g-rotors')), $('#g-coax').value, $('#g-gear').value, selVal($('#g-design'))], env: [$('#env-elev').value, $('#env-temp').value, $('#env-qnh').value],
    misc: [$('#misc-pct').value, $('#misc-fixed').value], meas: [$('#meas-g').value, $$('#meas-incl input:checked').map(c => c.value)], extras: extrasForSave(), parts: {} };
  for (const card of $$('.card.part')) {
    const kind = card.dataset.kind, edits = {}, id = state.parts[kind]?.id, base = id ? state.parts[kind].base : {};
    // only values that differ from the database part: the rest follows the database when it improves
    for (const inp of $$('[data-f]', card)) {
      const v = inp.tagName === 'SELECT' ? selVal(inp) : inp.value;
      if (v !== '' && v != null && String(base[inp.dataset.f] ?? pageDefault(inp)) !== String(v)) edits[inp.dataset.f] = v;
    }
    s.parts[kind] = { id, edits };
  }
  return s;
}
// ---------- ready-made drones: listed with the saved configurations, they load their parts like a share link ----------
const droneName = d => `${d.brand} ${d.model}`;
const findDrone = t => drones.find(d => droneName(d) === t.trim());
function showDrone() {
  const d = findDrone($('#g-title').value), box = $('#drone-info');
  box.hidden = !d;
  if (!d) return;
  const bat = id => esc(KINDS.batteries.name(findPart('batteries', id) || { brand: '', model: id }));
  const ft = d.flightTime_min ? ` · ${tr('Flugzeit')} ${Math.floor(d.flightTime_min)}:${String(Math.round(d.flightTime_min % 1 * 60)).padStart(2, '0')} min ${tr('mit')} ${bat(d.flightTimeBattery)}` : '';
  box.innerHTML = `${tr('Herstellerangabe')}: ${fmt(d.weight_g, 1)} g ${tr('ohne Akku')}${ft} · <a href="${esc(d.source)}" target="_blank" rel="noopener">${tr('Quelle')}</a><br>${tr('Empfohlene Akkus')}: ` +
    d.batteries.map(id => `<button class="small" type="button" data-bat="${esc(id)}">${bat(id)}</button>`).join(' ');
  for (const b of $$('[data-bat]', box)) b.onclick = () => { $('.card.part[data-kind="batteries"]')._set(b.dataset.bat, {}); recompute(); };
}
function restore(s) {
  $('#g-title').value = s.title || '';
  const put = (sel, v) => { if (v != null) $(sel).value = v; }; // a short link keeps the page defaults
  if (s.g[0] != null) setSel($('#g-rotors'), s.g[0]); put('#g-coax', s.g[1]); put('#g-gear', s.g[2]); setSel($('#g-design'), s.g[3] ?? 'standard');
  ['#env-elev', '#env-temp', '#env-qnh'].forEach((id, i) => put(id, s.env?.[i]));
  ['#misc-pct', '#misc-fixed'].forEach((id, i) => put(id, (s.misc || [5, ''])[i]));
  const [mg, mi] = s.meas || ['', null]; $('#meas-g').value = mg; for (const c of $$('#meas-incl input')) c.checked = !mi || mi.includes(c.value);
  state.extras = extrasFromSave(s.extras); renderExtras();
  for (const card of $$('.card.part')) { const p = s.parts?.[card.dataset.kind]; if (p) card._set(p.id, p.edits); }
  showDrone(); recompute();
}
let hashTimer;
function saveHash() { clearTimeout(hashTimer); hashTimer = setTimeout(() => history.replaceState(null, '', '#' + toLink(snapshot())), 300); }
function loadHash() { try { if (location.hash.length > 2) { restore(fromLink(location.hash.slice(1))); return true; } } catch (e) { console.warn('bad link', e); } return false; }

function initActions() {
  $('#btn-share').onclick = async () => { saveHash(); await new Promise(r => setTimeout(r, 350)); await navigator.clipboard?.writeText(location.href); $('#btn-share').textContent = 'Link kopiert ✓'; setTimeout(() => $('#btn-share').textContent = 'Link zu dieser Konfiguration kopieren', 1500); };
  const fillSaved = () => {
    const saved = Object.keys(JSON.parse(localStorage.getItem(LS_SAVED) || '{}')), group = (label, opts) => opts.length ? `<optgroup label="${tr(label)}">${opts.join('')}</optgroup>` : '';
    $('#saved-configs').innerHTML = `<option value="">${tr('Konfiguration laden…')}</option>` +
      group('Fertige Drohnen', drones.map(d => `<option value="drone:${esc(d.id)}">${esc(droneName(d))}</option>`)) +
      group('Lokal gespeichert', saved.map(k => `<option value="saved:${esc(k)}">${esc(k)}</option>`));
  };
  $('#btn-save').onclick = () => { const name = prompt(tr('Name der Konfiguration?'), $('#g-title').value.trim()); if (!name) return; const saved = JSON.parse(localStorage.getItem(LS_SAVED) || '{}'); saved[name] = snapshot(); localStorage.setItem(LS_SAVED, JSON.stringify(saved)); fillSaved(); };
  $('#saved-configs').onchange = e => {
    const [type, key] = [e.target.value.split(':')[0], e.target.value.slice(e.target.value.indexOf(':') + 1)];
    const saved = JSON.parse(localStorage.getItem(LS_SAVED) || '{}'), d = type === 'drone' && drones.find(x => x.id === key);
    if (d) restore({ ...fromLink(d.link), title: droneName(d) }); else if (type === 'saved' && saved[key]) restore(saved[key]);
    $('#btn-del-saved').hidden = type !== 'saved';
  };
  $('#btn-del-saved').onclick = () => {
    const key = $('#saved-configs').value.replace(/^saved:/, '');
    if (!confirm(tr('Gespeicherte Konfiguration löschen?') + `\n${key}`)) return;
    const saved = JSON.parse(localStorage.getItem(LS_SAVED) || '{}'); delete saved[key]; localStorage.setItem(LS_SAVED, JSON.stringify(saved));
    fillSaved(); $('#btn-del-saved').hidden = true;
  };
  $('#g-title').addEventListener('input', showDrone);
  fillSaved();
  const linkNow = () => location.origin + location.pathname + '#' + toLink(snapshot());
  window.addEventListener('beforeprint', () => {
    const t = $('#g-title').value.trim(), a = Object.assign(document.createElement('a'), { href: linkNow(), textContent: 'Konfiguration im Rechner öffnen' });
    $('#print-link').replaceChildren(...(t ? [Object.assign(document.createElement('b'), { textContent: t }), ' · '] : []), `Stand ${new Date().toLocaleString(locale)} · `, a);
  });
  $('#btn-print').onclick = () => window.print();
  $('#btn-export').onclick = () => {
    const { items, auw, sim } = last || {};
    const data = { tool: 'OpenCopterCalc', date: new Date().toISOString(), link: linkNow(), config: snapshot(), weight: { auw_g: auw, items }, results: sim };
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), download: `opencoptercalc-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#btn-import').onclick = () => $('#import-file').click();
  $('#import-file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    // accepts the export above ({config}) or a bare snapshot
    try { const d = JSON.parse(await f.text()), s = d.config || d; if (!Array.isArray(s?.g)) throw 0; restore(s); }
    catch { alert(tr('Datei ist kein gültiger OpenCopterCalc-Export.')); }
  };
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => last && drawCharts(last.sim), 120); });
  applyFieldHelp();
  for (const id of ['g-title', 'g-rotors', 'g-design', 'g-coax', 'g-gear', 'env-elev', 'env-temp', 'env-qnh', 'misc-pct', 'misc-fixed', 'meas-g']) $('#' + id).addEventListener('input', recompute);
  $('#meas-incl').addEventListener('change', recompute);
}

// ---------- library ----------
const FIELD_LABELS = { brand: 'Marke', model: 'Modell', source: 'Quelle (URL)' };
const download = (name, text) => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
const getCustom = () => JSON.parse(localStorage.getItem(LS_CUSTOM) || '{}');
// Own parts go to localStorage and, when a library file is connected, into that file as well (then reload).
async function setCustom(c) {
  localStorage.setItem(LS_CUSTOM, JSON.stringify(c));
  if (libState === 'prompt' && await libFile.requestPermission({ mode: 'readwrite' }) === 'granted') libState = 'ok'; // saving is a click, so the browser may ask
  if (libState === 'ok') { const w = await libFile.createWritable(); await w.write(JSON.stringify(c, null, 1)); await w.close(); }
  location.reload();
}

// ---------- library file (File System Access API, Chrome/Edge): the same JSON file the MCP server edits ----------
// The file is the source of truth: read on every start, written on every change. The handle lives in IndexedDB.
const idb = (mode, fn) => new Promise((res, rej) => {
  const o = indexedDB.open('occ', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onerror = () => rej(o.error);
  o.onsuccess = () => { const r = fn(o.result.transaction('kv', mode).objectStore('kv')); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); };
});
const libHandle = { get: () => idb('readonly', s => s.get('libFile')), set: h => idb('readwrite', s => h ? s.put(h, 'libFile') : s.delete('libFile')) };
let libFile = null, libState = ''; // '' = not connected, ok, prompt (browser wants a click first), error (file unreadable: never written)
const parseLib = t => { const j = t.trim() ? JSON.parse(t) : {}; if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('no library'); return j; };
async function readLibFile() {
  libFile = await libHandle.get().catch(() => null); if (!libFile) return;
  if (await libFile.queryPermission({ mode: 'readwrite' }) !== 'granted') { libState = 'prompt'; return; }
  try { localStorage.setItem(LS_CUSTOM, JSON.stringify(parseLib(await (await libFile.getFile()).text()))); libState = 'ok'; } catch { libState = 'error'; }
}
function initLibFile() {
  // back in the tab after the MCP server changed the file: reload, the configuration survives in the URL
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || libState !== 'ok') return;
    try { if (JSON.stringify(parseLib(await (await libFile.getFile()).text())) !== localStorage.getItem(LS_CUSTOM)) location.reload(); } catch {}
  });
  if (!window.showOpenFilePicker) { $('#lib-file').hidden = true; return; }
  const name = libFile?.name;
  $('#lib-file-status').textContent = { ok: `${tr('Verbunden mit')} ${name}.`, prompt: `${name}: ${tr('Zugriff erneut erlauben, bis dahin gilt die Kopie im Browser.')}`,
    error: `${name}: ${tr('Datei nicht lesbar, wird nicht überschrieben.')}`, '': tr('Nicht verbunden.') }[libState];
  $('#lib-file-allow').hidden = libState !== 'prompt'; $('#lib-file-disconnect').hidden = !libState;
  $('#lib-file-connect').onclick = async () => {
    let h; try { [h] = await showOpenFilePicker({ types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }] }); } catch { return; } // picker closed
    if (await h.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
    let merged; try { const f = parseLib(await (await h.getFile()).text()); merged = Object.keys(f).length ? mergeLibrary(getCustom(), f).custom : getCustom(); } // file wins on the same id, parts only in the browser stay
    catch { return alert(tr('Datei ist keine Teile-Bibliothek.')); }
    await libHandle.set(h); libFile = h; libState = 'ok'; await setCustom(merged);
  };
  $('#lib-file-allow').onclick = async () => { if (await libFile.requestPermission({ mode: 'readwrite' }) === 'granted') location.reload(); };
  $('#lib-file-disconnect').onclick = async () => { await libHandle.set(null); location.reload(); };
}
function initLibrary() {
  $('#lib-kind').innerHTML = Object.entries(KINDS).map(([k, d]) => `<option value="${k}">${d.label} (${db[k].length})</option>`).join('')
    + `<option value="drones">Fertige Drohnen (${drones.length})</option>`;
  const field = c => `<label>${FIELD_LABELS[c] || c}<input name="${c}" ${['brand', 'model'].includes(c) ? 'required' : ''}></label>`;
  // ready-made drones (data/drones.json): a name links to their parts; a new one is proposed from what is set up in the configurator
  const renderDrones = q => {
    const rows = drones.filter(d => q.every(w => JSON.stringify(d).toLowerCase().includes(w)));
    $('#lib-table').innerHTML = `<thead><tr><th>Drohne</th><th>weight_g</th><th>flightTime_min</th><th>Quelle</th></tr></thead><tbody>` +
      rows.map(d => `<tr><td><a href="#" data-drone="${esc(d.id)}">${esc(droneName(d))}</a></td><td>${d.weight_g ?? ''}</td><td>${d.flightTime_min ?? ''}</td>
        <td>${d.source ? `<a href="${esc(d.source)}" target="_blank" rel="noopener">↗</a>` : ''}</td></tr>`).join('') + '</tbody>';
    for (const a of $$('#lib-table [data-drone]')) a.onclick = e => {
      e.preventDefault(); const d = drones.find(x => x.id === a.dataset.drone);
      restore({ ...fromLink(d.link), title: droneName(d) }); $('nav button[data-tab="config"]').click();
    };
    $('#custom-fields').innerHTML = `<p class="src" style="grid-column:1 / -1">${tr('Die Teile kommen aus dem Konfigurator: Drohne dort zusammenstellen, dann hier Name, Gewicht und Herstellerlink eintragen und vorschlagen.')}</p>`
      + ['brand', 'model', 'weight_g', 'flightTime_min', 'source'].map(field).join('');
    $('#custom-form button[type=submit]').hidden = true;
    delete $('#custom-form').dataset.edit; $('#custom-editing').textContent = '';
  };
  const render = () => {
    const kind = $('#lib-kind').value, q = $('#lib-search').value.toLowerCase().split(/\s+/).filter(Boolean);
    if (kind === 'drones') return renderDrones(q);
    $('#custom-form button[type=submit]').hidden = false;
    const cols = KINDS[kind].cols;
    const rows = db[kind].filter(p => q.every(w => JSON.stringify(p).toLowerCase().includes(w)));
    $('#lib-table').innerHTML = `<thead><tr><th>Teil</th>${cols.map(c => `<th>${c}</th>`).join('')}<th>Quelle</th></tr></thead><tbody>` +
      rows.map(p => `<tr><td>${KINDS[kind].name(p)}${p.custom ? '<span class="tag custom">eigen</span>' : ''}</td>${cols.map(c => `<td>${p[c] ?? ''}</td>`).join('')}
        <td>${p.source ? `<a href="${p.source}" target="_blank" rel="noopener">↗</a>` : ''}</td></tr>`).join('') + '</tbody>';
    // every other field the parts of this kind use (e.g. poles, ri_cell_ohm, tConst/pConst) goes into the fold-out
    const base = ['brand', 'model', ...cols, 'source'], more = [...new Set(db[kind].flatMap(Object.keys))].filter(c => !base.includes(c) && !['id', 'custom'].includes(c));
    $('#custom-fields').innerHTML = base.map(field).join('') + (more.length ? `<details class="more"><summary>${tr('Weitere Felder')}</summary><div class="grid3">${more.map(field).join('')}</div></details>` : '');
    delete $('#custom-form').dataset.edit; $('#custom-editing').textContent = '';
    renderCustomList(edit);
  };
  const edit = (k, p) => {
    $('#lib-kind').value = k; render();
    for (const inp of $$('#custom-fields input')) inp.value = p[inp.name] ?? '';
    const det = $('#custom-fields details'); if (det) det.open = $$('input', det).some(i => i.value !== '');
    $('#custom-form').dataset.edit = p.id; $('#custom-editing').textContent = `${tr('Du bearbeitest')}: ${KINDS[k].name(p)}`;
    $('#custom-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  $('#lib-kind').onchange = render; $('#lib-search').oninput = render;
  const formPart = () => {
    const kind = $('#lib-kind').value, p = {};
    for (const inp of $$('#custom-fields input')) if (inp.value !== '') p[inp.name] = num(inp.value) ?? inp.value;
    p.id = $('#custom-form').dataset.edit || partId(p); // an edited part keeps its id, so saved configs and links still find it
    return { kind, p };
  };
  const saveCustom = setCustom;
  $('#custom-form').onsubmit = e => { e.preventDefault(); const { kind, p } = formPart(); saveCustom(mergeLibrary(getCustom(), { [kind]: [p] }).custom); };
  $('#custom-issue').onclick = () => {
    const { kind, p } = formPart(); delete p.id;
    // a link alone is enough: the maintainer fills in the values from the datasheet
    if (!p.source && !(p.brand && p.model)) return alert(tr('Bitte mindestens einen Link (Quelle) oder Marke und Modell angeben.'));
    if (kind === 'drones') {
      p.link = toLink(snapshot());
      const body = `Neue fertige Drohne für \`data/drones.json\`:\n\n\`\`\`json\n${JSON.stringify(p, null, 2)}\n\`\`\`\n\nTeile im Rechner: ${location.origin + location.pathname}#${p.link}`;
      return window.open(`${REPO}/issues/new?labels=neue-drohne&title=${encodeURIComponent(`Neue Drohne: ${`${p.brand || ''} ${p.model || ''}`.trim() || p.source}`)}&body=${encodeURIComponent(body)}`, '_blank');
    }
    const body = `Neues Teil für \`data/${kind}.json\`:\n\n\`\`\`json\n${JSON.stringify(p, null, 2)}\n\`\`\`\n\nBitte Link zum Herstellerdatenblatt in \`source\` angeben.`;
    window.open(`${REPO}/issues/new?labels=neues-teil&title=${encodeURIComponent(`Neues Teil: ${p.brand || p.model ? `${p.brand || ''} ${p.model || ''}`.trim() : p.source}`)}&body=${encodeURIComponent(body)}`, '_blank');
  };
  $('#custom-export').onclick = () => download('meine-teile.json', JSON.stringify(getCustom(), null, 2));
  $('#lib-export').onclick = () => download('opencoptercalc-bibliothek.json', JSON.stringify(Object.fromEntries(Object.keys(KINDS).map(k => [k, db[k].map(({ custom, ...p }) => p)])), null, 2));
  $('#custom-import-btn').onclick = () => $('#custom-import').click();
  $('#custom-import').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let r; try { r = mergeLibrary(getCustom(), JSON.parse(await f.text())); } catch { return alert(tr('Datei ist keine Teile-Bibliothek.')); }
    if (!confirm(`${f.name}: ${r.added} ${tr('neu')}, ${r.replaced} ${tr('ersetzt')}, ${r.skipped} ${tr('übersprungen (ohne Marke oder Modell)')}. ${tr('Übernehmen?')}`)) return;
    saveCustom(r.custom);
  };
  $('#lib-own-only').checked = localStorage.getItem(LS_OWN_ONLY) === '1';
  $('#lib-own-only').onchange = e => { if (e.target.checked) localStorage.setItem(LS_OWN_ONLY, '1'); else localStorage.removeItem(LS_OWN_ONLY); location.reload(); };
  render(); initLibFile();
}
function renderCustomList(edit) {
  const custom = getCustom();
  const items = Object.entries(custom).flatMap(([k, l]) => KINDS[k] ? l.map((p, i) => ({ k, i, p })) : []);
  $('#custom-list').innerHTML = items.length ? '<ul>' + items.map(({ k, i, p }) => `<li>${KINDS[k].label}: ${esc(KINDS[k].name(p))} <button class="small" data-edit data-k="${k}" data-i="${i}">${tr('bearbeiten')}</button> <button class="small" data-del data-k="${k}" data-i="${i}">${tr('löschen')}</button></li>`).join('') + '</ul>' : `<p class="src">${tr('noch keine')}</p>`;
  for (const b of $$('#custom-list [data-edit]')) b.onclick = () => edit(b.dataset.k, custom[b.dataset.k][+b.dataset.i]);
  for (const b of $$('#custom-list [data-del]')) b.onclick = () => { custom[b.dataset.k].splice(+b.dataset.i, 1); setCustom(custom); };
}

// ---------- boot ----------
function initTabs() {
  for (const b of $$('nav button')) b.onclick = () => {
    $$('nav button').forEach(x => x.classList.toggle('active', x === b));
    $$('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + b.dataset.tab));
  };
}
async function boot() {
  initTabs();
  initI18n(); // after initTabs, so the language button keeps its own click handler
  $('#repo-link').href = REPO + '/issues';
  $('#about').innerHTML = aboutHtml;
  await loadDB();
  for (const [sel, t] of [['#g-rotors', 'Anzahl Rotoren'], ['#g-design', 'Widerstandsfaktor (Standard = 1)'], ['select[data-f="cooling"]', 'Faktor Wärmewiderstand (gut = 1)'], ['select[data-f="chargeState"]', 'Ruhespannung/Zelle [V]']]) addCustomOption($(sel), t);
  initPartCards(); initExtras(); initActions(); initLibrary();
  if (!loadHash()) restore(DEFAULTS.example(db));
}
boot();
