# Battery models for multicopter flight-time and voltage-under-load estimation (LiPo / LiHV / Li-Ion)

Scope: 1S–12S, 300–30000 mAh, 1C–100C. Notation: SOC in [0,1], N_s = cells in series, N_p = parallel strings, C = capacity [Ah], I = pack current [A], R_cell = cell DC resistance [ohm].
Pack scaling (standard circuit law, no source needed): V_pack = N_s·V_cell, R_pack = N_s·R_cell/N_p, C_pack = N_p·C_cell.

## 1. OCV vs. SOC curves and the "average" cell voltage

### Takeaway
The only exact, published fitted OCV(SOC) function found is Chen & Rincón-Mora (2006) for an 850 mAh polymer Li-ion (LiPo-type) cell. It is a closed-form expression that is easy to use in a browser. Its OCV averaged over 100→0 % SOC is 3.80 V/cell, and 3.87 V/cell over 100→20 %. Under load, the average voltage falls with C-rate. For the Molicel P45B (21700 NMC/NCA-class) the measured average is 3.63 V at C/5, 3.59 V at 1C and 3.21 V at 8.9C.

### Cited Findings
- Chen & Rincón-Mora, "Accurate Electrical Battery Model Capable of Predicting Runtime and I-V Performance," IEEE Trans. Energy Conversion 21(2), June 2006, DOI 10.1109/TEC.2006.874229. They tested ten new 850 mAh TCL PL-383562 polymer Li-ion cells and give these fits, exactly as printed, room temperature, SOC as a fraction:
  - `VOC(SOC) = -1.031·e^(-35·SOC) + 3.685 + 0.2156·SOC - 0.1178·SOC^2 + 0.3201·SOC^3`  (eq. 2)
  - `RSeries(SOC) = 0.1562·e^(-24.37·SOC) + 0.07446`  (eq. 3) [ohm]
  - `RTransient_S(SOC) = 0.3208·e^(-29.14·SOC) + 0.04669`  (eq. 4)
  - `CTransient_S(SOC) = -752.9·e^(-13.51·SOC) + 703.6`  (eq. 5) [F]
  - `RTransient_L(SOC) = 6.603·e^(-155.2·SOC) + 0.04984`  (eq. 6)
  - `CTransient_L(SOC) = -6056·e^(-27.12·SOC) + 4475`  (eq. 7) [F]
  - Capacity: `CCapacity = 3600·Capacity·f1(Cycle)·f2(Temp)` (eq. 1). SOC is the voltage on that capacitor (1 V = full).
  - The paper says all RC parameters are "approximately constant over 20-100% SOC" and change exponentially below 20 %. It also says they are approximately independent of discharge current.
  - Source: [Chen & Rincón-Mora 2006, author PDF](https://rincon-mora.gatech.edu/publicat/jrnls/tec05_batt_mdl.pdf)
- Values I computed from eq. 2 and eq. 3 (my evaluation, not a table in the paper):

  | SOC | 1.0 | 0.9 | 0.8 | 0.7 | 0.6 | 0.5 | 0.4 | 0.3 | 0.2 | 0.15 | 0.1 | 0.05 | 0 |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|---|
  | VOC [V] | 4.103 | 4.017 | 3.946 | 3.888 | 3.841 | 3.803 | 3.773 | 3.748 | 3.725 | 3.710 | 3.675 | 3.516 | 2.654 |
  | RSeries [mΩ] | 74.5 | 74.5 | 74.5 | 74.5 | 74.5 | 74.5 | 74.5 | 74.6 | 75.7 | 78.5 | 88.1 | 120.6 | 230.7 |

  Mean VOC over SOC 1→0 = **3.804 V**. Mean over 1→0.2 = **3.866 V**. VOC(1) = 4.10 V rather than 4.20 V, because it is a relaxed OCV after charging. Note that 74.5 mΩ comes from a small, low-rate cell of 850 mAh. It is not typical of RC packs (see §2).
- Molicel P45B (21700), measured by batterydesign.net (2 samples, 22 °C, 4.20 V charge, 2.50 V cutoff). Capacity / energy / average voltage:
  - C/5: 4.485 Ah, 16.30 Wh, 3.63 V
  - 1C: 4.396 Ah, 15.78 Wh, 3.59 V
  - 2C: 4.411 Ah, 15.60 Wh, 3.54 V
  - 5C: 4.360 Ah, 14.67 Wh, 3.36 V
  - 8.9C (40 A, air-cooled): 4.253 Ah, 13.66 Wh, 3.21 V
  - Mass 66.74 g. Source: [batterydesign.net P45B tests](https://www.batterydesign.net/genuine-p45b-tests/)
- Voltage-based SOC applies only to rested OCV (≥30 min rest). 4.20 V corresponds to 100 % for LCO/LiPo. — [applied-ee fuel-gauging notes](https://applied-ee.github.io/embedded/docs/power-battery/li-ion-integration/fuel-gauging-and-soc/)
- The "full" OCV varies with temperature (about 4.14–4.18 V), and the "empty" point depends strongly on discharge current. — [Analog Devices, characterizing a Li+ cell for OCV fuel gauge](https://www.analog.com/en/resources/design-notes/characterizing-a-lithiumion-li-cell-for-use-with-an-opencircuitvoltage-ocv-based-fuel-gauge.html)

### Inferences
- For a calculator, use Chen eq. 2 as the default LiPo OCV(SOC) shape. For other chemistries, scale or offset it, or swap in a lookup table:
  - LiHV: shift up by about +0.1 to +0.15 V near full. Unsourced; LiHV full charge = 4.35 V is common industry knowledge but was not verified here.
  - Li-ion NMC/NCA 21700: the P45B average voltage at C/5 (3.63 V) is about 0.17 V below the Chen LiPo mean (3.80 V), and the cutoff is lower (2.5 V vs. about 3.0–3.3 V).
- Simple "average voltage" defaults, with no OCV curve:
  - LiPo ≈ 3.7–3.8 V/cell at low C, minus I·R (see §3).
  - Li-ion 21700 ≈ 3.6 V/cell at 1C, falling to about 3.2 V at 9C (P45B).
- Discharging only to 20 % SOC raises the mean OCV by about 60 mV (3.87 vs. 3.80 V).

### Gaps
- No primary-source OCV tables were retrieved for LiHV, Samsung 40T, Molicel P42A or Amprius SiCore. Manufacturer datasheets would need to be digitized.
- No verified generic "LiPo 3.85 V = X %" resting-voltage table. Search results flagged widely circulated hobby tables as unverified.

## 2. Internal resistance: values, scaling with capacity, SOC/temperature, DC vs. AC

### Takeaway
No primary source states a rule of the form R_cell = k/C. However, a community LiPo database (author unknown) fits it well for mid-size, high-C FPV packs: k ≈ 4.5–6 mΩ·Ah per cell (a Tattu R-Line 1300 is ≈ 8). Very small 1S whoop cells are much worse, at about 15–25 mΩ·Ah. 21700 Li-ion cells measure about 6 mΩ AC (1 kHz) and about 12–18 mΩ DC. Resistance is flat across mid SOC and rises sharply below about 20 % SOC.

### Cited Findings
- From the "LiPo Performance Database" Google Sheet (no author named; units of "Cell IR" unlabeled, presumably mΩ per cell). The column for k = R·C is my own calculation.

  | Pack | Cell IR [mΩ] | k = R·C [mΩ·Ah] |
  |---|---|---|
  | RDQ 3S 450 80C | 11.33 | 5.1 |
  | RDQ 3S 650 80C | 8.81 | 5.7 |
  | RDQ 4S 650 80C | 9.16 | 6.0 |
  | RDQ 5S 850 80C | 6.25 | 5.3 |
  | Lumenier N2O 4S 850 120C | 6.98 | 5.9 |
  | RDQ 6S 1050 90C | 5.09 | 5.3 |
  | N2O 3S 1250 120C | 4.53 | 5.7 |
  | Tattu R-Line 3.0 6S 1300 120C | 6.1 | 7.9 |
  | CNHL Black 4S 1500 100C | 3.01 | 4.5 |
  | 1S 300 mAh LiHV whoop cells | 51.8–70.9 | 15–21 |
  | 1S 450–650 mAh LiHV | 35–39 | 18–24 |
  | Auline 4S 2000 Li-ion (15C) | 21.97 | 44 |

  Source: [LiPo Performance Database (Google Sheet)](https://docs.google.com/spreadsheets/d/10-0JsOiuIFB6GCJF4rX_foSdA9Cx5UnjYR3UlZa7gA4)
- One forum observation of 3S pack IR: 2200 mAh ≈ 20 mΩ, 1300 mAh ≈ 120 mΩ, 850 mAh ≈ 200 mΩ. That is far steeper than 1/C and is a single noisy anecdote (via search summary of [rchelicopterfun](https://rchelicopterfun.com/lipo-internal-resistance.html) / [HobbyKing IR guide](https://hobbyking.com/en_us/blog/lipo-internal-resistance-guide/)). Measured IR depends on capacity, quality, temperature and measurement method.
- Li-ion SOC dependence: resistance is higher at full charge and at end of discharge — [Battery University, "How does internal resistance affect performance"](https://batteryuniversity.com/article/how-does-internal-resistance-affect-performance). Chen 2006 found RSeries flat over 20–100 % SOC, with exponential rise below 20 % (eq. 3, §1).
- AC IR (1 kHz, 30 % SOC, 22 °C) of the Molicel P45B is 6.23 / 6.20 mΩ, against a 7 mΩ typical spec. — [batterydesign.net](https://www.batterydesign.net/genuine-p45b-tests/)
- Mooch DC IR results:
  - Samsung 40T3: average 12.9 mΩ (2 cells) — [Mooch 40T3 test, esk8.news](https://forum.esk8.news/t/mooch-s-bench-test-results-samsung-40t3-35a-4000mah-21700-latest-version-of-the-40t/50985)
  - Molicel P42A: 17.9 mΩ (4 cells, older test). The 2024 retest found about 10 % lower DC IR than 2022-dated cells.
  - P45B: about 33 % lower DC IR than the P42A.
  - The P42A and P45B figures come from search-result summaries of Mooch's threads and were not opened in full — [P42A retest](https://www.e-cigarette-forum.com/threads/bench-test-results-molicel-p42a-45a-4000mah-21700-retest-2024-dated.988463), [P45B test, BLF](https://budgetlightforum.com/t/bench-test-results-molicel-p45b-50a-4500mah-21700/70213)

### Inferences
- **Proposed default.** For RC LiPo/LiHV with rating ≥ 60C, use R_cell ≈ k / C_Ah with k ≈ 5 mΩ·Ah (range 4–8). For packs below about 500 mAh 1S, use k ≈ 15–25 mΩ·Ah. For high-energy Li-ion 21700 (P45B ≈ 12 mΩ DC at 4.5 Ah), k ≈ 50–60 mΩ·Ah. The higher k for Li-ion comes from fewer, larger cells, but per Ah it is about 10× a LiPo.
- The C-rating correlates only weakly with IR in this dataset. The 15C Li-ion is the outlier.
- **DC vs. AC.** DC IR is about 1.5–2× AC 1 kHz IR. For the P45B: DC ≈ 12 mΩ (inferred from 17.9 × 0.67) vs. AC ≈ 6.2 mΩ. An effective sag resistance can also be backed out of the P45B average voltages: (3.63 − 3.21 V) / (40 − 0.9 A) ≈ 10.7 mΩ, which includes polarization and heating. **Use DC or "effective" R, not AC IR, for sag.**
- Hobby chargers report a DC-type IR with method-dependent results. Treat user-entered IR values as ±30 % at best.

### Gaps
- No primary or peer-reviewed source states k/C scaling for LiPo. The spreadsheet's author, test method and "high load" definition are unknown.
- No quantitative temperature coefficient for R was retrieved. Commonly cited: R roughly doubles from 25 °C to 0 °C (unverified).
- No Amprius SiCore IR data was retrieved.

## 3. Voltage sag under load: Rint / Thevenin / RC models, energy lost at high C

### Takeaway
For flight-time estimation, a Rint model, V = OCV(SOC) − I·R(SOC), is adequate. Thevenin RC branches only matter for transients of seconds to minutes. The energy lost to resistance is a fraction I·R/OCV of the delivered energy. Measured on a P45B, delivered energy falls 16 % from C/5 to 8.9C. On FPV LiPos, "high-load" energy is 78–90 % of 1C energy for good packs and 34–60 % for tiny 1S whoop cells.

### Cited Findings
- Model taxonomy (Chen & Rincón-Mora 2006):
  - The Thevenin model is RSeries plus a parallel RC (RTransient, CTransient) at fixed SOC.
  - Their combined model has two RC pairs, a short and a long time constant (eqs. 4–7).
  - It achieves "<0.4 % runtime error and 30 mV maximum error". The extraction table shows 15–21 mV maximum error and 0.02–0.12 % runtime error at 80–640 mA pulse discharge of the 850 mAh cell.
  - Rough time constants from the eqs. at mid SOC: τ_S = 0.047 Ω × 704 F ≈ 33 s, τ_L = 0.050 Ω × 4475 F ≈ 220 s (my arithmetic).
  - Source: [Chen & Rincón-Mora 2006](https://rincon-mora.gatech.edu/publicat/jrnls/tec05_batt_mdl.pdf)
- P45B energy:
  - 16.30 Wh at C/5 → 15.78 Wh at 1C (−3 %) → 14.67 Wh at 5C (−10 %) → 13.66 Wh at 8.9C (−16 %).
  - Ah delivered fell only 5 % (4.485 → 4.253 Ah). Most of the loss is voltage (sag), not charge.
  - Source: [batterydesign.net](https://www.batterydesign.net/genuine-p45b-tests/)
- LiPo database, energy at "high load" vs. at 1C (load not defined):
  - CNHL 1500 4S: 19.37 / 23.8 Wh = 81 %
  - Tattu R-Line 1300 6S: 25.25 / 28.0 = 90 %
  - RDQ 650 3S: 78 %
  - 1S 300–650 mAh LiHV: 34–60 %
  - Source: [LiPo Performance Database](https://docs.google.com/spreadsheets/d/10-0JsOiuIFB6GCJF4rX_foSdA9Cx5UnjYR3UlZa7gA4)

### Inferences
- **Calculator formulas (Rint, per cell):**
  - `V_cell = OCV(SOC) − I_cell·R_cell(SOC, T)`
  - `P_loss = I²·R_pack`
  - `η_batt = 1 − I_cell·R_cell / OCV_avg`
  - At constant power P, solve `I = (OCV − sqrt(OCV² − 4·R·P)) / (2R)` per cell. There is no real solution if P > OCV²/(4R), which is the max-power limit.
- **Example.** A 6S 1300 mAh pack with R_cell = 6 mΩ at 100 A (77C): sag ≈ 0.6 V/cell, so η_batt ≈ 1 − 0.6/3.8 ≈ 84 %. That is consistent with the 81–90 % "high load" figures.
- Rint ignores self-heating, which lowers R during flight. That makes it slightly pessimistic at sustained high C, but it also underestimates the late-discharge knee.

### Gaps
- The high-load test conditions in the LiPo spreadsheet are unknown.
- No source was retrieved quantifying the RC-model vs. Rint-model difference for real flight profiles.

## 4. Peukert effect for lithium cells and how drone-endurance papers treat it

### Takeaway
For lithium cells, Peukert is weak: an exponent of about 1.05 is cited, and the effect is "not well established." Traub (2016) instead uses a voltage-collapse exponent n ≈ 0.05 to build constant-power curves. Chen (2006) warns that Peukert's law can err by more than 100 % for time-varying loads. The P45B data show only 5 % capacity loss from C/5 to 8.9C, so a calculator should model rate effects mainly as voltage sag (I·R), with at most a mild Peukert term.

### Cited Findings
- **Peukert form (Traub's eq. 1).** `K = i^P · t`, "where P is the Peukert constant, i is current and K is a constant."
  - P ≈ 1.05 for lithium, cited from a battery-management textbook (Traub's ref. [12]).
  - For lithium the "impact of the Peukert effect is not well established", and temperature has the largest impact on lithium capacity.
  - Source: Traub, "Calculation of Constant Power Lithium Battery Discharge Curves," Batteries 2016, 2(2), 17 — [MDPI](https://www.mdpi.com/2313-0105/2/2/17/htm)
- **Traub 2016 constant-power method.**
  - Collapse constant-current curves with `i^n · V(D) = constant(D)`, where D is discharged capacity.
  - n = 0.05 for an Electrifly 1300 mAh 30C 3S LiPo, found by least squares or "best curve collapse."
  - Then step in time: V from the fit, `i = P_e/V` (P_e = electrical power = shaft power / total propulsion efficiency), `D += i·Δt`, until D ≈ C.
  - Validated on that pack. Test control was within 0.06 A and 0.24 W (worst case 2.4 % current, 0.7 % power).
  - The method did not correlate for a Li-ion cell at −20 °C beyond the initial segment.
  - Source: [Traub 2016](https://www.mdpi.com/2313-0105/2/2/17/htm)
- **Traub 2011.** "Range and endurance estimates for battery-powered aircraft," J. Aircraft 48(2):703–707 (2011). It derives analytical range and endurance including Peukert. The follow-up is Traub, "Optimal Battery Weight Fraction for Maximum Aircraft Range and Endurance," J. Aircraft 53(4):1177 (2016). Citations come via search results; the full text was not retrieved.
  - The commonly cited Traub endurance form is `E = Rt^(1−n) · (η·V·C / P)^n`, with Rt = battery hour rating [h], C in Ah, n = Peukert exponent. It is quoted here from memory and was **not verified** against the paper.
  - Source: [Cambridge citation list](https://www.cambridge.org/core/journals/aeronautical-journal/article/validation-of-endurance-estimates-for-battery-powered-uavs/F0D23A70BA2389B78EB2FC51067B9ACC)
- Chen 2006: "the maximum error of Peukert's law predicting runtime can be more than 100% for time-variant loads" (citing their ref. [16]) — [Chen & Rincón-Mora](https://rincon-mora.gatech.edu/publicat/jrnls/tec05_batt_mdl.pdf)
- Abdilla, Richards & Burrow, "Power and Endurance Modelling of Battery-Powered Rotorcraft," 2015. A University of Bristol record exists; the venue is listed as IEEE/RSJ IROS 2015 in some indexes and was **not verified as ICRA**. A later review describes it as introducing "available and usable capacity factors" for LiPo endurance, validated by flight tests. That review attributes the Peukert-based constant-power discharge model to Fuller, not to Abdilla. Sources: [Bristol record](https://research-information.bris.ac.uk/en/publications/power-and-endurance-modelling-of-battery-powered-rotorcraft/), [Unibo multirotor sizing review (search snippet)](https://cris.unibo.it/bitstream/11585/844724/4/multirotor_sizing_1st_round_review.pdf)
- Gatti, Giulietti, Turci, "Maximum endurance for battery-powered rotary-wing aircraft," Aerospace Sci. Technol. 45:174–179 (2015), DOI 10.1016/j.ast.2015.05.009. It is an analytical hover-time model using rotor figure of merit and payload. Avanzini/de Angelis/Giulietti use a constant-power OCV discharge model needing internal resistance and the Peukert coefficient. Sources: [search summary incl. Gatti thesis](https://amsdottorato.unibo.it/id/eprint/7124/1/gatti_mauro_tesi.pdf), [Avanzini et al. EASN 2018](https://strathprints.strath.ac.uk/65454/1/Avanzini_etal_EASN2018_Optimal_sizing_of_electric_multirotor_configurations.pdf)

### Inferences
- If a Peukert option is offered, use `t = Rt·(C/(I·Rt))^n` with n ≈ 1.0–1.05 for lithium. At 1.05 and 50C with Rt = 1 h: (1/50)^0.05 ≈ 0.82, an 18 % capacity penalty. That is larger than the measured Ah loss of the P45B (5 % at 8.9C). **Peukert applied on top of I·R sag likely double-counts losses.** Prefer the Rint model alone.

### Gaps
- Full texts of Abdilla 2015, Traub 2011 and Gatti 2015 were not retrieved, so their exact equations and capacity-factor values are unverified.
- Omar et al. 2013, "Peukert Revisited" (Energies), proposes a modified lithium Peukert. It was seen only as a search-result mention, without values.

## 5. Usable capacity / depth of discharge, cutoff, cold temperature

### Takeaway
The cutoff and usable fraction are policy choices, not physics. No primary source was retrieved for the "80–85 %" rule. The Chen OCV curve shows why it is sensible: below about 15–20 % SOC, OCV collapses and R rises 1.5–3×. Temperature is the dominant effect on lithium capacity (Traub), but no quantitative cold-temperature data was retrieved.

### Cited Findings
- RC parameters are flat over 20–100 % SOC and rise exponentially below 20 % — [Chen 2006](https://rincon-mora.gatech.edu/publicat/jrnls/tec05_batt_mdl.pdf)
- Usable capacity declines with cycle number, discharge current and storage time, and as temperature decreases; it is modeled as f1(Cycle)·f2(Temp) — [Chen 2006](https://rincon-mora.gatech.edu/publicat/jrnls/tec05_batt_mdl.pdf)
- Temperature has the greatest impact on lithium capacity, and the −20 °C data did not fit the constant-power collapse method — [Traub 2016](https://www.mdpi.com/2313-0105/2/2/17/htm)
- The P45B datasheet-style test uses a 2.50 V cutoff — [batterydesign.net](https://www.batterydesign.net/genuine-p45b-tests/)
- Abdilla et al. define "available" and "usable" capacity factors (described via a review; values not retrieved) — [Unibo review](https://cris.unibo.it/bitstream/11585/844724/4/multirotor_sizing_1st_round_review.pdf)

### Inferences
- **Suggested calculator defaults:**
  - usable fraction 0.80–0.85 for LiPo/LiHV, ending around a rested 3.7 V or a loaded 3.3–3.5 V
  - 0.85–0.90 for Li-ion to a loaded cutoff of about 2.8–3.0 V
  - a user-adjustable temperature factor f2(T)

### Gaps
- No sourced numbers for capacity or IR at 0 °C or −10 °C for RC LiPo. No primary citation for the 80 % rule. No LiHV cutoff convention verified.

## 6. Energy density (Wh/kg) by chemistry

### Takeaway
Measured RC LiPo packs of 850–1500 mAh deliver about 120–135 Wh/kg at 1C including leads and wrap. A bare high-energy 21700 (P45B) delivers 236 Wh/kg at 1C and 205 Wh/kg at 8.9C. Assembled Li-ion packs will be lower because of wiring and holders.

### Cited Findings
- My calculations of Wh at 1C / mass:
  - CNHL 4S 1500: 23.8 Wh / 186 g = 128 Wh/kg
  - RDQ 6S 1050: 24.4 / 193 = 126
  - Tattu R-Line 6S 1300: 28.0 / 209 = 134
  - RDQ 5S 850: 16.1 / 134 = 120
  - Auline 4S 2000 Li-ion: 27.6 / 193 = 143
  - Small 1S LiHV 300 mAh: 1.3 / 7 = 186 (gram rounding makes this uncertain)
  - Source: [LiPo Performance Database](https://docs.google.com/spreadsheets/d/10-0JsOiuIFB6GCJF4rX_foSdA9Cx5UnjYR3UlZa7gA4)
- P45B cell: 15.78 Wh / 66.74 g = 236 Wh/kg (1C), 16.30 Wh → 244 Wh/kg (C/5), 13.66 Wh → 205 Wh/kg (8.9C) — [batterydesign.net](https://www.batterydesign.net/genuine-p45b-tests/)

### Inferences
- Plausibility bands for a calculator:
  - high-C RC LiPo 110–150 Wh/kg (pack)
  - LiHV about +5–10 % (unverified)
  - Li-ion 21700 packs about 170–210 Wh/kg (cell value × about 0.8–0.85 for pack overhead; assumption)
  - silicon-anode cells (Amprius SiCore) higher, but no verified figure here

### Gaps
- No Tattu/Grepow datasheet values or Amprius SiCore Wh/kg were retrieved.

## 7. Flight-time formula variants and accuracy

### Takeaway
There are three tiers.
- (a) `t = C_usable / I_avg`: simplest. It ignores sag, so it is optimistic at high C.
- (b) `t = E_usable·η_batt / P_elec`: better. Energy with an average loaded voltage.
- (c) Time-stepped integration at constant power, with OCV(SOC) − I·R(SOC) and the current re-solved each step: the Traub 2016 / Chen approach, the most faithful.

Battery-model accuracy is excellent in the lab: Chen < 0.4 % runtime and 30 mV. No retrieved source gives verified real-flight error statistics for each tier.

### Cited Findings
- Constant-power iterative discharge: `i = P_e/V; D = D + i·Δt` until D ≈ C — [Traub 2016](https://www.mdpi.com/2313-0105/2/2/17/htm)
- Model runtime accuracy: < 0.4 % runtime error, 30 mV maximum (lab, polymer Li-ion). Mathematical models are inaccurate on the order of 5–20 %, and Peukert can exceed 100 % for variable loads — [Chen 2006](https://rincon-mora.gatech.edu/publicat/jrnls/tec05_batt_mdl.pdf)
- Biczyski, Sehab, Whidborne, Krebs, Luk, "Multirotor Sizing Methodology with Flight Time Estimation," J. Advanced Transportation 2020, Art. 9689604 (CC BY 4.0). It includes battery/ESC selection and flight-time estimation; full text not retrieved — [Cranfield record](https://dspace.lib.cranfield.ac.uk/handle/1826/15018)

### Inferences
- **Recommended calculator algorithm (tier c):**
  ```
  SOC=1, t=0
  loop: OCV=N_s·f(SOC); R=N_s·R_cell(SOC,T)/N_p
        I=(OCV−sqrt(OCV²−4·R·P))/(2R)      // P = electrical power demand
        V=OCV−I·R; SOC −= I·Δt/(3600·C_pack); t+=Δt
  until SOC ≤ 1−DoD or V/N_s ≤ V_cutoff
  ```
  - f = Chen eq. 2, possibly offset for each chemistry.
  - R_cell ≈ k/C_cell × Chen-shaped SOC factor (eq. 3 normalized: 1.0 above 20 % SOC, ~1.2 at 10 %, ~1.6 at 5 %).
  - It takes about 100–1000 steps, which is trivial in a browser.
- **Tier (b) closed form:**
  - `t ≈ DoD·C·N_s·(OCV_avg − I·R_cell) / P`, with OCV_avg ≈ 3.80–3.87 V (LiPo, Chen) or ≈ 3.6 V (21700).
  - It should be within a few percent of tier (c) at constant power (inference).

### Gaps
- No retrieved primary source quantifies the prediction-vs-real-flight error of these tiers on multicopters. Abdilla 2015 and Biczyski 2020 contain flight validation, but their numbers were not retrieved (403 / no full text).
