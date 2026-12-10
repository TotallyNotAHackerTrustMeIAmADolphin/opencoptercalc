// Defaults and estimates for values manufacturers rarely publish. Every estimate is shown as such in the UI.
import { K } from './physics.js';
import { lang } from './i18n.js';

export const DEFAULTS = {
  cellVoltage: { LiPo: 3.7, LiHV: 3.8, 'Li-Ion': 3.6 },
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

// Pack resistance is seldom published. LiPo fit to Referenzrechner: Ri[Ω] ≈ 13.5 / capacity[mAh] per cell.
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
export function propDefaults(p) {
  const D = Math.min(40, Math.max(3, p.diameter_in || 10)), pd = (p.pitch_in || D * 0.45) / D;
  const cf = /carbon/i.test(p.material || '') ? 1 : 0;
  return {
    tConst: +(1.487 * pd ** -0.163 * D ** -0.210 * Math.exp(0.167 * cf)).toFixed(3),
    pConst: +(2.440 * pd ** 0.045 * D ** -0.343 * Math.exp(0.155 * cf)).toFixed(3),
  };
}

// Formulas for the Rechenmodell tab as native MathML (rendered by all current browsers), numbers with the page's decimal separator.
const F = (() => {
  const en = lang === 'en', t = en ? { batt: 'batt', u: 'usable', climb: 'climb', W: 'D', cw: 'd', cool: 'c', cell: 'cell', air: 'air', coax: 'coax' }
    : { batt: 'Akku', u: 'nutz', climb: 'steig', W: 'W', cw: 'w', cool: 'K', cell: 'Zelle', air: 'Luft', coax: 'koax' };
  const n = x => { const s = String(x).replace('.', en ? '.' : ','); return s[0] === '-' ? `<mrow><mo>−</mo><mn>${s.slice(1)}</mn></mrow>` : `<mn>${s}</mn>`; };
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
    hover: m(r(i('T'), eq, fr(mg, i('N')), sp, i('P'), eq, fr(sup(i('T'), fr(n(3), n(2))), r(i('FM'), dot, sq(r(n(2), i('ρ'), i('A'))))))),
    esc: m(r(i('I', 'm'), eq, fr(i('Q'), i('K', 't')), o('+'), i('I', 0), sp, i('U', 'm'), eq, fr(i('n'), i('Kv')), o('+'), i('I', 'm'), dot, i('R')),
      r(i('d', 'eff'), eq, fr(i('U', 'm'), i('U', t.batt)), sp, i('I', t.batt), eq, i('d', 'eff'), dot, i('I', 'm'))),
    duty: m(r(i('d', 'eff'), eq, i('d'), dot, p(r(n(1), o('−'), n(K.dutyLoss), dot, sup(i('d'), n(K.dutyExp)))))),
    motor: m(r(i('R'), eq, i('R', 'm'), dot, n(K.rmFactor), sp, i('I', '0,eff'), eq, i('I', 0), dot, n(K.ioFactor))),
    motorEst: m(r(i('R', 'm'), ap, n(1.108), dot, sup(n(10), n(5)), dot, sup(i('Kv'), n(-1.263)), dot, sup(i('m'), n('-1.340')), u('Ω')),
      r(i('I', 0), o('('), n(10), u('V'), o(')'), ap, n(5.805), dot, sup(n(10), n(-6)), dot, sup(i('Kv'), n(1.111)), dot, sup(i('m'), n('1.050')), u('A'))),
    temp: m(r(i('ϑ'), eq, i('ϑ', t.air), o('+'), i('P', 'V'), dot, i('R', 'th')),
      r(i('R', 'th'), eq, n(K.rth), u('K/W'), dot, sup(p(fr(r(n(64), u('g')), i('m'))), n(K.rthMassExp)), dot, i('k', t.cool))),
    batt: m(r(i('t'), eq, fr(i('C', t.u), i('I'))),
      r(i('R', 'i'), ap, fr(n(13.5), i('C', t.cell)), u('Ω'), sp, i('R', 'i'), ap, fr(n(60), i('C', t.cell)), u('Ω'))),
    perf: m(r(fn('cos'), i('α', 'max'), eq, fr(mg, r(n(K.usableThrust), dot, i('T', 0)))),
      r(i('T'), p(i('v')), eq, i('T', 0), dot, sup(p(r(n(1), o('−'), fr(i('v'), i('v', 0)))), n(2))),
      r(i('v', t.climb), eq, i('v', 0), dot, p(r(n(1), o('−'), sq(fr(mg, i('T', 0))))))),
    drag: m(r(i('F', t.W), eq, fr(n(1), n(2)), i('ρ'), sup(i('v'), n(2)), i('c', t.cw), i('A'), sp, i('c', t.cw), i('A'), eq, n(K.cdA0), u('m²'), dot, sup(i('b'), n(2)), dot, i('k', 'B'))),
    cruise: m(r(fn('tan'), i('α'), eq, fr(i('F', t.W), mg), sp, i('T'), eq, fr(sq(r(sup(p(mg), n(2)), o('+'), sup(i('F', t.W), n(2)))), i('N'))),
      r(i('v', 'i'), eq, fr(`<msubsup><mi>v</mi><mi>h</mi><mn>2</mn></msubsup>`, sq(r(sup(p(r(i('V'), fn('cos'), i('α'))), n(2)), o('+'), sup(p(r(i('V'), fn('sin'), i('α'), o('+'), i('v', 'i'))), n(2)))))),
      r(i('P'), eq, i('κ'), dot, i('T'), dot, p(r(i('v', 'i'), o('+'), i('V'), fn('sin'), i('α'))), o('+'), i('P', 0), dot, p(r(n(1), o('+'), n(K.profileK), dot, sup(i('μ'), n(2)))), sp, i('κ'), eq, n(K.kappa))),
    coax: m(r(i('FM', t.coax), eq, fr(i('FM'), n(K.coaxPower)), sp, fr(i('T', t.coax), i('T')), eq, sup(n(K.coaxPower), r(o('−'), fr(n(2), n(3)))), ap, n(+(K.coaxPower ** (-2 / 3)).toFixed(2)))),
    duct: m(r(i('FM', 'duct'), eq, fr(i('FM'), n(K.ductPower)))),
  };
})();

