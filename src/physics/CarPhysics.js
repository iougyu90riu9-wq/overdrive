// Semi-sim bicycle model with slip-angle tires, longitudinal load transfer
// and a traction circle. Real units (m, kg, s, N). Rear-wheel drive: lifting
// off shifts load forward, unloads the rear axle and rotates the car —
// the Maluch's lift-off oversteer falls out of the model, not a script.
// Cars with a `hybrid` spec delegate power-split control to HybridDrive;
// everything else keeps the conventional gearbox path below.
import { HybridDrive } from './HybridDrive.js';
import { TireModel } from './TireModel.js';
import { stockWheels } from '../data/tireCompounds.js';
import { VerticalDynamics } from './VerticalDynamics.js';
import { hasUnsynchronizedFirst } from './transmission.js';
import { resolveWheelLayout, slotsForLayout } from './wheelLayout.js';

const G = 9.81;
const WHEEL_R = 0.26; // m, 135-12 rubber
const CG_H = 0.45; // m
const CD_A = 0.8; // m^2, drag area
const CRR = 0.015;

// Steering feel. A first-order rate limit stops the angle snapping, but its
// velocity still jumps the instant a key changes state, which reads as steppy.
// A critically damped spring ramps both angle and rate, so turn-in and
// self-centring ease in and out. omega 22 settles ~90% in ~0.18 s.
const STEER_OMEGA = 22;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Distribute longitudinal force across two axles inside their friction
// circles. A locked centre differential passes unmet demand to the axle that
// still has grip instead of letting the slipping axle waste it all.
function splitAxleForce(total, frontShare, capF, capR) {
  const wantF = total * frontShare;
  const wantR = total * (1 - frontShare);
  let f = Math.max(-capF, Math.min(capF, wantF));
  let r = Math.max(-capR, Math.min(capR, wantR));
  const missing = total - (f + r);
  if (Math.abs(missing) > 1e-6) {
    const spareF = Math.max(0, capF - Math.abs(f));
    const spareR = Math.max(0, capR - Math.abs(r));
    const spare = spareF + spareR;
    if (spare > 1e-6) {
      f += missing * spareF / spare;
      r += missing * spareR / spare;
    }
  }
  return [f, r];
}

