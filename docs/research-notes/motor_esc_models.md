# Motor and ESC models for multicopter propulsion calculators (BLDC outrunners, 10 g - 1 kg, 1S-12S)

Research scope note: primary sources actually read in full text were Drela's two motor-model notes, his QPROP docs and lab notes, Dai et al. 2018 (arXiv), Gauthier et al. 2023 (arXiv) and the MotoCalc manual (first ~40 %). Several requested sources could not be retrieved (403/paywall): Bershadsky dissertation, Biczyski et al. 2020, Gong/MacNeill/Verstraete 2018, Shi et al. 2017, Quan Quan's book chapter, Referenzrechner and Drive Calculator internals. Those are listed as gaps, not paraphrased from memory.

## Q1: Standard 3-constant DC motor model (Kv, Io, Rm): equations, Kt-Kv relation, max-efficiency point

### Takeaway
Every calculator in this class uses Drela's first-order equivalent circuit (back-EMF source Omega/Kv in series with R, torque reduced by a "friction current" io). With Kv in rad/s/V, KQ = KV (energy conservation); in practical units Kt [N*m/A] = 60/(2*pi*Kv[rpm/V]) = 9.549/Kv. Efficiency is eta = (1 - io/i)(1 - iR/v), which peaks at i = sqrt(io*v/R) for fixed terminal voltage.

