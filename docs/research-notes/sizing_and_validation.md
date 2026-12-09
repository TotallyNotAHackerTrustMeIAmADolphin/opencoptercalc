# Multicopter component weight estimation, sizing loops, validation data, and existing calculators

Scope: electric multicopters 100 g – 25 kg. Research date 2026-12-09. About 20 tool calls. Several primary PDFs could not be read: Biczyski 2020 (Cranfield/HAL/SciSpace returned 403, bot wall or empty), Bershadsky 2017 dissertation (core.ac.uk 403) and the SizingLab lab page 04 (404). Those items are listed under Gaps.

## Weight scaling laws and regression formulas for components (motor, ESC, battery, frame, propeller, wiring)

### Takeaway
The best openly documented, numerically complete set of component scaling laws is the ISAE-SUPAERO / INSA Toulouse "SizingLab" course (Budinger, Delbecq, Pollet). It uses a reference component plus power-law similarity. Motor mass scales with nominal torque^(3/3.5). Battery mass is linear in voltage × capacity, i.e. in energy. ESC mass is linear in power. Regression constants from Bershadsky and Biczyski could not be retrieved in this session.

### Cited Findings
- **LiPo battery (SizingLab).** Reference pack: 5 Ah, 2S, 50C, 7.4 V, 0.273 kg. `M_bat = 0.273 kg · (U_bat/7.4 V) · (C_bat/5 Ah)`, which is linear in energy (about 0.273 kg / 37 Wh ≈ 135 Wh/kg at pack level). Max current: `I_max = 250 A · (C_bat/5 Ah)`, i.e. 50C. Worked example: 3.3 Ah 4S gives ≈ 0.360 kg and 165 A. — [SizingLab, Estimation models with scaling laws](https://sizinglab.github.io/sizing_course/laboratories/Lab-package_delivery_UAV/4-estimation_models-scaling_laws.html)
- **Brushless outrunner motor (SizingLab).** Reference AXI 2217/20: T_nom = 0.151 N·m, T_max = 0.198 N·m, K_T = 1.14e-2 N·m/A, T_friction = 6.25e-3 N·m, R = 0.185 Ω, J = 2.5e-5 kg·m², mass 69.5 g. Scaling laws, with x* = x/x_ref:
  - `M* = T_nom*^(3/3.5)` (exponent ≈ 0.857)
  - `T_max* = T_nom*`
  - `T_fr* = T_nom*^(3/3.5)`
  - `R* = K_T*² · T_nom*^(-5/3.5)`
  - `J* = T_nom*^(-5/3.5)` as printed on the page

  The lab extraction prints J* with a negative exponent. Physically J should grow with size (classically J* ∝ T*^(5/3.5)), so verify this against the source. — [SizingLab, Estimation models with scaling laws](https://sizinglab.github.io/sizing_course/laboratories/Lab-package_delivery_UAV/4-estimation_models-scaling_laws.html)
- **ESC (SizingLab).**
  - Catalogue power-law fit: `V_esc = 1.84 · P_esc^0.36` [V, W], R² = 0.830.
  - Linear mass fit without intercept: `M_esc ≈ 2.88e-2 g/W · P_esc`, R² = 0.738.
  - Physical argument: conduction losses give d* = P*^(1/3), V* ≈ P*^(1/3), hence M* = P*.

  — [SizingLab, Estimation models with scaling laws](https://sizinglab.github.io/sizing_course/laboratories/Lab-package_delivery_UAV/4-estimation_models-scaling_laws.html)
- In the SizingLab multirotor lab, the ESC is sized from take-off power, with mass linear in power relative to a reference (Turnigy K_Force 70HV) and an assumed ESC efficiency of 0.95. The battery reference is an MK-quadro pack, with max discharge current tied to capacity (e.g. 50 × Ah). — [SizingLab, Battery and ESC selection](https://sizinglab.github.io/sizing_course/laboratories/Lab-multirotor/05c_BatteryESCSelection.html); [SizingLab, Scaling laws of electrical components (search snippet)](https://sizinglab.github.io/sizing_course/laboratories/Lab-multirotor/04_ScalingLawsElectricalComponents.html)
- Primary papers behind the course:
  - Budinger, Reysset, Ochotorena, Delbecq, "Scaling laws and similarity models for the preliminary design of multirotor drones", Aerospace Science and Technology, 2020.
  - Delbecq, Budinger, Ochotorena, Reysset, Defaÿ, "Efficient sizing and optimization of multirotor drones based on scaling laws and similarity models", Aerospace Science and Technology 102, 2020.

  The motor laws come from Budinger et al. 2012 ("estimation models" for electromechanical actuators). Other subsystems use physical expressions, and regression models are used where data are available (propeller performance, landing gear). — [HAL hal-02997596](https://hal-univ-tlse3.archives-ouvertes.fr/hal-02997596); [ar5iv 2301.12905, which cites them](https://ar5iv.labs.arxiv.org/html/2301.12905)
- Pollet, Delbecq, Budinger, Moschetta, Liscouët, ICAS 2022 (paper 0383), propose low-fidelity, computationally efficient sizing models for multicopters, fixed-wing and VTOL drones. — [ICAS2022_0383](https://www.icas.org/icas_archive/ICAS2022/data/papers/ICAS2022_0383_paper.pdf)
- Liscouët et al. 2022 present a conceptual multirotor design method that includes controllability analysis, sizing optimization and safety assessment. This is a secondary citation; the venue was not verified. — [HorizonUAM powertrain paper, arXiv 2309.10631](https://arxiv.org/pdf/2309.10631)
- **Bershadsky / Johnson / Haviland, Georgia Tech.** The papers are:
  - "Electric multirotor UAV propulsion system sizing for performance prediction and design optimization", 57th AIAA SDM Conference, AIAA 2016-0581.
  - "Electric Multirotor Propulsion System Optimization for Mission Objectives", AHS 72nd Forum, 2016.

  Components covered are motors, propellers, batteries, ESCs and drive wiring. The PhD dissertation "Electric Multirotor Design and Optimization" (Aug 2017) has section 3.2.1 "Motor" under component parameterization (the Multirotor Sizing Tool, MST/EMST). A review criticises the tool for using a constant motor efficiency. — [Dai et al. ref. 24](https://arxiv.org/pdf/1908.06301); [SAE Mobilus](https://saemobilus.sae.org/papers/electric-multirotor-propulsion-system-optimization-mission-objectives-f-0072-2016-11397); [Georgia Tech repository](https://repository.gatech.edu/entities/publication/4ba07866-18c3-49a3-b0f0-ecf1a64a3cd4); [PSU Pure](https://pure.psu.edu/en/publications/electric-multirotor-propulsion-system-sizing-for-performance-pred/)
- Biczyski, Sehab, Whidborne, Krebs, Luk, "Multirotor Sizing Methodology with Flight Time Estimation", Journal of Advanced Transportation 2020, article 9689604, doi:10.1155/2020/9689604 (open access, DOAJ-indexed). The method selects off-the-shelf propellers and motors and estimates flight time by modelling battery discharge at constant power. — [Cranfield DSpace 1826/15018](https://dspace.lib.cranfield.ac.uk/handle/1826/15018); [HAL hal-02504788](https://hal-centralesupelec.archives-ouvertes.fr/hal-02504788v1)
- A recent MDPI Aerospace paper, "Brushless DC Motor Sizing Algorithm for Small UAS Conceptual Designers" (Aerospace 11(8):649, 2024), is a candidate source for motor-mass regressions. It was found but not read. — [MDPI](https://mdpi.com/2226-4310/11/8/649)

### Inferences
- For a calculator, the SizingLab laws give a defensible default when no catalogue part is chosen:
  - motor mass ∝ T^0.857 (equivalently ∝ (P/ω)^0.857)
  - ESC ≈ 0.029 g/W
  - battery mass = energy / (≈135 Wh/kg, using the 2S reference), or 150–240 Wh/kg for modern LiPo/Li-ion (see Dai below)
- The ESC fit has R² = 0.74 and the ESC voltage fit R² = 0.83. Expect roughly ±25–40 % scatter on individual parts even if total-vehicle sizing errors are smaller.

### Gaps
- The numeric constants of Bershadsky's motor, ESC, prop and wiring regressions could not be retrieved (dissertation PDF 403). Not verified: I recall that Bershadsky uses regressions of motor mass vs. Kv and max power, and wiring mass from wire gauge and length.
- The exact regression formulas in Biczyski 2020 could not be retrieved (all mirrors blocked).
- I found no openly retrieved formula for frame/arm mass vs. wheelbase, propeller mass vs. diameter, or a wiring mass fraction. SizingLab has "Frame selection" and "Propeller selection" pages (7.15, 7.21) that were not fetched.
- The paper by Gatti was not located.

## Whole-vehicle sizing loops and typical mass breakdown fractions

### Takeaway
Open methods close the mass loop as follows: total mass = payload + airframe fraction × total + battery + n × propulsion unit. The airframe (structure plus avionics) fraction is 0.08–0.40, with 0.19 as the statistical mean (Bershadsky, via Dai et al.). The battery then takes whatever remains of hover-thrust capacity.

### Cited Findings
- **Mass equations (Dai, Quan, Cai, "Design Automation and Optimization Methodology for Electric Multicopter UAVs", arXiv:1908.06301, 2019).**
  - Total mass: `m_copter = m_load + m_airframe + m_battery + n_p · m_mep`, where m_mep is the mass of one motor + ESC + propeller set.
  - Airframe: `m_airframe = γ_air · m_copter`. γ_air ranges 0.08–0.40 depending on materials and structure, with mean γ_air = 0.19 "for common multicopters" (statistics from Bershadsky et al. AIAA 2016-0581). The airframe term includes the flight controller and other instruments.
  - Hover thrust per rotor: `T_hover = γ · T_max`, where γ is the throttle/thrust ratio (e.g. 0.55 for "heavy load").
  - Hover mass: `m_copter = n_p · γ · T_max / g`.
  - Battery: `m_battery = (1 − γ_air) · m_copter − m_load − n_p · m_mep`.

  — [arXiv 1908.06301](https://arxiv.org/pdf/1908.06301)
- **Current and endurance (Dai et al.).**
  - Per-rotor current vs. thrust uses a 2nd-order polynomial fitted to measured data: `I_e = k_t2 · T² + k_t1 · T + k_t0`.
  - Battery current: `I_b = n_p · I_e + I_other`, with I_other ≈ 0.5 A for avionics.
  - Discharge time from battery specific energy: `ρ_b = U_b · I_b · t_dis/60 / m_battery`. The worked example uses 240 Wh/kg for "LiPo" with a capacity reserve.

  — [arXiv 1908.06301](https://arxiv.org/pdf/1908.06301)
- **Validation of Dai et al. against a real build.** The tool reproduced an F450-class quad (450 mm, 1.5 kg) for 0.5 kg payload, 17 min hover and 50 m altitude (ρ = 1.22 kg/m³). Real-vehicle tests on a test bench were described as "very close … within the measuring errors". Table 2 numbers were not extracted. — [arXiv 1908.06301](https://arxiv.org/pdf/1908.06301)

### Inferences
- With γ_air ≈ 0.19 and propulsion units typically 15–25 % of mass, the battery fraction for an endurance-optimised hobby/commercial quad falls out at about 30–45 %. This is an inference from the equation, not a sourced statistic.

### Gaps
- No source found giving per-class mass breakdowns (FPV 5", camera drones, heavy lift) with measured fractions. Bershadsky's AIAA 2016-0581 statistical dataset behind γ_air = 0.19 was not retrieved.

## Validation data sources

### Takeaway
Measured static propeller coefficients come from UIUC (wind tunnel, free, zip download). APC PER3 files are computed, not measured, so use them for comparison only. A community test-stand database offers >1500 motor+prop static tests (browsable, no bulk export found). Beihang publishes an XLS of >1500 measured motor-ESC-prop combinations.

### Cited Findings
- **UIUC Propeller Data Site (Selig).**
  - Vol. 1 (Brandt 2005 MS thesis; Brandt & Selig AIAA 2011): wind-tunnel C_T and C_P vs. advance ratio J at several RPM, plus static data, for about 140 small UAV/model propellers. Includes geometry (chord and twist at 18 radial stations from 15 % R to the tip).
  - Vol. 2 (Deters): about 70 small props (APC, Crazyflie, DA4002, E-Flite, GWS).
  - Vol. 4 (Dantsker): 17 APC Thin Electric props, 12–21 in.

  Files are plain text (.peo extension, rename to .txt) and the whole database is available as UIUC-propDB.zip. No explicit licence was found. — [UIUC propDB](https://m-selig.ae.illinois.edu/props/propDB.html); [Vol 1](https://m-selig.ae.illinois.edu/props/volume-1/propDB-volume-1.html); [Vol 2](https://m-selig.ae.illinois.edu/props/volume-2/propDB-volume-2.html); [Vol 4](https://m-selig.ae.illinois.edu/props/volume-4/propDB-volume-4.html); [Brandt appendix](https://m-selig.web.engr.illinois.edu/props/volume-1/Brandt_2005_UIUC-MS-Thesis_Appendix.pdf)
- **APC Propellers.** The Downloads page offers a performance data archive (PER3 text files, 202503 stamp), geometry files and a technical-data spreadsheet, for all production props. The files give thrust, torque, power and efficiency vs. airspeed and RPM. APC states the data are computer-generated, not measured. A MATLAB reader exists on File Exchange (#127833). — [APC file downloads](https://www.apcprop.com/technical-information/file-downloads); [MathWorks FEX 127833](https://www.mathworks.com/matlabcentral/fileexchange/127833-read-apc-propellers-performance-data)
- **Prüfstandsdatenbank.**
  - Contents: community-uploaded static thrust-stand tests, about 1513 propulsion systems (thrust, torque, RPM, voltage, current, derived efficiencies), with per-test plots.
  - Stands: Series 1580 (≤5 kgf) and Series 1780 (≤75 kgf).
  - Access: uploading requires an account and an Prüfstand stand; changing units requires login.
  - Caveats: static data only, and Prüfstand recommends own validation. No bulk download or licence was found.

  — [Prüfstandsdatenbank](); [How to use the database]()
- **Beihang (Quan Quan group).** A motor-ESC-propeller combination database at http://rfly.buaa.edu.cn/res16/mepdata.xls holds >1500 "experimentally verified" combinations covering 0.2–50 kg multicopters. — [arXiv 1908.06301](https://arxiv.org/pdf/1908.06301)
- **NASA.** NASA Ames rotorcraft publications include small-multicopter test reports, e.g. NASA CR-2017-219486 and Russell et al. AHS 72 (2016). These are candidate sources for wind-tunnel multicopter data and were found but not read. — [NASA CR-2017-219486](https://rotorcraft.arc.nasa.gov/Publications/files/NASA%20CR-2017-219486_Final.pdf); [72-2016-374](https://rotorcraft.arc.nasa.gov/Publications/files/72-2016-374.pdf)

### Inferences
- A validation set could combine UIUC (prop aerodynamics, measured), Beihang (full motor+prop+ESC electrical chain, static) and APC PER3 (a cross-check for computed values, with known discrepancies). The common reference quantity is static thrust and current vs. throttle/RPM at a given voltage.

### Gaps
- Miniquadtestbench (miniquadtestbench.com): the search index returned nothing, so content, format and licence are unverified.
- T-Motor and other manufacturer thrust tables (per-motor PDF/web tables: throttle %, thrust g, current A, power W, efficiency g/W, RPM, temperature) were not researched this session.
- Flight-log datasets (e.g. ArduPilot/PX4 logs) were not researched.
- No licences were stated for UIUC, Prüfstand or the Beihang XLS.

## Publicly known methods of existing calculators (Referenzrechner, MotoCalc, Drive Calculator, flyeval.com)

### Takeaway
Referenzrechner publishes accuracy claims, not methods: Referenzrechner ±15 %, Referenzrechner ±10 %, Referenzrechner "typically within 5 %". flyeval.com is the only tool with a peer-reviewed method (Shi et al. 2017; Dai et al. 2019). MotoCalc and Drive Calculator are documented only through the generic Kv/Rm/Io motor model.

### Cited Findings
- **Referenzrechner** states "Accuracy: +/-15%", advises verifying by measurement before flight, and flags some test data as calculated with "reduced accuracy". Referenzrechner states ±10 %. Referenzrechner claims "typically within 5%". The release notes mention features (dynamic resistance, ESC duty cycle, range estimate) but no equations. — [referenzrechner](); [ArduPilot forum copy](https://discuss.ardupilot.org/uploads/default/original/3X/1/1/11dc57cc4ccd1ed70ad9c48f215e57209b84051e.pdf); [Referenzrechner release notes](); [Referenzrechner]()
- **Referenzrechner help (Referenzrechner).** Recommends a Kelvin 4-wire measurement for Ri and a full-throttle no-load test for Io and Kv. This implies a Kv/Io/Ri motor model. — [Referenzrechner help]()
- **Generic "three-constant" model** used by MotoCalc-style tools:
  - `P_out = (V − I · Rm) · (I − Io)`
  - `RPM = Kv · (V − I · Rm)`
  - Copper loss = I² · Rm; iron/no-load loss = V · Io

  The MotoCalc page is a secondary source of uncertain provenance. — [BLDC constants](https://bldc-apps.pages.dev/constants.html); [Scribd MotoCalc formulas (secondary)](https://www.scribd.com/document/722347076/Motor-Calcs-v11-Simple)
- **flyeval.com (Beihang).**
  - Method: Shi, Dai, Zhang, Quan, "A practical performance evaluation method for electric multicopters", IEEE/ASME Trans. Mechatronics 22(3), 2017.
  - Theory: Quan, *Introduction to Multicopter Design and Control*, Springer 2017, Ch. 4 "Modeling and Evaluation of Propulsion System".
  - Inputs: only manufacturer specifications of propeller, motor, ESC and battery.
  - Outputs: performance indices such as hover time, max payload and max tilt angle.
  - Design optimizer: http://flyeval.com/recalc.html, built on Dai et al. 2019. It uses an offline-fitted combination database plus an online mass-loop solve (equations above), runs in under 30 ms, and had >10,000 visitors in 2018.

  — [arXiv 1908.06301](https://arxiv.org/pdf/1908.06301); [Springer chapter](https://rd.springer.com/chapter/10.1007/978-981-10-3382-7_4); [rfly course page](https://rfly.buaa.edu.cn/course.html)

### Inferences
- An "Referenzrechner clone" can reasonably target ±15 % on hover current and flight time, since that is the band Referenzrechner itself advertises for multicopters.

### Gaps
- Drive Calculator (Christian Persson): no methodological documentation was found this session.
- MotoCalc: no primary documentation was retrieved.
- Shi et al. 2017: the numeric accuracy (e.g. hover-time error %) was not retrieved.
- Referenzrechner: no published description of its propeller model (e.g. how Ct/Cp are derived from diameter and pitch) was found.
