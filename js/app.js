import { simulate } from './physics.js';
import { DEFAULTS, estimateCellRi, estimateEscRi, propDefaults, aboutHtml } from './model-notes.js';

const KINDS = {
  frames: { label: 'Rahmen', name: p => `${p.brand} ${p.model}`, cols: ['wheelbase_mm', 'arms', 'weight_g', 'maxProp_in', 'type'] },
  motors: { label: 'Motoren', name: p => `${p.brand} ${p.model} ${p.kv}Kv`, cols: ['kv', 'io_A', 'io_V', 'rm_ohm', 'weight_g', 'maxCurrent_A', 'maxPower_W', 'cells', 'stator'] },
  props: { label: 'Propeller', name: p => `${p.brand} ${p.model}`, cols: ['diameter_in', 'pitch_in', 'blades', 'weight_g', 'material', 'family'] },
  batteries: { label: 'Akkus', name: p => `${p.brand} ${p.model}`, cols: ['chemistry', 'cells_s', 'cells_p', 'capacity_mAh', 'c_cont', 'weight_g'] },
  escs: { label: 'Regler', name: p => `${p.brand} ${p.model}`, cols: ['type', 'motorsPerUnit', 'contCurrent_A', 'burstCurrent_A', 'cells', 'weight_g'] },
  electronics: { label: 'Elektronik', name: p => `${p.brand} ${p.model}`, cols: ['category', 'weight_g', 'power_W', 'current_A', 'voltage'] },
};
const REPO = 'https://github.com/TotallyNotAHackerTrustMeIAmADolphin/opencoptercalc';
const LS_CUSTOM = 'occ.customParts', LS_SAVED = 'occ.savedConfigs';

const db = {};
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const num = v => (v === '' || v == null || Number.isNaN(+v)) ? null : +v;
const fmt = (v, d = 1) => v == null || !Number.isFinite(v) ? '–' : v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

// ---------- data ----------
async function loadDB() {
  const custom = JSON.parse(localStorage.getItem(LS_CUSTOM) || '{}');
  await Promise.all(Object.keys(KINDS).map(async k => {
    let list = [];
    try { list = await (await fetch(`data/${k}.json`)).json(); } catch (e) { console.warn('no data for', k, e); }
    db[k] = [...list, ...(custom[k] || []).map(p => ({ ...p, custom: true }))];
    db[k].sort((a, b) => KINDS[k].name(a).localeCompare(KINDS[k].name(b), 'de', { numeric: true }));
  }));
}
const findPart = (kind, id) => db[kind]?.find(p => p.id === id);

// ---------- configurator state ----------
const state = { parts: {}, extras: [] };

function makePicker(container, kind, onPick) {
  container.innerHTML = '<input type="search" placeholder="suchen…"><select></select>';
  const [search, sel] = [$('input', container), $('select', container)];
  const fill = () => {
    const q = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const cur = sel.value;
    sel.innerHTML = '<option value="">– auswählen –</option>' + db[kind]
      .filter(p => q.every(w => KINDS[kind].name(p).toLowerCase().includes(w) || String(p.stator || '').includes(w)))
      .map(p => `<option value="${p.id}">${KINDS[kind].name(p)}${p.custom ? ' (eigen)' : ''}</option>`).join('');
    sel.value = cur;
  };
  search.addEventListener('input', fill);
  sel.addEventListener('change', () => sel.value && onPick(findPart(kind, sel.value)));
  fill();
  return { set: id => { sel.value = id; } };
}