### Cited Findings
- Drela first-order model (Feb 2007). Resistance R is constant. Torque: `Qm(i) = (i - io)/KQ` (eq. 1). Back-EMF: `vm(Omega) = Omega/KV` (eq. 2). Terminal voltage: `v(i, Omega) = Omega/KV + i*R` (eq. 3). — [Drela, "First-Order DC Electric Motor Model", MIT 2007](https://web.mit.edu/drela/Public/web/qprop/motor1_theory.pdf)
- Derived: `i(Omega, v) = (v - Omega/KV)/R` (eq. 4); `Qm(Omega, v) = [(v - Omega/KV)/R - io]/KQ` (eq. 5); `Pshaft = Qm*Omega` (eq. 6); `eta_m = Pshaft/(i*v) = (1 - io/i) * (KV/KQ) / (1 + i*R*KV/Omega)` (eq. 7). — [Drela 2007](https://web.mit.edu/drela/Public/web/qprop/motor1_theory.pdf)
- With io = 0 and R = 0, eta_m = KV/KQ, "hence, energy conservation requires that the torque constant KQ must be equal to the speed constant KV". KV is in rad/s/V and KQ in the equivalent A/(N*m); "KV is usually given in RPM/Volt". — [Drela 2007](https://web.mit.edu/drela/Public/web/qprop/motor1_theory.pdf)
- Drela notes that a fitted KQ different from KV gives non-unity efficiency even at zero losses, so "a nonunity KV/KQ ratio indicates the degree of imperfection of the present motor model", but letting KQ differ "will at least partially account for the model imperfections". — [Drela 2007](https://web.mit.edu/drela/Public/web/qprop/motor1_theory.pdf)
- (i, v) form used in QPROP and Drela's lab notes: `Q = (I - Io)/Kv`, `w = (V - I*R)*Kv`, `P = (V - I*R)(I - Io)`, `eta = (1 - I*R/V)(1 - Io/I)`; Io is "best measured at close to the expected operating rpm". — [QPROP User Guide (qprop_doc.txt)](https://web.mit.edu/drela/Public/web/qprop/qprop_doc.txt); [Drela, "DC Motor / Propeller Matching", Lab 5 notes, 2005](https://web.mit.edu/drela/Public/web/qprop/motorprop.pdf)
- Voltage needed to deliver prop torque Q at speed Omega: `v(Omega, Q) = (Kv*Q + io)*R + Omega/Kv` (eq. 18). This is the inversion a calculator uses to get "required voltage/throttle for hover thrust". — [Drela, motorprop.pdf](https://web.mit.edu/drela/Public/web/qprop/motorprop.pdf)
- Parameter measurement: R by milliohmmeter or locked-rotor V/I averaged over shaft positions; io at free-running rpm "comparable to the expected operating RPM"; `vm = v - io*R`, `KV = Omega/vm`. — [Drela 2007](https://web.mit.edu/drela/Public/web/qprop/motor1_theory.pdf)
- Multicopter variant (Dai, Quan, Ren, Cai): `Im = (M*KV*Um0)/(9.55*(Um0 - Im0*Rm)) + Im0` and `Um = Im*Rm + (Um0 - Im0*Rm)/(KV*Um0) * N` (eq. 16, N in rpm, M in N*m, "30/pi" written as a factor; Um0 is the manufacturer's no-load test voltage, "usually Um0 = 10 V"). Efficiency `eta_m = (1 - Im*Rm/Um)(1 - Im0/Im)` (eq. 24). Here the effective Kv is corrected by the factor Um0/(Um0 - Im0*Rm), i.e. datasheet Kv is interpreted as N0/Um0 rather than N0/(Um0 - Im0*Rm). — [Dai et al., "Efficiency Optimization and Component Selection for Propulsion Systems of Electric Multicopters", arXiv:1809.02472 (IEEE Trans. Ind. Electron. 2019)](https://arxiv.org/pdf/1809.02472.pdf)
  - Note: in the PDF text extraction the numeric factor in eq. 16 appears as "30"; the exact typeset form is `Im = M*KV*Um0 / (9.55*(Um0 - Im0*Rm)) + Im0` vs `30/pi` ambiguity could not be checked visually. 9.55 = 30/pi, so both forms are the same number.
- Dynamic form (for transient/flight-sim use): `L di/dt = V - k_e*omega - R*i`, `J_m domega/dt = k_m*i - k_q*omega^2`, with `k_e = k_m` (V*s/rad = N*m/A); steady state `omega_ss = -alpha + sqrt(alpha^2 + beta*T)`, `alpha = k_m*k_e/(2*k_q*R)`, `beta = k_m*V_batt/(k_q*R)`. Tested motors: KDE2315XF-885 (R = 0.33 ohm, k_e = 1.08e-2 V*s/rad) and Holybro AIR 2216/880 (R = 0.35 ohm, k_e = 8.16e-3 V*s/rad). No io term and no % error figures reported. — [Gauthier, Biederman, Gyovai, Wilhelm, "Digital Twin of a DC Brushless Electric Motor-Propeller System...", arXiv:2312.09981, 2023](https://ar5iv.labs.arxiv.org/html/2312.09981)
- MotoCalc requires exactly Kv ("free-running RPM per Volt"), Rm ("armature resistance, in Ohms") and Io ("current ... consumed by the motor when it is free-running"); catalogue Io is defined at the motor's "Nominal Voltage". The manual does not mention Kt. — [MotoCalc manual](https://www.motocalc.com/motocalc.htm)

### Inferences
- Unit conversion (from Drela's KQ = KV in SI): Kt [N*m/A] = 1/Kv[rad/s/V] = 60/(2*pi*Kv[rpm/V]) ≈ 9.549/Kv[rpm/V]; equivalently Ke [V/(rad/s)] = Kt. For a 920 Kv motor, Kt ≈ 0.0104 N*m/A.
- Max-efficiency current (derived from Drela's `eta = (1 - io/i)(1 - iR/v)` at fixed v, setting d eta/di = 0): `i_opt = sqrt(io*v/R)`; `eta_max = (1 - sqrt(io*R/v))^2`. At fixed rpm instead of fixed v the optimum differs slightly; with rpm-dependent io (Q2) the optimum moves again. Practical consequence: a motor with Rm = 0.1 ohm, io = 0.5 A at 12 V peaks at ≈ 7.7 A with eta ≈ 82 %.
- Copper-loss share = i^2*R/(i*v); iron/friction share ≈ io*(v - iR)/(i*v). At eta_max the two are approximately equal (standard result of the derivation).
- Consistency check worth implementing: Dai's form and Drela's form differ only in how datasheet Kv is interpreted (N0/U0 vs N0/(U0 - I0*R)); difference is I0*R/U0, typically 0.5-3 % for these motors.

### Gaps
- Exact Referenzrechner and Drive Calculator equations are not published in any source I could retrieve; I found no primary documentation of their internal model.
- No quantitative accuracy figures (% error) for the 3-constant model on outrunners were found in the sources read; Gauthier et al. give only qualitative agreement.

## Q2: Rpm/voltage dependence of no-load current Io (iron losses) and how tools model it

### Takeaway
The physically motivated model is Drela's `io(Omega) = io0 + io1*Omega + io2*Omega^2` (constant = bearing friction, linear ~ hysteresis/laminar drag, quadratic ~ eddy/turbulent drag). MotoCalc and QPROP type 1 use a constant Io referenced to a stated voltage; no primary source documents an Io ∝ rpm^x exponent used by Referenzrechner/Drive Calculator.

### Cited Findings
- Drela second-order model: `io(Omega) = io0 + io1*Omega + io2*Omega^2` (eq. 5). "The constant coefficient io0 captures the effect of sliding friction of the brushes (if any) and bearings. The linear coefficient io1 captures laminar-flow air resistance on the rotor, and the quadratic coefficient io2 captures turbulent-flow air resistance on the rotor." Fitting is done from free-run io vs Omega over a range of voltages; constant or linear fits are "adequate" over narrow rpm ranges. — [Drela, "Second-Order DC Electric Motor Model", MIT 2006](https://web.mit.edu/drela/Public/web/qprop/motor2_theory.pdf)
- Same model adds a "magnetic lag" term to the back-EMF: `vm(Omega) = (1 + tau*Omega)*Omega/KV` (eq. 6), tau a small time constant; KV and tau fitted from vm/Omega vs Omega being linear. Efficiency becomes `eta_m = (1 - io/i)*(KV/KQ)/(1 + tau*Omega + i*R*KV/Omega)` (eq. 12). — [Drela 2006](https://web.mit.edu/drela/Public/web/qprop/motor2_theory.pdf)
- QPROP motor type 2 parameters: R0 (ohm), Io0 (A), Kv (rpm/V), Kq ("Amps/N-m * 30/pi", "theoretically ... same as Kv"), tau (s), Io1 (A*s), Io2 (A*s^2), R2 (ohm/A^2). — [QPROP User Guide](https://web.mit.edu/drela/Public/web/qprop/qprop_doc.txt)
- QPROP models gearbox loss by inflating no-load current: `Io -> Io + I*(1 - etaG)`. — [QPROP User Guide](https://web.mit.edu/drela/Public/web/qprop/qprop_doc.txt)
- MotoCalc: catalogue Io is "the current, in Amps, that the motor draws at the Nominal Voltage when there is no load"; the manual (first 100 k characters read) does not describe any scaling of Io with voltage/rpm. — [MotoCalc manual](https://www.motocalc.com/motocalc.htm)
- Dai et al. treat Im0 as a constant measured at Um0 (usually 10 V), with no rpm dependence. — [Dai et al. arXiv:1809.02472](https://arxiv.org/pdf/1809.02472.pdf)
- General iron-loss physics: hysteresis loss roughly ∝ rotational speed, eddy-current loss roughly ∝ speed^2 (stated in a motor patent; not outrunner-specific). — [US patent 6218760 "Brushless motor"](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6218760)
- Maxon (EC motor maker): speed dependence of no-load current is usually negligible for brushed DC, but "for EC motors ... might have a larger influence due to the strong speed dependency of the eddy current loss friction torque". — [maxon support article](https://support.maxongroup.com/hc/en-us/articles/360013761160)

### Inferences
- Mapping physics to Drela's coefficients for a BLDC outrunner (my inference, not stated by Drela, who wrote his model for brushed motors): iron loss power P_fe = k_h*f + k_e*f^2 with f ∝ Omega; dividing by back-EMF (∝ Omega) gives an io contribution constant (hysteresis) plus linear in Omega (eddy). So for outrunners io0 ≈ bearings + hysteresis, io1 ≈ eddy + windage(laminar), io2 ≈ turbulent windage. Hence `io(Omega) ≈ a + b*Omega` is the minimum sensible BLDC model; an empirical power law `Io(n) = Io_ref*(n/n_ref)^x` with x between 0 and 1 is equivalent over a limited range.
- Practical calculator recipe when only (Io, U0) is known: compute n0 = Kv*(U0 - Io*Rm) and scale Io to the operating rpm, e.g. linearly in rpm or with an exponent ~0.5. This exponent value is an engineering assumption I could not source; treat it as a tunable parameter and validate against T-Motor/manufacturer tables.
- Because datasheet Io is usually given at 10 V (Dai) or "nominal voltage" (MotoCalc), using it unchanged at 6S/12S rpm will underestimate iron loss; this is a primary reason simple calculators over-predict efficiency at high voltage.

### Gaps
- No primary source found for an empirical exponent (Io ∝ rpm^x) for hobby outrunners, nor for how Referenzrechner or Drive Calculator scale Io. Drive Calculator documentation could not be found by search.
- No published fit of io0/io1/io2 for any specific T-Motor motor was retrieved.

## Q3: Copper-resistance temperature dependence; winding R vs datasheet Rm (wires, connectors)

### Takeaway
Use R(T) = R0*(1 + alpha*dT). Drela quotes alpha = 0.0042/°C; the commonly quoted 0.393 %/K is the 20 °C-referenced value (unsourced here). Datasheet Rm is frequently too low: Dai et al. found the effective Rm fitted from full-throttle tests is 2-3x the nominal Rm.

### Cited Findings
- Drela: `R = R0*(1 + delta*dT)` (eq. 1); "For copper, delta = 0.0042/°C = 0.0023/°F". Steady-state heating proxy: `R(i) = R0 + R2*i^2` (eq. 2) with `R2 ≈ delta*R0*dTmax/imax^2` (eq. 3), dTmax = temperature rise at max rated current imax; v(i, Omega) = vm + i*R(i) then becomes cubic in i and is solved by Newton iteration starting from the constant-R solution. — [Drela, "Second-Order DC Electric Motor Model", 2006](https://web.mit.edu/drela/Public/web/qprop/motor2_theory.pdf)
- Dai et al.: "the nominal motor resistance Rm0 on the product description is usually not accurate enough"; recommended correction from full-throttle test data `Rm ≈ (Ub - N/KV)/Im ≈ 2~3 Rm0` "according to our experimental results". — [Dai et al., arXiv:1809.02472](https://arxiv.org/pdf/1809.02472.pdf)
- QPROP: an extra series resistance R' (battery, wiring, ESC) can be added to R; the "motor efficiency" will then "seem unusually low" because it includes those losses. — [QPROP User Guide](https://web.mit.edu/drela/Public/web/qprop/qprop_doc.txt)
- MotoCalc has no separate wiring-resistance parameter; ESC on-resistance defaults to 0.01 ohm; measurements should be taken "to minimize any error due to speed control or wiring losses". — [MotoCalc manual](https://www.motocalc.com/motocalc.htm)

### Inferences
- Source disagreement on alpha: 0.0042/K (Drela) vs 0.00393/K (task brief, the standard value for annealed copper referenced to 20 °C). The difference is mostly the reference temperature (≈0.0043 at 0 °C, ≈0.0039 at 20 °C); use 0.0039/K with R0 at 20-25 °C. For a winding at 80 °C this gives +22-25 % resistance, which matters more than the alpha choice.
- Dai's 2-3x Rm factor lumps together temperature rise, ESC on-resistance, wiring, connector resistance and the "effective" phase resistance seen by a trapezoidal drive (line-to-line vs per-phase definitions). A calculator should model these separately: R_total = Rm(T) + R_ESC + R_wire + R_connectors (+ R_batt in the battery model).
- Datasheet Rm for BLDC is normally measured line-to-line (two phases in series), which is what a six-step drive sees; if a source gives per-phase (wye) resistance it must be doubled. Not confirmed by a retrieved source.

### Gaps
- No primary source retrieved quantifying typical connector (e.g. XT60, 3.5 mm bullet) or wire resistances, or giving the reference temperature of manufacturer Rm figures.

## Q4: Motor thermal model (K/W vs size, prop airflow, time constants)

### Takeaway
I found no published empirical thermal-resistance scaling for hobby outrunners. MotoCalc uses motor weight and an "out-runner" flag to estimate heat dissipation and warns that temperature estimates are only a guide; Drela's R2 term is a steady-state proxy, not a thermal model.

### Cited Findings
- MotoCalc: Out-runner flag "is relevant in the calculation of motor heating (out-runner motors don't have the heat dissipation ability of ordinary brushless motors)"; Weight is used "in determining the ability of the motor to dissipate heat"; manual section titled "Motor Temperature Estimates are Only a Guide". The formula itself is not given in the part of the manual read. — [MotoCalc manual](https://www.motocalc.com/motocalc.htm)
- Drela's R(i) = R0 + R2*i^2 assumes "thermal equilibrium, and that dT is proportional to the Ohmic heating load"; if cooling is present and operating temperature known, R2 should be estimated from eq. 3 rather than from static stall tests. — [Drela 2006](https://web.mit.edu/drela/Public/web/qprop/motor2_theory.pdf)
- Gauthier et al.: no thermal model. Dai et al.: no thermal model; motor overheating is handled only by the constraint Im ≤ ImMax (nominal max current). — [Gauthier et al. 2023](https://ar5iv.labs.arxiv.org/html/2312.09981); [Dai et al.](https://arxiv.org/pdf/1809.02472.pdf)

### Inferences
- Minimal model consistent with the sources: one-node lumped model `C_th*dT/dt = P_loss - (T - T_amb)/R_th`, P_loss = I^2*R(T) + io(Omega)*vm, with C_th ≈ m_motor * c_p (c_p ~ 450-900 J/(kg*K) for steel/copper/aluminium mix) and R_th falling with motor size and prop downwash. The R_th values and their scaling (e.g. ∝ m^-2/3 by surface area) are my engineering assumptions, unsourced.
- Coupling via R(T) creates a fixed-point iteration (R depends on T, T on I^2R) – the same structure as Drela's R(i) Newton solve.

### Gaps
- No primary source found for R_th (K/W) vs outrunner mass, for the effect of prop airflow, or for thermal time constants. Referenzrechner's motor temperature algorithm is unpublished. T-Motor test sheets list "temperature" after a run but I did not retrieve one.

## Q5: ESC model (duty cycle, I_batt vs I_motor, losses, throttle mapping)

### Takeaway
Calculators model the ESC as a lossless/resistive DC-DC buck: effective motor voltage = d*U_batt, battery current ≈ d*I_motor (power balance), plus an on-resistance loss. Throttle-to-rpm is nonlinear because the prop load is quadratic; the d-to-voltage relation itself is only approximately linear and breaks down at low throttle.

### Cited Findings
- Dai et al. ESC model: the ESC "converts the direct-current power of the battery to the PWM-modulated voltage Ue for the BLDC motor without speed feedback"; "the motor speed is not in proportion to the input throttle signal" because the prop is nonlinear. Equations: `Ue = Um + Im*Re`, `Ie = Im` (eq. 31); `eta_e = Um*Im/(Ue*Ie) = (1 + Im*Re/Um)^-1` (eq. 32). Battery: `Ub = Ue + Ib*Rb` (36), `Ib = np*Ie + Iother` (37), `Iother ≈ 0.5 A` with only a flight controller; discharge time `t = 0.85*Cb/Ib*60/1000` min (38, 15 % reserve). — [Dai et al., arXiv:1809.02472](https://arxiv.org/pdf/1809.02472.pdf)
  - Note: in this paper's simplified form Ie = Im and Ue is the throttled voltage, i.e. the duty-cycle current transformation is not written out explicitly (it is in the earlier Shi/Quan model they cite as [6], which I could not retrieve).
- Gauthier et al.: sensorless ESC effective voltage `V = V_batt*T`, with throttle `T = 2*(PWM - 0.5)` from the 1-2 ms PWM command; the relation "breaks down at low voltages" where back-EMF is too small to sense. Battery-vs-motor current and ESC losses are not modelled. — [Gauthier et al. 2023](https://ar5iv.labs.arxiv.org/html/2312.09981)
- MotoCalc: ESC "Resistance" is "the resistance, in Ohms, that the speed control has when it is completely on (full throttle)"; relay on/off controllers ~0.003-0.005 ohm; default 0.01 ohm. A "High-rate" flag "affects the efficiency of the speed control at partial throttle settings"; "MotoCalc only deals with full-throttle calculations" for the main prediction. — [MotoCalc manual](https://www.motocalc.com/motocalc.htm)
- Gauthier et al. note the PX4 empirical thrust-vs-throttle model has "not large" error but incorrect scaling at low and high throttle; a first-order ESC lag tau_ESC = 35 ms was used for the comparison model. — [Gauthier et al. 2023](https://ar5iv.labs.arxiv.org/html/2312.09981)
- Other papers with ESC models (not retrieved in full): Theys et al. (KU Leuven) report "a three-parameter motor model and a four-parameter ESC model" from tests across throttle settings ([lirias.kuleuven.be, 404 at time of access](https://lirias.kuleuven.be/bitstream/123456789/673668/2/theysvirtual.pdf)); Gong, MacNeill, Verstraete, "Performance Testing and Modeling of a Brushless DC Motor, Electronic Speed Controller and Propeller for a Small UAV Application", AIAA 2018-4584, doi:10.2514/6.2018-4584 (Rimfire .55 480 Kv + Castle ESC), paywalled.

### Inferences
- Power balance of an ideal buck (d = duty cycle): U_motor = d*U_batt_term, I_batt = d*I_motor; with losses, the simplest calculator form is: `P_batt = U_m*I_m + I_m^2*R_on,eff + P_sw + P_ctrl`, `I_batt = P_batt/U_batt`. Conduction loss with synchronous rectification ≈ I_m^2*R_ds,on*2 (two FETs conducting in six-step, line-to-line path). Switching loss ≈ 0.5*U_batt*I_m*(t_r + t_f)*f_PWM per switching FET, which grows at part throttle relative to output power – this is what MotoCalc's "High-rate" flag hints at. These loss formulas are standard power-electronics results, not from the retrieved sources.
- "Linear throttle": with a constant-duty ESC, rpm ≈ Kv*(d*U - I*R) so rpm is roughly linear in d at no load but, with prop torque ∝ rpm^2, thrust is ∝ rpm^2 and therefore strongly nonlinear in d. Many modern ESCs/flight stacks apply a throttle curve or "thrust linearization", so throttle % ≠ duty cycle in practice; a calculator should report duty cycle (or "% of full voltage") and say so.
- Dai's Ie = Im with Ue < Ub is energetically inconsistent at part throttle unless the ESC is a linear regulator; for an Referenzrechner-like tool use I_batt = d*I_m (+ losses) instead.

### Gaps
- Could not retrieve Shi et al. 2017 (IEEE/ASME TMech) or Quan Quan's book chapter, which define the widely cited sigma-based ESC model (Ue = sigma*Ub, Ib relation). Their exact equations are therefore not quoted here.
- No published R_ds,on/switching-loss-based efficiency maps for hobby ESCs were found; typical hobby ESC efficiency figures (e.g. 95-98 %) remain unsourced.

## Q6: Estimating motor parameters from size/weight when Io/Rm are not published

### Takeaway
The only retrieved primary statistical relations are from Dai et al.: maximum power-to-thrust ~0.0624 N/W, weight as an increasing function of max voltage and max thrust, and Rm_effective ≈ 2-3x nominal. The Bershadsky, Biczyski and Gong/Ducard regressions could not be accessed.

### Cited Findings
- Dai et al.: `TpMax ≈ GWConst * UmMax*ImMax` with `GWConst ≈ 0.0624 N/W` (curve fit over T-Motor products, Fig. 4). Motor weight `Gm = f(UmMax, ImMax, KV)`, reducible to `Gm = f(UmMax, TpMax)`, positively correlated with both. Max speed and torque at full throttle: `Nmax = (UmMax - Rm*ImMax)*KV*Um0/(Um0 - Im0*Rm)`, `Mmax = 30*(ImMax - Im0)*(Um0 - Im0*Rm)/(pi*KV*Um0)` (eq. 19). Efficiency improves monotonically as Rm and Im0 decrease, so optimal selection pushes both to the smallest available values (eq. 25, 59). — [Dai et al., arXiv:1809.02472](https://arxiv.org/pdf/1809.02472.pdf)
- Bershadsky's dissertation contains a "motor component parameterization" section (Ch. 3.2.1) for the Multirotor Sizing Tool; content not retrievable (403). A secondary source states that Bershadsky's tool uses a constant motor efficiency value. — [Bershadsky, "Electric Multirotor Design and Optimization", Georgia Tech PhD 2017](https://core.ac.uk/download/304992551.pdf); [Georgia Tech repository record](https://repository.gatech.edu/entities/publication/4ba07866-18c3-49a3-b0f0-ecf1a64a3cd4)
- Biczyski, Sehab, Whidborne, Krebs, Luk, "Multirotor Sizing Methodology with Flight Time Estimation", J. Advanced Transportation 2020, Art. 9689604, doi:10.1155/2020/9689604 (CC BY 4.0); validated against a consumer drone's hover time; uses real catalogue components rather than regressions. Full text blocked (403) at time of access. — [Cranfield repository record](https://dspace.lib.cranfield.ac.uk/handle/1826/15018)

### Inferences
- Physics-based scaling one could implement (unsourced, from standard machine-design reasoning): for fixed stator geometry and copper fill, Kv*sqrt(Rm) is roughly constant across windings (Rm ∝ turns^2, Kv ∝ 1/turns), so `Rm(Kv) ≈ Rm_ref*(Kv_ref/Kv)^2` within one motor family; Io at fixed rpm scales roughly with iron volume ∝ motor mass and is approximately independent of winding when expressed as iron-loss power, so `Io ≈ P_fe(n)/U_emf ∝ Kv` for fixed rpm. These are the relations to check against T-Motor tables (same stator, different Kv).
- The 2-3x Rm factor from Dai is the most actionable empirical constant found; treat datasheet Rm as a lower bound.

### Gaps
- No retrieved source gives regressions of Io or Rm vs motor mass or stator dimensions for 10 g - 1 kg outrunners (Bershadsky, Biczyski, Gong & Ducard, Quan Quan all not accessible). "Gong & Ducard" could not be identified as a specific paper; the retrievable "Gong" work is Gong/MacNeill/Verstraete 2018 (single motor test, not a sizing regression).

## Q7: FOC vs trapezoidal control effects on efficiency (brief)

### Takeaway
None of the retrieved calculator-oriented sources model commutation scheme; all use the DC-equivalent circuit, which implicitly represents six-step (trapezoidal) drive with line-to-line Rm.

### Cited Findings
- Drela's model is a DC (commutated) equivalent circuit; on a commutated motor R "will likely vary with shaft position" and must be averaged. — [Drela 2007](https://web.mit.edu/drela/Public/web/qprop/motor1_theory.pdf)
- Gauthier et al. and Dai et al. treat the ESC as a sensorless voltage source without modeling commutation. — [Gauthier et al. 2023](https://ar5iv.labs.arxiv.org/html/2312.09981); [Dai et al.](https://arxiv.org/pdf/1809.02472.pdf)

### Inferences
- FOC (sinusoidal) drive of a sinusoidal-back-EMF outrunner removes commutation torque ripple and can slightly reduce copper and iron losses at the same torque; it also enables field weakening (rpm above Kv*U). The size of the efficiency gain for hobby outrunners (often stated as a few %) is unsourced here. A calculator can model it as a small reduction in effective Rm or Io, flagged as an assumption.

### Gaps
- No primary measurement comparing FOC vs trapezoidal efficiency on hobby outrunners was retrieved.
