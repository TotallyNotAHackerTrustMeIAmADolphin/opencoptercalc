// Drive physics for multicopters. Pure functions, no DOM: runs in the browser and in Node tests.
// Model: momentum theory for hover, prop coefficients for static/full throttle,
// DC motor model (Kv, Io, Rm) behind a PWM ESC, battery with internal resistance.
// Where each constant in K comes from: docs/model-research.md.

export const G = 9.80665;

export const K = {
  ct0: 0.1633,        // thrust coefficient of a 2-blade prop at pitch/diameter = 1 (Ct = ct0 * tConst * (P/D)^(2/3))
  fm0: 0.556,         // figure of merit base (FM = fm0 * tConst^1.5 / pConst)
  fmReExp: 0.531,     // generic props only: FM falls at low Reynolds number, FM * min(1, (tip speed * D / fmReRef)^fmReExp)
  fmReMin: 5,         // Re floor: the bench data ends near Re 2-8; whoops (Re ~1) would otherwise drop below published flight times
  fmReRef: 29.1,      // m^2/s, tip speed [m/s] times diameter [m]. Both fitted to 10.6k miniquadtestbench rows (3-6" props)
  bladeExpCt: 0.53,   // Ct grows with (blades/2)^bladeExpCt
  staticCt: 0.80,     // Ct at full-throttle operating points relative to hover Ct
  staticCp: 0.708,    // Cp at full-throttle operating points relative to hover Cp
  hoverCt: 1,         // hover Ct / full-throttle Ct: test stands measure one Ct at part and full throttle (tests/thrust-tests.json,
                      // median 0.98 over 30 pairs)
  // Loss constants fitted end-to-end to 210 test-stand runs (rpm and current at full and
  // half throttle, measured prop): measured losses are ~1.6x what datasheet Rm/Io predict (ESC, wiring, warm copper, load).
  rmFactor: 1.90,     // effective resistance (motor + ESC + leads) / datasheet Rm
  ioFactor: 2.0,      // loaded no-load loss / datasheet Io (14 matched motors: 2.4x)
  ioExp: 0,           // Io(rpm) = io * ioFactor * (rpm / (kv*ioV))^ioExp: measured loss shows no rise with rpm
  ioExpLow: 0.2,      // below the Io test speed kv*ioV (1S micro motors, Io given at 10 V) Io falls with rpm^ioExpLow. ioExp was fitted
                      // only above that speed; 0.2 fits the 1S drones' hover times (Air65 II 5.8 min vs 4.7 min flight, Rekon3 15.1 vs 15)
  dutyLoss: 0.013,    // effective motor voltage = d * (1 - dutyLoss * d^dutyExp) * V_in: remaining full-throttle loss. FPV motors (Kv >=
  dutyLossLowKv: 0.1, // dutyKvHigh, miniquadtestbench) need almost none, heavy-lift tables (Kv <= dutyKvLow) 0.1; log ramp between
  dutyKvLow: 600,
  dutyKvHigh: 1300,
  dutyExp: 3,
  rth: 0.42,          // motor thermal resistance K/W for a 64 g motor, "good" cooling
  rthMassExp: 0.5,    // Rth scales with (64 g / motor weight)^rthMassExp
  startSoc: { full: 1, normal: 0.8, low: 0.5 }, // charge state field: state of charge at take-off
  cutoffV: { LiPo: 3.3, LiHV: 3.4, 'Li-Ion': 2.8 }, // landing floor: cell voltage under load (PX4 docs 3.5 V LiPo / 2.7 V Li-ion; Tattu lands at 3.6 and forces landing at 3.55 V/cell, but at moderate load; 3.5 cut mixed times of racing quads by 25 %)
  packCp: 1000,       // pack specific heat J/(kg K) (cylindrical cell packs 900-1100, assumed)
  packH: 15,          // convection coefficient W/(m^2 K) in propwash (10 still air .. 30 strong flow, assumed: no source found)
  packDensity: 2500,  // pack density kg/m^3 for the surface area estimate
  usableThrust: 0.86, // share of static max thrust available in flight
  cdA0: 0.17,         // drag area [m^2] = cdA0 * (wheelbase in m)^2, rough early fit, not checked against measured top speeds (spread ±50 %)
  zeroThrust: 1.28,   // prop zero-thrust airspeed / geometric pitch speed; thrust falls as (1 - v_axial/v0)^2
  design: { 'low drag': 0.6, 'with fairing': 0.8, Race: 0.7, Freestyle: 0.9, standard: 1, ducted: 1.2, 'small Gimbal': 1.2, 'large Gimbal': 1.5 },
  ductPower: 0.85,    // ducted (whoop): 15 % less power for the same thrust. Ideal duct 0.71 (momentum theory); short whoop ducts with
                      // ~0.5 mm tip gap get much less. Assumed, not fitted: no clean with/without-duct measurement found.
  mixFactor: 0.15,
  coaxPower: 1.22,    // coax pair needs 22 % more power for the same thrust (Brazinskas et al. 2016, Aerospace 3(4):32)
  kappa: 1.2,         // induced-power factor in forward flight (Leishman; 1.15–1.3 for small props)
  profileK: 4.65,     // profile power grows with (1 + profileK·mu^2)
};