function partDefaults(kind, p) {
  const v = { ...p };
  if (kind === 'props') Object.assign(v, { ...propDefaults(p), ...pick(p, ['pConst', 'tConst']) });
  if (kind === 'batteries') {
    v.cells_p ??= 1;
    v.cellVoltage_nom ??= DEFAULTS.cellVoltage[p.chemistry] ?? 3.7;
    v.ri_cell_ohm ??= estimateCellRi(p.capacity_mAh / v.cells_p);
    if (v.c_cont == null && p.maxCurrent_A) v.c_cont = +(p.maxCurrent_A / (p.capacity_mAh / 1000)).toFixed(1);
  }
  if (kind === 'escs') { v.motorsPerUnit ??= p.type === '4in1' ? 4 : 1; v.ri_ohm ??= estimateEscRi(p.contCurrent_A); }
  if (kind === 'motors') v.io_V ??= 10;
  return v;
}
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] != null).map(k => [k, o[k]]));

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
        if (!keepEdits && base[f] != null) inp.value = base[f];
        else if (!keepEdits && inp.tagName === 'INPUT' && f !== 'maxDischarge') inp.value = '';
        inp.classList.remove('edited');
      }
      src.innerHTML = p ? `Quelle: ${p.source ? `<a href="${p.source}" target="_blank" rel="noopener">Herstellerangabe</a>` : 'keine'}${p.custom ? ' · eigenes Teil' : ''}` : '';
      recompute();
    };
    const picker = makePicker($('.picker', card), kind, p => apply(p));
    card._set = (id, values) => {
      const p = findPart(kind, id); picker.set(id || ''); apply(p);
      if (values) for (const inp of $$('[data-f]', card)) if (values[inp.dataset.f] != null) { inp.value = values[inp.dataset.f]; markEdited(card, inp); }
      recompute();
    };
    for (const inp of $$('[data-f]', card)) inp.addEventListener('input', () => { markEdited(card, inp); recompute(); });
  }
}
function markEdited(card, inp) {
  const base = state.parts[card.dataset.kind]?.base || {};
  inp.classList.toggle('edited', base[inp.dataset.f] != null && String(base[inp.dataset.f]) !== inp.value);
}
function readCard(kind) {
  const card = $(`.card.part[data-kind="${kind}"]`), v = {};
  for (const inp of $$('[data-f]', card)) v[inp.dataset.f] = inp.tagName === 'SELECT' ? inp.value : num(inp.value);
  return v;
}

// ---------- extras (electronics, payload) ----------
function initExtras() {
  makePicker($('#extras-picker'), 'electronics', p => {
    state.extras.push({ id: p.id, name: KINDS.electronics.name(p), qty: 1, weight_g: p.weight_g ?? 0,
      current_A: p.current_A ?? (p.power_W ? null : 0), power_W: p.power_W, source: p.source });
    renderExtras(); recompute();
  });
  $('#extras-add-custom').onclick = () => { state.extras.push({ name: 'Nutzlast', qty: 1, weight_g: 100, current_A: 0 }); renderExtras(); recompute(); };
}
function renderExtras() {
  $('#extras-table tbody').innerHTML = state.extras.map((e, i) => `<tr>
    <td>${e.id ? e.name + (e.source ? ` <a href="${e.source}" target="_blank" rel="noopener">↗</a>` : '') : `<input data-i="${i}" data-k="name" value="${e.name}" style="width:140px">`}</td>
    <td><input type="number" min="0" data-i="${i}" data-k="qty" value="${e.qty}"></td>
    <td><input type="number" step="0.1" data-i="${i}" data-k="weight_g" value="${e.weight_g}"></td>
    <td><input type="number" step="0.01" data-i="${i}" data-k="current_A" value="${e.current_A ?? ''}" placeholder="${e.power_W ? e.power_W + ' W' : ''}"></td>
    <td><button class="small" data-del="${i}">✕</button></td></tr>`).join('');
  for (const inp of $$('#extras-table input')) inp.oninput = () => {
    const e = state.extras[inp.dataset.i]; e[inp.dataset.k] = inp.dataset.k === 'name' ? inp.value : num(inp.value); recompute();
  };
  for (const b of $$('#extras-table [data-del]')) b.onclick = () => { state.extras.splice(+b.dataset.del, 1); renderExtras(); recompute(); };
}

