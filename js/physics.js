// Drive physics for multicopters. Pure functions, no DOM: runs in the browser and in Node tests.
// Model: momentum theory for hover, prop coefficients for static/full throttle,
// DC motor model (Kv, Io, Rm) behind a PWM ESC, battery with internal resistance.
// Constants in K were fitted against Referenzrechner reference runs (tests/reference-cases.json).

export const G = 9.80665;

export const K = {
  ct0: 0.1633,        // thrust coefficient of a 2-blade prop at pitch/diameter = 1 (Ct = ct0 * tConst * (P/D)^(2/3))
  fm0: 0.556,         // figure of merit base (FM = fm0 * tConst^1.5 / pConst)
  bladeExpCt: 0.53,   // Ct grows with (blades/2)^bladeExpCt
  staticCt: 0.80,     // Ct at full-throttle operating points relative to hover Ct
  staticCp: 0.708,    // Cp at full-throttle operating points relative to hover Cp
  rmFactor: 1.086,    // effective winding resistance / datasheet Rm (wires, contacts, warm copper)
  ioExp: 0.3,         // Io(rpm) = io * (rpm / (kv*ioV))^ioExp
  rth: 0.42,          // motor thermal resistance K/W for a 64 g motor, "good" cooling
  rthMassExp: 0.5,    // Rth scales with (64 g / motor weight)^rthMassExp
  cellOcv: { full: 4.0, normal: 3.7, low: 3.5 }, // open-circuit cell voltage relative to 3.7 V nominal LiPo
  usableThrust: 0.86, // share of static max thrust available in flight
  cdA0: 0.17,         // drag area [m^2] = cdA0 * (wheelbase in m)^2, fitted to Referenzrechner top speeds (spread ±50 %)
  zeroThrust: 1.28,   // prop zero-thrust airspeed / geometric pitch speed; thrust falls as (1 - v_axial/v0)^2
  design: { 'low drag': 0.6, 'with fairing': 0.8, Race: 0.7, Freestyle: 0.9, standard: 1, 'small Gimbal': 1.2, 'large Gimbal': 1.5 },
  mixFactor: 0.15,
};

