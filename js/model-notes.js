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

// Pack resistance is seldom published. Fit to typical LiPo values: Ri[Ω] ≈ 13.5 / capacity[mAh] per cell.
export const estimateCellRi = cell_mAh => cell_mAh ? +(13.5 / cell_mAh).toFixed(4) : null;
// ESC on-resistance (FETs + wiring) ≈ 0.25 / continuous current [Ω].
export const estimateEscRi = cont_A => cont_A ? +(0.25 / cont_A).toFixed(4) : null;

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
Temperatur = Luft + Verlustleistung · R<sub>th</sub>, mit R<sub>th</sub> = ${K.rth} K/W · (64 g / Motorgewicht)^${K.rthMassExp} · Kühlfaktor.</p>
<h3>6. Akku</h3>
<p>Leerlaufspannung je Zelle: voll ${K.cellOcv.full} V, normal ${K.cellOcv.normal} V, tief ${K.cellOcv.low} V (bezogen auf 3,7 V Nennspannung).
Flugzeit = nutzbare Kapazität (max. Entladung) / Strom. Gemischt: Schwebestrom + ${K.mixFactor * 100} % der Reserve bis Vollgas.
Fehlt der Innenwiderstand, wird er geschätzt: R<sub>i</sub> ≈ 13,5 / Zellkapazität[mAh] Ω.</p>
<h3>7. Gewicht</h3>
<p>Das Abfluggewicht ist die Summe aller Posten in der Tabelle. Es gibt keine versteckten Zuschläge.
Der einzige geschätzte Posten ist „Kabel, Stecker, Schrauben“ (Standard 5 % der Teile), und den kannst du überschreiben.</p>
<h3>8. Flugleistung</h3>
<p>Nutzbarer Schub = ${K.usableThrust * 100} % des statischen Vollgasschubs. Max. Neigung: cos α = Gewicht / nutzbarer Schub.
Max. Geschwindigkeit aus Gewicht·tan α = ½ρv²·c<sub>w</sub>A, mit c<sub>w</sub>A = ${K.cdA0} m² · (Achsabstand/450 mm)².</p>
`;