export class CarPhysics {
  constructor(variant) {
    this.v = variant;
    const p = variant.physics;
    this.m = variant.mass;
    this.L = p.wheelbase ?? 1.84; // wheelbase in metres (126: 1.84, Cappuccino: 2.06)
    this.wheelR = p.wheelRadius ?? WHEEL_R;
    this.halfTrack = p.halfTrack ?? 0.6;
    // Contact patches. Slots keep their FL/FR/RL/RR meaning for tires, mods
    // and the HUD; a single-wheel axle sits on the centreline and contributes
    // no left/right load transfer. `four` (the default) is bit-for-bit the old
    // two-axle model.
    this.layout = resolveWheelLayout(p.wheelLayout);
    const slots = slotsForLayout(this.layout);
    this.frontSlots = slots.front;
    this.rearSlots = slots.rear;
    this.slots = slots.all;
    this.slotActive = [false, false, false, false];
    for (const i of this.slots) this.slotActive[i] = true;
    this.frontHalfTrack = p.frontHalfTrack ?? (this.frontSlots.length === 2 ? this.halfTrack : 0);
    this.rearHalfTrack = p.rearHalfTrack ?? (this.rearSlots.length === 2 ? this.halfTrack : 0);
    // Signed lateral offset of each contact patch; used for load transfer,
    // wheel-induced yaw and skid-mark placement.
    this.wheelOffset = [this.frontHalfTrack, -this.frontHalfTrack,
      this.rearHalfTrack, -this.rearHalfTrack];
    for (const i of [0, 1, 2, 3]) if (!this.slotActive[i]) this.wheelOffset[i] = 0;
    // No reverse is a data flag, not a car-id special case: the brake pedal
    // stays a brake and the handle is the only way to turn the car round.
    this.noReverse = p.noReverse === true;
    // No `speedLimit` governor: `physics.speedLimit` in old saves is ignored.
    this.cda = (p.cda ?? CD_A) + (p.cdaDelta ?? 0); // drag area, incl. fitted aero
    this.downforce = p.downforce ?? 0; // N per (m/s)^2, from wings/spoilers
    this.dfSplit = p.dfSplit ?? 0.5; // front share of that downforce
    // Functional tire/brake parts. Stock cars keep the fixed constants below.
    this.tire = p.tire ? new TireModel(p.tire) : null;
    this.kF = p.corneringStiffnessF ?? 11;
    this.kR = p.corneringStiffnessR ?? 10.5;
    this.brakeGain = p.brakeGain ?? 1;
    this.brakeBias = p.brakeBias ?? 0.6;
    this.brakeFade = p.brakeFade ?? 0;
    this.brakeHeatRate = p.brakeHeatRate ?? 1;
    // Per-wheel layer: only present when a corner tire, LSD or driver aid is
    // fitted. With none of those, the original axle-level code below is used.
    // `wheels` may carry the canonical FL/FR/RL/RR four or a compact array in
    // occupied-slot order; either way output stays four canonical corners,
    // with an absent corner filled stock and simply never loaded.
    const providedWheels = Array.isArray(p.wheels) ? p.wheels : null;
    const validWheels = providedWheels
      && (providedWheels.length === 4 || providedWheels.length === this.slots.length);
    this.wheelSpecs = validWheels ? providedWheels : null;
    this.abs = p.abs ? { ...p.abs } : null;
    this.tc = p.tc ? { ...p.tc } : null;
    this.lsd = p.lsd ? { ...p.lsd } : null;
    // The per-wheel layer activates for per-corner tires OR any driver aid;
    // stock-compound wheels keep grip 1 so the model is unchanged otherwise.
    const wheelActive = this.wheelSpecs || this.abs || this.tc || this.lsd;
    const stock = stockWheels();
    const specForSlot = (i) => {
      if (!this.wheelSpecs) return stock[i];
      if (this.wheelSpecs.length === 4) return this.wheelSpecs[i] ?? stock[i];
      const k = this.slots.indexOf(i);
      return k >= 0 ? (this.wheelSpecs[k] ?? stock[i]) : stock[i];
    };
    this.wheels = wheelActive
      ? [0, 1, 2, 3].map((i) => new TireModel(specForSlot(i)))
      : null;
    this.rollFront = p.rollFront ?? 0.5;
    this.wheelDrive = [0, 0, 0, 0];
    this.wheelBrake = [0, 0, 0, 0];
    this.wheelSlip = [0, 0, 0, 0];
    this.wheelLoad = [0, 0, 0, 0];
    this.wheelLock = [false, false, false, false];
    this.simTime = 0;
    this.ay = 0;
    // Forced induction and nitrous. Both are optional mod fields: a stock car
    // has neither, so its torque curve and thrust are exactly as before.
    this.boost = p.boost ? { ...p.boost } : null;
    this.spool = 0;
    this.nitro = p.nitro ? { ...p.nitro } : null;
    this.nitroCharge = this.nitro?.capacity ?? 0;
    this.nitroActive = false;
    // 'fwd'/'rwd' feed one axle; 'awd' splits torque across both, like a
    // part-time 4x4 with a locked centre differential.
    this.drive = p.drive ?? 'rwd';
    this.torqueSplit = p.torqueSplit ?? 0.5; // front share when drive === 'awd'
    this.transferCases = p.transferCases ?? null; // e.g. [1, 1.959]: high / low
    this.transferCase = 0; // lever position, kept across resets
    this.cgHeight = p.cgHeight ?? CG_H; // tall bodies transfer more weight
    this.a = this.L * p.rearWeight; // CG -> front axle
    this.b = this.L - this.a; // CG -> rear axle
    this.Iz = this.m * 1.32;
    this.gears = p.gears;
    this.final = p.finalDrive;
    this.reverseRatio = p.reverseRatio ?? 3.4;
    this.unsynchronizedFirst = hasUnsynchronizedFirst(variant);
    // Automatics still have physical ratios, but the controller picks them.
    // E/Q is left with only the D/R selector at a standstill.
    this.automatic = variant.automatic === true;
    this.hybrid = variant.hybrid ? new HybridDrive(variant) : null;
    this.elev = new VerticalDynamics();
    this.reset(variant.physics.startPose || null);
  }

  // A fresh build or a restarted event gets a full bottle; a mid-run reset
  // deliberately does not, so R cannot be used as a free nitrous refill.
  refillNitro() {
    if (this.nitro) this.nitroCharge = this.nitro.capacity;
  }

  // Two-speed transfer case: index 0 is high (direct), 1 is low reduction.
  // Cars without one return null, so callers can hide the control and HUD.
  toggleRange() {
    if (!this.transferCases || this.transferCases.length < 2) return null;
    this.transferCase = (this.transferCase + 1) % this.transferCases.length;
    return this.transferCase;
  }

  rangeRatio() {
    return this.transferCases ? this.transferCases[this.transferCase] : 1;
  }

  reset(pose) {
    this.x = pose ? pose.x : 0;
    this.y = pose ? pose.y : 0;
    this.heading = pose ? pose.heading : 0;
    this.vx = 0; this.vy = 0; this.yaw = 0;
    this.steer = 0; this.steerVel = 0;
    this.gear = 1; // 1..4, -1 = reverse
    this.rpm = this.v.idleRpm;
    this.shiftCut = 0;
    this.autoShiftCooldown = 0; // stops an automatic hunting between ratios
    this.ax = 0;
    this.slipF = 0; this.slipR = 0;
    this.elev.reset();
    this.wheelspin = false;
    this.skid = false;
    this.speed = 0; this.vf = 0;
    this.brakeTemp = 0;
    // A checkpoint reset kills the boost and the shot, but the bottle stays
    // empty: nitrous only refills with a new build from the studio or a shop.
    this.spool = 0;
    this.nitroActive = false;
    this.tire?.reset();
    this.wheels?.forEach((w) => w.reset());
    this.wheelDrive = [0, 0, 0, 0];
    this.wheelBrake = [0, 0, 0, 0];
    this.wheelSlip = [0, 0, 0, 0];
    this.wheelLoad = [0, 0, 0, 0];
    this.wheelLock = [false, false, false, false];
    this.simTime = 0;
    this.ay = 0;
    if (this.hybrid) {
      this.hybrid.reset();
      this.rpm = 0; // a hybrid starts in EV mode with the engine shut off
    }
  }