// ---------- weight ----------
const COLORS = { frame: '#5c6bc0', motors: '#c62828', props: '#ef6c00', escs: '#8e24aa', battery: '#2e7d32', extras: '#00838f', misc: '#9e9e9e' };
function weightItems(v) {
  const rot = v.rotors, items = [];
  const add = (group, label, qty, unit, note) => items.push({ group, label, qty, unit, total: qty * (unit || 0), note, missing: unit == null });
  add('frame', partName('frames') || 'Rahmen', 1, v.frame.weight_g);
  add('motors', partName('motors') || 'Motor', rot, v.motor.weight_g);
  add('props', partName('props') || 'Propeller', rot, v.prop.weight_g);
  const per = v.esc.motorsPerUnit || 1;
  add('escs', partName('escs') || 'Regler', Math.ceil(rot / per), v.esc.weight_g, per > 1 ? `${per} Motoren je Einheit` : '');
  add('battery', partName('batteries') || 'Akku', 1, v.batt.weight_g);
  for (const e of state.extras) add('extras', e.name, e.qty || 0, e.weight_g);
  const parts = items.reduce((s, i) => s + i.total, 0);
  const fixed = num($('#misc-fixed').value), pct = num($('#misc-pct').value) || 0;
  const misc = fixed ?? parts * pct / 100;
  items.push({ group: 'misc', label: 'Kabel, Stecker, Schrauben, Kleinteile', qty: 1, unit: misc, total: misc,
    note: fixed != null ? 'fester Wert' : `Schätzung: ${pct} % von ${fmt(parts, 0)} g`, estimate: fixed == null });
  return items;
}
const partName = kind => { const p = state.parts[kind]; return p?.id ? KINDS[kind].name(findPart(kind, p.id) || {}) : null; };

function renderWeight(items, auw, sim) {
  const groups = {};
  for (const i of items) groups[i.group] = (groups[i.group] || 0) + i.total;
  const names = { frame: 'Rahmen', motors: 'Motoren', props: 'Propeller', escs: 'Regler', battery: 'Akku', extras: 'Elektronik & Nutzlast', misc: 'Kleinteile' };
  const bar = Object.entries(groups).filter(([, g]) => g > 0).map(([k, g]) =>
    `<div style="width:${g / auw * 100}%;background:${COLORS[k]}" title="${names[k]}: ${fmt(g, 0)} g"></div>`).join('');
  const rows = items.map(i => `<tr><td><span class="swatch" style="background:${COLORS[i.group]}"></span>${i.label}
      ${i.missing ? '<span class="tag est">Gewicht fehlt</span>' : ''}${i.estimate ? '<span class="tag est">geschätzt</span>' : ''}
      ${i.note ? `<div class="src">${i.note}</div>` : ''}</td>
    <td class="num">${i.qty}</td><td class="num">${fmt(i.unit, 1)}</td><td class="num"><b>${fmt(i.total, 0)}</b></td><td class="num">${fmt(i.total / auw * 100, 1)} %</td></tr>`).join('');
  const drive = (groups.motors || 0) + (groups.props || 0) + (groups.escs || 0);
  $('#weight').innerHTML = `<div class="wbar">${bar}</div>
    <table><thead><tr><th>Posten</th><th class="num">Anz.</th><th class="num">g/Stück</th><th class="num">Summe [g]</th><th class="num">Anteil</th></tr></thead>
    <tbody>${rows}</tbody><tfoot><tr><th>Abfluggewicht</th><th></th><th></th><th class="num">${fmt(auw, 0)}</th><th class="num">100 %</th></tr></tfoot></table>
    <p class="src">Antrieb (Motoren + Props + Regler): ${fmt(drive, 0)} g · Akku: ${fmt(groups.battery || 0, 0)} g (${fmt((groups.battery || 0) / auw * 100, 0)} %) ·
    Jedes Gramm mehr kostet im Schwebeflug ca. ${sim ? fmt(sim.hover.pin * sim.input.rotors / auw * 1.5, 2) : '–'} W.</p>`;
}

// ---------- compute ----------
let last = null;
function collect() {
  return {
    rotors: +$('#g-rotors').value, design: $('#g-design').value, coax: $('#g-coax').value === 'coax', gear: num($('#g-gear').value) || 1,
    env: { elevation: num($('#env-elev').value) ?? 0, tempC: num($('#env-temp').value) ?? 15, qnh: num($('#env-qnh').value) ?? 1013.25 },
    frame: readCard('frames'), motor: readCard('motors'), prop: readCard('props'), batt: readCard('batteries'), esc: readCard('escs'),
  };
}

