# How a browser calculator can honestly estimate multicopter flight performance

The power-system and flight performance of an electric multicopter can be calculated with a chain of five simple, well-documented models. The propeller is described by Ct/Cp coefficients (revolutions-per-second convention) plus momentum theory and figure of merit (FM ≈ 0.5–0.65). The motor follows Drela's three-constant equivalent circuit (Kv, Io, Rm), the ESC a PWM buck converter with I_battery = d·I_motor. The battery is an Rint model, OCV(SOC) − I·R. For forward flight there is the helicopter power balance of induced power (Glauert), profile power (1 + 4.65 μ²) and parasite power. In the few flight-validated cases this chain achieves **±2.5–10 % for power and hover time**. Range and top speed remain less certain (±20–30 % and more), because they depend almost entirely on the rarely published drag area and on the thrust decay with inflow. The bar for such tools is modest: commercial calculators typically claim only **±15 %** and publish no equations. The calculator is best validated with measured propeller data (UIUC), test-stand data for complete power systems (e.g. the Beihang XLS with >1500 combinations) and the manufacturer specs that Bauersfeld & Scaramuzza recalculated for six production drones. OpenCopterCalc is in line with this in its basic models. The biggest gaps are the rigid flight-time formula (capacity divided by current), the range "at half top speed" and some early fit constants without physical justification.

## Propeller: Ct/Cp tables beat any geometry formula

