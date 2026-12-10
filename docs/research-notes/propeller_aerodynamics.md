# Propeller / Rotor Aerodynamics for Small Electric Multicopter Propulsion Calculation

Scope: fixed-pitch props 3"–30", hover, climb and low-speed forward flight, for a browser calculator in the style of Referenzrechner.

Source note: items marked **[textbook, not fetched this session]** are standard results from Leishman, *Principles of Helicopter Aerodynamics*, 2nd ed., Cambridge University Press, 2006 ([publisher page](https://www.cambridge.org/core/books/principles-of-helicopter-aerodynamics/)). I did not open the book during this research, so the report writer should treat them as well-known textbook results that I have not re-checked against the text. Every numerical cross-check marked "(my calculation)" was computed by me from the cited data.

---

## 1. Momentum theory, coefficient conventions, figure of merit

### Takeaway
Use the propeller ("rev/s") convention throughout: T = Ct·ρ·n²·D⁴ and P = Cp·ρ·n³·D⁵. With that convention, the figure of merit is **FM = Ct^1.5 / (√(π/2)·Cp)**, not Ct^1.5/(√2·Cp). The √2 form only holds for the rotorcraft convention. I confirmed this formula exactly against the FOM column of an APC PER3 file. Static FM for small props is typically about 0.5–0.65 and drops at low Re.

### Cited Findings
- Propeller convention: CT = T/(ρ n² D⁴), CP = P/(ρ n³ D⁵), with n in rev/s. "nD can be considered the reference velocity and D² … the reference area". Re is based on the chord at the 75 % station and rotational speed — [Deters, Kleinke & Selig 2017, AIAA 2017-3743](https://m-selig.web.engr.illinois.edu/pubs/DetersKleinkeSelig-2017-AIAA-Paper-2017-3743.pdf)
- Quan's group writes the same model in rpm: T = C_T·ρ·(N/60)²·D_p⁴ and M = C_M·ρ·(N/60)²·D_p⁵, with M the torque in N·m. Shaft power is therefore P = 2π·(N/60)·M, so **Cp = 2π·C_M** (my derivation) — [Dai, Quan, Ren, Cai 2018, arXiv:1809.02472, Eq. 8](https://ar5iv.labs.arxiv.org/html/1809.02472)
- Air density model used there (ISA): ρ = ρ0 · (273/(273+Tt)) · (1 − 0.0065·h/(273+Tt))^5.2561, with ρ0 = 1.293 kg/m³ at 0 °C. I reconstructed the formula layout from garbled PDF text, so verify it against Quan's book. A common equivalent is ρ = ρ0·(273/(273+T))·(1−0.0065h/288.15)^5.2561 — [arXiv:1809.02472 Eq. 9](https://arxiv.org/pdf/1809.02472.pdf)
- **[textbook, not fetched this session]** Momentum theory in hover:
  - induced velocity: v_h = √(T/(2ρA)), with A = πD²/4
  - ideal power: P_ideal = T·v_h = T^1.5/√(2ρA)
  - real power: P = P_ideal/FM, or with the induced-power factor κ ≈ 1.15–1.2 plus profile power: P = κ·T^1.5/√(2ρA) + ρA(ΩR)³·σ·Cd0/8
  - rotorcraft convention: C_T = T/(ρA(ΩR)²), C_P = P/(ρA(ΩR)³), FM = C_T^1.5/(√2·C_P)
- Conversion between the conventions (my derivation, from ΩR = πnD and A = πD²/4):
  - C_T,rc = (4/π³)·Ct
  - C_P,rc = (4/π⁴)·Cp
  - substituting gives **FM = Ct^1.5/(√(π/2)·Cp) = 0.7979·Ct^1.5/Cp**
- Numerical check against the APC 10x4.5MR PER3 file, 1000 rpm static row: Ct = 0.1060, Cp = 0.0475, listed FOM = 0.5801. 0.106^1.5/(1.2533·0.0475) = 0.5797, which matches (my calculation) — [APC PER3_10x45MR.dat](https://www.apcprop.com/files/PER3_10x45MR.dat)
- Low-Re context:
  - Small-prop efficiencies are strongly Re-dependent. Multirotor props run at Re (75 % chord) "typically less than 200,000" — [Deters, Kleinke & Selig 2017](https://m-selig.web.engr.illinois.edu/pubs/DetersKleinkeSelig-2017-AIAA-Paper-2017-3743.pdf)
  - Historical data showed 9–14 in model props 7.5–15 % less efficient than 36 in props of similar P/D — [Brandt & Selig 2011, AIAA 2011-1255](https://m-selig.ae.illinois.edu/pubs/BrandtSelig-2011-AIAA-2011-1255-LRN-Propellers.pdf)

### Inferences
- In the calculator, store Ct and Cp in rev/s convention (APC and UIUC both use it). Compute hover rpm as n = √(T/(Ct ρ D⁴)) and power as P = Cp ρ n³ D⁵.
- FM is then a derived output. Showing it is a useful sanity check: values above about 0.75 for a small prop suggest bad input data.
- A minimal "FM-only" model can serve as a fallback when no Ct/Cp data exist: P = T^1.5/(FM·√(2ρA)) with FM ≈ 0.5–0.6. It cannot give rpm without a separate Ct.

### Gaps
- I found no single authoritative survey of static FM over many multicopter props. Deters et al. 2017/2018 report CT0/CP0 graphically, and I did not extract the numbers. The UIUC Volume 4 static data files would give them directly.

---

## 2. Blade element momentum theory (BEMT)

### Takeaway
BEMT, or APC's vortex-theory variant, needs the chord and twist distribution plus airfoil polars at the correct low Re. Small-prop predictions are limited mainly by the accuracy of the low-Re polars. Thrust is usually predicted better than power.

### Cited Findings
- APC's own performance data:
  - Blade loading uses "Vortex theory as the basis for the computational method". Lift and drag come from the NASA TAIR code or from airfoil polar diagrams. Representative airspeed and rpm set the Re distributions.
  - Current files use polar diagrams, because TAIR is "most appropriate for high speed conditions".
  - APC says the data are "most useful when utilized on a comparative basis".
  - [APC technical info](https://www.apcprop.com/?p=231)
- Low-Re physics: low-Re airfoils "typically see a decrease in lift and an increase in drag". Thrust depends mostly on lift and power mostly on drag, so small-prop efficiency is highly Re-dependent, and "the low Reynolds numbers also make predicting the performance of the propellers difficult" — [Deters, Kleinke & Selig 2017](https://m-selig.web.engr.illinois.edu/pubs/DetersKleinkeSelig-2017-AIAA-Paper-2017-3743.pdf)
- UIUC measurements:
  - Performance improves consistently with rpm, i.e. with Re: higher efficiency and higher static CT.
  - Peak efficiencies ranged from about 0.65 (good prop) to about 0.28 (poor prop) across 79 props, mostly 9–11 in, tested at 1500–7500 rpm.
  - Chord Re at 75 % span was about 50,000–100,000.
  - [Brandt & Selig 2011](https://m-selig.ae.illinois.edu/pubs/BrandtSelig-2011-AIAA-2011-1255-LRN-Propellers.pdf)
- Third-party accuracy reports. Both are user reports, low quality, and should be taken as indicative only:
  - A PyProp-vs-APC PER3 comparison found Ct close but Cp/power "different" — [MachUp forum](https://groups.google.com/g/machup_forum/c/8V9IKlbKNwU)
  - An OpenVSP user found VSPaero over-predicts thrust against wind-tunnel data but "matches the APC data fairly well" — [OpenVSP group](https://groups.google.com/g/openvsp/c/eBRFdDbuJd8)
- A CFD study of small props reported about 12 % thrust and about 25 % torque deviation from experiment. This is a search snippet and I did not open the paper — [ABCM paper](https://www.sistema.abcm.org.br/articleFiles/download/41309)
- **[textbook, not fetched this session]** BEMT formulation:
  - For each annulus dr, the blade-element thrust dT = ½ρU²·B·c·(Cl cosφ − Cd sinφ)·dr is set equal to the momentum thrust dT = 4πρ r·(V+v_i)·v_i·dr (axial). Solve for the inflow angle φ = atan((V+v_i)/(Ωr)).
  - Add a Prandtl tip-loss factor F = (2/π)·acos(exp(−B(R−r)/(2r sinφ))).
  - Torque: dQ = ½ρU²·B·c·(Cl sinφ + Cd cosφ)·r·dr.
  - Inputs: B, R, c(r), β(r), Cl(α, Re), Cd(α, Re), with post-stall extrapolation near the hub in static operation.

### Inferences
- For a browser calculator, BEMT is only worth it if a geometry database exists. UIUC publishes c/R and β vs r/R for many props, and APC publishes .PE0 geometry files. Otherwise use tabulated Ct/Cp (APC PER3 or UIUC) or the empirical model in section 3.
- Expect roughly ±5–10 % thrust and ±10–25 % power error for BEMT on small props without calibrated polars. These figures are inferred from the scattered reports above, not from a systematic study.

### Gaps
- I did not find a peer-reviewed, systematic APC-predicted vs. UIUC-measured comparison with error statistics. Ol et al. (cited in Brandt & Selig) and Deters' later papers are candidates.

---

## 3. Empirical Ct/Cp models from geometry (Quan group)

### Takeaway
Quan's group (Shi et al. 2017; Dai et al. 2018/2019) uses a simplified blade-element model in which Ct is linear in pitch angle and blade count, and C_M is quadratic in pitch angle and proportional to B². They give fitted constants for T-Motor carbon props. This model is cheap and smooth, but it is a coarse approximation.

### Cited Findings
- Model ([Dai, Quan, Ren & Cai, "An Analytical Design Optimization Method for Electric Propulsion Systems of Multicopter UAVs with Desired Hovering Endurance", arXiv:1809.02472, 2018; IEEE/ASME T-Mech 2019](https://ar5iv.labs.arxiv.org/html/1809.02472)):
  - Pitch angle: φ_p = arctan(H_p/(π·D_p)) (Eq. 3), with H_p the pitch and D_p the diameter in m.
  - C_T = k_t0·B_p·φ_p
  - C_M = k_m0·B_p²·(k_m1 + k_m2·φ_p²)  (Eq. 10)
  - k_t0 = 0.25π³·λ·ζ²·K0·ε/(πA+K0)
  - k_m0 = (1/(8A))·π²·λ·ζ²
  - k_m1 = C_fd
  - k_m2 = πA·K0²·ε/(e·(πA+K0)²)  (Eq. 11). In Quan's book the drag term is (ε·φ − α0)², so k_m2 probably carries ε² when α0 = 0. **Flag: verify the ε exponent in Quan's book.**
  - Fitted constants for carbon-fibre props, from T-Motor data: **k_t0 = 0.323, k_m0 = 0.0432, k_m1 = 0.01, k_m2 = 0.9** (Eq. 12).
  - Efficiency index: C_T/C_M = k_t0·φ_p/(k_m0·B_p·(k_m1 + k_m2·φ_p²)) (Eq. 13).
  - The authors note that the constants "may slightly vary" with prop type, material and technology.
- The internal symbols are defined in Shi, Dai, Zhang & Quan, "A practical performance evaluation method for electric multicopters", IEEE/ASME Trans. Mechatronics 22(3), 2017, and in Quan's book *Introduction to Multicopter Design and Control*, Springer 2017, Ch. 4. The citation is taken from arXiv:1809.02472.
  - A = blade aspect ratio, ε = downwash correction, λ and ζ = blade geometry correction factors, K0 = lift-curve slope, e = Oswald factor, C_fd = zero-lift drag coefficient, α0 = zero-lift angle.
  - Quan's book typical values, from memory, **not verified this session**: A = 5, ε = 0.85, λ = 0.75, ζ = 0.55, e = 0.83, C_fd = 0.015, α0 = 0, K0 = 6.11. My search for these values found no confirming source.
- Validation reported: the paper gives no % error for the prop model. It only reports the theoretical optimal φ_p = 0.1054 against a product-statistics value of about 0.1065 — [arXiv:1809.02472](https://ar5iv.labs.arxiv.org/html/1809.02472)
- Cross-check against APC 10x4.5MR (my calculation):
  - Model: φ = arctan(0.45/π) = 0.1423 gives Ct = 0.092, C_M = 0.00488, Cp = 2π·C_M = 0.0307 and FM ≈ 0.72.
  - APC PER3 static at 1000 rpm: Ct = 0.106, Cp = 0.0475, FOM 0.58.
  - So with the T-Motor constants the model under-predicts Ct by about 13 % and Cp by about 35 %. It is optimistic on efficiency for a thin APC plastic prop — [APC PER3](https://www.apcprop.com/files/PER3_10x45MR.dat)

### Inferences
- Use this model only as a fallback for props with no data, and calibrate k_t0 and k_m0 per prop family (APC MR, T-Motor CF, DJI, Gemfan …) against PER3 or UIUC data.
- The model predicts Ct ∝ B and C_M ∝ B², i.e. power per thrust grows with B. This is consistent with the general solidity trend, but in practice the exponents are weaker (see section 4).

### Gaps
- I did not obtain the Merchant & Miller (2006, AIAA 2006-1127) or Gur & Rosen empirical/optimization formulas. Brandt & Selig 2011 cites Merchant & Miller only as measurements of 30 props (6–22 in), not as an empirical fit.
- I did not verify Quan's book constants.

---

## 4. Blade count and pitch/diameter effects

### Takeaway
More blades (higher solidity σ = B·c/(πR)) raise Ct and Cp at a given rpm and D, so the same thrust needs lower rpm. FM usually drops slightly because each blade works at lower Re and with more tip/profile loss. Higher P/D raises both Ct and Cp. Static FM has an optimum at moderate P/D, about 0.3–0.5 for multicopter props.

### Cited Findings
- Quan model: Ct ∝ B·φ_p and C_M ∝ B²·(0.01 + 0.9·φ_p²). Hence C_T/C_M ∝ 1/B, and the optimum pitch angle φ_p,opt = 0.1054 corresponds to H/D ≈ π·tan(0.1054) ≈ 0.33 (my calculation) — [arXiv:1809.02472](https://ar5iv.labs.arxiv.org/html/1809.02472)
- Deters et al. tested multirotor props of similar diameter. Carbon DJI 9450 props had larger CT0 and CP0 than plastic ones (larger twist). Master Airscrew MR 9.4x5 (wider blade) had the highest CT0 and CP0, i.e. more solidity gives more Ct and Cp — [Deters, Kleinke & Selig 2017](https://m-selig.web.engr.illinois.edu/pubs/DetersKleinkeSelig-2017-AIAA-Paper-2017-3743.pdf)
- Deters & Selig 2008 tested 18 two-blade and 2 three-blade micro props statically with FM as the metric. The search snippet does not give values — [Deters & Selig 2008, AIAA 2008-6246](https://m-selig.web.engr.illinois.edu/pubs/DetersSelig-2008-AIAA-2008-6246-MicroProps.pdf)
- **[textbook, not fetched this session]** At constant blade loading C_T/σ, C_T ∝ σ, and profile power C_P0 = σ·Cd0/8. Adding blades at the same chord therefore raises Ct about linearly, while FM falls if C_T/σ falls below its optimum.

### Inferences
- Rule-of-thumb scaling for a calculator, not from a primary source: going from B = 2 to B = 3 at the same D, pitch and chord multiplies Ct by about 1.3–1.4 (less than 1.5 because of the stronger inflow) and Cp by about 1.4–1.5, with FM about 3–8 % lower. **Treat these as placeholders until validated against paired 2-/3-blade data, e.g. APC 10x4.5 vs 10x4.5x3 PER3 files.**
- The PER3 database contains 2-, 3- and 4-blade variants of the same nominal size. Comparing them is the most practical way to get blade-count factors.

### Gaps
- I found no primary source with explicit Ct/Cp ratios for 2 vs 3 vs 4 blades on multicopter props.

---

## 5. Axial (climb / forward-thrust) and edgewise forward flight

### Takeaway
The advance ratio is J = V/(nD), and Ct(J) and Cp(J) are tabulated in APC and UIUC data. Zero thrust occurs at J above P/D: for APC 10x4.5MR it is J0 ≈ 0.586 against P/D = 0.45, i.e. **about 1.30× pitch speed**. For multicopter cruise the rotor is edgewise, so use Glauert's induced-velocity formula.

### Cited Findings
- J and η: J = V/(nD), η = J·Ct/Cp. In the UIUC tests rpm was held fixed while the tunnel speed swept J up to the windmill (zero-thrust) state — [Brandt & Selig 2011](https://m-selig.ae.illinois.edu/pubs/BrandtSelig-2011-AIAA-2011-1255-LRN-Propellers.pdf)
- APC 10x4.5MR at 5000 rpm: thrust ≈ 0 at V = 27.76 mph, J = 0.5863 (Ct = 0.0000, Cp = 0.0136). The ratio J0/(P/D) = 0.5863/0.45 = 1.30 (my calculation) — [APC PER3_10x45MR.dat](https://www.apcprop.com/files/PER3_10x45MR.dat)
- The quadratic hover model T = k·ω² "becomes increasingly inaccurate as the vehicle flies faster", which motivates BEMT for forward flight — search snippet on [arXiv:2109.04741](https://arxiv.org/pdf/2109.04741v3)
- **[textbook, not fetched this session]** Axial climb at speed Vc:
  - v_i/v_h = −Vc/(2v_h) + √((Vc/(2v_h))² + 1)
  - ideal power P = T·(Vc + v_i)
  - In practice P_climb ≈ P_hover + T·Vc/2 for small Vc/v_h.
- **[textbook, not fetched this session]** Edgewise forward flight, Glauert:
  - v_i = T/(2ρA·√((V cosα)² + (V sinα + v_i)²)), with α the disk angle of attack (positive nose-down for propulsion). Solve iteratively.
  - Ideal power P = T·(V sinα + v_i).
  - At high μ = V cosα/(ΩR), v_i ≈ T/(2ρA·V).
  - Add profile power, with Cp0 multiplied by (1 + 4.65μ²), and parasitic power of the airframe, D·V.

### Inferences
- The zero-thrust speed of 1.2–1.4× pitch speed asked about is confirmed by one data point (1.30). More PER3 files should be checked; the ratio is likely higher for low-P/D, thin-airfoil props.
- For the calculator's forward-flight estimate:
  1. Solve the tilt angle from drag/weight balance.
  2. Compute the per-rotor T.
  3. Get v_i from Glauert.
  4. Compute P_ind = κ·T·(V sinα + v_i), add profile power scaled from the hover profile power (Cp_hover − Cp_ideal) × (1 + 4.65μ²), and add parasitic power.
- This is the standard helicopter approach. Referenzrechner's exact method is unknown.

### Gaps
- I did not find a validated small-multicopter edgewise Ct/Cp dataset. NeuroBEM (arXiv:2106.08015) and UIUC/Deters inclined-prop tests are candidates.

---

## 6. Coaxial losses, interference, ground effect

### Takeaway
A coaxial pair needs more power than two isolated rotors for the same total thrust. Momentum theory predicts +28 % (lower rotor in the fully contracted upper wake, equal thrust) to +41 % (coplanar). Small-UAV measurements show about 22–27 % efficiency loss, concentrated on the lower rotor. A penalty factor of about 1.25–1.3 on power is reasonable as a default.

### Cited Findings
- [Brazinskas, Prior & Scanlan, "An Empirical Study of Overlapping Rotor Interference for a Small Unmanned Aircraft Propulsion System", *Aerospace* 3(4):32, 2016](https://www.mdpi.com/2226-4310/3/4/32) (small props, Re below about 250,000):
  - Peak efficiency penalty of **22 %** for axial separation ratio > 0.25.
  - **27 %** loss for a torque-balanced coaxial setup at z/D = 0.05. Another part of the full text says 26 %, so the two figures conflict.
  - The lower rotor loses about 42 % (z/D > 0.6) to about 33 % (closest spacing). The upper rotor performs close to an isolated rotor.
  - Swirl recovery gives about +4 %.
  - With partial overlap, the smallest penalty was 3 % at a rotor separation ratio of 0.95–1.
  - [Southampton repository copy](https://eprints.soton.ac.uk/401416)
- Pitch tuning: raising the lower-rotor pitch increases total coaxial efficiency by 2–5 %. This is a search snippet of a 2022 *Drones* paper, not opened — [Drones 6(4):91](https://uis.brage.unit.no/uis-xmlui/bitstream/11250/2997603/1/drones-06-00091-v2.pdf)
- A thrust-stand study of a 26" upper / 29" lower rotor reported 16 % thrust loss vs. 23 % for the reverse arrangement, and power increase 22.5 % vs. 25.5 %. This is a search snippet and I did not confirm the source — [preprints.org manuscript](https://www.preprints.org/frontend/manuscript/28714f4f6b6518ae4ebe1b3d6127259f/download_pub)
- **[textbook, not fetched this session]** Coax momentum theory, Leishman (also Leishman & Ananthan 2006):
  - Interference induced-power factor κ_int relative to two isolated rotors: √2 ≈ 1.414 for coplanar rotors, ≈ 1.281 for equal thrust with the lower rotor in the vena contracta of the upper.
  - The torque-balanced case gives a somewhat lower value (≈ 1.16 in Leishman's analysis, as I recall it; **verify**).
  - Coleman 1997 (NASA TP-3675) surveys coaxial experiments.
- **[textbook, not fetched this session]** Ground effect, Cheeseman & Bennett 1955: T_IGE/T_OGE = 1/(1 − (R/(4z))²) at constant power, with z the rotor height above ground. It is negligible for z > about 1 D.

### Inferences
- Default calculator settings:
  - coaxial: power per unit thrust ×1.25 (range 1.2–1.35)
  - or equivalently thrust at the same total power ×0.85 (1/1.25^(2/3) = 0.86; my calculation)
  - offer an option for a larger or higher-pitch lower prop.
- Arm/frame blockage under the prop typically costs a few percent of thrust. I found no primary source in this session, so it should go under Gaps.

### Gaps
- Arm and frame interference percentages: no source found.
- I did not open Coleman 1997 (NASA TP-3675) or Leishman & Ananthan.
- The 26/27 % conflict in Brazinskas et al. is unresolved.

---

## 7. Data sources and formats

### Takeaway
APC PER3 files give predicted (not measured) Ct, Cp, η, thrust, power, torque, Re and FOM vs. speed in blocks per rpm. UIUC gives measured Ct, Cp and η vs. J, static data and geometry. Use UIUC to calibrate or bias-correct APC predictions, and expect APC to be optimistic at low Re.

### Cited Findings
- PER3 format, from [APC PER3_10x45MR.dat](https://www.apcprop.com/files/PER3_10x45MR.dat):
  - Header: prop name, version (e.g. `v2022-0915`), simulation date, "AIRFOIL AERO DATA GENERATED USING: POLAR DIAGRAMS".
  - Then one block per rpm starting `PROP RPM = 1000`, with blocks separated by blank lines.
  - Columns: `V (mph) | J | Pe | Ct | Cp | PWR (Hp) | Torque (In-Lbf) | Thrust (Lbf) | PWR (W) | Torque (N-m) | Thrust (N) | THR/PWR (g/W) | Mach | Reyn | FOM`.
  - Example static row at 1000 rpm: Ct 0.1060, Cp 0.0475, thrust 0.150 N, power 0.285 W, 53.78 g/W, Re 12,936, FOM 0.5801.
  - The files are generated by APC's vortex-theory code with polar diagrams, and APC says they are best used "on a comparative basis" — [APC](https://www.apcprop.com/?p=231)
- UIUC Propeller Data Site ([index](https://m-selig.ae.illinois.edu/props/propDB.html), [Vol. 4](https://m-selig.ae.illinois.edu/props/volume-4/propDB-volume-4.html)):
  - Wind-tunnel measurements: thrust from a load cell on a flexural-pivot arm, torque from a reaction torque transducer.
  - Advance-ratio sweeps at about 4 rpm values; static thrust over 1500–7500 rpm.
  - Corrections for pitot inflow, solid blockage and Glauert wall effects.
  - Vol. 1 covers mostly 2-blade props of 9–11 in.
  - [Brandt & Selig 2011](https://m-selig.ae.illinois.edu/pubs/BrandtSelig-2011-AIAA-2011-1255-LRN-Propellers.pdf)
- Multirotor-specific static data (APC MR, DJI 9450 plastic/carbon, Master Airscrew MR, 3DR Solo, Hubsan) with chord and twist geometry. Tractor and pusher versions agreed well — [Deters, Kleinke & Selig 2017](https://m-selig.web.engr.illinois.edu/pubs/DetersKleinkeSelig-2017-AIAA-Paper-2017-3743.pdf); further static data on 11 small quadrotor props in [Deters et al. 2018, AIAA 2018-4122](https://m-selig.web.engr.illinois.edu/pubs/Deters-et-al-2018-AIAA-Paper-2018-4122.pdf)
- APC data shows little spread in Ct with rpm, while UIUC data shows considerable spread, because of real Re effects. This is a user report — [OpenVSP group](https://groups.google.com/g/openvsp/c/eBRFdDbuJd8)

### Inferences
- Parsing PER3 is simple: split on `PROP RPM =`, skip the two heading lines, read whitespace-separated rows, and interpolate bilinearly in (rpm, V).
- APC's FOM column uses FM = Ct^1.5/(√(π/2)·Cp), so it can be checked directly.
- For hover only the V = 0 row per rpm is needed. That gives Ct0(rpm) and Cp0(rpm), which automatically includes APC's modelled Re trend.

### Gaps
- I found no quantified APC-predicted vs. measured error statistics. APC's 2022 accuracy claim is from the vendor and unverified.

## Große Props (26–56″) aus Hersteller-Prüfstandsdaten (2026-12-10)

Methode: `node tests/prop-fit.mjs 26` fittet pConst/tConst je Prop aus den Zeilen in `tests/thrust-tests.json` (Schub, Drehzahl, Strom, Spannung). Ct kommt direkt aus Schub und Drehzahl, die Wellenleistung aus (I/Gas − Io)·U/min/Kv. Damit hängt der Fit nur von Kv und Io des Motors ab, nicht von Rm.

Ergebnis: Große Carbon-Props landen bei tConst ≈ 1,0–1,3 und pConst ≈ 0,8–1,05. Das ergibt einen Gütegrad FM ≈ 0,65–0,8. Der Carbon-Standard (1,0 / 1,15) liegt bei FM 0,48, also rund 35 % zu viel Schwebeleistung. Unabhängige Gegenprobe am X11-Plus-50-%-Punkt (15,3 kg, 1908 W, 43″): Die ideale Strahlleistung beträgt 1233 W. Mit η ≈ 0,85 für Motor und Regler folgt FM ≈ 0,76.

Eingetragen sind vorerst nur die Hobbywing-MFP-Props (30x11, 34x11, 36x19, 43x14, 56x20). Bei den T-Motor-G- und KDE-Props verbessert der Fit den Strom (mittlere Abweichung bei 50 % Gas 40 → 21 %, bei 100 % 76 → 50 %). Der Vollgas-Schub wird aber zu hoch (17 → 47 %). Ursache ist das Motormodell: Mit gemessenem Prop sagt es bei Vollgas 10–30 % zu viel Drehzahl voraus. Der effektive Widerstand (Gas·U − U/min/Kv)/I_Motor liegt in den Messungen 3–10× über dem Datenblatt-Rm (z. B. U15 II 80 Kv: 0,091 Ω statt 0,017 Ω). Bisher haben sich der zu leichte Standard-Prop und das zu starke Motormodell gegenseitig aufgehoben. Erst wenn das Motormodell bei Vollgas korrigiert ist, kommen die übrigen Fits in die DB.

Offen: ob die Lücke am Regler liegt (100 % Gas ≠ 100 % Tastgrad, FOC-Timing), am Prüfstand (Zuleitung) oder an zu hoch angegebenen Kv-Werten. Der Kv-Ansatz allein erklärt sie nicht: Beim U15 II ergibt sich bei 50 % Gas ein effektiver Kv von 76, bei 100 % von 66.

### Nachtrag: Vollgas-Korrektur im Motormodell (2026-12-10)

Ein Ausgleich über alle 124 Prüfstandszeilen mit Io/Rm zeigt: Die Lücke ist kein Widerstand. Ein Modell U/min/Kv = dMax·d·U − k·I·Rm ergibt bei Vollgas k ≈ 0 und dMax ≈ 0,73–0,86 je Hersteller (T-Motor 0,72, KDE 0,85, MAD 0,86). Der Fehlbetrag wächst mit dem Gas: Bei 50 % liegt der effektive Tastgrad bei 0,93·d, bei 100 % bei 0,82. Das Modell rechnet jetzt mit d_eff = d·(1 − 0,17·d^1,4) und Akkustrom = d_eff·I_Motor (wie ein lastabhängig kleinerer Kv, keine Zusatzwärme im Regler; die Variante „Verlust im Regler“ trifft den Strom schlechter). Die Ursache bleibt offen (Regler-Maximaltastgrad, FOC-Feldschwächung, Ankerrückwirkung); die Prüfstandsspannungen sind gemessen, ein Zuleitungsabfall erklärt es also nicht.

Mit der Korrektur sind alle gleichnamigen T-Motor-, KDE- und Hobbywing-Props gefittet (22 Einträge). Ergebnis `node tests/thrust-validate.mjs`, Mittelwert / mittlerer Betrag:

| | Schub | Strom | Drehzahl |
|---|---|---|---|
| vorher, Vollgas | +17 / 18 % | +72 / 72 % | +18 / 18 % |
| jetzt, Vollgas | −3 / 13 % | −8 / 14 % | +1 / 6 % |
| vorher, Teillast | −3 / 11 % | +34 / 36 % | +7 / 9 % |
| jetzt, Teillast | 0 / 14 % | +1 / 17 % | +1 / 6 % |

Die Hobbywing-Komplettantriebe (Io/Rm geschätzt) treffen jetzt bei Vollgas Schub −10 bis +14 % statt +28 bis +62 % (Ausreißer X9 110 Kv). Der Referenzrechner-Abgleich in `tests/compare.mjs` rechnet mit `dutyLoss: 0`, weil Referenzrechner diesen Term nicht hat.