function recompute() {
  if (!db.motors) return;
  const v = collect();
  const items = weightItems(v);
  const auw = items.reduce((s, i) => s + i.total, 0);
  const warn = [];
  const need = { 'Motor Kv': v.motor.kv, 'Motor Io': v.motor.io_A, 'Motor Rm': v.motor.rm_ohm, 'Prop-Durchmesser': v.prop.diameter_in,
    'Prop-Steigung': v.prop.pitch_in, 'Akku-Zellen': v.batt.cells_s, 'Akku-Kapazität': v.batt.capacity_mAh, 'Akku Ri': v.batt.ri_cell_ohm, 'Regler-Widerstand': v.esc.ri_ohm };
  for (const inp of $$('.card.part input[data-f]')) inp.classList.remove('missing');
  const missing = Object.entries(need).filter(([, x]) => !x).map(([k]) => k);
  for (const it of items) if (it.missing) warn.push(['warn', `Gewicht fehlt für „${it.label}“: bitte eintragen, sonst ist das Abfluggewicht zu niedrig.`]);
  let sim = null;
  if (missing.length) warn.unshift(['info', `Für die Simulation fehlen noch: ${missing.join(', ')}.`]);
  else {
    const accI = state.extras.reduce((s, e) => s + (e.qty || 0) * (e.current_A ?? (e.power_W ? e.power_W / ((v.batt.cellVoltage_nom || 3.7) * v.batt.cells_s) : 0)), 0);
    const input = {
      auw_g: auw, rotors: v.rotors, coax: v.coax, design: v.design, gear: v.gear, accessoryCurrent_A: accI, env: v.env,
      battery: { S: v.batt.cells_s, P: v.batt.cells_p || 1, cellCap_mAh: v.batt.capacity_mAh / (v.batt.cells_p || 1), cellRi_ohm: v.batt.ri_cell_ohm,
        cellV: v.batt.cellVoltage_nom || 3.7, chargeState: v.batt.chargeState, maxDischarge: (v.batt.maxDischarge ?? 85) / 100 },
      esc: { ri_ohm: v.esc.ri_ohm, contCurrent_A: v.esc.contCurrent_A },
      motor: { kv: v.motor.kv, io: v.motor.io_A, ioV: v.motor.io_V || 10, rm: v.motor.rm_ohm, weight_g: v.motor.weight_g, cooling: v.motor.cooling },
      prop: { diameter: v.prop.diameter_in, pitch: v.prop.pitch_in, blades: v.prop.blades || 2, pConst: v.prop.pConst || 1.1, tConst: v.prop.tConst || 1.0 },
      frame: { wheelbase_mm: v.frame.wheelbase_mm },
    };
    sim = simulate(input); sim.input = input;
    warnings(sim, v, warn);
  }
  last = { v, items, auw, sim };
  renderWeight(items, auw, sim);
  renderKpis(sim, auw);
  renderDetails(sim);
  drawCharts(sim);
  $('#warnings').innerHTML = warn.map(([c, t]) => `<div class="${c}">${c === 'bad' ? '⛔' : c === 'warn' ? '⚠️' : 'ℹ️'} ${t}</div>`).join('');
  saveHash();
}

