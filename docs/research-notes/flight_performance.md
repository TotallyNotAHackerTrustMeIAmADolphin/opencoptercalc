# Multicopter flight performance beyond hover: forward flight, max speed, climb, tilt, payload, endurance and range (electric, 100 g to 25 kg)

Notation used throughout (SI): m = take-off mass [kg], W = m·g [N], g = 9.81 m/s², ρ = air density [kg/m³], N_r = number of rotors, R = rotor radius [m], A_d = N_r·π·R² = total disk area [m²], V = airspeed [m/s], θ = tilt (pitch) angle of the thrust vector from vertical [rad], T = total thrust [N], D = airframe drag [N], f = C_D·S = equivalent flat-plate drag area ("D/q") [m²], q = ½ρV² [Pa], FM = figure of merit [-], η_m = motor+ESC efficiency [-].

Source status: the PDFs of Bauersfeld & Scaramuzza 2022, Russell et al. 2016, Russell/Sekula/Theodore 2018, Hattenberger et al. 2022, Muli et al. 2022, Gong et al. 2022, Dai/Quan et al. 2018 and 2019 were fetched and read as full text. Leishman's textbook, Shi et al. 2017, Zhang et al. 2021, Liu et al. 2017 and Biczyski et al. 2020 were NOT read in full this session (see Gaps).

## 1. Forward flight: tilt angle, thrust balance, Glauert induced velocity, power vs. speed, best-endurance and best-range speed

### Takeaway
Steady level flight is a 2-equation force balance (T·cosθ = W + L_body, T·sinθ = D), the induced velocity follows Glauert's implicit equation, and the total power is induced + profile + parasite (+ climb). This gives the "power bucket": minimum power (best endurance) is at about 0.9× hover power and some 1.5 to 2× v_h, and best range is at about 1.1× hover power and about 3× v_h. A first-principles BEM + motor + battery model predicted measured power within 2.5 % RMSE. A simple pen-and-paper fit reproduced six commercial drones' endurance specs within about 10 %.