The basis is the propeller convention **T = Ct·ρ·n²·D⁴ and P = Cp·ρ·n³·D⁵** with n in revolutions per second, as used by UIUC and APC ([Deters, Kleinke & Selig 2017](https://m-selig.web.engr.illinois.edu/pubs/DetersKleinkeSelig-2017-AIAA-Paper-2017-3743.pdf)). In this convention the figure of merit is **FM = Ct^1.5 / (√(π/2)·Cp) ≈ 0.798·Ct^1.5/Cp**. The often-quoted form with √2 applies only to the helicopter convention with blade tip speed. The formula can be checked directly against the FOM column of an APC PER3 file: for the APC 10x4.5MR at 1000 RPM (Ct = 0.1060, Cp = 0.0475) it gives 0.5797, APC lists 0.5801 ([APC PER3_10x45MR.dat](https://www.apcprop.com/files/PER3_10x45MR.dat)). In hover, momentum theory gives the power P = T^1.5/(FM·√(2ρA)), and the thrust coefficient gives the speed n = √(T/(Ct·ρ·D⁴)). The required hover power does not depend on pitch, only on thrust, disk area and FM ([Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)).

How good small propellers are depends strongly on the Reynolds number. Multicopter propellers mostly operate at Re (75 % radius) below 200,000 ([Deters et al. 2017](https://m-selig.web.engr.illinois.edu/pubs/DetersKleinkeSelig-2017-AIAA-Paper-2017-3743.pdf)). In the UIUC measurements on 79 propellers, peak efficiency was between **0.28 and 0.65** and rose consistently with RPM ([Brandt & Selig 2011](https://m-selig.ae.illinois.edu/pubs/BrandtSelig-2011-AIAA-2011-1255-LRN-Propellers.pdf)). It follows that a figure of merit above about 0.75 for a small propeller is a warning sign of faulty input data. A calculator should therefore display FM as a derived plausibility quantity.

For propellers without measured data there are two fallback approaches, both coarse. Blade element momentum theory (BEMT) needs chord and twist distributions as well as airfoil polars at the right low Reynolds number. It predicts thrust better than power; user reports mention a passable Ct but deviating Cp prediction ([MachUp forum](https://groups.google.com/g/machup_forum/c/8V9IKlbKNwU)). The geometry model of the Quan group sets **Ct = k_t0·B·φ_p** and **C_M = k_m0·B²·(k_m1 + k_m2·φ_p²)** with φ_p = arctan(H/(πD)). The constants fitted to T-Motor carbon fiber propellers are k_t0 = 0.323, k_m0 = 0.0432, k_m1 = 0.01 and k_m2 = 0.9 ([Dai, Quan, Ren & Cai 2018](https://ar5iv.labs.arxiv.org/html/1809.02472)). Against the APC 10x4.5MR this model underestimates Ct by about 13 % and Cp by about 35 %, making it too optimistic on efficiency. It is only suitable as a fallback with calibration per propeller family. The model puts the optimum at φ_p ≈ 0.105, i.e. at a pitch ratio of H/D ≈ 0.33 ([arXiv:1809.02472](https://ar5iv.labs.arxiv.org/html/1809.02472)).

For the **blade count**, reliable primary values are missing. More blades or more blade area increase Ct and Cp; the wide-blade Master Airscrew MR had the highest static coefficients in the UIUC tests ([Deters et al. 2017](https://m-selig.web.engr.illinois.edu/pubs/DetersKleinkeSelig-2017-AIAA-Paper-2017-3743.pdf)). The factor of 1.3–1.4 on Ct when going from 2 to 3 blades, with 3–8 % less FM, is only a rule of thumb. It should be checked against paired PER3 files, such as 10x4.5 vs. 10x4.5x3.

**Coaxial arrangements** cost measurable power. Small coaxial rotors lose **22–27 %** of peak efficiency. Almost all of the loss occurs at the lower rotor (33–42 %); the upper one works almost like a single rotor ([Brazinskas, Prior & Scanlan 2016](https://www.mdpi.com/2226-4310/3/4/32)). Momentum theory predicts +28 % (lower rotor in the contracted wake) to +41 % (coplanar) ([Leishman, Principles of Helicopter Aerodynamics](https://www.cambridge.org/core/books/principles-of-helicopter-aerodynamics/), textbook value, not verified in this research). A power surcharge of **×1.25 (range 1.2–1.35)** is a reasonable default. Quan's book gives a blanket figure of about 20 % loss in thrust efficiency ([Dai, Quan, Cai 2019](https://arxiv.org/pdf/1908.06301)).

## Motor and ESC: Drela's equivalent circuit is enough, Io and Rm are the weak points

All calculators of this class use Drela's first-order model: **Q = (I − Io)/Kv, ω = (V − I·R)·Kv, η = (1 − I·R/V)(1 − Io/I)**. Energy conservation gives Kt = Kv in SI units, so in practice Kt [N·m/A] = 9.549/Kv [RPM/V] ([Drela 2007](https://web.mit.edu/drela/Public/web/qprop/motor1_theory.pdf); [QPROP documentation](https://web.mit.edu/drela/Public/web/qprop/qprop_doc.txt)). The best efficiency at fixed terminal voltage is at **I_opt = √(Io·V/R)**. There, copper and no-load losses are about equal. MotoCalc requires exactly the same three constants ([MotoCalc manual](https://www.motocalc.com/motocalc.htm)). This research found no reliable accuracy figures for this model on outrunners.

The **no-load current Io** rises with RPM. Drela models it as **io(Ω) = io0 + io1·Ω + io2·Ω²**: a constant part for bearing friction, linear and quadratic parts for air friction ([Drela 2006](https://web.mit.edu/drela/Public/web/qprop/motor2_theory.pdf)). In EC motors the RPM dependence is particularly pronounced because of eddy-current losses ([maxon](https://support.maxongroup.com/hc/en-us/articles/360013761160)). Datasheet Io is usually measured at 10 V ([Dai et al. 2018](https://arxiv.org/pdf/1809.02472.pdf)). Using this value unchanged at 6S or 12S underestimates iron losses, and a simple calculator then overestimates efficiency at high voltage. Physically, outrunners follow at least io ≈ a + b·Ω (hysteresis constant, eddy current linear). A power law Io ∝ n^x with 0 < x < 1 is equivalent over a limited range. **There is no published source for the exponent**, nor for how commercial calculators scale Io.

For the **winding resistance**, sources diverge widely. Copper has a temperature coefficient of 0.0039/K referenced to 20 °C; Drela gives 0.0042/K ([Drela 2006](https://web.mit.edu/drela/Public/web/qprop/motor2_theory.pdf)). At a winding temperature of 80 °C, R thus rises by 22–25 %. Dai et al. found from full-throttle tests an effective resistance of **2 to 3 times** the datasheet value ([Dai et al. 2018](https://arxiv.org/pdf/1809.02472.pdf)). However, this factor lumps together heating, ESC resistance, wires and connectors. A calculator that tracks these parts separately (R_total = Rm(T) + R_ESC + R_wire + R_battery) needs a much smaller correction factor on Rm.

The **ESC** is a buck converter: U_motor = d·U_battery and, by power balance, **I_battery ≈ d·I_motor**, plus conduction losses. MotoCalc uses 0.01 Ω ESC resistance as default ([MotoCalc manual](https://www.motocalc.com/motocalc.htm)). Dai's simplified form I_ESC = I_motor at throttled voltage is energetically inconsistent and unsuitable for part throttle ([Dai et al. 2018](https://arxiv.org/pdf/1809.02472.pdf)). Gauthier et al. show that the linear relation "throttle = voltage fraction" breaks down at low throttle, because back-EMF is barely measurable there ([Gauthier et al. 2023](https://ar5iv.labs.arxiv.org/html/2312.09981)). A calculator should therefore explicitly output the duty cycle rather than "throttle in %", because flight controllers often linearize thrust.

For **motor temperature** there is no published model. MotoCalc uses motor weight and an outrunner flag and itself states that the temperature estimate is "only a guideline" ([MotoCalc manual](https://www.motocalc.com/motocalc.htm)). A single-node model with R_th ∝ mass^(−2/3) is a reasonable but unsupported assumption.

## Battery: Rint is enough, Peukert double-counts

For flight time and voltage sag an Rint model is sufficient, **V = OCV(SOC) − I·R(SOC)**. RC elements (time constants about 33 s and 220 s) only affect transients ([Chen & Rincón-Mora 2006](https://rincon-mora.gatech.edu/publicat/jrnls/tec05_batt_mdl.pdf)). Chen & Rincón-Mora provide a closed-form OCV curve for a lithium polymer cell, **VOC = −1.031·e^(−35·SOC) + 3.685 + 0.2156·SOC − 0.1178·SOC² + 0.3201·SOC³**. Its mean is **3.80 V** over 100→0 % and 3.87 V over 100→20 %. The parameters are nearly constant between 20 and 100 % SOC and rise exponentially below. This is the physical justification for the rule of using only 80–85 % of capacity. NASA's sizing uses the same "80 % rule" ([Russell, Sekula, Theodore 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)); Dai et al. use 85 % ([Dai et al. 2018](https://arxiv.org/pdf/1809.02472.pdf)).

No primary source establishes the **internal resistance** as a law of the form R = k/C. A community database of FPV LiPos does fit well to **k ≈ 4.5–6 mΩ·Ah per cell** for high-current packs from 450 to 1500 mAh, though. Small 1S whoop cells are at 15–25 mΩ·Ah, a 15C Li-ion pack at 44 ([LiPo Performance Database](https://docs.google.com/spreadsheets/d/10-0JsOiuIFB6GCJF4rX_foSdA9Cx5UnjYR3UlZa7gA4)). For voltage sag, the DC resistance matters, not the AC value at 1 kHz. The Molicel P45B measures 6.2 mΩ AC ([batterydesign.net](https://www.batterydesign.net/genuine-p45b-tests/)), but its average voltages give an effective resistance of about 10.7 mΩ.

The same P45B measurements show where high-current losses actually arise. From C/5 to 8.9C, the delivered **charge drops by only 5 %**, but the **energy by 16 %** (average voltage 3.63 → 3.21 V) ([batterydesign.net](https://www.batterydesign.net/genuine-p45b-tests/)). So for lithium, Peukert is weak. Traub gives an exponent of about 1.05 and considers the effect "not well documented" ([Traub 2016](https://www.mdpi.com/2313-0105/2/2/17/htm)). Chen warns that Peukert can be off by more than 100 % under varying load ([Chen & Rincón-Mora 2006](https://rincon-mora.gatech.edu/publicat/jrnls/tec05_batt_mdl.pdf)). **Applying Peukert on top of the I·R sag counts the losses twice.** The clean approach is time-step integration at constant power: in each step, solve I = (OCV − √(OCV² − 4RP))/(2R) and update SOC. That is a few hundred steps, trivial in the browser, and it matches Traub's method. As an alternative, Bauersfeld & Scaramuzza offer a polynomial for the usable capacity fraction over per-cell power (d0 = 0.9876, d1 = −0.0020, d2 = −5.2484·10⁻⁵, d3 = 1.2230·10⁻⁷). It was identified on ten LiPo packs at 5–70C, with a capacity RMSE of 0.58 Wh ([Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)).

Measured **energy densities** for FPV LiPos are **120–135 Wh/kg** per pack at 1C. A bare P45B cell reaches 236 Wh/kg, and still 205 Wh/kg at 8.9C ([LiPo Performance Database](https://docs.google.com/spreadsheets/d/10-0JsOiuIFB6GCJF4rX_foSdA9Cx5UnjYR3UlZa7gA4); [batterydesign.net](https://www.batterydesign.net/genuine-p45b-tests/)).

## Forward flight: the power "bucket" is well understood, drag is not

Steady level flight is a force balance of **T·cosθ = W and T·sinθ = D**, so θ = arctan(D/W) ([Gong et al. 2022](https://arxiv.org/pdf/2209.04128)). The induced velocity follows Glauert's implicit equation v_i = v_h²/√((V·cosα)² + (V·sinα + v_i)²). The rotor power is κ·T·(v_i + V·sinα) + P_0·(1 + 4.65μ²) with κ ≈ 1.15–1.3 (textbook structure after [Leishman](https://www.cambridge.org/core/books/principles-of-helicopter-aerodynamics/), not verified). P_0 can be calibrated so that the curve at V = 0 exactly matches the hover power of the propeller model. Gong et al. confirm this structure on the DJI M210 with flight data: **MAE 2.7 W at about 317 W hover power** ([Gong et al. 2022](https://arxiv.org/pdf/2209.04128)). Bauersfeld's model of BEM, motor and battery achieves 2.5 % power RMSE ([Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)). NASA's sizing with NDARC, by contrast, overestimated forward-flight thrust and power by **10–20 %** ([Russell, Sekula, Theodore 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)). That is the realistic expectation for an uncalibrated physics model.

Two useful rules of thumb follow. At best endurance the power is **0.914·P_hover**, at maximum range **1.092·P_hover** ([Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)). Bauersfeld also gives fit formulas for the optimal speeds, 1/v̂ = c0 + c1·v_i,h + c2·A (A in cm², R² ≈ 0.97). For the Mavic 3 example they give v_e = 7.75 m/s and v_r = 13.1 m/s. The 2.88 kg NASA quad has V_be = 10.5 m/s, V_br = 16.9 m/s and V_max = 23.6 m/s ([Russell et al. 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)). **There, the range speed is about 72 % of V_max, not 50 %.** With the pen-and-paper method (FM 0.6, η_m 0.75, capacity polynomial, 3.7 V/cell), Bauersfeld & Scaramuzza matched the flight-time specs of six production drones within –4 to +13 %. For range they were off by –22 to +33 %:

| Drone | Flight time (manufacturer) | Flight time (model) | Range (manufacturer) | Range (model) |
|---|---|---|---|---|
| Mavic 2 | 31 min | 33 min | 18 km | 24 km |
| Mavic 3 | 46 min | 48 min | 30 km | 32 km |
| Matrice 200 | 24 min | 23 min | – | 6.2 km |
| Matrice 600 Pro | 18 min | 18 min | – | 5.4 km |
| Anafi AI | 32 min | 31 min | – | 23 km |
| Skydio 2 | 23 min | 26 min | 23 km | 18 km |

Source: [Bauersfeld & Scaramuzza 2022, Tab. III](https://arxiv.org/pdf/2109.04741) (column assignment reconstructed from PDF text).

The weak point is **drag**. Solid anchors are rare. NDARC uses a pure airframe area D/q = 0.028 m² for a 2.9 kg quad with 15-inch rotors ([Russell et al. 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)). On the 3DR Solo in the NASA wind tunnel, drag passed through zero at about −6° tilt and 6.1 m/s ([Russell et al. 2016](https://rotorcraft.arc.nasa.gov/Publications/files/72-2016-374.pdf)). This implies an *effective* area of about 0.067 m², 2 to 3 times the pure airframe values, because rotor H-force and induced drag add to it. Hattenberger et al. measured a **linear** drag D = k·V with **k ≈ 0.105 + 0.087·m** [N·s/m] on 0.5–1 kg quads between 2 and 9 m/s. A large spherical fuselage almost doubled k ([Hattenberger et al. 2022](https://www.imavs.org/papers/2022/4.pdf)). A calculator that uses only airframe area with V² underestimates tilt at low speed by about a factor of 2. Better is D = k_lin·V + ½ρ·f·V².

For **top speed**, what matters is how thrust drops with inflow. The naive calculation without thrust decay gives about 61 m/s for the NASA quad with T/W = 2.5, instead of the 23.6 m/s computed by NDARC. The inflow component through the tilted disk, V·sinθ, is therefore not negligible. The zero-thrust speed of the APC 10x4.5MR is at J0 = 0.586 at P/D = 0.45, i.e. at **1.30 times the pitch speed** ([APC PER3_10x45MR.dat](https://www.apcprop.com/files/PER3_10x45MR.dat)). That is just a single data point. The design quantity is the thrust ratio γ = T_hover/T_max ≈ 0.5; according to Quan's group, γ determines top speed and wind resistance ([Dai, Quan, Cai 2019](https://arxiv.org/pdf/1908.06301)). NASA sized non-acrobatic quads for T/W = 2.5 ([Russell et al. 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)).

For **climb**, axial momentum theory applies, v_i/v_h = −V_c/(2v_h) + √((V_c/(2v_h))² + 1). The thrust requirement grows by the vertical drag ½ρV_c²·f_z, which is considerable because of the large top-view area: for the M210, f_z = 0.377 m² was fitted, and the climb limit is 6 m/s ([Gong et al. 2022](https://arxiv.org/pdf/2209.04128)). A browser calculator should not compute descent in the vortex ring state as power, only limit it. **Air density** belongs in the model per ICAO ISA. At 3000 m ISA, ρ is 26 % lower, hover power rises by about 16 %, and a design with γ = 0.5 at sea level slides to γ ≈ 0.65 ([Dai, Quan, Cai 2019](https://arxiv.org/pdf/1908.06301)).

## Weight scaling and validation data

The best-documented open set of scaling laws comes from the SizingLab course (ISAE-SUPAERO/INSA Toulouse). Motor mass scales with nominal torque as **M* = T_nom*^(3/3.5) ≈ T*^0.857**, with an AXI 2217/20 of 69.5 g and 0.151 N·m as reference. ESC mass is about **0.029 g/W** (R² = 0.74). Battery mass is linear in energy, with a 5 Ah 2S reference pack of 273 g, i.e. about 135 Wh/kg ([SizingLab](https://sizinglab.github.io/sizing_course/laboratories/Lab-package_delivery_UAV/4-estimation_models-scaling_laws.html)). Dai, Quan & Cai close the mass loop with an airframe fraction γ_air = 0.08–0.40 with **mean 0.19** (statistics after Bershadsky). The battery gets what is left after payload, airframe and n propulsion units ([Dai, Quan, Cai 2019](https://arxiv.org/pdf/1908.06301)). How expensive payload is shows in the NASA calculation: at 110 Wh/kg, takeoff weight grows by about 4.5 lb per lb of payload ([Russell et al. 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)). The regressions of Bershadsky and Biczyski could not be retrieved. For frame, propeller and wiring mass, this research found no reliable formulas.

Validation data comes in three quality tiers. Measured propeller coefficients are provided by the **UIUC Propeller Data Site** (wind tunnel, Ct/Cp over J plus geometry, about 140 propellers in Vol. 1, freely available as ZIP) ([UIUC propDB](https://m-selig.ae.illinois.edu/props/propDB.html)). The **APC PER3 files** cover all production propellers, but are computed, not measured, and according to APC "most useful for comparison" ([APC](https://www.apcprop.com/?p=231)). Complete power trains (motor, ESC, propeller) are covered by the **Beihang XLS** with over 1500 combinations for 0.2–50 kg ([Dai, Quan, Cai 2019](https://arxiv.org/pdf/1908.06301)). For flight performance there remain Bauersfeld's table of production drones, the M210 flight data ([Gong et al. 2022](https://arxiv.org/pdf/2209.04128)) and the M100 delivery dataset. On this dataset, Muli et al. showed that classical energy models achieve **13.9–23.8 W MAE**, a regression model 9.5 W ([Muli, Park, Liu 2022](https://arxiv.org/pdf/2206.01609)). Of the existing calculators, only flyeval.com (Beihang) has a peer-reviewed method (Shi et al. 2017; Dai et al. 2019). Commercial calculators publish only accuracy claims (typically ±10 to ±15 %).

## Comparison with OpenCopterCalc

The comparison refers to `js/physics.js`. The basic architecture matches the literature. Deviations exist mainly where constants are freely fitted rather than physically derived.

| Model choice in OpenCopterCalc | Finding from the notes | Verdict |
|---|---|---|
| Hover P = T^1.5/(FM·√(2ρA)), RPM from Ct, Cp = Ct^1.5/(FM·√(π/2)) | Exactly the propeller convention, FM formula confirmed by APC FOM column | **confirmed** |
| FM base 0.556 | Typically 0.5–0.65; APC 10x4.5MR 0.58 | **confirmed** |
| Ct = 0.1633·(P/D)^(2/3)·(B/2)^0.53 | Gives Ct ≈ 0.096 for 10x4.5 vs. APC 0.106 (−10 %). Blade factor 2→3 = 1.24 vs. rule of thumb 1.3–1.4; FM stays independent of blade count in the code, the literature expects −3 to −8 % | plausible, can be calibrated on PER3 pairs |
| staticCt = 0.80 at full throttle | UIUC: Ct *rises* with RPM/Re. The factor is a fit constant without physical support | **contradicts the Re trend**, label as fit constant. Since 2026-12-10, hover uses the same C<sub>t</sub> as full throttle (`hoverCt = 1`): in `tests/thrust-tests.json`, C<sub>t</sub> at 40–75 % throttle has a median of 0.98 × full-throttle C<sub>t</sub> (30 pairs, 10th–90th percentile 0.93–1.08); T-Motor V32: 7/15/21 kg at 2300/3400/4000 RPM give the same C<sub>t</sub>. Previously, hovering was possible at thrust/weight < 1. |
| dutyLoss = 0.17 at full throttle (d<sub>eff</sub> = d·(1 − 0.17·d^1.4)) | Check on 2026-12-10 against the 60 full-throttle rows with datasheet Rm/Io in `tests/thrust-tests.json`: the derating that matches the measured RPM has a median of 13 % (< 300 g), 16 % (300–700 g), 21 % (700–1000 g) and 25 % (≥ 1 kg). The size trend comes almost entirely from T-Motor (correlation with log weight 0.69, median 17 %). For KDE it is weak (0.34, median 8.5 %), for MAD it is absent (0.02, median 14.5 %). | **stays at a flat 17 %**. A size term would transfer T-Motor behavior to other manufacturers. For motors without test-stand data (e.g. Hacker Q150), full-throttle thrust is correspondingly uncertain: a derating of 8.5–25 % gives 111–76 kg there instead of 92 kg |
| Three-constant motor, Kt = 60/(2π·Kv) | Drela, MotoCalc | **confirmed** |
| Io ∝ (n/n_ref)^0.3, reference Kv·10 V | RPM dependence physically required, 10 V reference typical; exponent not documented anywhere (physics suggests a + b·Ω, i.e. closer to 1 at high RPM) | direction confirmed, exponent undocumented |
| Rm × 1.086 | Dai: 2–3× Rm, but including ESC, wires, battery. 1.086 corresponds to about +22 K heating at 0.0039/K; the code tracks ESC and battery resistance separately | consistent as long as R_ESC and Ri stay separate; a temperature-dependent R(T) would be cleaner |
| PWM ESC, I_battery = d·I_motor, ESC Ri | Power balance of the buck converter; Dai's I_e = I_m is explicitly rejected | **confirmed** |
| Battery pack Ri, OCV 3.7 V/cell "nominal" | Rint is sufficient. Chen mean OCV 3.80–3.87 V, so 3.7 V is rather conservative; OCV(SOC) is missing | confirmed, simplified |
| 85 % usable capacity | Dai 0.85, NASA 80 %; Chen curve justifies the limit physically | **confirmed** |
| Flight time = usable Ah / current | Tier (a) of the flight-time formulas, ignores the current rising as voltage drops; Peukert rightly absent | simplest tier, constant-power integration recommended |
| Zero thrust at 1.28 × pitch speed, thrust ∝ (1 − v_axial/v0)² with v_axial = V·sinθ | APC 10x4.5MR: 1.30 (one data point). The notes elsewhere propose linear with J0 ≈ 1.0–1.2·P/D, without evidence. The quadratic form is not checked against PER3 Ct(J) curves | 1.28 **confirmed** (weakly), exponent unchecked |
| Drag cdA = 0.17·(wheelbase)² × design factor, only quadratic in V | Order of magnitude fits effective areas incl. rotor drag (Solo ≈ 0.067 m²), but no linear term k·V; Hattenberger shows linear behavior up to 9 m/s | plausible for V_max, weak for cruise |
| Range = V_max/2 × mixed flight time | NASA: V_br ≈ 0.72·V_max; Bauersfeld: P_r ≈ 1.09·P_hover at v_r ≈ 3·v_h | **contradicts**, speed probably too low and current unsuitable |
| Mixed flight = hover current + 15 % of reserve | No source; literature uses P(V) curve | undocumented |
| Air density per ISA with QNH and temperature | Matches the recommended ICAO formula | **confirmed** |

The most effective next step would be a P(V) power curve after Glauert, anchored at the existing hover power. From it, range and endurance could be determined via argmin P/V and argmin P respectively. Bauersfeld's ratios 0.914 and 1.092 serve as a cross-check. This curve would replace mixFactor and "V_max/2", and at the same time accommodate a linear drag term.

## Implementation status (December 9, 2026)

The following has been built into `js/physics.js` after this report (the table above describes the state before):

- **Cruise power curve P(V):** Glauert equation for induced velocity, κ = 1.2, profile power (1 + 4.65 μ²), P₀ anchored at hover power. The electrical side runs through the motor and ESC model. This gives the speed for best endurance (lowest current) and for best range (highest V/I). It replaces "V_max/2 × mixed flight time".
  - Cross-check on the example F450: at the best-range point, 1.09 times the hover current flows; Bauersfeld gives 1.092.
  - At the best-endurance point, 0.86 times flows; Bauersfeld gives 0.914.
- **Battery discharge simulation:** constant hover power, open-circuit voltage and internal resistance over state of charge after Chen & Rincón-Mora (2006), shifted to the chemistry's nominal voltage. It is output as a second hover flight time plus cell voltage at the end. The usual Ah/I formula remains the headline number.
- **Coaxial:** power factor 1.22 (Brazinskas et al. 2016), i.e. FM/1.22 in hover and thrust × 1.22^(−2/3) at full throttle. Previously "coaxial" was ignored.
- **Li-ion internal resistance:** estimate of 60 mΩ·Ah instead of 13.5 mΩ·Ah per cell, derived from measured values of the P42A and 40T.

Still open:
- linear drag term k·V (Hattenberger)
- temperature-dependent R(T) instead of a fixed Rm factor
- replace mixFactor with a flight profile on the P(V) curve
- a test set from Beihang test-stand data

The raw notes with all citations are in [`docs/research-notes/`](research-notes/).

## Fit to test-stand runs (December 10, 2026)

1518 static test-stand runs were evaluated locally (not in the repository). **Only derived fit results** are taken into the project, no parts or measurement curves. Missing motor and propeller data were filled in from the part names (Kv, stator size → weight via 446 motors with known weight, our own database, manufacturer pages): Kv + weight for 1038 runs, diameter + pitch for 999.

| Quantity | Finding | Consequence |
|---|---|---|
| Ct/Cp over RPM (1000 runs) | at 50–70 % of max RPM, Ct 0.96 and Cp 1.00 relative to the full-throttle value | confirms `hoverCt = 1` |
| tConst/pConst per propeller (212 propellers) | Flat 1.0/1.09 (carbon 1.15) hits tConst within ±17.6 %, pConst within ±19.9 %. Regression over log(P/D), log D and material: ±14.5 % and ±16.3 % respectively (leave-one-prop-out) | `propDefaults` uses the regression. Small propellers have higher coefficients (Reynolds number) |
| Loss breakdown P_el − Q·ω (557 runs, 140 motors) | No-load loss does not grow with RPM (exponent −0.00 instead of 0.3); Io 1.8× estimation formula, total R 2.9× model. 14 motors with datasheet: Io 2.4×, R 1.8× | `ioExp = 0` (fit covers only runs above the Io test speed; below it `ioExpLow = 0.2`, fitted to the hover times of the 1S drones Air65 II (5.8 min vs 4.7 min flight) and Rekon3 (15.1 vs 15 min)) |
| Motor + ESC efficiency | measured median 77.0 %, old model 82.3 % (632 runs) | losses were too small by a factor of ~1.6 |
| End-to-end via `simulate()` (210 runs, measured propeller) | old model: current at full throttle −14.5 % (±26), half throttle −19.6 % (±29). Almost the entire 17 % derating was in truth copper and no-load losses | `rmFactor 1.90`, `ioFactor 2.0`, `dutyLoss 0.1`, `dutyExp 3`: current at full throttle −2.1 % (±16.5), half throttle −5.7 % (±20.4), RPM −1.4 % (±8) |

Trade-off: with `dutyLoss 0.075` the model matches these runs best. 0.1 additionally keeps the manufacturer tables in `tests/thrust-tests.json` close, to which the old constants were fitted (thrust 12.0 → 13.7 %, current 15.7 → 15.1 %, RPM 6.0 → 7.2 %). Kv cannot be checked from this data: voltage is measured before the ESC, so a Kv error cannot be separated from ESC losses.

Extended check (December 11, 2026): if runs that were only measured up to 60–97 % throttle are included as well, and compared at the highest measured throttle point, the number of runs rises from 210 to 448. These part-throttle runs initially show too little RPM and current in the model (current −23 % at 75–85 % throttle). Almost all of this is explained by the throttle endpoints of the ESCs on the test stand: with 1100–1900 µs instead of 1000–2000 µs (ESC not calibrated to the test stand), the current constants give RPM −1.4 % (±6.4) and current −3.5 % (±15.4) across all 448 runs. A new fit improves this only within the scatter, so the constants stay. The endpoints are a property of the test-stand setup, not of the model: in flight, the ESC is calibrated to the flight controller. Below 75 % throttle a gap remains (current −25 %, only 33 runs). Of the remaining 1070 runs, about 610 don't name the motor or the propeller (titles like "Test 1"); the rest end below 60 % throttle or have implausible measured values.

## Check against reviewed ready-made drones (December 15, 2026)

18 ready-made drones from 1.2" to 10" (1S–6S, LiPo/LiHV/Li-ion, whoops, cinewhoops, freestyle, long range; drones that needed stand-in parts were removed) are in `data/drones.json`. Their flight times come from reviews, mostly Oscar Liang. Each is modelled at the reviewed dry weight. No constants were changed.

- **Hover throttle:** the model is on average 13 points above the reviewers' figures, 16–21 % on 6S 5". Most of that is definition: the model reports ESC duty at 3.7 V/cell rest voltage. Reviewers read Betaflight's throttle, which starts at the motor idle (`dshot_idle_value` 550 = 5.5 %) and is usually quoted early in the pack. Converted to a fresh pack and `(duty − 5.5) / 0.945`, the gap is +5.3 points (±3) over 8 drones. Largest remaining gaps: Manta5 SE (+9, flown with a GoPro), Seeker35 (+8), Pavo35 (+8). Fitting `rmFactor` to 1 would close the mean, but it is fitted to test-stand runs, so it stays.
- **Current:** Seeker3, model hover 6.0 A against 6–7 A cruise on the reviewer's OSD.
- **Flight time:** long-range cruise lands close to the model hover time (Rekon3 15 vs 16.0 min, Chimera9 on 4000 mAh 22 vs 23.7). Freestyle times are 40–90 % of hover, depending on the pilot. The model's mixed time is 33–52 % of hover, so it matches aggressive freestyle. Relaxed freestyle on heavy 6S 5" lasts longer than that: Mario 5 6 min vs 3.1, Manta5 SE 5 vs 2.9, Mark5 6–8 vs 4.2. `mixFactor` scales with the full-throttle reserve, so it penalises high-power quads most.

## Check against miniquadtestbench.com (December 15, 2026)

[MiniQuadTestBench](https://www.miniquadtestbench.com/motors/) tested 274 FPV motors (mostly 22xx–23xx) with about 10 props each, on one stand: 4S bench supply (about 16.6 V), Hobbywing XRotor 40A ESC on medium-high timing, inputs held at 1250/1500/1750/2000 µs. Only derived results are taken here. The site gives Kv, weight and "Tested KV" but no Io or Rm, so the model uses `estimateMotorRm`/`estimateMotorIo`; props are generic (`propDefaults` from diameter, pitch and blades). Rows are compared at the measured thrust, using the same path as the app's hover (Ct for rpm, figure of merit for power). 18 rows with physically impossible current were dropped.

| Rows | Thrust per motor | Current, model vs measured | Rpm, model vs measured |
|---|---|---|---|
| 25 % input (2607) | 106–208 g (p10–p90), the hover thrust of 450–850 g 5" quads | −5 % median (p10 −22, p90 +17) | +3.5 % |
| 50 % input (2675) | 307–590 g | +34 % | +4.5 % |
| 75 % input (1547) | 520–1040 g | +47 % | +3 % |
| full throttle (2675), `simulate().max` | | −18 % (thrust −33 %) | −14 % |

- **Hover is right.** At hover thrust the model's current and rpm match within a few percent. Rpm +3.5 % means the generic Ct is about 7 % low for these 5" props.
- **Power above hover is too high.** The model uses one figure of merit per prop (0.46 for a 5x4x3). On the bench the FM rises with thrust (about 0.54 at 440 g, 0.58 at 850 g), as the UIUC Reynolds-number trend predicts. At 2–5× hover thrust the model's shaft power alone exceeds the measured electrical power.
- **Full throttle is too low,** mainly from the voltage drop: with `rmFactor 1` instead of 1.9, full-throttle current is +1 % and rpm −3.5 % (thrust still −17 %, the low Ct). This conflicts with the earlier test-stand fit, which used datasheet Rm. Here Rm is estimated, and for comparable racing motors with datasheets (T-Hobby F40/F80/V2207) the estimate is 20–40 % above the datasheet value. So the bench says the effective resistance of racing motors is about 1.2–1.5× the datasheet Rm, not 1.9×. Not changed yet.
- **Kv labels are right on average:** tested/label median 1.000 (p10 0.96, p90 1.03; 86 of 274 motors show exactly the label, possibly copied).
- **Duty cannot be read from this bench:** at 1250 µs the motors turn at 0.27 × Kv × V, more than a linear 25 % duty allows. The ESC's input-to-duty map (and timing advance) is unknown.

For the hover-throttle gap to reviews (+5 points), the bench rules out the power and Kv sides. Effective resistance of 1.2–1.5× instead of 1.9× and a 7 % higher Ct would lower hover duty by about 2–3 points.

### Refit (December 15, 2026)

Fit on all 10,632 bench rows (25/50/75/100 %), every third motor held out, plus the 176 computable manufacturer rows in `tests/thrust-tests.json`. Errors are medians on the held-out motors.

| Variant | Bench 25 % current / rpm | 50 % current | 75 % current | 100 % thrust / current / rpm | Maker tables mean \|dev\| thrust / current |
|---|---|---|---|---|---|
| Model before | −3.5 / +4.3 | +36 | +52 | −34 / −19 / −14 | 18.3 / 19.3 % |
| Bench only: generic Ct ×1.11, FM ×1.27 at 150 m/s tip speed rising with (tip/150)^0.37, Rm ×0.83 of the estimate | −10 / −1 | +3 | −1 | 0 / −8 / +1 | worse: the 28 props with measured constants go +30–50 % thrust if `ct0`/`fm0` change |
| Joint fit, generic props only, one Rm factor for datasheet values and one for the estimate | −20 / −1 | 0 | +4 | −1 / −1 / +1 | 23.7 / 19.6 % (log); estimate would have to drop to 0.37×, though datasheet Rm of FPV motors in the library is 0.92× the estimate |
| Joint fit, Rm factor falling with Kv (1.12 × (Kv/1000)^−0.39) | +1 / 0 | +11 | +5 | −1 / −6 / +1 | current 32 %; whoop tables (Kv ≥ 1000) +77 % current |
| **Adopted: generic Ct ×1.10 only** | −4 / −1 | +37 | +55 | −31 / −12 / −16 | 17.7 / 20.8 % |

- **Adopted:** `propDefaults` tConst ×1.10 and pConst ×1.10^1.5, so Ct rises 10 % at the same figure of merit. Every variant agreed on Ct (1.10–1.12). The 18 reviewed drones: hover throttle −1 to −2 points, hover time ±0.2 min, mixed time −0.1 to −0.7 min.
- **Not adopted: lower resistance and figure of merit rising with tip speed.** The bench needs an effective resistance of about 0.85× the estimate (≈ datasheet) for 22xx–23xx FPV motors. Heavy-lift tables need 1.9–2.1× datasheet, and the whoop tables need at least the old value. Within the bench there is no clean trend: by Kv, R/estimate is 0.91, 0.81, 0.89 and 1.10 from 1500 to 4000 Kv. A plausible cause is the bench ESC's medium-high timing advance, which raises rpm under load like a lower resistance. Typical FPV ESCs run similar timing, so FPV builds likely draw less current at high throttle than the model says (bench 50–75 %: model +37–55 %). Fixing that would need an ESC-timing or motor-class input rather than a global constant.

### Second refit: low-Reynolds figure of merit (December 15, 2026)

The conflict above came from a wrong structure, not from resistance. The bench's part-load current excess is a figure-of-merit effect: small props at low rpm lose efficiency, which the model did not have. Three changes, fitted jointly on the same data:

- Generic props lose figure of merit at low Reynolds number: FM × min(1, (Re/29.1)^0.531), Re = tip speed × diameter [m²/s], floored at Re 5. The bench covers Re 2.3–28 (5th percentile 8.4, 3–6" props). Below that, 31 mm whoop props would fall to Re ≈ 1, and their hover times dropped under the published flight times. Explicit props in props.json keep their own fitted constants without this term.
- `propDefaults` pConst is divided by max(1, 1.766 × (D/5")^−0.49): higher base figure of merit for small generic props, which the Re term then pulls down at part load. tConst ×1.012 on top of the first refit.
- `dutyLoss` 0.1 → 0.013 for motors from 1300 Kv, ramping (log Kv) back to 0.1 at 600 Kv and below. With the Re term the bench needs almost no full-throttle voltage loss. Every heavy-lift family in the manufacturer tables (T-Motor, MAD, KDE, all ≤ 650 Kv) still needs 0.1: with 0.013 they went from +3 % to +22 % thrust and +31 % current at 100 %. KDE uses block-commutation ESCs like the bench, so the split follows the motor class, not the ESC type.
- Rm factor stays 1.9. Kv ≥ 3000 manufacturer rows (whoop motors from AliExpress listings) were left out of the fit, because they disagree with every variant.

| Variant | Bench 25 % current / rpm | 50 % current | 75 % current | 100 % thrust / current / rpm | Maker tables mean \|dev\| thrust / current |
|---|---|---|---|---|---|
| First refit (Ct ×1.10) | −4 / −1 | +37 | +55 | −31 / −12 / −16 | 22.9 / 21.0 % |
| **Adopted: second refit** | +1 / −1 | +8 | 0 | −4 / −15 / −1 | 22.8 / 21.2 % |

Maker-table errors are on the fit script's scale (log, all 176 rows), so they differ from the first table. In `tests/thrust-validate.mjs` the mean deviation goes from 17.7 / 20.8 % to 18.5 / 21.4 %: the heavy-lift rows are unchanged, the difference is all in the 28 whoop rows from shop listings (Kv ≥ 1000), which the bench contradicts. The 18 reviewed drones move by −1.6 to +1.0 min hover time (Rekon3 16.0 → 14.4 min against 15 min published), hover throttle by at most 2 points. `node tests/drone-validate.mjs` prints them.

### Third refit: generic props above 7" (December 16, 2026)

The generic formula was checked against published test data: our manufacturer tables (`tests/thrust-tests.json`, 12–56"), [MiniQuadTestBench](https://www.miniquadtestbench.com/motors/) (3–6", thrust, current, rpm), the [Tyto Robotics public database](https://database.tytorobotics.com) (2–62", including **torque**) and the [UIUC Propeller Data Site](https://m-selig.ae.illinois.edu/props/propDB.html) static tests (2–20", Ct and Cp).

Torque lets the prop be checked without the motor model. Against Tyto, the generic formula (`propDefaults`, last fitted on 3–6" bench data) was 12–22 % high on Ct and 18–27 % high on Cp at 10–25", and current was about 30 % high, mostly because of the torque error. The carbon bonus (+18 % Ct) does not show up on big props.

`propDefaults` keeps its 3–6" form and gets a correction above 7": tConst and pConst are multiplied by exp(a·h + b·h² + c·h·cf + d·h·ln(pd/0.45)), where h = max(0, ln(D/7)). The four coefficients for each constant were fitted with every source weighted equally and every third test held out; refitting the leftover gives about 0. Below 7" the torque stands and the current-based miniquadtestbench fit disagree: UIUC/Tyto Cp is 40–60 % under the model at 2–6", because that fit also absorbs motor losses of estimated motors. The app's currents rest on the current-based fit, so it stays.

Held-out tests, median model/measured − 1:

| Source, size | Ct before → after | Cp before → after |
|---|---|---|
| Tyto 10–14" | +20.9 → +9.6 % | +17.8 → −0.7 % |
| Tyto 14–20" | +14.2 → +6.7 % | +23.8 → +5.0 % |
| Tyto 20–30" | +11.6 → +3.7 % | +18.9 → +6.5 % |
| UIUC 10–14" | −0.9 → −4.6 % | +10.7 → −5.4 % |
| Manufacturer 20–30" | −14.4 → +5.0 % | – |
| Manufacturer 30"+ | −21.2 → −3.0 % | – |

At the same size, Tyto and UIUC/manufacturer data disagree by about 10 % on Ct (Tyto uploads include unbranded copies of the props they name), and the fit lands between them. Running the whole model on the 268 Tyto tests with props of 7" and up, at the measured rpm, the median error goes from +16.7 / +23 / +30 % to +10 / +7 / +13 % (thrust / torque / current); at 16–25" current goes from +32 to +12 %. `tests/thrust-validate.mjs` is unchanged (18.6 / 21.2 %, mostly props with fitted constants). Of the 18 drones only the two with 9–10" props move: Chimera9 32.8 → 35.0 min hover, Helion10 25.5 → 27.9 min (published 30 min).

### Fourth refit: thrust part above 7" on more manufacturer tables (December 16, 2026)

Our test-stand database grew by manufacturer test tables from several more makers, about 1,200 tests with props of 7" and up (most give thrust, current and rpm; few give torque). Refitting the correction above 7" with every source weighted equally and every third test held out, Ct improves, Cp does not: the mean over sources of the median held-out error goes from 9.3 to 7.6 % on Ct, but from 10.1 to 10.6 % on Cp. So only the tConst coefficients changed: (a, b, c, d) = (−0.054, 0.100, −0.215, −0.201) → (0.104, 0.103, −0.179, 0.293). The pConst correction stays.

Held-out tests, median model/measured − 1 for Ct (manufacturer rows are n-weighted over makers):

| Source, size | n | Ct before → after |
|---|---|---|
| Manufacturer 10–14" | 116 | −9.4 → −6.3 % |
| Manufacturer 14–20" | 148 | −2.7 → +0.2 % |
| Manufacturer 20–30" | 84 | +0.8 → +2.0 % |
| Manufacturer 30"+ | 42 | −7.6 → +3.1 % |
| Tyto 10–14" | 17 | +10.8 → +18.7 % |
| Tyto 14–20" | 27 | −0.6 → +4.3 % |
| Tyto 20–30" | 16 | +3.2 → +4.0 % |

The new correction moves Ct toward the manufacturer tables and away from Tyto, which was already the high side of the spread described above; Tyto at 10–14" is the clear loser. The large d term (pitch interaction) carries most of the change, so props far from pd = 0.45 at large sizes move the most. `tests/thrust-validate.mjs` moves from 18.6 to 18.7 % on thrust (current 21.2 % unchanged). Of the 18 reviewed drones only the two with 9–10" props move: Chimera9 34.0 → 35.4 min hover, Helion10 27.0 → 29.4 min (published 30 min). The Model tab now prints the generic formula with its coefficients from the same table `propDefaults` uses, so the two cannot drift apart.

### Fifth refit: pConst above 7" fitted to the figure of merit (December 16, 2026)

The fourth refit left Cp at 10.6 %. Splitting the Cp error into the part that comes from Ct and the rest shows why: on held-out tests above 7" the model's figure of merit was too high for every source (median −2 to −20 % on pConst, Tyto 10–14" −23 %), while Cp alone looked fine wherever the model's Ct was also too high. A drone flies at a given thrust, not at a given rpm, so its power depends on Cp/Ct^1.5, i.e. on FM. The worst Cp misses (T-Motor's 7.5–18" three-blade FPV props, −35 % to −60 %) come with Ct misses of −15 to −35 % on the same props, so they are mostly a Ct problem; Tyto's two 7–10" tests disagree by +30 % in the other direction, so no blade term was added for one maker.

pConst's correction above 7" is now fitted to the pConst that reproduces the measured FM with the model's own Ct (`generic-prop-fit.mjs`, key `f`): (a, b, c, d) = (−0.367, 0.260, −0.116, −0.182) → (−0.212, 0.268, −0.169, 0.081). Held-out, mean over sources of the median error above 7": FM 11.6 → 6.0 %, Cp at the measured rpm 10.1 → 13.5 %, Ct unchanged at 7.6 %. So power at a given thrust (hover, cruise) gets better and power at a given rpm (full throttle) a bit worse.

`tests/thrust-validate.mjs` (fixed throttle, so rpm-driven) is neutral: thrust 18.7 → 18.6 %, current 21.2 → 21.4 %. Of the 18 reviewed drones only the 9–10" ones move: Chimera9 35.4 → 34.2 min hover (22.5 → 21.9 mixed, published 20), Helion10 29.4 → 27.6 min hover (published 30).

### Small props in the validation: physically impossible listings left out (December 16, 2026)

All 48 rows under 7" in `tests/thrust-tests.json` come from three shop listings (AirForth 1404, SparkHobby 1303.5, HGLRC 1202.5, 2–3" props), and they made up most of the error (thrust 30–37 %, current 36–40 % mean |error|). Their overall efficiency FM·η = ideal momentum power / electrical power is 0.46–0.81 for SparkHobby and HGLRC; on 15,000 samples under 7" from miniquadtestbench, Strawson and Tyto it never exceeds 0.52 (p99 0.45–0.55, under 4" p99 0.45–0.50). `thrust-validate.mjs` now skips rows under 7" above 0.55 (22 rows) and no longer counts rows without rpm as 0 % rpm error. 157 rows: mean |error| thrust 16.9 %, current 18.7 %, rpm 5.7 %; median 13.6 / 15.1 / 4.7 %. Small props themselves are covered by the miniquadtestbench fit (863 held-out 4–7" tests, Ct median +1.6 %), not by this file.

## Coaxial power factor checked against Hobbywing tables (December 16, 2026)

Hobbywing publishes coaxial units (P115M, H15MD, H15MD Plus) on the same props as single units (P65M, P50M): MSC 64x23 and 73x21. The bench stores coax tests with `rotors = 2` and their totals as measured; Ct and Cp stay empty for them, because the split between the two rotors is not known. `bench/cache/tools/coax-check.mjs` compares the electrical power of the pair at total thrust T with twice the power of a single unit at T/2. Over 28 pairings of unit and voltage, the ratio is 1.16–1.26, with a median of **1.20**. That is close to the app's 1.22 from Brazinskas et al., so `coaxPower` stays as it is. Only one maker and two props are behind this check, and different motors and ESCs are in the ratio too.

## More maker tables, read from images (December 16, 2026)

The bench data now also holds Hobbywing, EMAX and Flash Hobby tables, and tables read by OCR from iFlight, Axisflying, BrotherHobby and Flash Hobby images (4,469 rows, each checked against its own W = V·A and g/W columns). Refitting the generic prop correction above 7" on all of it gains nothing on held-out tests (Ct 13.8 → 13.8 %, FM 5.3 → 5.6 %), so `propDefaults` stays as it is. The new sources scatter widely around the formula: Flash Hobby images read about 30 % low in Ct at 7–14", Hobbywing about 13–32 % high above 20". The spread between makers is larger than what a better formula could remove.

## Conclusion

Physics is not the bottleneck. Momentum theory, Drela's motor model and an Rint battery have been standard for decades and reproduce hover power and flight time to within a few percent where they have been flight-validated. The accuracy of such a calculator hinges on three poorly documented inputs: the true Ct/Cp of the specific propeller at low Reynolds number, the RPM-dependent no-load current, and the effective drag area including rotor H-force. Each of these can contribute more error than the difference between a simple and a sophisticated model. Anyone aiming for ±15 % therefore gains more from calibration against measured data (UIUC, Beihang) than from finer equations.

For OpenCopterCalc this concretely means: the early fit constants (staticCt, cdA0, mixFactor) are not independently validated. A second, independent test set from test-stand data and Bauersfeld's production drones would show whether the calculator gets the physics right. For range and top speed it should openly state its larger uncertainty.