function warnings(s, v, w) {
  const m = v.motor;
  if (!s.hover.feasible) w.push(['bad', 'Kann nicht schweben: der Antrieb schafft das Abfluggewicht nicht.']);
  else if (s.hover.throttle > 0.8) w.push(['bad', `Schwebegas ${fmt(s.hover.throttle * 100, 0)} %: keine Reserve zum Steuern (Ziel < 60 %).`]);
  else if (s.hover.throttle > 0.65) w.push(['warn', `Schwebegas ${fmt(s.hover.throttle * 100, 0)} %: wenig Reserve.`]);
  if (s.total.thrustWeight < 2) w.push(['warn', `Schub/Gewicht ${fmt(s.total.thrustWeight, 1)}: für sicheres Fliegen mind. 2 empfohlen.`]);
  if (m.maxCurrent_A && s.max.I > m.maxCurrent_A) w.push(['bad', `Motorstrom bei Vollgas ${fmt(s.max.I)} A > Motor-Maximum ${m.maxCurrent_A} A.`]);
  if (m.maxPower_W && s.max.pin > m.maxPower_W) w.push(['bad', `Motorleistung bei Vollgas ${fmt(s.max.pin, 0)} W > Motor-Maximum ${m.maxPower_W} W.`]);
  if (v.esc.contCurrent_A && s.max.I > v.esc.contCurrent_A) w.push(['bad', `Reglerstrom bei Vollgas ${fmt(s.max.I)} A > Dauerstrom des Reglers ${v.esc.contCurrent_A} A.`]);
  if (v.batt.c_cont && s.battery.loadC > v.batt.c_cont) w.push(['bad', `Akkulast ${fmt(s.battery.loadC)} C > Dauer-C-Rate ${v.batt.c_cont} C.`]);
  if (s.max.temp > 80) w.push(['warn', `Motortemperatur bei Dauer-Vollgas ca. ${fmt(s.max.temp, 0)} °C: nur kurz möglich.`]);
  const wb = v.frame.wheelbase_mm, D = v.prop.diameter_in;
  if (v.frame.maxProp_in && D > v.frame.maxProp_in) w.push(['bad', `Propeller ${D}" ist größer als der Rahmen erlaubt (${v.frame.maxProp_in}").`]);
  else if (wb && D) {
    const arm = wb / 2 * Math.sin(Math.PI / v.rotors) * 2; // spacing between neighbouring motors
    if (D * 25.4 > arm) w.push(['bad', `Props berühren sich: Ø ${fmt(D * 25.4, 0)} mm > Motorabstand ${fmt(arm, 0)} mm.`]);
  }
}

function kpi(l, v, cls = '') { return `<div class="kpi ${cls}"><div class="v">${v}</div><div class="l">${l}</div></div>`; }
function renderKpis(s, auw) {
  if (!s) { $('#kpis').innerHTML = kpi('Abfluggewicht', fmt(auw, 0) + ' g'); return; }
  const h = s.hover;
  $('#kpis').innerHTML = [
    kpi('Abfluggewicht', fmt(auw, 0) + ' g'),
    kpi('Flugzeit Schweben', fmt(s.battery.flightHoverMin) + ' min', s.battery.flightHoverMin > 8 ? 'ok' : 'warn'),
    kpi('Flugzeit gemischt', fmt(s.battery.flightMixedMin) + ' min'),
    kpi('Flugzeit Vollgas', fmt(s.battery.flightMaxMin) + ' min'),
    kpi('Schub/Gewicht', fmt(s.total.thrustWeight, 1) + ' : 1', s.total.thrustWeight >= 2 ? 'ok' : 'bad'),
    kpi('Schwebegas', fmt(h.throttle * 100, 0) + ' %', h.throttle < 0.65 ? 'ok' : h.throttle < 0.8 ? 'warn' : 'bad'),
    kpi('Strom Schweben (gesamt)', fmt(s.total.hoverI) + ' A'),
    kpi('Strom Vollgas (gesamt)', fmt(s.total.maxI) + ' A'),
    kpi('Effizienz Schweben', fmt(s.total.gPerW, 2) + ' g/W'),
    kpi('Motortemp. Vollgas', fmt(s.max.temp, 0) + ' °C', s.max.temp < 80 ? 'ok' : 'warn'),
    kpi('max. Geschwindigkeit', fmt(s.flight.vmaxKmh, 0) + ' km/h'),
    kpi('Steigrate', fmt(s.flight.roc, 1) + ' m/s'),
  ].join('');
}

