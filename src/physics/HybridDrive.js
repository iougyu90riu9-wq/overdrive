// Generic hybrid/eCVT controller. Owns only the power-split decision (when to
// run the engine, how much torque the motor adds, how much braking is recovered
// and where the battery charge sits). CarPhysics still resolves gearing, tire
// grip and load transfer; this class never touches position or heading.
//
// Everything it needs comes from `variant.hybrid` (see src/data/hybrid.js) and
// the per-frame state passed in by CarPhysics. Nothing here knows about the
// Prius, so a different hybrid is a data change, not a code change.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const DEFAULTS = {
  type: 'power-split',
  motorKw: 30,
  motorNm: 250,
  motorMaxRpm: 6000,
  motorRatio: 3.9,
  batteryKwh: 1.8,
  socStart: 0.6,
  socMin: 0.2,
  socMax: 0.9,
  engineStartSoc: 0.4,
  engineStopSoc: 0.6,
  chargeTargetSoc: 0.7,
  chargeKw: 8,
  regenKw: 15,
  regenEfficiency: 0.7,
  regenMinSpeed: 1.2,
  evMaxSpeed: 14,
  engineMinRpm: 1000,
  engineMaxRpm: 5000,
  rpmPerThrottle: 2200,
  rpmPerSpeed: 45,
  rpmPerCharge: 700,
  rpmRate: 2600,
  engineOffDelay: 0.8,
  driveEfficiency: 0.9,
  generationEfficiency: 0.85,
  tractionControl: 1,
};

export class HybridDrive {
  constructor(variant) {
    this.cfg = { ...DEFAULTS, ...(variant.hybrid ?? {}) };
    this.batteryJ = this.cfg.batteryKwh * 3.6e6; // kWh -> J
    this.reset();
  }

  reset() {
    const c = this.cfg;
    this.soc = clamp(c.socStart, c.socMin, c.socMax);
    this.engineOn = false;
    this.engineRpm = 0;
    this.offTimer = 0;
    this.motorRpm = 0;
    this.motorLoad = 0;
    this.motorTorque = 0;
    this.motorForce = 0;
    this.motorKw = 0;
    this.regenForce = 0;
    this.regenLoad = 0;
    this.regenKw = 0;
    this.chargeKw = 0;
    this.chargeLoad = 0;
    this.charging = false;
    this.evMode = false;
    this.batteryElectric = this.cfg.type === 'battery-electric';
  }

  // Motor torque at the shaft: full torque off the line, then power-limited.
  motorTorqueAt(rpm) {
    const c = this.cfg;
    if (this.soc <= c.socMin - 0.05 || rpm >= c.motorMaxRpm) return 0;
    const omega = Math.max(1, rpm * 2 * Math.PI / 60);
    const torque = Math.max(0, Math.min(c.motorNm, c.motorKw * 1000 / omega));
    // A hybrid keeps a reserve below its nominal floor: assist fades out
    // rather than vanishing the instant SoC touches socMin, as the engine
    // takes over and recharges the pack.
    const reserve = clamp((this.soc - (c.socMin - 0.05)) / 0.1, 0, 1);
    return torque * reserve;
  }

  // Audio-facing load: the combustion side idles quietly when it is only
  // spinning the generator, and is silent when the engine is shut off.
  engineLoad(input) {
    if (this.batteryElectric || !this.engineOn) return 0;
    const throttle = clamp(input.throttle ?? 0, 0, 1);
    return clamp(0.18 + throttle * 0.72 + this.chargeLoad * 0.16, 0, 1);
  }