// Open-circuit cell voltage vs. state of charge [SoC, V], linear between points.
// Li-Ion: LG M50 NMC/graphite-SiOx, electrode OCPs of Chen et al. 2020 (PyBaMM), 0 % pinned to 2.5 V. LiPo: LiCoO2/graphite, Ramadass 2004 fit
// (cylindrical cell, not pouch data). LiHV (no data found): LiPo curve stretched from 3.0 V to the 4.35 V charge end voltage. Research: issue #6.
const OCV = {
  'Li-Ion': [[0, 2.5], [.05, 3.109], [.1, 3.296], [.2, 3.485], [.3, 3.581], [.4, 3.667], [.5, 3.751], [.6, 3.841], [.7, 3.948], [.8, 4.042], [.9, 4.097], [.95, 4.124], [1, 4.2]],
  LiPo: [[0, 2.8], [.1, 3.595], [.2, 3.706], [.3, 3.752], [.4, 3.788], [.5, 3.827], [.6, 3.874], [.7, 3.93], [.8, 3.998], [.9, 4.08], [1, 4.2]],
};
const ocvTab = chem => OCV[chem] || OCV.LiPo;
function cellOcv(s, chem, vFull = 4.2) {
  const t = ocvTab(chem); s = Math.min(1, Math.max(0, s));
  let i = 1; while (t[i][0] < s) i++;
  const v = t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (s - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
  return chem === 'LiHV' ? 3 + (v - 3) * (vFull - 3) / 1.2 : v;
}
// State of charge at a given rest voltage (inverse of cellOcv; the curve is monotonic).
function socAt(v, chem, vFull) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (cellOcv(m, chem, vFull) < v) lo = m; else hi = m; }
  return lo;
}
// Cold battery (pack at air temperature; no self-heating). Capacity: share of the 25 °C capacity at ~1C, points from the Samsung 50E datasheet
// (-10 °C 70 %, 40 °C 97 %) and LG M50 energy (0 °C 80 %), -20 °C extrapolated, full from 15 °C (Sandia optimum, DJI); LiPo/semi-solid have no data, same curve. Resistance: Arrhenius,
// Ea 20 kJ/mol (Argonne, Ni-rich cathodes, coin cells), clamped. Research: issue #6.
const CAP_T = [[-20, .55], [-10, .7], [0, .8], [15, 1], [25, 1], [40, .97]];
function capDerate(tC) {
  if (tC <= CAP_T[0][0]) return CAP_T[0][1];
  let i = 1; while (i < CAP_T.length - 1 && CAP_T[i][0] < tC) i++;
  const [t0, c0] = CAP_T[i - 1], [t1, c1] = CAP_T[i];
  return tC >= t1 ? c1 : c0 + (c1 - c0) * (tC - t0) / (t1 - t0);
}
const riTemp = tC => Math.min(5, Math.max(0.7, Math.exp(20000 / 8.314 * (1 / (tC + 273.15) - 1 / 298.15))));