function renderDetails(s) {
  if (!s) { $('#details').innerHTML = ''; return; }
  const t = (title, rows) => `<div><h3>${title}</h3><table>${rows.map(([l, v, u]) => `<tr><td>${l}</td><td class="num">${v}</td><td>${u}</td></tr>`).join('')}</table></div>`;
  const mot = (p, extra = []) => [['Strom', fmt(p.I, 2), 'A'], ['Spannung', fmt(p.v, 2), 'V'], ['Drehzahl', fmt(p.rpm, 0), 'U/min'],
    ['el. Leistung', fmt(p.pin, 1), 'W'], ['mech. Leistung', fmt(p.pout, 1), 'W'], ['Wirkungsgrad', fmt(p.eff * 100, 1), '%'], ...extra];
  const b = s.battery;
  $('#details').innerHTML = `<div class="details">
    ${t('Akku', [['Last', fmt(b.loadC, 2), 'C'], ['Spannung unter Last', fmt(b.vLoad, 2), 'V'], ['Nennspannung', fmt(b.vNom, 2), 'V'], ['Energie', fmt(b.energyWh, 1), 'Wh'],
      ['nutzbare Kapazität', fmt(b.usable_mAh, 0), 'mAh'], ['Ri Pack', fmt(b.riPack * 1000, 1), 'mΩ']])}
    ${t('Motor @ Schweben', mot(s.hover, [['Gas (linear)', fmt(s.hover.throttle * 100, 0), '%'], ['Schub/Motor', fmt(s.hover.thrust_g, 0), 'g'], ['Temperatur', fmt(s.hover.temp, 0), '°C'], ['spez. Schub', fmt(s.hover.thrust_g / s.hover.pin, 2), 'g/W']]))}
    ${t('Motor @ Vollgas', mot(s.max, [['Schub/Motor (statisch)', fmt(s.max.thrust_g, 0), 'g'], ['Temperatur', fmt(s.max.temp, 0), '°C']]))}
    ${t('Motor @ bester Wirkungsgrad', mot(s.opt))}
    ${t('Gesamt', [['Schwebe-Leistung', fmt(s.total.hoverPin, 0), 'W'], ['Vollgas-Leistung', fmt(s.total.maxPin, 0), 'W'], ['max. Schub', fmt(s.total.maxThrust_g, 0), 'g'],
      ['max. Zuladung', fmt(s.flight.payloadMax_g, 0), 'g'], ['Rotorfläche', fmt(s.discArea_dm2, 2), 'dm²'], ['Luftdichte', fmt(s.rho, 3), 'kg/m³']])}
    ${t('Flug', [['max. Neigung', fmt(s.flight.tiltMaxDeg, 0), '°'], ['max. Geschwindigkeit', fmt(s.flight.vmaxKmh, 0), 'km/h'], ['Steigrate', fmt(s.flight.roc, 1), 'm/s'],
      ['Reichweite (bei ~½ vmax)', fmt(s.flight.rangeKm, 1), 'km']])}
  </div>`;
}

