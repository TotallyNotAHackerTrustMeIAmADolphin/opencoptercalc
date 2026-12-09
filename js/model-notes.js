// Defaults and estimates for values manufacturers rarely publish. Every estimate is shown as such in the UI.
import { K } from './physics.js';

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

// Prop power/thrust factors by prop family when the part has none of its own.
export function propDefaults(p) {
  if (p.family === 'fpv') return { pConst: 1.13, tConst: 0.88 };
  if (/carbon/i.test(p.material || '')) return { pConst: 1.15, tConst: 1.0 };
  return { pConst: 1.09, tConst: 1.0 };
}

export const aboutHtml = `
<h2>So rechnet OpenCopterCalc</h2>
<p>Alle Formeln stehen in <code>js/physics.js</code>. Die Konstanten wurden gegen Referenzrechnungen von Referenzrechner abgeglichen
(<code>tests/reference-cases.json</code>, Abweichungstabelle in der README). Code und Daten von Referenzrechner werden nicht verwendet.</p>
<h3>1. Luft</h3>
<p>Dichte ρ aus Flugplatzhöhe, Temperatur und QNH (Standardatmosphäre): p = QNH·(1 − 2,256·10⁻⁵·h)^5,256, ρ = p / (287,05·T).</p>
<h3>2. Propeller</h3>
<p>Schubbeiwert C<sub>t</sub> = ${K.ct0}·TConst·(Steigung/Durchmesser)^(2/3)·(Blätter/2)^${K.bladeExpCt}.
Gütegrad FM = ${K.fm0}·TConst^1,5 / PConst. Schub T = C<sub>t</sub>·ρ·n²·D⁴.</p>
<h3>3. Schwebeflug</h3>
<p>Schub je Rotor = Abfluggewicht / Rotoren. Wellenleistung nach Strahltheorie P = T^1,5 / √(2ρA) / FM.
Der Regler arbeitet mit PWM: Motorstrom I<sub>m</sub> = Drehmoment/K<sub>t</sub> + I<sub>0</sub>, Motorspannung U<sub>m</sub> = n/Kv + I<sub>m</sub>·R,
Gas = U<sub>m</sub>/U<sub>Akku</sub>, Akkustrom = Gas·I<sub>m</sub>.</p>
<h3>4. Vollgas</h3>
<p>Volle Akkuspannung minus Spannungsabfall in Akku (R<sub>i</sub>) und Regler. Die Drehzahl ergibt sich aus dem Gleichgewicht
von Motor- und Propellermoment (statische Beiwerte: C<sub>t</sub>·${K.staticCt}, C<sub>p</sub>·${K.staticCp}).</p>
<h3>5. Motor</h3>
<p>R = Rm·${K.rmFactor} (Zuleitungen, warmes Kupfer). Leerlaufstrom wächst mit der Drehzahl: I<sub>0</sub>(n) = I<sub>0</sub>·(n/(Kv·U<sub>I0</sub>))^${K.ioExp}.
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
<p>Der untere Rotor läuft im Abwind des oberen. Ein Koax-Paar braucht für denselben Schub ${(K.coaxPower - 1) * 100} % mehr Leistung
(Brazinskas et al. 2016), also FM / ${K.coaxPower}. Bei gleicher Leistung liefert es entsprechend ${K.coaxPower}^(−2/3) des statischen Schubs.</p>
<p>Quellen und Hintergrund: <code>docs/rechenmodell-research.md</code>.</p>
`;