// Relative series resistance vs. SoC: "bathtub". Measured Samsung 50E 1 s pulse (Zenodo 10891871): 10 % 1.32, 20 % 1.06, 100 % 1.09 of the 50 % value;
// PyBaMM Chen2020: 100 % 1.27, 10 % 1.27, 5 % 1.42; the very low end follows Chen & Rincón-Mora 2006 (3.1 at 0 %). Research: issue #6.
const R_SOC = [[0, 3.1], [.05, 1.5], [.1, 1.3], [.2, 1.07], [.3, 1], [.9, 1], [1, 1.15]];
function cellRRel(s) {
  s = Math.min(1, Math.max(0, s));
  let i = 1; while (R_SOC[i][0] < s) i++;
  return R_SOC[i - 1][1] + (R_SOC[i][1] - R_SOC[i - 1][1]) * (s - R_SOC[i - 1][0]) / (R_SOC[i][0] - R_SOC[i - 1][0]);
}

// German keys: values of links and configs saved before the switch to English.
export const COOLING = { 'very good': 0.75, good: 1.0, medium: 1.25, poor: 1.6, bad: 2.0, 'sehr gut': 0.75, gut: 1.0, mittel: 1.25, gering: 1.6, schlecht: 2.0 };

export function airDensity({ elevation = 0, tempC = 15, qnh = 1013.25 } = {}) {
  const p = qnh * 100 * Math.pow(1 - 2.25577e-5 * elevation, 5.25588);
  return p / (287.05 * (tempC + 273.15));
}

// Prop coefficients (n in rev/s, D in m): T = Ct*rho*n^2*D^4, P = Cp*rho*n^3*D^5
export function propCoefficients(prop, k = K) {
  const pd = prop.pitch / prop.diameter;
  const ct = k.ct0 * prop.tConst * Math.pow(pd, 2 / 3) * Math.pow(prop.blades / 2, k.bladeExpCt);
  const fm = k.fm0 * Math.pow(prop.tConst, 1.5) / prop.pConst;
  const cp = Math.pow(ct, 1.5) / (fm * Math.sqrt(Math.PI / 2));
  return { pd, fm, hover: { ct: ct * k.staticCt * k.hoverCt, cp }, stat: { ct: ct * k.staticCt, cp: cp * k.staticCp } };
}