  // Called once per physics substep, before the axle forces are resolved.
  // `s` supplies the values CarPhysics already knows: forward speed, wheel
  // radius, gear, redline, handbrake, the full engine force at this gear, the
  // friction-brake request and the grip left on the front axle for regen.
  step(dt, input, s) {
    const c = this.cfg;
    const throttle = clamp(input.throttle ?? 0, 0, 1);
    const brake = clamp(input.brake ?? 0, 0, 1);
    const speed = Math.abs(s.speed);
    const wheelRpm = speed / s.wheelR * 60 / (2 * Math.PI);
    this.motorRpm = clamp(wheelRpm * c.motorRatio, 0, c.motorMaxRpm);

    const availTorque = this.motorTorqueAt(this.motorRpm);
    const motorForceMax = availTorque * c.motorRatio / s.wheelR;

    // --- engine on/off -----------------------------------------------------
    // A battery-electric car has no engine to start: it is motor-only until
    // the pack is depleted. Everything from here down is shared with hybrids.
    if (this.batteryElectric) {
      this.engineOn = false;
      this.offTimer = 0;
    } else {
      // The engine is needed when the battery is low, when road speed is beyond
      // EV range, or when the driver asks for more force than the motor can give.
      const forceNeed = throttle * s.engineForceFull;
      const wantEngine = this.soc <= c.engineStartSoc
        || speed > c.evMaxSpeed
        || forceNeed > motorForceMax * 1.05;
      if (wantEngine) {
        this.engineOn = true;
        this.offTimer = 0;
      } else if (this.engineOn && this.soc >= c.engineStopSoc
        && speed < c.evMaxSpeed * 0.9 && throttle < 0.25 && brake < 0.1) {
        this.offTimer += dt;
        if (this.offTimer >= c.engineOffDelay) {
          this.engineOn = false;
          this.offTimer = 0;
          this.engineRpm = 0;
        }
      } else {
        this.offTimer = 0;
      }
      if (s.gear === -1) this.engineOn = false;
    }

    // --- generator load ----------------------------------------------------
    // Normally the engine only charges on light load. When the pack is near
    // its floor it charges even at full throttle, so a sustained climb does
    // not strand the car on engine torque alone.
    this.charging = this.engineOn && this.soc < c.chargeTargetSoc
      && (throttle < 0.6 || this.soc < c.engineStartSoc + 0.05);
    this.chargeLoad = this.charging
      ? clamp((c.chargeTargetSoc - this.soc) * 2, 0.2, 1) : 0;
    this.chargeKw = this.charging ? c.chargeKw * this.chargeLoad : 0;

    // --- eCVT engine speed: a target from demand, not from wheel speed -----
    if (this.engineOn) {
      const target = clamp(
        c.engineMinRpm + throttle * c.rpmPerThrottle + speed * c.rpmPerSpeed
        + this.chargeLoad * c.rpmPerCharge,
        c.engineMinRpm, Math.min(c.engineMaxRpm, s.redline));
      const step = c.rpmRate * dt;
      this.engineRpm += clamp(target - this.engineRpm, -step, step);
      if (this.engineRpm < c.engineMinRpm) this.engineRpm = c.engineMinRpm;
    } else {
      this.engineRpm = 0;
    }

    // --- motor drive -------------------------------------------------------
    // The motor keeps boosting under acceleration even after the engine comes
    // on — that is where the combined-system power comes from. It is throttled
    // back once the pack runs down to the engine-start threshold.
    const assist = this.engineOn ? (this.soc > c.engineStartSoc ? 0.85 : 0.5) : 1;
    this.motorTorque = availTorque * throttle * assist;
    this.motorForce = this.motorTorque * c.motorRatio / s.wheelR;
    // An inverter's traction-control limit keeps a flat-torque motor from
    // overwhelming the driven axle (the EV1's narrow LRR tires especially).
    if (c.tractionControl < 1 && s.regenGrip) {
      const limit = s.regenGrip * c.tractionControl;
      this.motorForce = Math.min(this.motorForce, limit);
      this.motorTorque = this.motorForce * s.wheelR / c.motorRatio;
    }
    this.motorLoad = this.motorForce > 0
      ? clamp(this.motorTorque / Math.max(1, c.motorNm), 0, 1) : 0;

    // --- regenerative braking ---------------------------------------------
    this.regenForce = 0;
    if (brake > 0 && speed > c.regenMinSpeed && this.soc < c.socMax
      && !s.handbrake && s.gear !== -1) {
      const regenForceMax = Math.min(
        availTorque * c.motorRatio / s.wheelR * 0.8,
        c.regenKw * 1000 / Math.max(speed, 1) * 0.7,
        s.regenGrip ?? Infinity,
      );
      this.regenForce = Math.min(brake * s.requestedBrakeForce, regenForceMax);
    }
    this.regenLoad = this.regenForce > 0
      ? clamp(this.regenForce / Math.max(1, s.requestedBrakeForce), 0, 1) : 0;

    // --- battery bookkeeping ----------------------------------------------
    this.motorKw = this.motorForce * speed / 1000;
    this.regenKw = this.regenForce * speed / 1000 * c.regenEfficiency;
    const netKw = -this.motorKw / c.driveEfficiency + this.regenKw + this.chargeKw;
    this.soc = clamp(this.soc + netKw * 1000 * dt / this.batteryJ, c.socMin, c.socMax);
    this.evMode = !this.engineOn && speed > 0.1;

    return this;
  }
}