// ---------- charts (plain canvas) ----------
function chart(cv, series, xLabel) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, L = 48, R = 48, T = 14, B = 34;
  c.clearRect(0, 0, W, H); c.font = '11px system-ui'; c.fillStyle = '#667';
  if (!series.length) return;
  const xs = series[0].pts.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const X = x => L + (x - x0) / (x1 - x0 || 1) * (W - L - R);
  c.strokeStyle = '#dde1e6'; c.strokeRect(L, T, W - L - R, H - T - B);
  for (let i = 0; i <= 5; i++) { const x = x0 + (x1 - x0) * i / 5; c.fillText(fmt(x, x1 - x0 < 10 ? 1 : 0), X(x) - 10, H - B + 14); }
  c.fillText(xLabel, W / 2 - 30, H - 6);
  series.forEach((s, si) => {
    const ys = s.pts.map(p => p[1]).filter(Number.isFinite), y1 = Math.max(...ys) * 1.05 || 1;
    const Y = y => H - B - y / y1 * (H - T - B);
    c.strokeStyle = s.color; c.lineWidth = 2; c.beginPath();
    s.pts.forEach(([x, y], i) => Number.isFinite(y) && (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.stroke();
    c.fillStyle = s.color; const ax = si === 0 ? 4 : W - R + 4;
    for (let i = 0; i <= 4; i++) c.fillText(fmt(y1 * i / 4, y1 < 10 ? 1 : 0), ax, Y(y1 * i / 4) + 4);
    c.fillText(s.label, si === 0 ? L + 6 : W - R - 6 - c.measureText(s.label).width, T + 14 + 0 * si);
  });
  c.lineWidth = 1;
}
function drawCharts(s) {
  const ct = $('#chart-throttle'), cp = $('#chart-payload');
  if (!s) { chart(ct, []); chart(cp, []); return; }
  const tc = s.curve;
  chart(ct, [{ label: 'Schub gesamt [g]', color: '#c62828', pts: tc.map(p => [p.throttle * 100, p.thrust_g * s.input.rotors]) },
             { label: 'Strom gesamt [A]', color: '#1565c0', pts: tc.map(p => [p.throttle * 100, p.Itotal]) }], 'Gas [%]');
  const pts = [];
  const maxPay = Math.max(50, s.flight.payloadMax_g);
  for (let i = 0; i <= 20; i++) {
    const pay = maxPay * i / 20, r = simulate({ ...s.input, auw_g: s.input.auw_g + pay });
    pts.push([pay, r.hover.feasible && r.hover.throttle <= 0.8 ? r.battery.flightHoverMin : NaN]);
  }
  chart(cp, [{ label: 'Schwebeflugzeit [min]', color: '#2e7d32', pts }], 'zusätzliche Zuladung [g] (bis 80 % Schwebegas)');
}

// ---------- persistence: share link + local saves ----------
function snapshot() {
  const s = { g: [$('#g-rotors').value, $('#g-coax').value, $('#g-gear').value, $('#g-design').value], env: [$('#env-elev').value, $('#env-temp').value, $('#env-qnh').value],
    misc: [$('#misc-pct').value, $('#misc-fixed').value], extras: state.extras, parts: {} };
  for (const card of $$('.card.part')) {
    const kind = card.dataset.kind, edits = {};
    for (const inp of $$('[data-f]', card)) if (inp.classList.contains('edited') || !state.parts[kind]?.id) if (inp.value !== '') edits[inp.dataset.f] = inp.value;
    for (const sel of $$('select[data-f]', card)) edits[sel.dataset.f] = sel.value;
    s.parts[kind] = { id: state.parts[kind]?.id, edits };
  }
  return s;
}
function restore(s) {
  [$('#g-rotors').value, $('#g-coax').value, $('#g-gear').value, $('#g-design').value = 'standard'] = s.g;
  [$('#env-elev').value, $('#env-temp').value, $('#env-qnh').value] = s.env;
  [$('#misc-pct').value, $('#misc-fixed').value] = s.misc || [5, ''];
  state.extras = s.extras || []; renderExtras();
  for (const card of $$('.card.part')) { const p = s.parts?.[card.dataset.kind]; if (p) card._set(p.id, p.edits); }
  recompute();
}
let hashTimer;
function saveHash() { clearTimeout(hashTimer); hashTimer = setTimeout(() => history.replaceState(null, '', '#' + btoa(unescape(encodeURIComponent(JSON.stringify(snapshot()))))), 300); }
function loadHash() { try { if (location.hash.length > 2) { restore(JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(1)))))); return true; } } catch (e) { console.warn('bad link', e); } return false; }

function initActions() {
  $('#btn-share').onclick = async () => { saveHash(); await new Promise(r => setTimeout(r, 350)); await navigator.clipboard?.writeText(location.href); $('#btn-share').textContent = 'Link kopiert ✓'; setTimeout(() => $('#btn-share').textContent = 'Link zu dieser Konfiguration kopieren', 1500); };
  const fillSaved = () => { const saved = JSON.parse(localStorage.getItem(LS_SAVED) || '{}'); $('#saved-configs').innerHTML = '<option value="">gespeicherte Konfigurationen…</option>' + Object.keys(saved).map(k => `<option>${k}</option>`).join(''); };
  $('#btn-save').onclick = () => { const name = prompt('Name der Konfiguration?'); if (!name) return; const saved = JSON.parse(localStorage.getItem(LS_SAVED) || '{}'); saved[name] = snapshot(); localStorage.setItem(LS_SAVED, JSON.stringify(saved)); fillSaved(); };
  $('#saved-configs').onchange = e => { const saved = JSON.parse(localStorage.getItem(LS_SAVED) || '{}'); if (saved[e.target.value]) restore(saved[e.target.value]); };
  fillSaved();
  for (const id of ['g-rotors', 'g-design', 'g-coax', 'g-gear', 'env-elev', 'env-temp', 'env-qnh', 'misc-pct', 'misc-fixed']) $('#' + id).addEventListener('input', recompute);
}

