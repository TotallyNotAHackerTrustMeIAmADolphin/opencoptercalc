// Defaults and estimates for values manufacturers rarely publish. Every estimate is shown as such in the UI.
import { K } from './physics.js';
import { t, locale } from './i18n.js';

export const DEFAULTS = {
  cellVoltage: { LiPo: 3.7, LiHV: 3.8, 'Li-Ion': 3.6 },
  cellVoltageFull: { LiPo: 4.2, LiHV: 4.35, 'Li-Ion': 4.2 }, // charge end voltage: charge state "full"
  // Classic 450 quad; pick by predicate so new parts in the DB don't hijack the example.
  example(db) {
    const find = (kind, ok) => (db[kind].find(ok) || db[kind][0])?.id;
    return {
      g: ['4', 'flat', '1'], env: ['500', '25', '1013'], misc: ['5', ''], extras: [],
      parts: {
        frames: { id: find('frames', p => /F450/i.test(p.model)) },
        motors: { id: find('motors', p => /MN2212/i.test(p.model) && p.kv === 920) },
        props: { id: find('props', p => p.diameter_in === 10 && p.pitch_in === 4.5) },
        batteries: { id: find('batteries', p => p.chemistry === 'LiPo' && p.cells_s === 4 && p.capacity_mAh >= 3000 && p.capacity_mAh <= 5000) },
        escs: { id: find('escs', p => (p.motorsPerUnit || 1) === 1 && p.contCurrent_A >= 20 && p.contCurrent_A <= 40) },
      },
    };
  },
};

// Pack resistance is seldom published. LiPo, empirical: Ri[Ω] ≈ 13.5 / capacity[mAh] per cell.
// Li-Ion round cells are ~4x worse per Ah (Molicel P42A ≈ 18 mΩ DC at 4.2 Ah, Samsung 40T ≈ 13 mΩ at 4 Ah).
export const estimateCellRi = (cell_mAh, chem) => cell_mAh ? +((chem === 'Li-Ion' ? 60 : 13.5) / cell_mAh).toFixed(4) : null;
// ESC on-resistance (FETs + wiring) ≈ 0.25 / continuous current [Ω].
export const estimateEscRi = cont_A => cont_A ? +(0.25 / cont_A).toFixed(4) : null;
// Motor Rm and Io (at 10 V): least-squares fit in log space over the motors in data/motors.json that publish them
// (Rm: 195 motors, typical error ±40 %; Io: 125 motors, ±55 %). Only used when the manufacturer gives no value.
export const estimateMotorRm = (kv, g) => kv && g ? +(1.108e5 * kv ** -1.263 * g ** -1.340).toFixed(4) : null;
export const estimateMotorIo = (kv, g) => kv && g ? +(5.805e-6 * kv ** 1.111 * g ** 1.050).toFixed(2) : null;

// Prop power/thrust factors when the part has none of its own: one set for all props, carbon slightly stiffer/costlier.
// Regression over 212 props measured on test stands (leave-one-prop-out CV:
// tConst error 17.6 % -> 14.5 %, pConst 19.9 % -> 16.3 %); D clamped to the measured range.
// Both scaled by 1.10 (tConst) and 1.10^1.5 (pConst, same figure of merit): 10.6k miniquadtestbench rows show generic Ct about 10 % low.
// Above 7" a size correction exp(a·h + b·h² + c·h·cf + d·h·ln(pd/0.45)), h = max(0, ln(D/7)), fitted to torque/thrust stands
// and maker tables (docs/model-research.md); tConst refitted Dec 16 2026 on a larger test-stand database; pConst refitted to the figure of merit (power at a given
// thrust) instead of Cp. Also shown on the Model tab.
const PG = {
  t: { k: 1.656, pd: -0.163, D: -0.210, cf: 0.167, h: [0.104, 0.103, -0.179, 0.293] },
  p: { k: 2.866, pd: 0.045, D: -0.343, cf: 0.155, h: [-0.212, 0.268, -0.169, 0.081] },
};
export function propDefaults(p) {
  const D = Math.min(40, Math.max(3, p.diameter_in || 10)), pd = (p.pitch_in || D * 0.45) / D;
  const cf = /carbon/i.test(p.material || '') ? 1 : 0;
  const h = Math.max(0, Math.log(D / 7)), x = [h, h * h, h * cf, h * Math.log(pd / 0.45)];
  const f = c => c.k * pd ** c.pd * D ** c.D * Math.exp(c.cf * cf + c.h.reduce((s, b, i) => s + b * x[i], 0));
  return { tConst: +f(PG.t).toFixed(3), pConst: +(f(PG.p) / Math.max(1, 1.766 * (D / 5) ** -0.49)).toFixed(3) };
}