// Bisection on a monotone function; returns x with f(x) ~ 0 inside [lo, hi].
function solve(f, lo, hi, it = 80) {
  let flo = f(lo);
  for (let i = 0; i < it; i++) {
    const mid = (lo + hi) / 2, fm = f(mid);
    if ((fm > 0) === (flo > 0)) { lo = mid; flo = fm; } else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * cfg = {
 *   auw_g, rotors, coax,
 *   env: { elevation, tempC, qnh },
 *   battery: { S, P, cellCap_mAh, cellRi_ohm, cellV, chemistry, cellVfull, cCont, cMax, chargeState, maxDischarge },
 *   esc: { ri_ohm, contCurrent_A },
 *   motor: { kv, io, ioV, rm, weight_g, maxCurrent_A, maxPower_W, cooling },
 *   prop: { diameter, pitch, blades, pConst, tConst }, gear,
 *   accessoryCurrent_A
 * }
 */
export function simulate(cfg, k = K) {
  const { motor: m, prop, battery: b, esc } = cfg;
  const rot = cfg.rotors, gear = cfg.gear || 1, iAcc = cfg.accessoryCurrent_A || 0;
  const rho = airDensity(cfg.env);
  const D = prop.diameter * 0.0254;
  const A = Math.PI * D * D / 4;
  let pc = propCoefficients(prop, k);
  // Coax: the lower rotor works in the upper rotor's wake. Same power buys (1/coaxPower)^(2/3) of the thrust.
  if (cfg.coax) pc = { ...pc, fm: pc.fm / k.coaxPower, stat: { ct: pc.stat.ct * k.coaxPower ** (-2 / 3), cp: pc.stat.cp } };
  if (cfg.design === 'ducted') pc = { ...pc, fm: pc.fm / k.ductPower, stat: { ct: pc.stat.ct * k.ductPower ** (-2 / 3), cp: pc.stat.cp } }; // same mechanism, other way round

  const S = b.S, P = b.P || 1;
  const chem = b.chemistry, vFull = b.cellVfull ?? 4.2;
  const soc0 = typeof b.chargeState === 'number' ? socAt(b.chargeState, chem, vFull) // number = own rest voltage per cell
    : k.startSoc[b.chargeState] ?? 1;
  const voc = S * cellOcv(soc0, chem, vFull);
  // Thrust, throttle and currents are evaluated at the nominal pack voltage (typical mid-flight), not at the start voltage; the discharge simulation starts at voc.
  const vRef = S * (b.cellV ?? 3.7);
  const tPack = cfg.env?.tempC ?? 25;
  const riPack0 = b.cellRi_ohm * S / P, riPack = riPack0 * riTemp(tPack);
  const capNom = b.cellCap_mAh * P / 1000, capAh = capNom * capDerate(tPack);
  const usableAh = capAh * (b.maxDischarge ?? 0.85);
  const rEsc = esc.ri_ohm;
  const R = m.rm * k.rmFactor;
  const kt = 60 / (2 * Math.PI * m.kv);
  const rpmRef = m.kv * (m.ioV || 10);
  const io = rpm => { const r = Math.max(rpm, 1) / rpmRef; return m.io * k.ioFactor * Math.pow(r, r < 1 ? k.ioExpLow : k.ioExp); };
  const rthMotor = k.rth * Math.pow(64 / (m.weight_g || 64), k.rthMassExp) * (typeof m.cooling === 'number' ? m.cooling : COOLING[m.cooling || 'good'] ?? 1);
  const dl = k.dutyLossLowKv + (k.dutyLoss - k.dutyLossLowKv) * Math.min(1, Math.max(0, Math.log(m.kv / k.dutyKvLow) / Math.log(k.dutyKvHigh / k.dutyKvLow)));
  const temp = loss => (cfg.env?.tempC ?? 25) + loss * rthMotor;

  // Explicit props in props.json were fitted to their own data without this term.
  const fmAt = rpm => pc.fm * Math.min(1, Math.pow(Math.max(k.fmReMin, Math.PI * D * D * rpm / gear / 60) / k.fmReRef, cfg.prop.generic ? k.fmReExp : 0));
  const propPower = (rpm, c) => c.cp * pc.fm / fmAt(rpm) * rho * Math.pow(rpm / gear / 60, 3) * Math.pow(D, 5);
  const propThrust = (rpm, c) => c.ct * rho * Math.pow(rpm / gear / 60, 2) * Math.pow(D, 4);

  // Full-throttle point: all motors at the same current, battery sags under total load.
  function fullThrottle(c = pc.stat) {
    const de = 1 - dl; // battery current = de * motor current
    const current = rpm => (de * (vRef - riPack * iAcc) - rpm / m.kv) / (R + de * de * (rEsc + riPack * rot));
    const rpm = solve(r => kt * (current(r) - io(r)) * (2 * Math.PI * r / 60) - propPower(r, c), 1, m.kv * vRef);
    const Imotor = current(rpm), I = de * Imotor;
    const vBat = vRef - riPack * (rot * I + iAcc);
    const vEsc = vBat - I * rEsc;
    const pout = propPower(rpm, c);
    const pin = vEsc * I;
    return { rpm, I, Imotor, vBat, v: vEsc, pin, pout, eff: pout / pin, thrust_g: propThrust(rpm, c) / G * 1000,
             temp: temp(pin - pout), rHot: R };
  }

  // Operating point for a required shaft power at a given rpm, ESC in PWM: battery current = duty * motor current.
  function partLoad(rpm, pout) {
    const Im = pout / (2 * Math.PI * rpm / 60) / kt + io(rpm);
    const vm = rpm / m.kv + Im * R;
    let vIn = vRef, d = 1, Ibat = Im;
    for (let i = 0; i < 50; i++) {
      d = vm / vIn; // effective duty; the throttle returned below inverts dutyLoss
      Ibat = d * Im;
      vIn = vRef - riPack * (rot * Ibat + iAcc) - rEsc * Ibat;
    }
    const pin = vIn * Ibat;
    const throttle = d < 1 - dl ? solve(x => effDuty(x) - d, 0, 1) : d / (1 - dl);
    return { rpm, I: Ibat, Imotor: Im, v: vIn, vBat: vIn + rEsc * Ibat, throttle, pin, pout, eff: pout / pin, temp: temp(pin - pout) };
  }

  const max = fullThrottle();
  function effDuty(d) { return d * (1 - dl * Math.pow(d, k.dutyExp)); }

  // Test-stand curve: static thrust/current over throttle (duty d), all motors equal.
  const curve = [];
  for (let d = 0.1; d <= 1.0001; d += 0.05) {
    const de = effDuty(d);
    const Im = rpm => (de * (vRef - riPack * iAcc) - rpm / m.kv) / (R + de * de * (riPack * rot + rEsc));
    const rpm = solve(r => kt * (Im(r) - io(r)) * (2 * Math.PI * r / 60) - propPower(r, pc.stat), 1, m.kv * vRef * d);
    const Ibat = de * Im(rpm), pout = propPower(rpm, pc.stat);
    curve.push({ throttle: d, rpm, thrust_g: propThrust(rpm, pc.stat) / G * 1000, Itotal: Ibat * rot + iAcc, Imotor: Im(rpm), pout });
  }

  // Hover: momentum theory with the prop's figure of merit.
  const auwN = cfg.auw_g / 1000 * G;
  const thrustRotor = auwN / rot;
  const hoverRpm = Math.sqrt(thrustRotor / (pc.hover.ct * rho * Math.pow(D, 4))) * 60 * gear;
  const hoverPout = Math.pow(thrustRotor, 1.5) / Math.sqrt(2 * rho * A) / fmAt(hoverRpm);
  const hover = partLoad(hoverRpm, hoverPout);
  hover.thrust_g = cfg.auw_g / rot;
  hover.feasible = hover.throttle <= 1 && hoverRpm < max.rpm;

  // Best-efficiency point at full voltage: I_opt = sqrt(V*Io/R).
  let opt = { I: Math.sqrt(vRef * m.io * k.ioFactor / R) };
  for (let i = 0; i < 30; i++) {
    const v = vRef - riPack * (rot * opt.I + iAcc) - rEsc * opt.I;
    const rpm = m.kv * (v - opt.I * R);
    opt = { I: Math.sqrt(v * io(rpm) / R), v, rpm };
  }
  opt.pin = opt.v * opt.I;
  opt.pout = (opt.I - io(opt.rpm)) * (opt.rpm / m.kv);
  opt.eff = opt.pout / opt.pin;

  // Motor at the full-throttle motor voltage, swept over current (the stall line of a DC motor): what the motor
  // would do with a heavier or lighter prop at full throttle.
  const vmFull = max.rpm / m.kv + max.Imotor * R, iTop = Math.max(m.maxCurrent_A || 0, max.Imotor) * 1.25;
  const motorCurve = [];
  const i0 = io(m.kv * vmFull); // starts at no load: below it the motor does not turn freely
  for (let i = 0; i <= 50; i++) {
    const I = i0 + (iTop - i0) * i / 50, rpm = Math.max(0, m.kv * (vmFull - I * R)), pin = vmFull * I, pout = Math.max(0, (I - io(rpm)) * rpm / m.kv);
    motorCurve.push({ I, rpm, pin, pout, loss: pin - pout, eff: pin ? pout / pin : 0, temp: temp(pin - pout) });
  }

  const totMaxI = max.I * rot + iAcc;
  const totHoverI = hover.I * rot + iAcc;
  const maxThrustTotal_g = max.thrust_g * rot;

  // Flight envelope: usable thrust is a fraction of static full-throttle thrust (control reserve).
  const usable_g = maxThrustTotal_g * k.usableThrust;
  const cosTilt = cfg.auw_g / usable_g;
  const tilt = cosTilt < 1 ? Math.acos(cosTilt) : 0;
  const cdA = k.cdA0 * Math.pow((cfg.frame?.wheelbase_mm || 450) / 1000, 2) * (typeof cfg.design === 'number' ? cfg.design : k.design[cfg.design || 'standard'] ?? 1); // m^2
  const v0 = k.zeroThrust * max.rpm / gear / 60 * cfg.prop.pitch * 0.0254; // m/s
  const T0 = maxThrustTotal_g / 1000 * G, thrustAt = va => T0 * Math.max(0, 1 - va / v0) ** 2;
  // Climb: thrust left after the axial inflow must still carry the weight.
  const roc = T0 > auwN ? v0 * (1 - Math.sqrt(auwN / T0)) : 0;
  // Level top speed: at speed V find the tilt that holds altitude, then compare forward thrust with drag.
  const surplus = V => {
    let lo = 0, hi = Math.PI / 2;
    for (let i = 0; i < 40; i++) { const th = (lo + hi) / 2; if (thrustAt(V * Math.sin(th)) * Math.cos(th) > auwN) lo = th; else hi = th; }
    return thrustAt(V * Math.sin(lo)) * Math.sin(lo) - 0.5 * rho * cdA * V * V;
  };
  let vLo = 0, vHi = v0 * 3;
  for (let i = 0; i < 40; i++) { const v = (vLo + vHi) / 2; if (surplus(v) > 0) vLo = v; else vHi = v; }
  const vmax = T0 > auwN ? vLo : 0;
  // Mixed flight: average current = hover current + mixFactor of the reserve up to full throttle.
  const mixI = totHoverI + k.mixFactor * (totMaxI - totHoverI);

  // Level forward flight (Leishman ch. 5, Gong et al. 2022): tilt balances drag, Glauert induced velocity,
  // P = kappa*T*(vi + V sin a) + P0*(1 + K mu^2); P0 makes P(0) equal the hover power above.
  function cruise(V) {
    const drag = 0.5 * rho * cdA * V * V, a = Math.atan2(drag, auwN), T = Math.hypot(auwN, drag) / rot;
    const vh = Math.sqrt(T / (2 * rho * A));
    let vi = vh;
    for (let i = 0; i < 60; i++) vi = 0.5 * (vi + vh * vh / Math.hypot(V * Math.cos(a), V * Math.sin(a) + vi));
    const rpm = Math.sqrt(T / (pc.hover.ct * rho * Math.pow(D, 4))) * 60 * gear;
    const mu = V * Math.cos(a) / (Math.PI * rpm / gear / 60 * D);
    const p0 = Math.max(0, 1 / fmAt(rpm) - k.kappa) * T * vh;
    const op = partLoad(rpm, k.kappa * T * (vi + V * Math.sin(a)) + p0 * (1 + k.profileK * mu * mu));
    return { V, tiltDeg: a * 180 / Math.PI, I: op.I * rot + iAcc, pin: op.pin * rot, throttle: op.throttle };
  }
  const powerCurve = [];
  for (let i = 0; i <= 40 && vmax > 0; i++) { const c = cruise(vmax * i / 40); if (c.throttle > 1) break; powerCurve.push(c); }
  const pick = f => powerCurve.slice(1).reduce((b, c) => (f(c) > f(b) ? c : b), powerCurve[1] || powerCurve[0]);
  const best = powerCurve.length > 1 && { endurance: pick(c => -c.I), range: pick(c => c.V / c.I) };

  // Discharge at constant power from the start SoC until the max. discharge or the cutoff voltage under load is reached.
  // Power = pack voltage x current at the start of the flight, so the time follows the OCV curve and Ri(SoC) rather than one snapshot.
  const cutoff = k.cutoffV[chem] ?? 3.3;
  // Pack temperature: lumped, m*cp*dT/dt = I^2*R(T) - h*A*(T - T_air), A of a cube of pack density. Cold packs warm up and regain capacity.
  // Without pack weight the temperature stays at air temperature.
  const mPack = (b.weight_g || 0) / 1000, aPack = 6 * (mPack / k.packDensity) ** (2 / 3);
  function discharge(I0) {
    const pTerm = (vRef - riPack * I0) * I0, ds = 0.002, used = b.maxDischarge ?? 0.85;
    let soc = soc0, h = 0, v = voc, I = I0, n = 0, T = tPack, Tmax = tPack, ahUsed = 0, limit = 'discharge'; const trace = [];
    for (; soc0 - soc < used; soc -= ds) {
      const ocv = S * cellOcv(soc, chem, vFull), r = riPack0 * cellRRel(soc) * riTemp(T), disc = ocv * ocv - 4 * r * pTerm;
      if (disc < 0) { limit = 'collapsed'; break; }
      I = (ocv - Math.sqrt(disc)) / (2 * r); v = ocv - I * r;
      if (v / S < cutoff) { limit = 'cutoff'; break; }
      const dh = ds * capNom * capDerate(T) / I; // hours
      h += dh; ahUsed += I * dh;
      if (mPack) { T += (I * I * r - k.packH * aPack * (T - tPack)) * dh * 3600 / (mPack * k.packCp); Tmax = Math.max(Tmax, T); }
      if (n++ % 10 === 0) trace.push({ min: h * 60, cellV: v / S, I, tempC: T });
    }
    trace.push({ min: h * 60, cellV: v / S, I, tempC: T });
    return { min: h * 60, endCellV: v / S, endI: I, usedAh: ahUsed, endTempC: T, maxTempC: Tmax, limit, collapsed: limit === 'collapsed', trace };
  }
  const hoverDischarge = discharge(totHoverI), mixedDischarge = discharge(mixI), maxDischarge = discharge(totMaxI);
  const enduranceDischarge = best && discharge(best.endurance.I), rangeDischarge = best && discharge(best.range.I);

  return {
    rho, discArea_dm2: A * rot * 100, coeff: pc,
    battery: {
      voc, vNom: S * (b.cellV ?? 3.7), energyWh: S * (b.cellV ?? 3.7) * capNom, usable_mAh: usableAh * 1000,
      riPack, loadC: totMaxI / capAh, vLoad: max.vBat,
      flightMaxMin: maxDischarge.min, flightHoverMin: hoverDischarge.min, flightMixedMin: mixedDischarge.min,
      hoverDischarge, mixedDischarge, cutoffV: cutoff, timeAt: I => discharge(I).min, // timeAt: flight time [min] at a constant battery current
    },
    flight: {
      tiltMaxDeg: tilt * 180 / Math.PI, vmaxKmh: vmax * 3.6, roc, payloadMax_g: Math.max(0, usable_g - cfg.auw_g),
      powerCurve,
      enduranceKmh: best ? best.endurance.V * 3.6 : 0, enduranceMin: best ? enduranceDischarge.min : 0,
      rangeSpeedKmh: best ? best.range.V * 3.6 : 0, rangeMin: best ? rangeDischarge.min : 0,
      rangeKm: best ? best.range.V * 3.6 * rangeDischarge.min / 60 : 0,
    },
    max, hover, opt, curve, motorCurve,
    total: {
      hoverI: totHoverI, hoverPin: hover.pin * rot, hoverPout: hover.pout * rot,
      maxI: totMaxI, maxPin: max.pin * rot, maxPout: max.pout * rot,
      thrustWeight: maxThrustTotal_g / cfg.auw_g, maxThrust_g: maxThrustTotal_g,
      gPerW: cfg.auw_g / (hover.pin * rot),
    },
  };
}