const aboutHtmlDe = `
<h2>So rechnet OpenCopterCalc</h2>
<p>Alle Formeln stehen in <code>js/physics.js</code>. Die Konstanten wurden gegen Referenzrechnungen von Referenzrechner abgeglichen
(<code>tests/reference-cases.json</code>, Abweichungstabelle in der README). Code und Daten von Referenzrechner werden nicht verwendet.</p>
<h3>Wie genau ist das?</h3>
<p>Verglichen mit 128 Prüfstandspunkten aus Herstellermessungen (<code>node tests/thrust-validate.mjs</code>, Stand Dezember 2026):</p>
<ul>
<li>Schub und Strom liegen typisch 12 % daneben (Median), Drehzahl 7 %. Bei Vollgas etwas besser (ca. 10 %), bei Teillast etwas schlechter (ca. 13 %).</li>
<li>Nur rund 60 % der Punkte liegen innerhalb ±15 %. Die großen Ausreißer (20 bis 80 %) sind fast alle Großmotoren mit 29- bis 36-Zoll-Props.
Kleine und mittlere Kopter liegen meist bei 5 bis 15 %.</li>
<li>Mit Referenzrechner stimmen Schwebestrom, Drehzahl und Schub/Gewicht auf 1 bis 6 % überein (<code>npm run compare</code>).
Das zeigt nur, dass beide Rechner gleich rechnen, nicht, dass sie richtig liegen.</li>
<li>Für die Flugzeit gibt es noch keine echten Flugmessungen im Repo; die Literatur erwartet etwa ±10 %, für die Reichweite ±20 bis 30 %
(hängt stark am geschätzten Luftwiderstand). Herstellerangaben sind oft geschönt, die echte Abweichung kann also auch anders aussehen.</li>
</ul>
<h3>1. Luft</h3>
<p>Dichte ρ aus Flugplatzhöhe h [m], Lufttemperatur T [K] und QNH (Standardatmosphäre):</p>
${F.air}
<h3>2. Propeller</h3>
<p>Schubbeiwert C<sub>t</sub> aus Steigung H, Durchmesser D und Blattzahl B, Gütegrad FM, Schub T bei Drehzahl n:</p>
${F.prop}
<h3>3. Schwebeflug</h3>
<p>Schub je Rotor aus Abfluggewicht m·g und Rotorzahl N, Wellenleistung nach Strahltheorie (Rotorfläche A):</p>
${F.hover}
<p>Die Drehzahl folgt aus demselben Schubbeiwert wie bei Vollgas (C<sub>t</sub>·${K.staticCt}): Prüfstände messen bei Teil- und Vollgas denselben Wert. Referenzrechner rechnet im Schwebeflug mit 25 % mehr Schub je Drehzahl.
Der Regler arbeitet mit PWM. Motorstrom aus Drehmoment Q, Motorspannung, effektiver Tastgrad und Akkustrom:</p>
${F.esc}
<p>Gas d folgt aus d<sub>eff</sub>, ein kleiner Restverlust des Reglers bei Vollgas:</p>
${F.duty}
<h3>4. Vollgas</h3>
<p>Akkuspannung minus Spannungsabfall in Akku (R<sub>i</sub>) und Regler, davon wirksam (1 − ${K.dutyLoss}). Die Drehzahl ergibt sich aus dem Gleichgewicht
von Motor- und Propellermoment (statische Beiwerte: C<sub>t</sub>·${K.staticCt}, C<sub>p</sub>·${K.staticCp}).</p>
<h3>5. Motor</h3>
<p>Widerstand (Regler, Zuleitungen, warmes Kupfer) und Leerlaufstrom, unabhängig von der Drehzahl:</p>
${F.motor}
<p>Beide Faktoren sind an 210 Prüfstandsläufe einer Prüfstandsdatenbank angepasst (Drehzahl und Strom bei Voll- und Halbgas): Reale Antriebe verlieren rund 1,6-mal so viel, wie die Datenblattwerte erwarten lassen.
Fehlen R<sub>m</sub> oder I<sub>0</sub>, werden sie aus Kv und Motorgewicht m [g] geschätzt, angepasst an alle Motoren der Datenbank mit Herstellerwerten (±40 % bzw. ±55 %):</p>
${F.motorEst}
<p>Temperatur aus Lufttemperatur, Verlustleistung P<sub>V</sub> und Wärmewiderstand R<sub>th</sub> (k<sub>K</sub> = Kühlfaktor):</p>
${F.temp}
<h3>6. Akku</h3>
<p>Leerlaufspannung je Zelle: voll ${K.cellOcv.full} V, normal ${K.cellOcv.normal} V, tief ${K.cellOcv.low} V (bezogen auf 3,7 V Nennspannung).
Flugzeit aus nutzbarer Kapazität (max. Entladung) und Strom. Gemischt: Schwebestrom + ${K.mixFactor * 100} % der Reserve bis Vollgas.
Fehlt der Innenwiderstand, wird er aus der Zellkapazität C<sub>Zelle</sub> [mAh] geschätzt (LiPo, Li-Ion-Rundzellen):</p>
${F.batt}
<p>Zusätzlich simuliert die Entladung bei konstanter Schwebeleistung die Leerlaufspannung und den Innenwiderstand über dem Ladezustand
(Zellmodell nach Chen &amp; Rincón-Mora 2006). Daraus ergeben sich eine zweite Flugzeit und die Zellspannung unter Last am Ende.</p>
<h3>7. Gewicht</h3>
<p>Das Abfluggewicht ist die Summe aller Posten in der Tabelle. Es gibt keine versteckten Zuschläge.
Der einzige geschätzte Posten ist „Kabel, Stecker, Schrauben“ (Standard 5 % der Teile), und den kannst du überschreiben.</p>
<h3>8. Flugleistung</h3>
<p>Nutzbarer Schub = ${K.usableThrust * 100} % des statischen Vollgasschubs T<sub>0</sub>. Der Propellerschub fällt mit der Anströmung v,
Nullschub bei v<sub>0</sub> = ${K.zeroThrust} × Steigungsgeschwindigkeit (APC-Messdaten: ≈ 1,3). Max. Neigung, Schub über v und Steigrate:</p>
${F.perf}
<p>Höchstgeschwindigkeit: Schubüberschuss = Luftwiderstand, mit Achsabstand b [m] und Bauformfaktor k<sub>B</sub>:</p>
${F.drag}
<h3>9. Reiseflug, Reichweite, Ausdauer</h3>
<p>Für jede Geschwindigkeit V: Neigung α aus Widerstand F<sub>W</sub> und Gewicht, Schub je Rotor, induzierte Geschwindigkeit v<sub>i</sub> aus der Glauert-Gleichung
(v<sub>h</sub> im Schwebeflug) und Wellenleistung mit Fortschrittsgrad μ:</p>
${F.cruise}
<p>P<sub>0</sub> ist so gewählt, dass P(0) die Schwebeleistung ergibt. Die elektrische Seite läuft über dasselbe Motor- und Reglermodell wie beim Schweben.
Beste Ausdauer liegt beim kleinsten Strom, beste Reichweite beim größten V/Strom. Zur Einordnung: Bauersfeld &amp; Scaramuzza (2022) finden dort
≈ 0,91× bzw. ≈ 1,09× die Schwebeleistung.</p>
<h3>10. Koaxial</h3>
<p>Der untere Rotor läuft im Abwind des oberen. Ein Koax-Paar braucht für denselben Schub ${Math.round((K.coaxPower - 1) * 100)} % mehr Leistung
(Brazinskas et al. 2016). Bei gleicher Leistung liefert es entsprechend weniger statischen Schub:</p>
${F.coax}
<p><b>Ducts (Bauform „mit Ducts“):</b> umgekehrt, für denselben Schub ${Math.round((1 - K.ductPower) * 100)} % weniger Leistung,
und ${K.design.ducted}-facher Luftwiderstand. Ein idealer Duct spart nach Impulstheorie 29 %; kurze Whoop-Ducts mit Spalt erreichen deutlich weniger.
Der Wert ist angenommen, nicht gemessen: eine saubere Messung mit und ohne Duct an Whoop-Props haben wir nicht gefunden.</p>
${F.duct}
<p>Quellen und Hintergrund: <code>docs/rechenmodell-research.md</code>.</p>
`;