  torque(rpm) {
    const v = this.v;
    const t = rpm <= v.torqueRpm
      ? 0.7 + 0.3 * (rpm / v.torqueRpm)
      : 1 - 0.35 * Math.pow((rpm - v.torqueRpm) / (v.redline - v.torqueRpm), 1.5);
    let out = v.torque * Math.max(0.2, t);
    if (this.boost) {
      // Boost falls away towards the limiter; a supercharger bleeds more.
      const falloff = 1 - this.boost.falloff * clamp(rpm / v.redline, 0, 1);
      out *= 1 + (this.boost.gain - 1) * this.spool * falloff;
    }
    return out;
  }

  // Audio-facing engine load: the fraction of the engine's torque at the
  // current rpm that the driver is actually demanding. Throttle alone lies —
  // a wide-open twin at idle is barely breathing next to one at torque peak.
  engineLoad(input) {
    if (this.hybrid) return this.hybrid.engineLoad(input);
    const v = this.v;
    const breathing = Math.max(0.2, this.torque(this.rpm) / v.torque);
    let load = (input.throttle ?? 0) * breathing;
    if (this.shiftCut > 0) load *= 0.15; // torque cut during a gear change
    if (this.gear === -1 && !this.noReverse) load = Math.max(load, (input.brake ?? 0) * 0.7); // R uses the brake pedal
    return Math.max(0.05, Math.min(1, load)); // a little load even at idle
  }

  maxSteer(vf) {
    return 0.5 / (1 + Math.pow(Math.abs(vf) / 6, 1.6));
  }

  // returns 'ok' | 'grind' | 'none'
  // `manual: false` is the automatic controller choosing a ratio; a key press
  // leaves the selector alone (apart from engaging R at a standstill).
  shift(dir, manual = true) {
    // A car with no reverse gear can still downshift from higher ratios to 1st,
    // but the selector stops there: the brake pedal stays a brake at rest. The
    // guard sits above the automatic/eCVT branches so every path obeys it.
    if (this.noReverse) {
      if (this.gear === -1) this.gear = 1; // defensive: stale saved state
      if (dir < 0 && this.gear === 1) return 'none';
    }
    // A power-split eCVT has no ratios to choose; reverse is still selected
    // from the brake pedal at rest so the rest of the controls stay familiar.
    if (this.hybrid) {
      if (this.gear === -1) {
        if (dir > 0 && this.speed < 4) { this.gear = 1; return 'ok'; }
        return 'none';
      }
      if (dir < 0 && this.speed < 1) { this.gear = -1; return 'ok'; }
      return 'none';
    }
    if (this.automatic) {
      if (this.gear === -1) {
        if (dir > 0 && this.speed < 4) { this.gear = 1; this.shiftCut = 0.15; return 'ok'; }
        return 'none';
      }
      if (dir < 0 && this.speed < 1) { this.gear = -1; this.shiftCut = 0.15; return 'ok'; }
      if (manual) return 'none'; // E/Q cannot pick ratios in an automatic
      const target = this.gear + dir;
      if (target < 1 || target > this.gears.length) return 'none';
      this.gear = target;
      this.shiftCut = 0.15;
      return 'ok';
    }
    if (this.gear === -1) {
      if (dir > 0 && this.speed < 4) {
        // Coming out of R the 1st-gear dogs still have to mesh. Rolling
        // backward counts just as much as rolling forward here.
        if (this.unsynchronizedFirst && Math.abs(this.vf) > 2) return 'grind';
        this.gear = 1; this.shiftCut = 0.15; return 'ok';
      }
      return 'none';
    }
    // Reverse sits below 1st: downshift at a near-stop to engage it. On an
    // unsynchronized box the reverse idler crunches if the car is still rolling.
    if (this.gear === 1 && dir < 0) {
      if (this.speed < 1) { this.gear = -1; this.shiftCut = 0.15; return 'ok'; }
      if (this.unsynchronizedFirst) return 'grind';
      return 'none';
    }
    const target = this.gear + dir;
    if (target < 1 || target > this.gears.length) return 'none';
    // 1st is unsynchronized on early cars: both forward and backward shaft
    // speed have to be close before the sleeve will slide home.
    if (target === 1 && this.unsynchronizedFirst && Math.abs(this.vf) > 2) return 'grind';
    this.gear = target;
    this.shiftCut = 0.15;
    return 'ok';
  }

  // Critically damped steering response. Both the angle and its rate are
  // continuous, and the closed-form step is frame-rate independent.
  smoothSteer(target, dt) {
    const change = this.steer - target;
    const temp = (this.steerVel + STEER_OMEGA * change) * dt;
    const decay = Math.exp(-STEER_OMEGA * dt);
    this.steer = target + (change + temp) * decay;
    this.steerVel = (this.steerVel - STEER_OMEGA * temp) * decay;
  }