export const COOLING = { 'sehr gut': 0.75, gut: 1.0, mittel: 1.25, gering: 1.6, schlecht: 2.0 };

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
  return { pd, fm, hover: { ct, cp }, stat: { ct: ct * k.staticCt, cp: cp * k.staticCp } };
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
 *   battery: { S, P, cellCap_mAh, cellRi_ohm, cellV, cCont, cMax, chargeState, maxDischarge },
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
  const pc = propCoefficients(prop, k);

  const S = b.S, P = b.P || 1;
  const voc = S * (b.cellV ?? 3.7) * (k.cellOcv[b.chargeState || 'normal'] / 3.7);
  const riPack = b.cellRi_ohm * S / P;
  const capAh = b.cellCap_mAh * P / 1000;
  const usableAh = capAh * (b.maxDischarge ?? 0.85);
  const rEsc = esc.ri_ohm;
  const R = m.rm * k.rmFactor;
  const kt = 60 / (2 * Math.PI * m.kv);
  const rpmRef = m.kv * (m.ioV || 10);
  const io = rpm => m.io * Math.pow(Math.max(rpm, 1) / rpmRef, k.ioExp);
  const rthMotor = k.rth * Math.pow(64 / (m.weight_g || 64), k.rthMassExp) * (COOLING[m.cooling || 'gut'] ?? 1);
  const temp = loss => (cfg.env?.tempC ?? 25) + loss * rthMotor;

  const propPower = (rpm, c) => c.cp * rho * Math.pow(rpm / gear / 60, 3) * Math.pow(D, 5);
  const propThrust = (rpm, c) => c.ct * rho * Math.pow(rpm / gear / 60, 2) * Math.pow(D, 4);

  // Full-throttle point: all motors at the same current, battery sags under total load.
  function fullThrottle(c = pc.stat) {
    const current = rpm => (voc - riPack * iAcc - rpm / m.kv) / (R + rEsc + riPack * rot);
    const rpm = solve(r => kt * (current(r) - io(r)) * (2 * Math.PI * r / 60) - propPower(r, c), 1, m.kv * voc);
    const I = current(rpm);
    const vBat = voc - riPack * (rot * I + iAcc);
    const vEsc = vBat - I * rEsc;
    const pout = propPower(rpm, c);
    const pin = vEsc * I;
    return { rpm, I, vBat, v: vEsc, pin, pout, eff: pout / pin, thrust_g: propThrust(rpm, c) / G * 1000,
             temp: temp(pin - pout), rHot: R };
  }

  // Operating point for a required shaft power at a given rpm, ESC in PWM: battery current = duty * motor current.
  function partLoad(rpm, pout) {
    const Im = pout / (2 * Math.PI * rpm / 60) / kt + io(rpm);
    const vm = rpm / m.kv + Im * R;
    let vIn = voc, d = 1, Ibat = Im;
    for (let i = 0; i < 50; i++) {
      d = vm / vIn;
      Ibat = d * Im;
      vIn = voc - riPack * (rot * Ibat + iAcc) - rEsc * Ibat;
    }
    const pin = vIn * Ibat;
    return { rpm, I: Ibat, Imotor: Im, v: vIn, vBat: vIn + rEsc * Ibat, throttle: d, pin, pout, eff: pout / pin, temp: temp(pin - pout) };
  }

  const max = fullThrottle();

  // Test-stand curve: static thrust/current over throttle (duty d), all motors equal.
  const curve = [];
  for (let d = 0.1; d <= 1.0001; d += 0.05) {
    const Im = rpm => (d * (voc - riPack * iAcc) - rpm / m.kv) / (R + d * d * (riPack * rot + rEsc));
    const rpm = solve(r => kt * (Im(r) - io(r)) * (2 * Math.PI * r / 60) - propPower(r, pc.stat), 1, m.kv * voc * d);
    const Ibat = d * Im(rpm), pout = propPower(rpm, pc.stat);
    curve.push({ throttle: d, rpm, thrust_g: propThrust(rpm, pc.stat) / G * 1000, Itotal: Ibat * rot + iAcc, pout });
  }

  // Hover: momentum theory with the prop's figure of merit.
  const auwN = cfg.auw_g / 1000 * G;
  const thrustRotor = auwN / rot;
  const hoverPout = Math.pow(thrustRotor, 1.5) / Math.sqrt(2 * rho * A) / pc.fm;
  const hoverRpm = Math.sqrt(thrustRotor / (pc.hover.ct * rho * Math.pow(D, 4))) * 60 * gear;
  const hover = partLoad(hoverRpm, hoverPout);
  hover.thrust_g = cfg.auw_g / rot;
  hover.feasible = hover.throttle <= 1 && hoverRpm < max.rpm;

  // Best-efficiency point at full voltage: I_opt = sqrt(V*Io/R).
  let opt = { I: Math.sqrt(voc * m.io / R) };
  for (let i = 0; i < 30; i++) {
    const v = voc - riPack * (rot * opt.I + iAcc) - rEsc * opt.I;
    const rpm = m.kv * (v - opt.I * R);
    opt = { I: Math.sqrt(v * io(rpm) / R), v, rpm };
  }
  opt.pin = opt.v * opt.I;
  opt.pout = (opt.I - io(opt.rpm)) * (opt.rpm / m.kv);
  opt.eff = opt.pout / opt.pin;

  const totMaxI = max.I * rot + iAcc;
  const totHoverI = hover.I * rot + iAcc;
  const maxThrustTotal_g = max.thrust_g * rot;

  // Flight envelope: usable thrust is a fraction of static full-throttle thrust (control reserve).
  const usable_g = maxThrustTotal_g * k.usableThrust;
  const cosTilt = cfg.auw_g / usable_g;
  const tilt = cosTilt < 1 ? Math.acos(cosTilt) : 0;
  const cdA = k.cdA0 * Math.pow((cfg.frame?.wheelbase_mm || 450) / 1000, 2) * (k.design[cfg.design || 'standard'] ?? 1); // m^2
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

  return {
    rho, discArea_dm2: A * rot * 100, coeff: pc,
    battery: {
      voc, vNom: S * (b.cellV ?? 3.7), energyWh: S * (b.cellV ?? 3.7) * capAh, usable_mAh: usableAh * 1000,
      riPack, loadC: totMaxI / capAh, vLoad: max.vBat,
      flightMaxMin: usableAh / totMaxI * 60, flightHoverMin: usableAh / totHoverI * 60, flightMixedMin: usableAh / mixI * 60,
    },
    flight: {
      tiltMaxDeg: tilt * 180 / Math.PI, vmaxKmh: vmax * 3.6, roc, payloadMax_g: Math.max(0, usable_g - cfg.auw_g),
      rangeKm: vmax / 2 * 3.6 * (usableAh / mixI), // shortcut: cruise at half vmax with mixed-flight current
    },
    max, hover, opt, curve,
    total: {
      hoverI: totHoverI, hoverPin: hover.pin * rot, hoverPout: hover.pout * rot,
      maxI: totMaxI, maxPin: max.pin * rot, maxPout: max.pout * rot,
      thrustWeight: maxThrustTotal_g / cfg.auw_g, maxThrust_g: maxThrustTotal_g,
      gPerW: cfg.auw_g / (hover.pin * rot),
    },
  };
}