const aboutHtmlEn = `
<h2>How OpenCopterCalc calculates</h2>
<p>All formulas are in <code>js/physics.js</code>. The constants were matched against Referenzrechner reference calculations
(<code>tests/reference-cases.json</code>, deviation table in the README). No Referenzrechner code or data is used.</p>
<h3>How accurate is it?</h3>
<p>Compared with 128 test-stand points from manufacturer measurements (<code>node tests/thrust-validate.mjs</code>, as of December 2026):</p>
<ul>
<li>Thrust and current are typically 12 % off (median), rpm 7 %. Somewhat better at full throttle (about 10 %), somewhat worse at part throttle (about 13 %).</li>
<li>Only about 60 % of the points are within ±15 %. The big outliers (20 to 80 %) are almost all large motors with 29 to 36 inch props.
Small and mid-size copters are mostly 5 to 15 % off.</li>
<li>Against Referenzrechner, hover current, rpm and thrust/weight agree within 1 to 6 % (<code>npm run compare</code>).
That only shows both calculators compute the same way, not that they are right.</li>
<li>For flight time there are no real flight measurements in the repo yet; the literature expects about ±10 %, for range ±20 to 30 %
(it depends heavily on the estimated drag). Manufacturer data is often optimistic, so the real error may look different.</li>
</ul>
<h3>1. Air</h3>
<p>Density ρ from field elevation h [m], air temperature T [K] and QNH (standard atmosphere):</p>
${F.air}
<h3>2. Propeller</h3>
<p>Thrust coefficient C<sub>t</sub> from pitch H, diameter D and blade count B, figure of merit FM, thrust T at speed n:</p>
${F.prop}
<h3>3. Hover</h3>
<p>Thrust per rotor from takeoff weight m·g and rotor count N, shaft power from momentum theory (rotor disc area A):</p>
${F.hover}
<p>The speed follows from the same thrust coefficient as at full throttle (C<sub>t</sub>·${K.staticCt}): test stands measure the same value at part and full throttle. Referenzrechner uses 25 % more thrust per rpm in hover.
The ESC works with PWM. Motor current from torque Q, motor voltage, effective duty and battery current:</p>
${F.esc}
<p>Throttle d follows from d<sub>eff</sub>, a small remaining ESC loss at full throttle:</p>
${F.duty}
<h3>4. Full throttle</h3>
<p>Battery voltage minus the voltage drop in the battery (R<sub>i</sub>) and ESC, of which (1 − ${K.dutyLoss}) is effective. The speed follows from the balance
of motor and prop torque (static coefficients: C<sub>t</sub>·${K.staticCt}, C<sub>p</sub>·${K.staticCp}).</p>
<h3>5. Motor</h3>
<p>Resistance (ESC, leads, warm copper) and no-load current, independent of speed:</p>
${F.motor}
<p>Both factors are fitted to 210 test-stand runs from a test-stand database (rpm and current at full and half throttle): real drives lose about 1.6 times what the datasheet values suggest.
If R<sub>m</sub> or I<sub>0</sub> are missing, they are estimated from Kv and motor weight m [g], fitted to all motors in the database with manufacturer values (±40 % and ±55 %):</p>
${F.motorEst}
<p>Temperature from air temperature, power loss P<sub>V</sub> and thermal resistance R<sub>th</sub> (k<sub>c</sub> = cooling factor):</p>
${F.temp}
<h3>6. Battery</h3>
<p>Open-circuit voltage per cell: full ${K.cellOcv.full} V, normal ${K.cellOcv.normal} V, low ${K.cellOcv.low} V (relative to 3.7 V nominal).
Flight time from usable capacity (max. discharge) and current. Mixed: hover current + ${K.mixFactor * 100} % of the reserve up to full throttle.
If the internal resistance is missing, it is estimated from the cell capacity C<sub>cell</sub> [mAh] (LiPo, Li-Ion round cells):</p>
${F.batt}
<p>In addition, the discharge at constant hover power is simulated with open-circuit voltage and internal resistance over the state of charge
(cell model after Chen &amp; Rincón-Mora 2006). This gives a second flight time and the cell voltage under load at the end.</p>
<h3>7. Weight</h3>
<p>The takeoff weight is the sum of all items in the table. There are no hidden extras.
The only estimated item is "Wires, connectors, screws" (default 5 % of the parts), and you can override it.</p>
<h3>8. Flight performance</h3>
<p>Usable thrust = ${K.usableThrust * 100} % of the static full-throttle thrust T<sub>0</sub>. Prop thrust falls with the inflow v,
zero thrust at v<sub>0</sub> = ${K.zeroThrust} × pitch speed (APC measurement data: ≈ 1.3). Max. tilt, thrust over v and climb rate:</p>
${F.perf}
<p>Top speed: thrust surplus = drag, with wheelbase b [m] and body shape factor k<sub>B</sub>:</p>
${F.drag}
<h3>9. Cruise, range, endurance</h3>
<p>For every speed V: tilt α from drag F<sub>D</sub> and weight, thrust per rotor, induced velocity v<sub>i</sub> from Glauert's equation
(v<sub>h</sub> in hover) and shaft power with advance ratio μ:</p>
${F.cruise}
<p>P<sub>0</sub> is chosen so that P(0) equals the hover power. The electrical side uses the same motor and ESC model as in hover.
Best endurance is at the lowest current, best range at the highest V/current. For comparison: Bauersfeld &amp; Scaramuzza (2022) find there
≈ 0.91× and ≈ 1.09× the hover power.</p>
<h3>10. Coaxial</h3>
<p>The lower rotor runs in the downwash of the upper one. A coax pair needs ${Math.round((K.coaxPower - 1) * 100)} % more power for the same thrust
(Brazinskas et al. 2016). At equal power it delivers correspondingly less static thrust:</p>
${F.coax}
<p><b>Ducts (body shape "with ducts"):</b> the other way round, ${Math.round((1 - K.ductPower) * 100)} % less power for the same thrust,
and ${K.design.ducted}× the drag. An ideal duct saves 29 % by momentum theory; short whoop ducts with a tip gap get much less.
The value is assumed, not measured: we found no clean with/without-duct measurement on whoop props.</p>
${F.duct}
<p>Sources and background (German): <code>docs/rechenmodell-research.md</code>.</p>
`;
export const aboutHtml = lang === 'en' ? aboutHtmlEn : aboutHtmlDe;