### Cited Findings
- **Force balance (level, unaccelerated):** T·cosθ_T = W, T·sinθ_T = D, so T = √(W² + D²) and θ_T = arctan(D/W). Gong et al. note that T ≈ W at cruise because θ is small. — [Gong, Huang, Jia, Dai 2022, "Modelling Power Consumptions for Multi-rotor UAVs", arXiv:2209.04128](https://arxiv.org/pdf/2209.04128)
- The tilt angle is set by drag over weight, θ = arctan(D/(m·g)). — [arXiv 2603.06955 (search-snippet level only)](https://arxiv.org/pdf/2603.06955)
- **Glauert-type induced power used for multirotor forward flight (Gong et al., derived from the Zeng/Xu/Zhang rotary-wing model):** P(V) = P_0·(1 + 3V²/U_tip²) + P_i·(√(1 + V⁴/(4v_0⁴)) − V²/(2v_0²))^{1/2} + ½·d_0·ρ·s·A·V³. Here P_i = (1+k)·W^{3/2}/√(2ρA) is the hover induced power, k is the induced-power correction factor, v_0 = √(W/(2ρA)) is the mean hover induced velocity, and the last term is the fuselage parasite power with S_FP = equivalent flat-plate area. For a multirotor they use n rotors each carrying W/n. The multirotor form is P = P_bl + (1+k)·W^{3/2}/√(2ρnA)·(√(1+V⁴/(4v_0⁴)) − V²/(2v_0²))^{1/2} + ½·S_FP·ρ·V³ (eq. 8, PDF text partly garbled; structure verified). — [Gong et al. 2022](https://arxiv.org/pdf/2209.04128)
- **Accuracy of that closed form on a DJI M210 (flight data):** forward flight MAE 2.73 W / RMSE 4.92 W, against 13.44 / 16.44 W for an earlier aerodynamic model. Vertical flight MAE 7.86 W / RMSE 14.24 W, against 12.16 / 15.48 W. Measured M210 hover power was about 317 W. Forward-flight power stayed below hover power for most speeds and rose significantly above about 11 m/s. The M210's safe speed limit is about 15 m/s, so the optimum range speed was not reached. Fitted parameters: C_T = 0.001195 and S_FP (vertical) = 0.377 m². — [Gong et al. 2022](https://arxiv.org/pdf/2209.04128)
- **Classic helicopter-style power split in a multirotor simulator:** induced power is a function of C_T and advance ratio μ, blade profile power scales with (1 + 4.6·μ²), and parasite power is ∝ μ³. — [Quad-rotor Flight Simulation in Realistic Atmospheric Conditions, arXiv:1902.01465 (search-snippet level)](https://arxiv.org/pdf/1902.01465)
- High-speed approximation of induced velocity: v_i ≈ v_h²/V (instead of solving the quartic). — [arXiv 2604.06093 (search-snippet level)](https://arxiv.org/pdf/2604.06093)
- **Hover baseline (momentum theory):** v_i,h = √(T_h/(2ρA_prop)) = √(m·g/(2ρπN_r·r²)) (eq. 4), and P_h = N_r·T_h·v_i,h/η_P = (m·g)^{3/2}/(η_P·√(2ρπN_r·r²)) (eq. 5). η_P (= FM) is 0.5 to 0.7 for typical props; the authors use 0.6. Power to produce a given hover thrust does not depend on propeller pitch. — [Bauersfeld & Scaramuzza, "Range, Endurance, and Optimal Speed Estimates for Multicopters", IEEE RA-L 2022, arXiv:2109.04741](https://arxiv.org/pdf/2109.04741)
- **Body drag model:** f_body = −½·ρ·c_body·|A·v_B,rel|·v_B,rel (A is a vector of reference areas per body axis). Simple quadratic propeller models neglect **induced propeller drag (linear rotor drag)** and **dynamic/translational lift**. Both matter at speed: in forward flight, dynamic lift reduces power. — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)
- **Empirical power ratios (fit over dozens of simulated multicopters):** P_r/P_h = 1.092 (σ 0.0361) at the max-range point, and P_e/P_h = 0.914 (σ 0.0323) at the max-endurance point. — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)
- **Optimal speeds:** 1/v̂ = c0 + c1·v_i,h + c2·A, with v̂ = v/v_i,h. Endurance: c0,e = 0.10188, c1,e = 0.071358, c2,e = 0.0007381 (R² = 0.97). Range: c0,r = 0.041546, c1,r = 0.041122, c2,r = 0.00053292 (R² = 0.966). Units: v_i,h in m/s and A in **cm²**. I checked this against their worked example (A = 215 cm², v_i,h = 4.51 m/s gives v_e = 7.75 m/s and v_r = 13.12 m/s, both reproduced). — [Bauersfeld & Scaramuzza 2022, Table II and Sec. VII](https://arxiv.org/pdf/2109.04741)
- **Head-/tailwind correction:** k_w,v = v_r,w/v_r = ln(1 + exp(c0,w·(v_w/v_r − c1,w))) + c2,w)/c0,w with c0,w = 1.5730, c1,w = 0.5477, c2,w = 0.7732. k_w,P = P_r,w/P_r = exp(c0,P·v_w/v_r − c1,P) + c2,P with c0,P = 2.4000, c1,P = 2.0998, c2,P = 0.8763. v_w > 0 is a headwind. The bracket placement in eq. 19 is garbled in the PDF text; check it against the original. — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)
- **Model accuracy:** the BEM model has thrust RMSE < 0.91 N at speeds up to 65 km/h. Mean power error is 33 W (2.7 % of peak power), and power RMSE on a circle trajectory is 2.5 %. The battery voltage model has 1.3 % (43.1 mV/cell) RMSE overall and 60.8 mV RMSE in flight. Test vehicle: 752 g, 6-inch frame, 2400 KV 2306 motors, 5.1-inch props, 4S 1.8 Ah, hover power about 130 W. — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)
- **NASA NDARC sizing of a 6.35 lb (2.88 kg) quad with 15-inch rotors (SUI Endurance class):** disk loading 1.22 lb/ft² (≈ 58 N/m²), rotor radius 0.644 ft, solidity 0.095, design C_T/σ = 0.103, **drag D/q = 0.30 ft² (≈ 0.028 m²)**. Best-range speed V_br = 32.9 kt (16.9 m/s), best-endurance speed V_be = 20.4 kt (10.5 m/s), V_max = 45.8 kt (23.6 m/s), effective L/D at V_br = 2.26, range 39.3 nm, battery 109.7 Wh. Hover current 2.94 /hr against 2.57 /hr at V_br (as printed). The power curve shows the "power bucket": induced power falls at low speed, and parasite and profile power rise at higher speed. Because the rotors do not flap, the whole vehicle must tilt; at 20 kt the nose is pitched down almost 7°. NDARC over-predicted forward-flight thrust and power by about 10 to 20 % against isolated-rotor wind-tunnel data. — [Russell, Sekula, Theodore, "Incorporating Test Data for Small UAS at the Conceptual Design Level", AHS 2018, NTRS 20180008701](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)
- **3DR SOLO trim in the NASA 7×10 ft tunnel (q = 0.48 lb/ft² ≈ 23 Pa ≈ 6.1 m/s):** drag passes through zero at about θ = −6° for all RPMs. At −6° the RPM that gives 3.3 lb of lift is about 5,400 rpm (baseline hover 5,700 rpm). Rotor-airframe and rotor-rotor interactions cost about 5 % of rotor lift at 0° pitch. Isolated-rotor shaft power depended mostly on RPM, not on shaft pitch, and motor+ESC efficiency was 72 to 78 %. — [Russell, Jung, Willink, Glasner, "Wind Tunnel and Hover Performance Test Results for Multicopter UAS Vehicles", AHS 72nd Forum 2016](https://rotorcraft.arc.nasa.gov/Publications/files/72-2016-374.pdf)

### Inferences
- **Recommended calculator algorithm (level flight at airspeed V):**
  1. D(V) = ½·ρ·V²·f, with f = C_D·S from Section 2. Optionally add the linear rotor drag term D_rot = k_lin·V (see Hattenberger, Section 2).
  2. θ = arctan(D/W) and T = √(W² + D²). Per rotor: T_r = T/N_r.
  3. Induced velocity from Glauert: v_i = v_h² / √((V·cos α_d)² + (V·sin α_d + v_i)²). Here α_d = θ is the disk tilt (positive nose-down, so freestream flows through the disk) and v_h = √(T_r/(2ρπR²)). Solve with 5 to 10 fixed-point or Newton iterations; it converges quickly. In the horizontal-flight approximation α_d ≈ 0 this becomes v_i⁴ + V²·v_i² − v_h⁴ = 0, so v_i² = (−V² + √(V⁴ + 4v_h⁴))/2, which matches Gong's (√(1+V⁴/(4v_0⁴)) − V²/(2v_0²))^{1/2} factor.
  4. Rotor power per rotor: P_r = κ·T_r·(v_i + V·sin α_d) + P_0·(1 + K·μ²), with μ = V·cos α_d/(Ω·R), κ ≈ 1.15 to 1.3 for small props, and K ≈ 4.6 to 4.7. P_0 is calibrated so that P_r(0) = T_r·v_h/FM. A practical shortcut: P_0 ≈ (1/FM − κ)·T_r·v_h. The parasite power D·V is already contained in the T·V·sin α_d term when α_d = θ and T balances D; do not double-count it.
  5. Electrical power P_el = N_r·P_r/η_m + P_avionics (η_m ≈ 0.72 to 0.85; Bauersfeld uses 0.75).
- This textbook structure (momentum theory with Glauert, plus κ and the profile-power factor (1 + K·μ²)) is the same structure the NASA NDARC sizing uses. The NDARC result (≈ 10 to 20 % over-prediction in forward flight) is a realistic accuracy expectation for an uncalibrated physics model.
- **Best-endurance speed** = argmin P(V). **Best-range speed** = argmin P(V)/V, the tangent from the origin; with wind use P(V)/(V − v_w). Compute both numerically from the curve. As cross-checks, use the Bauersfeld closed-form fits (v_e and v_r) and the ratios P_e ≈ 0.91·P_h and P_r ≈ 1.09·P_h.
- The ratios V_be/v_h ≈ 1.7 and V_br/v_h ≈ 2.9 for the Mavic 3 example are in line with NDARC's 10.5/16.9 m/s for a 58 N/m² disk-loading quad (v_h ≈ 4.9 m/s at that disk loading, giving ≈ 2.1× and 3.4×).
- Hover-power cross-check: Bauersfeld's example (m = 0.90 kg, r = 0.119 m, 4 rotors, FM = 0.6) recomputes to about 66 W at ρ = 1.225, against the 73.5 W printed. The paper's ρ or rounding may differ. Treat the printed number as ±10 %.

### Gaps
- The Leishman textbook (Principles of Helicopter Aerodynamics, 2nd ed., Cambridge UP 2006, Ch. 2 "Fundamentals of Rotor Aerodynamics" and Ch. 5 "Helicopter Performance") was not fetched. The Glauert equation, κ and the K = 4.65 profile-power factor above are standard textbook content but were not re-verified against the book in this session.
- No source found that validates the full Glauert/κ/K model against flight tests across the 100 g to 25 kg range. Gong (M210, about 6 kg) and Bauersfeld (752 g) are the only flight-validated data points collected.
- Quan Quan's textbook ("Introduction to Multicopter Design and Control", Springer 2017) and Shi et al. 2017 were not obtained in full, so their exact forward-flight drag and max-speed equations are not quoted.

## 2. Drag of multicopters: C_D·S (flat-plate area) values by size

### Takeaway
Published hard numbers are scarce. The best anchors are NASA's NDARC value D/q = 0.30 ft² (0.028 m²) for a 2.9 kg, 15-inch quad (airframe only), and the Bauersfeld "average surface area" values (200 cm² for a 0.9 kg Mavic to about 1,700 cm² for 6 to 15 kg DJI Matrice). For small quads at moderate speed, drag is closer to linear in V (rotor-induced drag) than quadratic. A bulky central body (sphere) roughly doubles drag.

### Cited Findings
- **NASA wind-tunnel test vehicles (Russell et al. 2016, Table 1, gimbals removed for mounting):**

  | Vehicle | Type | Rotor-to-rotor L × W [in] | Rotor dia. [in] | Nominal weight [lb] |
  |---|---|---|---|---|
  | 3DR SOLO | quad | 11.5 × 11.5 | 10.0 | 3.3 |
  | DJI Phantom 3 Adv. | quad | 9.8 × 9.9 | 9.4 | 2.8 |
  | 3DR Iris+ | quad | 10.4 × 16.1 | 9.6 | 2.8 |
  | Drone America DAx8 | octo | 31.4 × 31.4 | 11.0 | 12.8 |
  | SUI Endurance | quad | 20.1 × 20.1 | 15.0 | 6.0 |

  The rotor-diameter column is misaligned in the extracted PDF text; the assignment above is my best reconstruction. Baseline hover RPM: SOLO 5,700, DAx8 7,000, Endurance 3,500. The Phantom/Iris+ values (5,400 and 5,300) are possibly swapped. — [Russell et al. 2016](https://rotorcraft.arc.nasa.gov/Publications/files/72-2016-374.pdf)
- Bare-airframe Drag/q for the four quads lies on a 0 to 0.8 ft² plot scale (0 to 0.074 m²) over pitch −40° to +40°. The DAx8 needs a 0 to 5 ft² scale (much larger, flat-disk body that also makes significant lift). For the small quads, lower speed (q = 0.48 against 1.9 lb/ft²) gives higher q-normalized drag (Reynolds effect). For the DAx8 and Endurance the Reynolds effect was minimal. Full-vehicle drag increases monotonically with angle of attack (rotors thrust forward at negative pitch). Exact curve values are only in figures. — [Russell et al. 2016](https://rotorcraft.arc.nasa.gov/Publications/files/72-2016-374.pdf)
- **NDARC calibrated airframe drag** for the 6.35 lb Endurance-class quad: D/q = 0.30 ft² (0.0279 m²), taken from the wind-tunnel data. — [Russell, Sekula, Theodore 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)
- **"Average surface area" A used in the Bauersfeld pen-and-paper model (Table III):** DJI Mavic 2 (0.91 kg, prop radius 11.0 cm) 200 cm²; Mavic 3 (0.90 kg, 11.9 cm) 215 cm²; Matrice 200 (6.14 kg, 21.6 cm) 1,700 cm²; Matrice 600 Pro (15.5 kg, 6 × 26.7 cm) 1,760 cm²; Parrot Anafi AI (0.90 kg, 5.7 cm) 400 cm²; Skydio 2 (0.78 kg, 8.5 cm) 268 cm². Prop size is given as radius per the 2r_prop convention in eq. 4. The c_body value used is not stated in the text. — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)
- **Hattenberger, Bronz, Condomines (IMAV 2022), "Evaluation of drag coefficient for a quadrotor model":** a 547 g quad with 22 cm sphere option, tested in front of a WindShape wind generator with OptiTrack (not a closed wind tunnel). Masses 0.547 to 1.067 kg; 9 wind speeds from 2.5 to 12.5 m/s.
  - Drag is **linear** in airspeed between 2 and 9 m/s (D = k·V). Above about 9 m/s the measurements became unreliable.
  - The fitted linear coefficient rises with mass: **k ≈ 0.105 + 0.087·m [N·s/m, m in kg]**. Mass raises rotor speed and therefore rotor-induced drag.
  - The bank angle at a given speed falls with added mass, because drag grows more slowly than weight.
  - Adding a large central sphere **almost doubles** k.
  - Simulation case: m = 0.897 kg, k = 0.230, k/m = 0.256.
  - A cited DJI study found the switch from linear to quadratic drag at about 6° bank, or 8 to 10 m/s.
  - — [Hattenberger et al. 2022](https://www.imavs.org/papers/2022/4.pdf)
- Kistner et al. note that Hattenberger used a wind generator, not a wind tunnel. A 2023 CEAS Aeronautical Journal paper (Hammer et al.) states that there is little drag data for multirotor UAS, uses Hwang et al. and Bannwarth et al. as first assumptions, and produces wind-tunnel and CFD drag coefficients for a range of multirotors. Not read in full: paywall redirect. — [Hammer et al. 2023, CEAS Aeronaut. J., doi:10.1007/s13272-023-00702-w](https://link.springer.com/article/10.1007/s13272-023-00702-w)
- Morris & Pretty, "An Experimental Study of Drag Coefficients of a Quadrotor Airframe", measured cross-frame drag coefficients versus pitch and yaw in a wind tunnel (title only). — [search result via Hattenberger query](https://www.imavs.org/papers/2022/4.pdf)
- The D'Andrea/Figliozzi energy model uses a constant lift-to-drag ratio r, inspired by helicopter values. Stolaroff uses Σ C_D,k·A_k (sum over components) with thrust T = g·Σm_k + ½·ρ·Σ C_D,k·A_k·V² (as given in Muli et al.). — [Muli, Park, Liu 2022, arXiv:2206.01609](https://arxiv.org/pdf/2206.01609)

### Inferences
- **Derived total-vehicle drag from the SOLO trim point:** with W = 3.3 lb (14.7 N), θ = 6° and q ≈ 23 Pa, D = W·tan θ ≈ 1.55 N, so D/q ≈ 0.067 m² (≈ 0.72 ft²). This is the *effective* drag including rotor H-force and induced drag, and it is about 2 to 3× typical airframe-only values. It is consistent with Hattenberger's finding that rotor-induced (linear) drag dominates at low speed.
- **Same check for NDARC Endurance at 20 kt:** airframe-only f = 0.028 m² gives θ ≈ 3.7°, against about 7° reported. The rest is rotor H-force/induced drag. **A calculator that uses only airframe C_D·S underestimates tilt at low speed by roughly 2×.**
- **Suggested default effective drag areas** (inference by scaling the few anchors above; flag as ±50 %):

  | Class | Mass | Effective f (incl. gimbal/body) |
  |---|---|---|
  | 250 mm racer (body small, arms exposed) | ~0.5 kg | ~0.004 to 0.008 m² |
  | 0.9 kg folding camera drone | 0.9 kg | ~0.010 to 0.02 m² (A = 200 cm² × C_D ≈ 1) |
  | 450 to 550 mm frame with gimbal | 1.5 to 3 kg | ~0.02 to 0.04 m² (NDARC 0.028 m²) |
  | ~1 m heavy lifter | 6 to 15 kg | ~0.08 to 0.2 m² (A ≈ 1,700 cm², C_D ≈ 0.5 to 1.2) |

  Fairings and streamlined shells reduce f. Exposed gimbals, landing gear and payload boxes increase it, and a large blunt body can double it (Hattenberger sphere result).
- **Model option for low-speed accuracy:** D = k_lin·V + ½·ρ·f·V². Here k_lin ≈ N_r·c·Ω·R (rotor H-force/induced drag) can be approximated by scaling Hattenberger's k ≈ 0.1 to 0.25 N·s/m for 0.5 to 1 kg quads with thrust. Let the quadratic term take over above about 8 to 10 m/s.

### Gaps
- Exact numeric Drag/q tables from Russell et al. 2016 (Appendix Tables A1 to A3 give test conditions; results are in figures only) could not be extracted from text. Reading the figures (Figs. 29 and 30) is needed for per-vehicle values.
- Bannwarth et al. (drag identification) and the Hammer et al. 2023 numeric C_D table were not accessed (paywall or not found). No primary data was found for 250 mm racers or for 1 m class heavy lifters with and without fairings; the defaults above are extrapolated.

## 3. Maximum speed: tilt/thrust-reserve limit, drag limit, prop thrust decay with inflow

### Takeaway
V_max is the speed at which the thrust available at the maximum allowed tilt (or at full throttle) can no longer satisfy both T·cosθ = W and T·sinθ = D(V), using thrust corrected for the inflow through the tilted disk. A thrust ratio (hover/max thrust) of 0.5 is the common design point, and NASA sized a non-acrobatic quad for max T/W = 2.5, which gave V_max = 23.6 m/s.

### Cited Findings
- Thrust ratio γ = T_hover/T_max (per propeller), and the maximum vertical acceleration is a_v,max = (1/γ − 1)·g. γ = 0.5 gives the "most balanced" acceleration range [−g, g] and is widely used. Racing multicopters use smaller γ; load carriers use larger γ. The maximum flight speed can be obtained from γ together with the aerodynamic coefficients (refs. [14, 21] in that paper, i.e., Quan's book and Shi et al.). — [Dai, Quan, Cai, "Design Automation and Optimization Methodology for Electric Multicopter UAVs", arXiv:1908.06301](https://arxiv.org/pdf/1908.06301)
- γ "determines the maximum forward speed and the wind resistance ability"; γ ≈ 0.5 is recommended for common multicopters. — [Dai, Quan, Ren, Cai, "An Analytical Design Optimization Method for Electric Propulsion Systems of Multicopter UAVs with Desired Hovering Endurance", arXiv:1809.02472](https://arxiv.org/pdf/1809.02472)
- NASA: a maximum T/W of 2.5 is typical for non-acrobatic quadcopters and was used to size motors (hover at 2.5× DGW). The resulting V_max = 45.8 kt (23.6 m/s) for a 2.88 kg quad with f = 0.028 m². — [Russell, Sekula, Theodore 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)
- Isolated-rotor tests at 40 ft/s (12.2 m/s): rotor thrust and power were measured against RPM at shaft angles 0°, −5° and −10°. NDARC over-predicted both by about 10 to 20 %. Rotor in-plane drag was small (≈ 0.05 to 0.1 lb), with measurement uncertainty ≈ 0.09 lb. — [Russell, Sekula, Theodore 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)
- Quadratic static thrust models (T = c·Ω²) become increasingly inaccurate at speed. Unmodelled effects: induced (linear) rotor drag and dynamic lift (thrust rises with in-plane airspeed). BEM with oblique-inflow corrections (Khan & Nahon; Theys et al.; Gill & D'Andrea "Propeller thrust and drag in forward flight", CCTA 2017) captures them. — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)

### Inferences
- **Recommended V_max algorithm:**
  1. Choose a tilt limit θ_max: firmware limit (often 30 to 45°) or thrust-limited.
  2. For each V, solve θ = arctan(D(V)/W) and the required thrust T_req = W/cosθ.
  3. Compute the available thrust T_avail(V, θ) at full throttle (or at a throttle cap of about 0.8 to 0.9 to keep a control reserve). Use the propeller's axial-inflow data at V_axial = V·sinθ, the component of the freestream into the disk, with the advance ratio J = V_axial/(n·D).
  4. V_max = min(V at θ = θ_max, V where T_req = T_avail·(control reserve)).
- **Prop thrust decay with axial inflow:** use the prop's C_T(J) table if available (UIUC/APC data). Otherwise use a linear model C_T(J) ≈ C_T0·(1 − J/J_0) with J_0 ≈ 1.0 to 1.2 × (pitch/diameter). This is a heuristic and should be flagged as such. At the steep tilts of V_max flight (θ ≈ 30 to 45°), V_axial is 50 to 70 % of V, so this decay matters. At moderate tilts the edgewise component instead *raises* thrust slightly (translational lift).
- **Drag-limited approximation (no thrust decay):** if T_max = W/γ, then the maximum tilt is θ_max = arccos(γ) (γ = 0.5 gives 60°; T/W = 2.5 gives 66°). V_max ≈ √(2·W·tanθ_max/(ρ·f)). For the NDARC quad this gives √(2·28.2·2.29/(1.225·0.028)) ≈ 61 m/s, against 23.6 m/s from NDARC. The naive drag-only estimate therefore **badly over-predicts V_max**: inflow thrust loss, power/current limits and rotor drag dominate. A calculator must include them.

### Gaps
- No primary multicopter-specific validation of a V_max prediction against flight-test top speed was found.
- The exact Shi et al. 2017 max-speed formula (with its pitch-dependent drag coefficient) was not obtained.

## 4. Climb rate: axial momentum theory, thrust surplus, vertical drag, thrust decay

### Takeaway
Use axial momentum theory: in climb at V_c, v_i = −V_c/2 + √((V_c/2)² + v_h²) and P = T·(V_c + v_i)/FM-corrected. The required thrust adds vertical drag ½ρV_c²·f_z, where f_z is large because the top view area is large (M210: 0.377 m²). The max climb rate is where the full-throttle thrust, reduced by axial inflow J = V_c/(nD), equals W + D_z.

### Cited Findings
- Gong et al. derive closed-form multirotor power for vertical ascent and descent using a vertical-status flat-plate area. For the DJI M210 they fit S_FP (vertical) = 0.377 m², with max speeds of 15 m/s (horizontal), 6 m/s (ascent) and 3 m/s (descent). Ascent power is always above hover power. Descent power is below hover power and only weakly speed-dependent. Vertical-model accuracy: MAE 7.86 W, RMSE 14.24 W. — [Gong et al. 2022](https://arxiv.org/pdf/2209.04128)
- The Kirschstein model includes an explicit climb-power term. The Stolaroff model is P = T·(V_a·sin α + v_i)/η (Stolaroff et al. 2018, as restated). — [Muli et al. 2022](https://arxiv.org/pdf/2206.01609)
- Bauersfeld's BEM also implements an empirical vortex-ring-state model for induced velocity in descent. — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)

### Inferences
- **Climb formulas (standard axial momentum theory; Leishman Ch. 2, not re-verified this session):**
  - v_h = √(T_r/(2ρπR²)).
  - Climb: v_i/v_h = −V_c/(2v_h) + √((V_c/(2v_h))² + 1).
  - Ideal power: P_c,ideal = T·(V_c + v_i). For small V_c, P_c ≈ P_h + T·V_c/2. For large V_c, P_c → P_h + T·V_c.
  - Real power: P = T·(V_c + κ·v_i) + P_0.
  - Required thrust: T = W + ½·ρ·V_c²·f_z.
- **Max climb rate:** solve W + ½ρV_c²·f_z = T_avail(J = V_c/(n·D)), using the same C_T(J) decay as in Section 3. Also cap the electrical power or current at the ESC/battery limits.
- **Default f_z (top projected area × C_D ≈ 1.0 to 1.2):** to be computed from frame dimensions and prop disks. The rotor disks themselves act as part of the drag area in axial flow. Use roughly 0.2 to 0.4 × total disk area as a starting guess (heuristic; M210 0.377 m² against its disk area of about 0.75 m² suggests ≈ 0.5).
- Descent at V_d ≈ 0.5 to 2 v_h is in the vortex-ring state. A browser calculator should not predict power there; just limit the descent rate. Typical firmware defaults are 3 to 5 m/s (M210 3 m/s per Gong).

### Gaps
- No source found giving propeller C_T(J) decay specifically validated for small multicopter props in axial climb. The UIUC propeller database (Brandt & Selig, "Propeller Performance Data at Low Reynolds Numbers", AIAA 2011-1255) is the standard data source but was not mined here.

## 5. Payload, maximum tilt, thrust-to-weight requirements, hover throttle

### Takeaway
Design rules: T_max/W ≈ 2 (γ = T_hover/T_max ≈ 0.5, hover throttle about 50 % of thrust range) for general multicopters; 2.5 for non-acrobatic NASA sizing; well above 3 for racers. Payload capacity is limited by keeping γ ≤ about 0.6 to 0.7 (controllability) and by the battery/ESC current limits. Every kg of payload costs disproportionate gross mass (NASA: +4.5 lb DGW per lb payload at 110 Wh/kg).

### Cited Findings
- γ = 0.5 gives an acceleration range of [−g, +g] and is the widely adopted, balanced choice. Racers use smaller γ, payload carriers larger γ. — [Dai, Quan, Cai 2019, arXiv:1908.06301](https://arxiv.org/pdf/1908.06301)
- In Dai et al. the full-throttle current must be ≤ the battery's max discharge current, with a safety factor (usually ≈ 1.5; extracted text). They select an example design parameter set "{0.45, 1.5, 1, 11.5, 12, 5000, 0.65}" from DJI Phantom data. Their validated design example was a 450 mm, about 1.5 kg quad: predicted against actual 1.55 kg, 18 min hover, 0.55 kg payload, 5,000 mAh. — [Dai, Quan, Cai 2019](https://arxiv.org/pdf/1908.06301)
- Coaxial layouts lose about 20 % thrust efficiency through prop interaction (quoted from Quan's book). — [Dai, Quan, Cai 2019](https://arxiv.org/pdf/1908.06301)
- NASA NDARC sizing (20-min hover mission, 0.5 lb payload):
  - Max T/W = 2.5 is typical for non-acrobatic quads.
  - At 110 Wh/kg installed (the "80 % rule": only 80 % of stated capacity usable), DGW grows about 4.5 lb per lb of payload. At 400 Wh/kg it grows about 2 lb/lb.
  - The design does not close for long missions at low specific energy.
  - Batteries can be almost half of empty weight.
  - Battery discharge efficiency was assumed at 98 %.
  - — [Russell, Sekula, Theodore 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)
- Air-density correction of full-throttle thrust (Dai/Quan, Appendix B): with K_N from the motor model, N_max(ρ) = (−1 + √(1 + 4·K_V²·K_N·U_b·ρ̂/ρ...))/(2·K_V·K_N·ρ̂) (garbled in text), and T_max(ρ) = (ρ·N(ρ)²/(ρ_0·N_0²))·T_max,0. In words: thrust scales with ρ·N², and N rises slightly at lower density because the torque load is lower. — [Dai, Quan, Cai 2019](https://arxiv.org/pdf/1908.06301)

### Inferences
- **Calculator outputs:**
  - Hover throttle (estimate as γ in thrust terms; PWM throttle is not linear). Recommend a warning when γ > 0.6 to 0.7, and a hard warning when γ > 0.8 (no control margin).
  - Max tilt at hover altitude: θ_max = arccos(γ·(control reserve)).
  - Max payload: m_payload,max = N_r·T_max·γ_limit/g − m_empty. For example, with γ_limit = 0.5 to 0.6 for normal flight and 0.8 as an absolute take-off limit.
- Rule of thumb from hobby practice (2:1 T/W ≈ 50 % hover throttle) is consistent with γ = 0.5 above. Racers commonly run T/W ≫ 4 (not sourced here; flag).

### Gaps
- No primary source found for hobby "hover throttle 40 to 60 %" or racer T/W figures beyond the γ = 0.5 recommendation.

## 6. Endurance and range estimation methods and their accuracy against flight tests

### Takeaway
Methods range from hover-only momentum-theory estimates (Biczyski 2020, Dorling 2017), to forward-flight power curves (Stolaroff, Kirschstein, Liu 2017, Gong 2022), to BEM + motor + graybox battery (Bauersfeld 2022). Accuracy varies a lot.
- Bauersfeld's pen-and-paper method is within about 10 % of manufacturer endurance specs.
- Independent benchmarking on DJI Matrice 100 delivery-flight data (Muli et al. 2022) showed the classic delivery-drone energy models off by large amounts. Average MAE was 9.5 W for the best (Tseng regression) and up to 24 W for D'Andrea, against 4.9 W for an LSTM.
- Zhang et al. 2021 (TR-D) document that published energy-rate predictions vary widely because of model scope, drone design and assumed operations.

### Cited Findings
- **Bauersfeld pen-and-paper algorithm (no wind):**
  1. v_i,h and P_h from eqs. 4 and 5 (FM = 0.6).
  2. P_e = 0.914·P_h and P_r = 1.092·P_h.
  3. Electrical power P_mot = P/η_m with η_m = 0.75.
  4. Per-cell normalized power P_cell = P_mot/(N_cell·C_cell).
  5. Effective capacity ratio Γ = C_eff/C = d0 + d1·P_cell + d2·P_cell² + d3·P_cell³, with d0 = 0.9876, d1 = −0.0020, d2 = −5.2484e-05, d3 = 1.2230e-07.
  6. Endurance t_e = C_eff·3.7 V·N_S·3600/P_mot,e.
  7. Optimal speeds from eq. 18 (Section 1), and range x_r = t_r·v_r.

  Worked Mavic 3 example: v_i,h = 4.51 m/s, P_h = 73.5 W, P_e = 67.2 W, P_r = 80.2 W, P_mot,e = 89.5 W, P_mot,r = 107.0 W, C_eff ≈ 4.89 Ah (of 5.0), t_e = 2909 s (48 min) against the 46 min spec, t_r = 2429 s, v_e = 7.75 m/s, v_r = 13.12 m/s, x_r = 32.1 km. — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)
- **Bauersfeld Table III (spec → model):**

  | Drone | Endurance spec | Endurance model | Range spec | Range model |
  |---|---|---|---|---|
  | Mavic 2 | 31 min | 33 min | 18 km @ 50 km/h | 24 km @ 51 km/h |
  | Mavic 3 | 46 min | 48 min | 30 km | 32 km @ 48 km/h |
  | Matrice 200 | 24 min | 23 min | – | 6.2 km @ 19 km/h |
  | Matrice 600 Pro | 18 min | 18 min | – | 5.4 km @ 20 km/h |
  | Anafi AI | 32 min | 31 min | – | 23 km @ 53 km/h |
  | Skydio 2 | 23 min | 26 min | 23 km @ 50 km/h (as extracted) | 18 km @ 49 km/h |

  The authors claim results are "almost always within 10 %", but the Mavic 2 range (+33 %) and Skydio 2 (−22 % range, +13 % endurance) exceed that. The paper text also says "x_r = 48 km ... exceeds the DJI specification (46 km)", which contradicts the 32.1 km computed two lines earlier; this is likely a typo. Table column alignment comes from PDF text extraction; verify against the original. — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)
- **Battery model:** OTC Thevenin model with U_0(E_cell) = a0 + a1·E + a2·E² + a3·E³:
  - Coefficients: a0 = 4.2 V, a1 = −0.1102178, a2 = 0.0103368, a3 = −4.3778e-4.
  - Internal resistance: R_0 = max(b0 + b1·P̄_cell + b2·C_cell, R_min), with b0 = 0.0015778, b1 = −7.7608e-5, b2 = 0.0069498, R_min = 4.5 mΩ.
  - RC = 3.3 s and k = 0.00104846.
  - Discharge is integrated to a 3.5 V/cell cut-off.
  - Identified from 10 packs (4S1P 1.55 Ah to 6S4P 5.2 Ah) at 5 to 70 C.
  - Effective-capacity RMSE: Peukert 0.82 Wh, generalized Peukert 0.53 Wh, their model 0.58 Wh.
  - The authors argue Peukert models fit LiPos only at low to medium C-rates.
  - — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)
- Biczyski et al. 2020 ("Multirotor sizing methodology with flight time estimation", J. Adv. Transportation) give a hover-endurance estimate with a quadratic aerodynamic model and a Peukert battery model. Hwang et al. 2018 (Energies) use momentum theory for forward-flight power with Peukert but neglect induced drag. Godbole et al. 2019 and Cieslewski et al. 2017 are simulation-only. — [Bauersfeld & Scaramuzza 2022, Related Work](https://arxiv.org/pdf/2109.04741)
- **Five "fundamental" steady-flight energy models (classification from Zhang et al. 2021, restated in Muli et al. 2022):**
  - D'Andrea / Figliozzi: P = Σm_k·g·V_a/(370·η·r) + p_avio. Lift-to-drag r is constant, η = 0.5, 45 km/h cruise, payload ≤ 2 kg, range 10 km.
  - Dorling: P = (g·Σm_k)^{3/2}/√(2ρ·n·ζ). Hover only; ζ = prop disk area.
  - Stolaroff: P = T·(V_a·sin α + v_i)/η, with T = g·Σm_k + ½·ρ·Σ C_D,k·A_k·V_a².
  - Kirschstein: P = (1/η)·(T·w + ½·ρ·Σ C_D,k·A_k·V_a³ + ...(g·Σm_k)^{1.5}... + ...) + P_avio/η_c. Includes downwash, profile, climb and avionics terms (garbled in text).
  - Tseng (regression, 3DR Solo variant): P = −2.595·V_a + 0.197·m_3 + 251.7, with P in W, V_a in m/s and payload m_3 presumably in g.
  - — [Muli, Park, Liu 2022, arXiv:2206.01609](https://arxiv.org/pdf/2206.01609)
- **Benchmark on Rodrigues et al. 2021 DJI M100 delivery data set (195 flights), flight 276, avg RMSE / avg MAE [W]:**

  | Model | Avg RMSE | Avg MAE |
  |---|---|---|
  | D'Andrea | 745.95 | 21.77 |
  | D'Andrea + headwind | 919.20 | 23.75 |
  | Dorling | 365.17 | 18.34 |
  | Stolaroff | 291.66 | 16.24 |
  | Kirschstein | 275.82 | 13.87 |
  | Tseng | 131.38 | 9.53 |
  | LSTM | 36.28 | 4.91 |

  Rows were re-aligned from garbled PDF text; the order matches the paper's narrative (D'Andrea with headwind worst, Tseng best). RMSE values that large next to the MAE suggest that "RMSE" is really MSE; flag this. Sensitivity: payload had the largest effect on power, then speed (negatively correlated in the 4 to 12 m/s range), then altitude. — [Muli et al. 2022](https://arxiv.org/pdf/2206.01609)
- Zhang, Campbell, Sweeney II, Hupman, "Energy consumption models for delivery drones: A comparison and assessment", Transportation Research Part D 90 (2021) 102668. The paper reviews and classifies models in a uniform framework and finds that modeled energy rates vary widely because of model scope and features, drone design and operations (abstract level). — [UMSL profile](https://profiles.umsl.edu/en/publications/energy-consumption-models-for-delivery-drones-a-comparison-and-as/); [AMiner](https://aminer.org/pub/600fe7edd4150a363c23361f/energy-consumption-models-for-delivery-drones-a-comparison-and-assessment)
- Shi, Dai, Zhang, Quan, "A practical performance evaluation method for electric multicopters", IEEE/ASME Trans. Mechatronics 22(3), 2017. The method estimates flight performance (hover time, payload, max speed, etc.) from configuration, component selection and flight conditions (citation verified via Dai et al.). — [Dai et al. arXiv:1809.02472 reference list](https://arxiv.org/pdf/1809.02472)
- Practical usable-capacity rule: designers assume only 80 % of the stated capacity is usable, which gives ≈ 110 Wh/kg installed for sUAS packs. — [Russell, Sekula, Theodore 2018](https://ntrs.nasa.gov/api/citations/20180008701/downloads/20180008701.pdf)
- Avionics power is usually negligible: a Jetson TX2 draws < 10 W against 130 W hover for the 752 g research quad. Other studies find communications and processors small but not negligible. — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741); [Muli et al. 2022](https://arxiv.org/pdf/2206.01609)

### Inferences
- For a browser calculator, the best accuracy-to-complexity ratio is:
  - The Section 1 physics power curve, calibrated so that P(0) equals the propulsion-model hover power (from prop/motor data, as Referenzrechner does).
  - A usable capacity of 80 to 85 % with a C-rate-dependent effective-capacity factor (Bauersfeld Γ polynomial), or the full OTC voltage model.
  - Endurance as E_usable/P_el and range as E_usable·V/P_el at the chosen speed.
- **Expected accuracy:** ±10 % on endurance for well-characterized propulsion. Range is worse (±20 to 30 %), because it hinges on the drag area. Physics-based delivery models on real logged missions show 15 to 25 W MAE on a ≈ 200 to 300 W vehicle (≈ 5 to 10 %), and over 100 % disagreement between models.

### Gaps
- Full text of Zhang et al. 2021 (their numeric energy-rate ranges in Wh/km and their parameter tables) was not read.
- Liu, Sengupta, Kurzhanskiy 2017, "A power consumption model for multi-rotor small unmanned aircraft systems" (ICUAS), was not fetched. Its formula (induced, profile and parasite terms with fitted k1, k2 and c-coefficients from 3DR Solo data) should be checked before use.
- Shi et al. 2017 accuracy figures against flight tests were not obtained.
- Gatti and Abdilla 2015 were not accessed.

## 7. Air density effects (altitude, temperature, ISA)

### Takeaway
Thrust at fixed RPM scales with ρ. Hover induced power scales with 1/√ρ (P_h ∝ W^{3/2}/√(2ρA)). Drag scales with ρ. Fixed-voltage motors spin slightly faster in thin air. Model ρ from altitude and temperature with the ISA troposphere relation.

### Cited Findings
- ISA-based estimate used in Dai/Quan: ρ̂ = ρ_0·(273/(273+T_t))·(1 − 0.0065·h_t/(273+T_t))^{5.2561}. Here ρ_0 = 1.293 kg/m³ (0 °C, sea level), T_t = T_0 − 6·h_t/1000 °C, and T_0 = 25 °C is the "average ground temperature". "Most multicopters cannot even take off" at high altitude because of reduced thrust. — [Dai, Quan, Cai 2019](https://arxiv.org/pdf/1908.06301)
- The full-throttle thrust correction (T ∝ ρN², with N recomputed from the motor model at the new ρ) is given in that paper's Appendix B. The hover current correction is in Appendix C. — [Dai, Quan, Cai 2019](https://arxiv.org/pdf/1908.06301)
- Hover power (momentum theory) P_h = (mg)^{3/2}/(η_P·√(2ρπN_r·r²)). — [Bauersfeld & Scaramuzza 2022](https://arxiv.org/pdf/2109.04741)

### Inferences
- **Recommended implementation (standard ICAO ISA, troposphere h < 11 km):**
  - T(h) = 288.15 − 0.0065·h [K].
  - p(h) = 101325·(1 − 2.25577e-5·h)^{5.25588} [Pa].
  - ρ = p/(287.05·T).
  - For a non-standard temperature, use ρ = p/(287.05·T_actual), with p from pressure altitude. Optionally reduce ρ by ≈ 0.5 to 1 % for high humidity.
- The Dai/Quan formula uses ρ_0 = 1.293 at 0 °C and a 25 °C ground temperature, so it differs from ICAO ISA. Prefer standard ISA and let the user enter temperature and field elevation.
- **Scaling:** at 3000 m ISA (ρ ≈ 0.909 kg/m³, −26 %), hover power rises by about 1/√0.742 ≈ +16 % at the same mass. Static thrust at the same RPM drops 26 %, so a γ = 0.5 sea-level design becomes γ ≈ 0.65 to 0.68 unless motors can spin up.

### Gaps
- No multicopter flight-test data on altitude or temperature performance degradation was collected; ISA constants are from standard references and were not fetched this session.