  // An open diff gives both wheels the same torque, limited by the weaker
  // one. An LSD passes part of the surplus to the wheel with grip left.
  splitWheelForce(total, capL, capR, lsd, coasting = false) {
    if (!lsd) {
      const cap = Math.min(capL, capR);
      const per = clamp(total / 2, -cap, cap);
      return [per, per];
    }
    let l = clamp(total / 2, -capL, capL);
    let r = clamp(total / 2, -capR, capR);
    const missing = total - (l + r);
    const lo = Math.min(capL, capR), hi = Math.max(capL, capR);
    const preload = coasting ? (lsd.coast ?? lsd.preload) : lsd.preload;
    const lock = clamp(lsd.lock + preload * (hi > 0 ? 1 - lo / hi : 0), 0, 1);
    if (Math.abs(missing) > 1e-6) {
      const spareL = Math.max(0, capL - Math.abs(l));
      const spareR = Math.max(0, capR - Math.abs(r));
      const spare = spareL + spareR;
      if (spare > 1e-6) {
        const move = missing * lock;
        l += move * spareL / spare;
        r += move * spareR / spare;
      }
    }
    return [l, r];
  }

  // Aggregate over the contact patches an axle actually has. Missing slots are
  // always zero, so a four-wheel car gets exactly the old sums and means.
  sumSlots(slots, arr) {
    let total = 0;
    for (const i of slots) total += arr[i];
    return total;
  }

  meanSlots(slots, arr) {
    return this.sumSlots(slots, arr) / slots.length;
  }

  // An axle with one wheel takes all of its own torque; there is no second
  // contact patch for an open diff or LSD to share it with.
  splitAxleWheels(total, caps, lsd, coasting) {
    if (caps.length === 1) return [clamp(total, -caps[0], caps[0])];
    return this.splitWheelForce(total, caps[0], caps[1], lsd, coasting);
  }

  // Per-wheel loads, slip angles and friction circles. Only called when the
  // build actually has per-corner tires, a diff or a driver aid, so stock cars
  // keep the original axle-level behaviour exactly.
  updateWheelState(dt, mu, ctx) {
    const tF = this.frontHalfTrack, tR = this.rearHalfTrack;
    const canF = this.frontSlots.length === 2 && tF > 0;
    const canR = this.rearSlots.length === 2 && tR > 0;
    // A single-wheel axle has no left/right pair to roll load onto, so its
    // share of the transfer goes to the axle that still has two contact
    // patches. Four-wheel cars keep the original 50/50 split of `rollFront`.
    let shareF = this.rollFront;
    if (!canF && canR) shareF = 0;
    else if (canF && !canR) shareF = 1;
    const transfer = this.m * ctx.ay * this.cgHeight;
    const dF = canF ? transfer * shareF / (2 * tF) : 0;
    const dR = canR ? transfer * (1 - shareF) / (2 * tR) : 0;
    const load = [0, 0, 0, 0];
    if (canF) {
      load[0] = Math.max(200, ctx.FzF / 2 - dF);
      load[1] = Math.max(200, ctx.FzF / 2 + dF);
    } else load[this.frontSlots[0]] = Math.max(200, ctx.FzF);
    if (canR) {
      load[2] = Math.max(200, ctx.FzR / 2 - dR);
      load[3] = Math.max(200, ctx.FzR / 2 + dR);
    } else load[this.rearSlots[0]] = Math.max(200, ctx.FzR);
    // Wheel speeds are magnitudes, like the axle model's vRef: the direction
    // of travel is carried by `sgn` on the steering angle below. Feeding a
    // negative longitudinal speed into atan2 would report a ~π slip angle on
    // every wheel whenever the car rolls backwards.
    const vFL = Math.max(Math.abs(ctx.vf - ctx.yaw * tF), 1.5);
    const vFR = Math.max(Math.abs(ctx.vf + ctx.yaw * tF), 1.5);
    const vRL = Math.max(Math.abs(ctx.vf - ctx.yaw * tR), 1.5);
    const vRR = Math.max(Math.abs(ctx.vf + ctx.yaw * tR), 1.5);
    const slip = [0, 0, 0, 0];
    if (canF) {
      slip[0] = Math.atan2(ctx.vr + this.a * ctx.yaw, vFL) - ctx.delta * ctx.sgn;
      slip[1] = Math.atan2(ctx.vr + this.a * ctx.yaw, vFR) - ctx.delta * ctx.sgn;
    } else {
      slip[this.frontSlots[0]] = Math.atan2(ctx.vr + this.a * ctx.yaw, vFL)
        - ctx.delta * ctx.sgn;
    }
    if (canR) {
      slip[2] = Math.atan2(ctx.vr - this.b * ctx.yaw, vRL);
      slip[3] = Math.atan2(ctx.vr - this.b * ctx.yaw, vRR);
    } else slip[this.rearSlots[0]] = Math.atan2(ctx.vr - this.b * ctx.yaw, vRL);
    this.wheelSlip = slip.map((s) => Math.abs(s));
    this.wheelLoad = load;
    const grip = [], stiffness = [], cap = [], lonCap = [];
    for (let i = 0; i < 4; i++) {
      const tire = this.wheels[i];
      grip.push(tire?.effectiveGrip ?? 1);
      stiffness.push(tire?.spec.stiffness ?? (i < 2 ? 11 : 10.5));
      // An unoccupied slot has no contact patch, hence no grip to spend.
      let c = ctx.air || !this.slotActive[i] ? 0 : mu * grip[i] * load[i];
      if (i >= 2 && ctx.handbrake) c *= 0.35 * 0.97;
      cap.push(c);
      // The axle code owns the exact longitudinal circle after lateral force;
      // `room` below subtracts per-wheel drive/brake when aids use it.
      lonCap.push(c);
    }
    return { grip, stiffness, cap, lonCap, load };
  }