// ---------- library ----------
const FIELD_LABELS = { brand: 'Marke', model: 'Modell', source: 'Quelle (URL)' };
function initLibrary() {
  $('#lib-kind').innerHTML = Object.entries(KINDS).map(([k, d]) => `<option value="${k}">${d.label} (${db[k].length})</option>`).join('');
  const render = () => {
    const kind = $('#lib-kind').value, cols = KINDS[kind].cols, q = $('#lib-search').value.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = db[kind].filter(p => q.every(w => JSON.stringify(p).toLowerCase().includes(w)));
    $('#lib-table').innerHTML = `<thead><tr><th>Teil</th>${cols.map(c => `<th>${c}</th>`).join('')}<th>Quelle</th></tr></thead><tbody>` +
      rows.map(p => `<tr><td>${KINDS[kind].name(p)}${p.custom ? '<span class="tag custom">eigen</span>' : ''}</td>${cols.map(c => `<td>${p[c] ?? ''}</td>`).join('')}
        <td>${p.source ? `<a href="${p.source}" target="_blank" rel="noopener">↗</a>` : ''}</td></tr>`).join('') + '</tbody>';
    $('#custom-fields').innerHTML = ['brand', 'model', ...cols, 'source'].map(c => `<label>${FIELD_LABELS[c] || c}<input name="${c}" ${['brand', 'model'].includes(c) ? 'required' : ''}></label>`).join('');
    renderCustomList();
  };
  $('#lib-kind').onchange = render; $('#lib-search').oninput = render;
  const formPart = () => {
    const kind = $('#lib-kind').value, p = {};
    for (const inp of $$('#custom-fields input')) if (inp.value !== '') p[inp.name] = num(inp.value) ?? inp.value;
    p.id = 'custom-' + `${p.brand}-${p.model}`.toLowerCase().replace(/[^a-z0-9.]+/g, '-');
    return { kind, p };
  };
  $('#custom-form').onsubmit = e => {
    e.preventDefault(); const { kind, p } = formPart();
    const custom = JSON.parse(localStorage.getItem(LS_CUSTOM) || '{}'); (custom[kind] ||= []).push(p);
    localStorage.setItem(LS_CUSTOM, JSON.stringify(custom)); location.reload();
  };
  $('#custom-issue').onclick = () => {
    const { kind, p } = formPart(); delete p.id;
    const body = `Neues Teil für \`data/${kind}.json\`:\n\n\`\`\`json\n${JSON.stringify(p, null, 2)}\n\`\`\`\n\nBitte Link zum Herstellerdatenblatt in \`source\` angeben.`;
    window.open(`${REPO}/issues/new?labels=neues-teil&title=${encodeURIComponent(`Neues Teil: ${p.brand || ''} ${p.model || ''}`)}&body=${encodeURIComponent(body)}`, '_blank');
  };
  $('#custom-export').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([localStorage.getItem(LS_CUSTOM) || '{}'], { type: 'application/json' }));
    a.download = 'meine-teile.json'; a.click();
  };
  $('#custom-import').onchange = async e => {
    const add = JSON.parse(await e.target.files[0].text()), custom = JSON.parse(localStorage.getItem(LS_CUSTOM) || '{}');
    for (const k of Object.keys(KINDS)) if (Array.isArray(add[k])) custom[k] = [...(custom[k] || []), ...add[k]];
    localStorage.setItem(LS_CUSTOM, JSON.stringify(custom)); location.reload();
  };
  render();
}
function renderCustomList() {
  const custom = JSON.parse(localStorage.getItem(LS_CUSTOM) || '{}');
  const items = Object.entries(custom).flatMap(([k, l]) => l.map((p, i) => ({ k, i, p })));
  $('#custom-list').innerHTML = items.length ? '<ul>' + items.map(({ k, i, p }) => `<li>${KINDS[k].label}: ${KINDS[k].name(p)} <button class="small" data-k="${k}" data-i="${i}">löschen</button></li>`).join('') + '</ul>' : '<p class="src">noch keine</p>';
  for (const b of $$('#custom-list button')) b.onclick = () => { custom[b.dataset.k].splice(+b.dataset.i, 1); localStorage.setItem(LS_CUSTOM, JSON.stringify(custom)); location.reload(); };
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
  $('#repo-link').href = REPO + '/issues';
  $('#about').innerHTML = aboutHtml;
  await loadDB();
  initPartCards(); initExtras(); initActions(); initLibrary();
  if (!loadHash()) restore(DEFAULTS.example(db));
}
boot();