// Formulas for the Model tab as native MathML (rendered by all current browsers), numbers with the page's decimal separator.
const F = (() => {
  const t_ = k => t('math.' + k), sym = { batt: t_('batt'), u: t_('usable'), climb: t_('climb'), W: t_('drag'), cw: t_('dragCoeff'), cool: t_('cooling'), cell: t_('cell'), air: t_('air'), coax: t_('coax') };
  const dec = (1.5).toLocaleString(locale)[1];
  const n = x => { const s = String(x).replace('.', dec); return s[0] === '-' ? `<mrow><mo>−</mo><mn>${s.slice(1)}</mn></mrow>` : `<mn>${s}</mn>`; };
  const i = (s, sub) => sub == null ? `<mi>${s}</mi>` : `<msub><mi>${s}</mi>${typeof sub === 'number' ? `<mn>${sub}</mn>` : `<mi>${sub}</mi>`}</msub>`;
  const o = s => `<mo>${s}</mo>`, r = (...a) => `<mrow>${a.join('')}</mrow>`, u = s => `<mspace width=".25em"/><mi mathvariant="normal">${s}</mi>`;
  const fr = (a, b) => `<mfrac>${r(a)}${r(b)}</mfrac>`, sup = (a, b) => `<msup>${r(a)}${r(b)}</msup>`, sq = a => `<msqrt>${a}</msqrt>`;
  const p = a => r(o('('), a, o(')')), dot = o('·'), eq = o('='), ap = o('≈'), sp = `${o(',')}<mspace width="1.5em"/>`, mg = r(i('m'), dot, i('g'));
  const fn = f => `<mi>${f}</mi><mo>&#x2061;</mo><mspace width=".17em"/>`; // Chrome adds no space after cos/sin/tan by itself
  const m = (...rows) => rows.map(x => `<math display="block">${x}</math>`).join('\n');
  return {
    air: m(r(i('p'), eq, i('QNH'), dot, sup(p(r(n(1), o('−'), n(2.256), dot, sup(n(10), n(-5)), dot, i('h'))), n(5.256))),
      r(i('ρ'), eq, fr(i('p'), r(n(287.05), dot, i('T'))))),
    prop: m(r(i('C', 't'), eq, n(K.ct0), dot, i('TConst'), dot, sup(p(fr(i('H'), i('D'))), fr(n(2), n(3))), dot, sup(p(fr(i('B'), n(2))), n(K.bladeExpCt))),
      r(i('FM'), eq, fr(r(n(K.fm0), dot, sup(i('TConst'), n(1.5))), i('PConst'))),
      r(i('T'), eq, i('C', 't'), dot, i('ρ'), dot, sup(i('n'), n(2)), dot, sup(i('D'), n(4)))),
    propGen: (() => {
      const pd = p(fr(i('H'), i('D'))), x = [i('h'), sup(i('h'), n(2)), r(i('h'), dot, i('c')), r(i('h'), dot, fn('ln'), p(fr(i('H'), r(n(0.45), dot, i('D')))))];
      const ex = c => r(...[[c.cf, i('c')], ...c.h.map((b, k) => [b, x[k]])].map(([b, v], k) => r(k ? o(b < 0 ? '−' : '+') : '', n(k ? Math.abs(b) : b), dot, v)));
      const one = (name, c) => r(i(name), eq, n(c.k), dot, sup(pd, n(c.pd)), dot, sup(i('D'), n(c.D)), dot, fn('exp'), p(ex(c)));
      return m(one('TConst', PG.t), r(one('PConst', PG.p), o('/'), i('s')),
        r(i('h'), eq, fn('max'), p(r(n(0), o(','), fn('ln'), fr(i('D'), r(n(7), u('in'))))), sp, i('s'), eq, fn('max'), p(r(n(1), o(','), n(1.766), dot, sup(p(fr(i('D'), n(5))), n(-0.49))))),
        r(i('c'), eq, n(1), `<mspace width=".25em"/><mtext>${t_('carbon')}</mtext>`));
    })(),
    hover: m(r(i('T'), eq, fr(mg, i('N')), sp, i('P'), eq, fr(sup(i('T'), fr(n(3), n(2))), r(i('FM'), dot, sq(r(n(2), i('ρ'), i('A'))))))),
    esc: m(r(i('I', 'm'), eq, fr(i('Q'), i('K', 't')), o('+'), i('I', 0), sp, i('U', 'm'), eq, fr(i('n'), i('Kv')), o('+'), i('I', 'm'), dot, i('R')),
      r(i('d', 'eff'), eq, fr(i('U', 'm'), i('U', sym.batt)), sp, i('I', sym.batt), eq, i('d', 'eff'), dot, i('I', 'm'))),
    duty: m(r(i('d', 'eff'), eq, i('d'), dot, p(r(n(1), o('−'), n(K.dutyLoss), dot, sup(i('d'), n(K.dutyExp)))))),
    motor: m(r(i('R'), eq, i('R', 'm'), dot, n(K.rmFactor), sp, i('I', '0,eff'), eq, i('I', 0), dot, n(K.ioFactor))),
    motorEst: m(r(i('R', 'm'), ap, n(1.108), dot, sup(n(10), n(5)), dot, sup(i('Kv'), n(-1.263)), dot, sup(i('m'), n('-1.340')), u('Ω')),
      r(i('I', 0), o('('), n(10), u('V'), o(')'), ap, n(5.805), dot, sup(n(10), n(-6)), dot, sup(i('Kv'), n(1.111)), dot, sup(i('m'), n('1.050')), u('A'))),
    temp: m(r(i('ϑ'), eq, i('ϑ', sym.air), o('+'), i('P', 'V'), dot, i('R', 'th')),
      r(i('R', 'th'), eq, n(K.rth), u('K/W'), dot, sup(p(fr(r(n(64), u('g')), i('m'))), n(K.rthMassExp)), dot, i('k', sym.cool))),
    batt: m(r(i('t'), eq, fr(i('C', sym.u), i('I'))),
      r(i('R', 'i'), ap, fr(n(13.5), i('C', sym.cell)), u('Ω'), sp, i('R', 'i'), ap, fr(n(60), i('C', sym.cell)), u('Ω'))),
    perf: m(r(fn('cos'), i('α', 'max'), eq, fr(mg, r(n(K.usableThrust), dot, i('T', 0)))),
      r(i('T'), p(i('v')), eq, i('T', 0), dot, sup(p(r(n(1), o('−'), fr(i('v'), i('v', 0)))), n(2))),
      r(i('v', sym.climb), eq, i('v', 0), dot, p(r(n(1), o('−'), sq(fr(mg, i('T', 0))))))),
    drag: m(r(i('F', sym.W), eq, fr(n(1), n(2)), i('ρ'), sup(i('v'), n(2)), i('c', sym.cw), i('A'), sp, i('c', sym.cw), i('A'), eq, n(K.cdA0), u('m²'), dot, sup(i('b'), n(2)), dot, i('k', 'B'))),
    cruise: m(r(fn('tan'), i('α'), eq, fr(i('F', sym.W), mg), sp, i('T'), eq, fr(sq(r(sup(p(mg), n(2)), o('+'), sup(i('F', sym.W), n(2)))), i('N'))),
      r(i('v', 'i'), eq, fr(`<msubsup><mi>v</mi><mi>h</mi><mn>2</mn></msubsup>`, sq(r(sup(p(r(i('V'), fn('cos'), i('α'))), n(2)), o('+'), sup(p(r(i('V'), fn('sin'), i('α'), o('+'), i('v', 'i'))), n(2)))))),
      r(i('P'), eq, i('κ'), dot, i('T'), dot, p(r(i('v', 'i'), o('+'), i('V'), fn('sin'), i('α'))), o('+'), i('P', 0), dot, p(r(n(1), o('+'), n(K.profileK), dot, sup(i('μ'), n(2)))), sp, i('κ'), eq, n(K.kappa))),
    coax: m(r(i('FM', sym.coax), eq, fr(i('FM'), n(K.coaxPower)), sp, fr(i('T', sym.coax), i('T')), eq, sup(n(K.coaxPower), r(o('−'), fr(n(2), n(3)))), ap, n(+(K.coaxPower ** (-2 / 3)).toFixed(2)))),
    duct: m(r(i('FM', 'duct'), eq, fr(i('FM'), n(K.ductPower)))),
  };
})();

// The Model tab: text from the catalog, formulas and constants filled in.
export const aboutHtml = () => t('about.html', {
  ...Object.fromEntries(Object.entries(F).map(([k, v]) => ['f_' + k, v])),
  staticCt: K.staticCt, staticCp: K.staticCp, dutyLoss: K.dutyLoss, dutyLossLowKv: K.dutyLossLowKv, dutyKvLow: K.dutyKvLow, dutyKvHigh: K.dutyKvHigh, fmReRef: K.fmReRef, fmReExp: K.fmReExp, fmReMin: K.fmReMin, ocvFull: K.cellOcv.full, ocvNormal: K.cellOcv.normal, ocvLow: K.cellOcv.low,
  mixPct: K.mixFactor * 100, usablePct: K.usableThrust * 100, zeroThrust: K.zeroThrust, coaxPct: Math.round((K.coaxPower - 1) * 100),
  ductPct: Math.round((1 - K.ductPower) * 100), ductDrag: K.design.ducted,
});