  step(dt, input, surface, ground) {
    const v = this.v;
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    let vf = this.vx * cos + this.vy * sin;
    let vr = -this.vx * sin + this.vy * cos;
    this.speed = Math.hypot(this.vx, this.vy);
    this.vf = vf;
    this.elev.begin(ground, this.heading, vf);

    // Spool uses the previous frame's rpm and the driver's pedal. A big turbo
    // lags, a supercharger is almost instant; both feed torque() and the
    // engine's audio load from the same state.
    if (this.boost) {
      const peak = v.torqueRpm || v.redline * 0.5;
      const onset = this.boost.threshold * peak;
      const want = clamp(input.throttle ?? 0, 0, 1)
        * clamp((this.rpm - onset) / Math.max(1, peak - onset), 0, 1);
      this.spool += (want - this.spool) * Math.min(1, dt / this.boost.tau);
    }

    // Steering: progressive input curve for analog devices, speed-sensitive
    // lock, then a critically damped slew instead of a linear rate cap.
    const raw = clamp(input.steer ?? 0, -1, 1);
    this.smoothSteer(raw * this.maxSteer(vf), dt);
    const delta = this.steer;

    // Axle loads with longitudinal transfer. Wings add normal load with v²,
    // front/rear split by their mounting position; airborne cars get none.
    const air = this.elev.airborne;
    const df = air ? 0 : this.downforce * this.speed * this.speed;
    const FzF = Math.max(400, (this.m * G * this.b) / this.L - (this.m * this.ax * this.cgHeight) / this.L)
      + df * this.dfSplit;
    const FzR = Math.max(400, (this.m * G * this.a) / this.L + (this.m * this.ax * this.cgHeight) / this.L)
      + df * (1 - this.dfSplit);
    const mu = surface.mu * this.elev.normalScale;
    this.tire?.setSurface(surface.mu);
    const vRef = Math.max(Math.abs(vf), 1.5);
    const sgn = vf >= 0 ? 1 : -1;
    const gripScale = Math.min(1, this.speed / 2); // no tire forces at rest
    let kF = this.kF, kR = this.kR;
    let muF = this.tire ? mu * this.tire.front : mu;
    let muR = this.tire ? mu * this.tire.rear : mu;
    let ws = null;
    if (this.wheels) {
      for (const w of this.wheels) w.setSurface(surface.mu);
      ws = this.updateWheelState(dt, mu, {
        ay: this.ay, FzF, FzR, vf, vr, delta, air, yaw: this.yaw,
        sgn, handbrake: !!input.handbrake,
      });
      // The axle sees the average of its two corners; the diff, ABS and TC
      // use the individual values.
      muF = mu * this.meanSlots(this.frontSlots, ws.grip);
      muR = mu * this.meanSlots(this.rearSlots, ws.grip);
      kF = this.meanSlots(this.frontSlots, ws.stiffness);
      kR = this.meanSlots(this.rearSlots, ws.stiffness);
    }
    const capF = air ? 0 : muF * FzF;
    const capR = air ? 0 : muR * (input.handbrake ? 0.35 : 1) * 0.97 * FzR;

    // slip angles (guarded at low speed)
    const alphaF = Math.atan2(vr + this.a * this.yaw, vRef) - delta * sgn;
    const alphaR = Math.atan2(vr - this.b * this.yaw, vRef);
    let FyF = -kF * FzF * alphaF * gripScale;
    let FyR = -kR * FzR * alphaR * gripScale;
    FyF = Math.max(-capF, Math.min(capF, FyF));
    FyR = Math.max(-capR, Math.min(capR, FyR));
    if (ws) {
      // Per-wheel longitudinal capacity inside the friction circle. The
      // axle-level `lonCap` already accounts for lateral force; applying it
      // per corner keeps the diff, ABS and TC honest about total grip.
      const sF = capF > 0 ? Math.sqrt(Math.max(0, capF * capF - FyF * FyF)) / capF : 1;
      const sR = capR > 0 ? Math.sqrt(Math.max(0, capR * capR - FyR * FyR)) / capR : 1;
      for (const i of this.frontSlots) ws.lonCap[i] *= sF;
      for (const i of this.rearSlots) ws.lonCap[i] *= sR;
    }

    // longitudinal: engine torque, inside the driven axle's traction circle
    this.shiftCut = Math.max(0, this.shiftCut - dt);
    // A torque-converter auto upshifts near the redline and downshifts as the
    // engine falls out of its torque band. The cooldown prevents hunting when
    // rpm hovers on a threshold; the torque cut comes from shift() as usual.
    this.autoShiftCooldown = Math.max(0, this.autoShiftCooldown - dt);
    if (this.automatic && this.gear !== -1 && this.autoShiftCooldown === 0) {
      const up = this.rpm >= v.redline * 0.92 && this.gear < this.gears.length;
      const down = this.rpm < v.torqueRpm * 0.65 && this.gear > 1;
      if (up || down) {
        this.shift(up ? 1 : -1, false);
        this.autoShiftCooldown = 0.4;
      }
    }
    // reverseRatio is a gearbox ratio like the forward ones, so it passes
    // through the final drive as well (and the transfer case just below).
    const ratio = (this.gear === -1 ? this.reverseRatio * this.final
      : this.gears[this.gear - 1] * this.final) * this.rangeRatio();
    const clutch = Math.min(1, 0.4 + Math.abs(vf) / 1.5);
    const lonCapF = Math.sqrt(Math.max(0, capF * capF - FyF * FyF));
    const lonCapR = Math.sqrt(Math.max(0, capR * capR - FyR * FyR));
    const fwd = this.drive === 'fwd';
    const awd = this.drive === 'awd';
    // Only driven axles can put engine torque down. AWD uses the spec's
    // front/rear torque split (a locked centre passes torque to grip).
    const frontShare = awd ? this.torqueSplit : (fwd ? 1 : 0);
    const driveCapF = (fwd || awd) ? (ws ? this.sumSlots(this.frontSlots, ws.lonCap) : lonCapF) : 0;
    const driveCapR = (!fwd || awd) ? (ws ? this.sumSlots(this.rearSlots, ws.lonCap) : lonCapR) : 0;
    // Fade scales the pedal demand before it reaches the grip-limited brake
    // split, so a hot pad cannot ask for more force than the tires can give.
    const fade = this.brakeFade ? 1 - this.brakeFade * this.brakeTemp : 1;
    const requestedBrake = (this.gear === -1 ? 0 : input.brake) * this.m * 6.5
      * this.brakeGain * fade;
    // Brakes oppose motion. On a no-reverse car a pedal at a standstill must
    // not push the car backwards, so at zero speed the force is zero instead
    // of kicking towards reverse.
    const brakeDir = this.noReverse ? (Math.sign(vf) || 0) : Math.sign(vf || 1);

    // Hybrid power split: the controller decides engine/motor torque, regen
    // and battery charge before the axle forces are capped by grip.
    const h = this.hybrid ? this.hybrid.step(dt, input, {
      speed: vf,
      wheelR: this.wheelR,
      gear: this.gear,
      redline: v.redline,
      handbrake: !!input.handbrake,
      engineForceFull: v.torque * this.gears[this.gears.length - 1] * this.final * this.rangeRatio() / this.wheelR,
      requestedBrakeForce: requestedBrake,
      regenGrip: lonCapF,
    }) : null;

    let drive = 0;
    if (this.gear === -1 && !this.noReverse) {
      // The brake pedal is the reverse throttle. Reverse has no upshift, so
      // the rev limiter sets its top speed: torque falls away as the engine
      // nears the redline. The ceiling is therefore this car's own ratio,
      // final drive and tyre size, not a shared magic number.
      const limiter = clamp((v.redline - this.rpm) / (v.redline * 0.08), 0, 1);
      drive = -(this.torque(this.rpm) * ratio / this.wheelR) * (input.brake ?? 0)
        * clutch * limiter;
      // Throttle acts as the brake while reversing, so the car can be stopped in R.
      if (input.throttle > 0 && vf < -0.1) drive += input.throttle * this.m * 3;
    } else if (h) {
      // Engine torque follows the eCVT's own rpm target; the motor adds torque
      // directly at the wheels, strongest off the line where it makes torque
      // from zero rpm. Both still pass through the driven axle's grip limit.
      const engineForce = h.engineOn
        ? (this.torque(h.engineRpm) * ratio / this.wheelR) * (0.25 + 0.75 * input.throttle)
        : 0;
      drive = engineForce + h.motorForce;
    } else {
      drive = (this.torque(this.rpm) * ratio / this.wheelR) * input.throttle * clutch
        * (this.shiftCut > 0 ? 0.15 : 1);
    }
    // Nitrous is added at the wheels, inside the same grip caps as the engine:
    // a shot cannot invent traction on grass or make a spinning wheel push.
    this.nitroActive = !!(this.nitro && input.nitro && this.nitroCharge > 0
      && (input.throttle ?? 0) > 0.2 && this.gear !== -1 && !air);
    if (this.nitroActive) {
      drive += Math.sign(vf || 1) * this.nitro.force;
      this.nitroCharge = Math.max(0, this.nitroCharge - dt);
    }
    // Traction control trims drive to what the driven tires can actually put
    // down (plus a small allowance for the race map), before any diff acts.
    if (ws && this.tc && this.gear !== -1) {
      const driven = fwd ? this.frontSlots : awd ? this.slots : this.rearSlots;
      let cap = 0;
      for (const i of driven) cap += ws.lonCap[i];
      const limit = cap * (1 + this.tc.allowance);
      if (Math.abs(drive) > limit) drive = Math.sign(drive) * limit;
    }
    // Split engine force between the axles, capping each inside the grip it
    // has left after cornering. A locked centre passes any unmet demand to
    // the axle that still has grip — that is the 4x4 advantage on dirt.
    let [driveF, driveR] = splitAxleForce(drive, frontShare, driveCapF, driveCapR);
    this.wheelDrive = [0, 0, 0, 0];
    if (ws) {
      const coasting = (input.throttle ?? 0) < 0.05 && vf > 1;
      const fLsd = this.lsd && (fwd || awd) ? this.lsd : null;
      const rLsd = this.lsd && (!fwd || awd) ? this.lsd : null;
      const frontDrive = this.splitAxleWheels(driveF,
        this.frontSlots.map((i) => ws.lonCap[i]), fLsd, coasting);
      const rearDrive = this.splitAxleWheels(driveR,
        this.rearSlots.map((i) => ws.lonCap[i]), rLsd, coasting);
      this.frontSlots.forEach((i, k) => { this.wheelDrive[i] = frontDrive[k]; });
      this.rearSlots.forEach((i, k) => { this.wheelDrive[i] = rearDrive[k]; });
      driveF = frontDrive.reduce((s, d) => s + d, 0);
      driveR = rearDrive.reduce((s, d) => s + d, 0);
    } else {
      for (const i of this.frontSlots) this.wheelDrive[i] = driveF / this.frontSlots.length;
      for (const i of this.rearSlots) this.wheelDrive[i] = driveR / this.rearSlots.length;
    }
    this.wheelspin = !air && (ws
      // TC clamps drive below grip, so a modulated car can't flag locked-wheel
      // spin from a `d >= cap` comparison; report no spin while TC is active.
      ? (!this.tc && this.slots.some((i) => Math.abs(this.wheelDrive[i]) >= ws.lonCap[i] - 1))
      : Math.abs(drive) > driveCapF + driveCapR) && input.throttle > 0.1;
    // the handbrake works on the rear axle regardless of which axle is driven
    if (input.handbrake) driveR -= Math.sign(vf) * Math.min(lonCapR, this.m * 3);

    // brakes split 60/40, each axle limited by the grip its drive leaves over.
    // Regen takes its share first; friction brakes supply the remainder.
    const regen = h ? h.regenForce : 0;
    const brakeTotal = Math.max(0, requestedBrake - regen);
    const frontGrip = Math.max(0, lonCapF - Math.abs(driveF) - regen);
    const rearGrip = Math.max(0, lonCapR - Math.abs(driveR));
    let bF = Math.min(frontGrip, brakeTotal * this.brakeBias) * -brakeDir;
    let bR = Math.min(rearGrip, brakeTotal * (1 - this.brakeBias)) * -brakeDir;
    if (ws) {
      // Each wheel gets its share of the pedal demand, clipped to the grip it
      // has left after drive and cornering. ABS pulses just below lock.
      this.simTime += dt;
      const pulse = this.abs
        ? 1 - this.abs.pulse * (0.5 + 0.5 * Math.sin(2 * Math.PI * this.abs.hz * this.simTime))
        : 1;
      const limit = this.abs ? this.abs.limit * pulse : 1;
      const want = [0, 0, 0, 0];
      for (const i of this.frontSlots) want[i] = brakeTotal * this.brakeBias / this.frontSlots.length;
      for (const i of this.rearSlots) want[i] = brakeTotal * (1 - this.brakeBias) / this.rearSlots.length;
      const sign = -brakeDir;
      this.wheelBrake = want.map((force, i) => {
        const room = Math.max(0, ws.lonCap[i] - Math.abs(this.wheelDrive[i]));
        if (this.abs) {
          this.wheelLock[i] = false;
          return Math.min(room * limit, force) * sign;
        }
        // Without ABS a wheel that is asked for more than ~62% of its peak
        // locks and slides, giving less braking than the top of the friction
        // circle. ABS pulses just under the peak instead. (0.86 reserve above.)
        const locked = force > room * 0.62;
        this.wheelLock[i] = locked && Math.abs(vf) > 1;
        return Math.min(room, locked ? room * 0.62 : force) * sign;
      });
      bF = this.sumSlots(this.frontSlots, this.wheelBrake);
      bR = this.sumSlots(this.rearSlots, this.wheelBrake);
    } else {
      this.wheelBrake = [0, 0, 0, 0];
      for (const i of this.frontSlots) this.wheelBrake[i] = bF / this.frontSlots.length;
      for (const i of this.rearSlots) this.wheelBrake[i] = bR / this.rearSlots.length;
    }

    // resistances
    const drag = 0.5 * 1.2 * this.cda * this.speed * this.speed + CRR * this.m * G + surface.extraDrag * this.m;
    const Fx = driveF + driveR + bF + bR - regen * Math.sign(vf || 1) - drag * Math.sign(vf || 1);
    const Fy = FyF * Math.cos(delta) + FyR;

    const axc = Fx / this.m + this.elev.slopeAccel;
    const ayc = Fy / this.m;
    this.ay = ayc;
    this.ax += (axc - this.ax) * Math.min(1, dt * 12);

    // integrate
    this.vx += (axc * cos - ayc * sin) * dt;
    this.vy += (axc * sin + ayc * cos) * dt;
    // Left/right drive and brake imbalance yaws the car: an LSD can steer on
    // the power, and ABS keeps a locking wheel from dragging the nose round.
    let wheelYaw = 0;
    if (ws) {
      // Each contact patch turns about the CG in proportion to its lateral
      // offset. A centred single wheel contributes none, which is why a
      // single-rear-wheel car cannot steer on the power the way an LSD can.
      for (const i of this.slots) {
        wheelYaw -= this.wheelOffset[i] * (this.wheelDrive[i] + this.wheelBrake[i]) / this.Iz;
      }
    }
    const yawDot = (this.a * FyF * Math.cos(delta) - this.b * FyR) / this.Iz
      + wheelYaw - this.yaw * 0.2;
    this.yaw += yawDot * dt;
    this.heading += this.yaw * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.elev.integrate(dt, ground);

    // kill lateral jitter at crawling speed
    if (this.speed < 1) {
      const c2 = Math.cos(this.heading), s2 = Math.sin(this.heading);
      const f = this.vx * c2 + this.vy * s2;
      this.vx = f * c2; this.vy = f * s2;
    }

    // engine speed from wheel speed (auto-clutch to idle). A hybrid takes its
    // rpm from the eCVT controller instead, including 0 when the engine stops.
    if (h) {
      this.rpm = h.engineRpm;
    } else {
      const wheelRpm = (Math.abs(vf) / (2 * Math.PI * this.wheelR)) * 60 * ratio;
      this.rpm = Math.max(v.idleRpm, Math.min(v.redline, wheelRpm));
      if (this.wheelspin) this.rpm = Math.max(this.rpm, v.idleRpm + input.throttle * 1500);
      if (Math.abs(vf) < 1 && this.gear !== -1) {
        this.rpm = Math.max(this.rpm, v.idleRpm + input.throttle * 800);
      }
    }

    this.slipF = air ? 0 : ws ? this.meanSlots(this.frontSlots, this.wheelSlip) : Math.abs(alphaF);
    this.slipR = air ? 0 : ws ? this.meanSlots(this.rearSlots, this.wheelSlip) : Math.abs(alphaR);
    this.skid = !air && gripScale > 0.5 && (
      this.slipR > 0.14 || this.wheelspin ||
      (input.handbrake && this.speed > 2) ||
      (surface.grass && this.speed > 4)
    );

    // Thermal state for the fitted parts. Brake temperature builds with work
    // and speed and cools with airflow; tire temperature/wear are per axle.
    if (this.brakeFade) {
      const heat = (brakeTotal / (this.m * 6.5)) * Math.min(1, this.speed / 25) * this.brakeHeatRate;
      const cooling = 0.08 + Math.min(1, this.speed / 30) * 0.35;
      this.brakeTemp = clamp(this.brakeTemp + dt * (heat - cooling * this.brakeTemp), 0, 1);
    }
    this.tire?.update(dt, {
      speed: Math.abs(vf),
      slipF: this.slipF, slipR: this.slipR,
      brakeF: Math.abs(bF), brakeR: Math.abs(bR),
      loadF: FzF, loadR: FzR,
    });
    if (ws) {
      // Every occupied compound warms, wears and gains wet bonus from its own
      // slip, brake work and load. An absent slot keeps its tire data but gets
      // no work, so a future bolt-on in that slot cannot change the handling.
      for (const i of this.slots) {
        this.wheels[i].update(dt, {
          speed: Math.abs(vf),
          slipF: this.wheelSlip[i], slipR: this.wheelSlip[i],
          brakeF: Math.abs(this.wheelBrake[i]), brakeR: Math.abs(this.wheelBrake[i]),
          loadF: this.wheelLoad[i], loadR: this.wheelLoad[i],
        });
      }
    }
  }

  contactPositions(along, slots) {
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    const cx = this.x + cos * along, cy = this.y + sin * along;
    return slots.map((i) => [cx - sin * this.wheelOffset[i], cy + cos * this.wheelOffset[i]]);
  }

  rearWheelPositions() {
    return this.contactPositions(-this.b, this.rearSlots);
  }

  frontWheelPositions() {
    return this.contactPositions(this.a, this.frontSlots);
  }

  // Wheelspin marks come off the driven contact patches; handbrake marks still
  // come off the rear axle (DriveScene picks rearWheelPositions while pulled).
  // The array length follows the layout: three for a trike, four for a car.
  drivenWheelPositions() {
    if (this.drive === 'awd') return [...this.frontWheelPositions(), ...this.rearWheelPositions()];
    return this.drive === 'fwd' ? this.frontWheelPositions() : this.rearWheelPositions();
  }
}
