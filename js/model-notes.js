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
<p>Dichte ρ aus Flugplatzhöhe, Temperatur und QNH (Standardatmosphäre): p = QNH·(1 − 2,256·10⁻⁵·h)^5,256, ρ = p / (287,05·T).</p>
<h3>2. Propeller</h3>
<p>Schubbeiwert C<sub>t</sub> = ${K.ct0}·TConst·(Steigung/Durchmesser)^(2/3)·(Blätter/2)^${K.bladeExpCt}.
Gütegrad FM = ${K.fm0}·TConst^1,5 / PConst. Schub T = C<sub>t</sub>·ρ·n²·D⁴.</p>
<h3>3. Schwebeflug</h3>
<p>Schub je Rotor = Abfluggewicht / Rotoren. Wellenleistung nach Strahltheorie P = T^1,5 / √(2ρA) / FM.
Die Drehzahl folgt aus demselben Schubbeiwert wie bei Vollgas (C<sub>t</sub>·${K.staticCt}): Prüfstände messen bei Teil- und Vollgas denselben Wert. Referenzrechner rechnet im Schwebeflug mit 25 % mehr Schub je Drehzahl.
Der Regler arbeitet mit PWM: Motorstrom I<sub>m</sub> = Drehmoment/K<sub>t</sub> + I<sub>0</sub>, Motorspannung U<sub>m</sub> = n/Kv + I<sub>m</sub>·R,
effektiver Tastgrad d<sub>eff</sub> = U<sub>m</sub>/U<sub>Akku</sub>, Akkustrom = d<sub>eff</sub>·I<sub>m</sub>.
Gas d folgt aus d<sub>eff</sub> = d·(1 − ${K.dutyLoss}·d<sup>${K.dutyExp}</sup>), ein kleiner Restverlust des Reglers bei Vollgas.</p>
<h3>4. Vollgas</h3>
<p>Akkuspannung minus Spannungsabfall in Akku (R<sub>i</sub>) und Regler, davon wirksam (1 − ${K.dutyLoss}). Die Drehzahl ergibt sich aus dem Gleichgewicht
von Motor- und Propellermoment (statische Beiwerte: C<sub>t</sub>·${K.staticCt}, C<sub>p</sub>·${K.staticCp}).</p>
<h3>5. Motor</h3>
<p>R = Rm·${K.rmFactor} (Regler, Zuleitungen, warmes Kupfer), Leerlaufverlust I<sub>0</sub>·${K.ioFactor}, unabhängig von der Drehzahl.
Beide Faktoren sind an 210 Prüfstandsläufe einer Prüfstandsdatenbank angepasst (Drehzahl und Strom bei Voll- und Halbgas): Reale Antriebe verlieren rund 1,6-mal so viel, wie die Datenblattwerte erwarten lassen.
Fehlen R<sub>m</sub> oder I<sub>0</sub>, werden sie aus Kv und Motorgewicht m [g] geschätzt, angepasst an alle Motoren der Datenbank mit Herstellerwerten:
R<sub>m</sub> ≈ 1,108·10<sup>5</sup> · Kv<sup>−1,263</sup> · m<sup>−1,340</sup> Ω (±40 %), I<sub>0</sub>(10 V) ≈ 5,805·10<sup>−6</sup> · Kv<sup>1,111</sup> · m<sup>1,050</sup> A (±55 %).
Temperatur = Luft + Verlustleistung · R<sub>th</sub>, mit R<sub>th</sub> = ${K.rth} K/W · (64 g / Motorgewicht)^${K.rthMassExp} · Kühlfaktor.</p>
<h3>6. Akku</h3>
<p>Leerlaufspannung je Zelle: voll ${K.cellOcv.full} V, normal ${K.cellOcv.normal} V, tief ${K.cellOcv.low} V (bezogen auf 3,7 V Nennspannung).
Flugzeit = nutzbare Kapazität (max. Entladung) / Strom. Gemischt: Schwebestrom + ${K.mixFactor * 100} % der Reserve bis Vollgas.
Fehlt der Innenwiderstand, wird er geschätzt: R<sub>i</sub> ≈ 13,5 / Zellkapazität[mAh] Ω (LiPo), 60 / Zellkapazität[mAh] Ω (Li-Ion-Rundzellen).
Zusätzlich simuliert die Entladung bei konstanter Schwebeleistung die Leerlaufspannung und den Innenwiderstand über dem Ladezustand
(Zellmodell nach Chen &amp; Rincón-Mora 2006). Daraus ergeben sich eine zweite Flugzeit und die Zellspannung unter Last am Ende.</p>
<h3>7. Gewicht</h3>
<p>Das Abfluggewicht ist die Summe aller Posten in der Tabelle. Es gibt keine versteckten Zuschläge.
Der einzige geschätzte Posten ist „Kabel, Stecker, Schrauben“ (Standard 5 % der Teile), und den kannst du überschreiben.</p>
<h3>8. Flugleistung</h3>
<p>Nutzbarer Schub = ${K.usableThrust * 100} % des statischen Vollgasschubs. Max. Neigung: cos α = Gewicht / nutzbarer Schub.
Der Propellerschub fällt mit der Anströmung: T(v) = T<sub>0</sub>·(1 − v/v<sub>0</sub>)², Nullschub bei v<sub>0</sub> = ${K.zeroThrust} × Steigungsgeschwindigkeit
(APC-Messdaten: ≈ 1,3). Steigrate: v<sub>0</sub>·(1 − √(Gewicht/T<sub>0</sub>)). Höchstgeschwindigkeit: Schubüberschuss = Widerstand ½ρv²·c<sub>w</sub>A,
mit c<sub>w</sub>A = ${K.cdA0} m² · (Achsabstand in m)² · Bauformfaktor.</p>
<h3>9. Reiseflug, Reichweite, Ausdauer</h3>
<p>Für jede Geschwindigkeit V gilt: Neigung tan α = Widerstand/Gewicht, Schub je Rotor T = √(Gewicht² + Widerstand²)/Rotoren.
Die induzierte Geschwindigkeit folgt aus der Glauert-Gleichung v<sub>i</sub> = v<sub>h</sub>² / √((V cos α)² + (V sin α + v<sub>i</sub>)²).
Die Wellenleistung ist P = κ·T·(v<sub>i</sub> + V sin α) + P<sub>0</sub>·(1 + ${K.profileK}·μ²), mit κ = ${K.kappa}.
P<sub>0</sub> ist so gewählt, dass P(0) die Schwebeleistung ergibt. Die elektrische Seite läuft über dasselbe Motor- und Reglermodell wie beim Schweben.
Beste Ausdauer liegt beim kleinsten Strom, beste Reichweite beim größten V/Strom. Zur Einordnung: Bauersfeld &amp; Scaramuzza (2022) finden dort
≈ 0,91× bzw. ≈ 1,09× die Schwebeleistung.</p>
<h3>10. Koaxial</h3>
<p>Der untere Rotor läuft im Abwind des oberen. Ein Koax-Paar braucht für denselben Schub ${Math.round((K.coaxPower - 1) * 100)} % mehr Leistung
(Brazinskas et al. 2016), also FM / ${K.coaxPower}. Bei gleicher Leistung liefert es entsprechend ${K.coaxPower}^(−2/3) des statischen Schubs.</p>
<p><b>Ducts (Bauform „mit Ducts“):</b> umgekehrt, für denselben Schub ${Math.round((1 - K.ductPower) * 100)} % weniger Leistung, also FM / ${K.ductPower},
und ${K.design.ducted}-facher Luftwiderstand. Ein idealer Duct spart nach Impulstheorie 29 %; kurze Whoop-Ducts mit Spalt erreichen deutlich weniger.
Der Wert ist angenommen, nicht gemessen: eine saubere Messung mit und ohne Duct an Whoop-Props haben wir nicht gefunden.</p>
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
<p>Density ρ from field elevation, temperature and QNH (standard atmosphere): p = QNH·(1 − 2.256·10⁻⁵·h)^5.256, ρ = p / (287.05·T).</p>
<h3>2. Propeller</h3>
<p>Thrust coefficient C<sub>t</sub> = ${K.ct0}·TConst·(pitch/diameter)^(2/3)·(blades/2)^${K.bladeExpCt}.
Figure of merit FM = ${K.fm0}·TConst^1.5 / PConst. Thrust T = C<sub>t</sub>·ρ·n²·D⁴.</p>
<h3>3. Hover</h3>
<p>Thrust per rotor = takeoff weight / rotors. Shaft power from momentum theory P = T^1.5 / √(2ρA) / FM.
The speed follows from the same thrust coefficient as at full throttle (C<sub>t</sub>·${K.staticCt}): test stands measure the same value at part and full throttle. Referenzrechner uses 25 % more thrust per rpm in hover.
The ESC works with PWM: motor current I<sub>m</sub> = torque/K<sub>t</sub> + I<sub>0</sub>, motor voltage U<sub>m</sub> = n/Kv + I<sub>m</sub>·R,
effective duty d<sub>eff</sub> = U<sub>m</sub>/U<sub>battery</sub>, battery current = d<sub>eff</sub>·I<sub>m</sub>.
Throttle d follows from d<sub>eff</sub> = d·(1 − ${K.dutyLoss}·d<sup>${K.dutyExp}</sup>), a small remaining ESC loss at full throttle.</p>
<h3>4. Full throttle</h3>
<p>Battery voltage minus the voltage drop in the battery (R<sub>i</sub>) and ESC, of which (1 − ${K.dutyLoss}) is effective. The speed follows from the balance
of motor and prop torque (static coefficients: C<sub>t</sub>·${K.staticCt}, C<sub>p</sub>·${K.staticCp}).</p>
<h3>5. Motor</h3>
<p>R = Rm·${K.rmFactor} (ESC, leads, warm copper), no-load loss I<sub>0</sub>·${K.ioFactor}, independent of speed.
Both factors are fitted to 210 test-stand runs from a test-stand database (rpm and current at full and half throttle): real drives lose about 1.6 times what the datasheet values suggest.
If R<sub>m</sub> or I<sub>0</sub> are missing, they are estimated from Kv and motor weight m [g], fitted to all motors in the database with manufacturer values:
R<sub>m</sub> ≈ 1.108·10<sup>5</sup> · Kv<sup>−1.263</sup> · m<sup>−1.340</sup> Ω (±40 %), I<sub>0</sub>(10 V) ≈ 5.805·10<sup>−6</sup> · Kv<sup>1.111</sup> · m<sup>1.050</sup> A (±55 %).
Temperature = air + power loss · R<sub>th</sub>, with R<sub>th</sub> = ${K.rth} K/W · (64 g / motor weight)^${K.rthMassExp} · cooling factor.</p>
<h3>6. Battery</h3>
<p>Open-circuit voltage per cell: full ${K.cellOcv.full} V, normal ${K.cellOcv.normal} V, low ${K.cellOcv.low} V (relative to 3.7 V nominal).
Flight time = usable capacity (max. discharge) / current. Mixed: hover current + ${K.mixFactor * 100} % of the reserve up to full throttle.
If the internal resistance is missing, it is estimated: R<sub>i</sub> ≈ 13.5 / cell capacity[mAh] Ω (LiPo), 60 / cell capacity[mAh] Ω (Li-Ion round cells).
In addition, the discharge at constant hover power is simulated with open-circuit voltage and internal resistance over the state of charge
(cell model after Chen &amp; Rincón-Mora 2006). This gives a second flight time and the cell voltage under load at the end.</p>
<h3>7. Weight</h3>
<p>The takeoff weight is the sum of all items in the table. There are no hidden extras.
The only estimated item is "Wires, connectors, screws" (default 5 % of the parts), and you can override it.</p>
<h3>8. Flight performance</h3>
<p>Usable thrust = ${K.usableThrust * 100} % of the static full-throttle thrust. Max. tilt: cos α = weight / usable thrust.
Prop thrust falls with the inflow: T(v) = T<sub>0</sub>·(1 − v/v<sub>0</sub>)², zero thrust at v<sub>0</sub> = ${K.zeroThrust} × pitch speed
(APC measurement data: ≈ 1.3). Climb rate: v<sub>0</sub>·(1 − √(weight/T<sub>0</sub>)). Top speed: thrust surplus = drag ½ρv²·c<sub>d</sub>A,
with c<sub>d</sub>A = ${K.cdA0} m² · (wheelbase in m)² · body shape factor.</p>
<h3>9. Cruise, range, endurance</h3>
<p>For every speed V: tilt tan α = drag/weight, thrust per rotor T = √(weight² + drag²)/rotors.
The induced velocity follows from Glauert's equation v<sub>i</sub> = v<sub>h</sub>² / √((V cos α)² + (V sin α + v<sub>i</sub>)²).
Shaft power is P = κ·T·(v<sub>i</sub> + V sin α) + P<sub>0</sub>·(1 + ${K.profileK}·μ²), with κ = ${K.kappa}.
P<sub>0</sub> is chosen so that P(0) equals the hover power. The electrical side uses the same motor and ESC model as in hover.
Best endurance is at the lowest current, best range at the highest V/current. For comparison: Bauersfeld &amp; Scaramuzza (2022) find there
≈ 0.91× and ≈ 1.09× the hover power.</p>
<h3>10. Coaxial</h3>
<p>The lower rotor runs in the downwash of the upper one. A coax pair needs ${Math.round((K.coaxPower - 1) * 100)} % more power for the same thrust
(Brazinskas et al. 2016), i.e. FM / ${K.coaxPower}. At equal power it delivers ${K.coaxPower}^(−2/3) of the static thrust.</p>
<p><b>Ducts (body shape "with ducts"):</b> the other way round, ${Math.round((1 - K.ductPower) * 100)} % less power for the same thrust, i.e. FM / ${K.ductPower},
and ${K.design.ducted}× the drag. An ideal duct saves 29 % by momentum theory; short whoop ducts with a tip gap get much less.
The value is assumed, not measured: we found no clean with/without-duct measurement on whoop props.</p>
<p>Sources and background (German): <code>docs/rechenmodell-research.md</code>.</p>
`;
export const aboutHtml = lang === 'en' ? aboutHtmlEn : aboutHtmlDe;
