// Semi-sim half-track model: steered front wheels plus a driven pair of rear
// tracks. Real units (m, kg, s, N). It borrows the front-axle slip-angle model
// from CarPhysics and the track force/clutch model from TrackedPhysics, because
// a half-track is exactly that combination. The C4P's engine drove the tracks;
// the front axle only steered and braked. Hard steering progressively brakes
// the inside track to tighten the turn, and an off-road reducer gives the
// driver the same two-range lever as the Land Cruiser.
//
// Same public surface as the other physics classes, so scenes, autopilot and
// HUD need no type-specific knowledge beyond choosing the constructor.

import { VerticalDynamics } from './VerticalDynamics.js';
import { hasUnsynchronizedFirst } from './transmission.js';

const G = 9.81;
const CD_A = 1.2;
const CRR = 0.025;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class HalfTrackPhysics {
  constructor(variant) {
    this.v = variant;
    const p = variant.physics;
    this.m = variant.mass;
    this.L = p.wheelbase ?? 3.4;
    this.frontWeight = p.frontWeight ?? 0.4;
    this.a = this.L * (1 - this.frontWeight); // CG -> steered front axle
    this.b = this.L - this.a; // CG -> rear track centre
    this.halfTrack = p.halfTrack ?? 0.735; // wheel and track centres
    this.wheelR = p.wheelRadius ?? 0.45; // front truck tire
    this.sprocketRadius = p.sprocketRadius ?? 0.22; // rear track drive sprocket
    this.contactLength = p.contactLength ?? 1.6;
    this.halfContact = this.contactLength * 0.35;
    this.cgHeight = p.cgHeight ?? 0.75;
    this.cda = p.cda ?? CD_A;
    this.rollingResistance = p.rollingResistance ?? CRR;
    // `speedLimit` is no longer applied; no speed-limit governor.
    // `offRoadSpeedLimit` is no longer applied; no speed-limit governor.
    this.Iz = this.m * (p.inertiaFactor ?? 1.9);
    this.frontStiffness = p.frontStiffness ?? 9;
    this.trackStiffness = p.trackStiffness ?? 40;
    this.yawDamp = p.yawDamping ?? 0.8;
    this.gears = p.gears;
    this.final = p.finalDrive;
    this.reverseRatio = p.reverseRatio ?? 4.0;
    // `noReverse` is shared by every drivetrain: the selector stops at 1st.
    this.noReverse = p.noReverse === true;
    this.unsynchronizedFirst = hasUnsynchronizedFirst(variant);
    this.transferCases = p.transferCases ?? null;
    this.transferCase = 0;
    this.steering = {
      assistStart: p.steering?.assistStart ?? 0.35,
      clutchCut: p.steering?.clutchCut ?? 0.35,
      torqueTransfer: p.steering?.torqueTransfer ?? 0.5,
      brakeForce: p.steering?.brakeForce ?? 1.5, // m/s^2 at full assist
      dragInside: p.steering?.dragInside ?? 0.2,
      softBonus: p.softGroundBonus ?? 0.2,
    };
    this.elev = new VerticalDynamics();
    this.reset(p.startPose || null);
  }

  toggleRange() {
    if (!this.transferCases || this.transferCases.length < 2) return null;
    this.transferCase = (this.transferCase + 1) % this.transferCases.length;
    return this.transferCase;
  }

  rangeRatio() { return this.transferCases ? this.transferCases[this.transferCase] : 1; }

  reset(pose) {
    this.x = pose ? pose.x : 0;
    this.y = pose ? pose.y : 0;
    this.heading = pose ? pose.heading : 0;
    this.vx = 0; this.vy = 0; this.yaw = 0;
    this.steer = 0;
    this.gear = 1;
    this.rpm = this.v.idleRpm;
    this.shiftCut = 0;
    this.ax = 0;
    this.slipF = 0; this.slipR = 0;
    this.trackSlipL = 0; this.trackSlipR = 0;
    this.steerBrake = 0;
    this.elev.reset();
    this.wheelspin = false;
    this.skid = false;
    this.speed = 0; this.vf = 0;
  }

  torque(rpm) {
    const v = this.v;
    const t = rpm <= v.torqueRpm
      ? 0.7 + 0.3 * (rpm / v.torqueRpm)
      : 1 - 0.35 * Math.pow((rpm - v.torqueRpm) / (v.redline - v.torqueRpm), 1.5);
    return v.torque * Math.max(0.2, t);
  }

  engineLoad(input) {
    const v = this.v;
    const breathing = Math.max(0.2, this.torque(this.rpm) / v.torque);
    let load = (input.throttle ?? 0) * breathing;
    if (this.shiftCut > 0) load *= 0.15;
    if (this.gear === -1 && !this.noReverse) load = Math.max(load, (input.brake ?? 0) * 0.7);
    return Math.max(0.05, Math.min(1, load));
  }

  maxSteer(vf) { return 0.58 / (1 + Math.pow(Math.abs(vf) / 10, 1.6)); }

  shift(dir) {
    if (this.noReverse) {
      if (this.gear === -1) this.gear = 1;
      if (dir < 0 && this.gear === 1) return 'none';
    }
    if (this.gear === -1) {
      if (dir > 0 && this.speed < 4) {
        if (this.unsynchronizedFirst && Math.abs(this.vf) > 2) return 'grind';
        this.gear = 1; this.shiftCut = 0.15; return 'ok';
      }
      return 'none';
    }
    if (this.gear === 1 && dir < 0) {
      if (this.speed < 1) { this.gear = -1; this.shiftCut = 0.15; return 'ok'; }
      if (this.unsynchronizedFirst) return 'grind';
      return 'none';
    }
    const target = this.gear + dir;
    if (target < 1 || target > this.gears.length) return 'none';
    if (target === 1 && this.unsynchronizedFirst && Math.abs(this.vf) > 2) return 'grind';
    this.gear = target;
    this.shiftCut = 0.15;
    return 'ok';
  }

  step(dt, input, surface, ground) {
    const v = this.v;
    const st = this.steering;
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    let vf = this.vx * cos + this.vy * sin;
    let vr = -this.vx * sin + this.vy * cos;
    this.speed = Math.hypot(this.vx, this.vy);
    this.vf = vf;
    this.elev.begin(ground, this.heading, vf);
    const air = this.elev.airborne;

    const target = (input.steer ?? 0) * this.maxSteer(vf);
    this.steer += clamp(target - this.steer, -3 * dt, 3 * dt);
    const delta = this.steer;
    const u = Math.abs(input.steer ?? 0);
    const assist = clamp((u - st.assistStart) / Math.max(0.01, 1 - st.assistStart), 0, 1);
    const insideRight = (input.steer ?? 0) >= 0;
    const soft = !!(surface.grass || surface.kind === 'dirt' || surface.kind === 'mud');
    const mu = surface.mu * (soft ? 1 + st.softBonus : 1) * this.elev.normalScale;

    // Loads: the front axle steers; the rear pair of tracks carries most of the
    // weight and all of the drive.
    const FzF = Math.max(500, (this.m * G * this.b) / this.L - (this.m * this.ax * this.cgHeight) / this.L);
    const FzR = Math.max(500, (this.m * G * this.a) / this.L + (this.m * this.ax * this.cgHeight) / this.L);
    const capF = air ? 0 : mu * FzF;
    const capR = air ? 0 : mu * FzR;
    const gripScale = clamp(this.speed / 1.2, 0, 1);

    const vRef = Math.max(Math.abs(vf), 2);
    const sgn = vf >= 0 ? 1 : -1;
    const alphaF = Math.atan2(vr + this.a * this.yaw, vRef) - delta * sgn;
    const vrR = vr - this.b * this.yaw;
    let FyF = -this.frontStiffness * FzF * alphaF * gripScale;
    FyF = clamp(FyF, -capF, capF);
    const capTrackLat = capR * 0.9;
    const FyTrack = clamp(-this.m * this.trackStiffness * vrR, -capTrackLat, capTrackLat) * gripScale;

    // Engine torque to the rear sprockets only, through the gearbox and the
    // selectable off-road reducer.
    this.shiftCut = Math.max(0, this.shiftCut - dt);
    // The reverse ratio is a gearbox ratio too: it needs the final drive (and
    // the reducer below) before it can turn sprockets or set engine speed.
    const ratio = (this.gear === -1 ? this.reverseRatio * this.final
      : this.gears[this.gear - 1] * this.final) * this.rangeRatio();
    const clutch = Math.min(1, 0.4 + Math.abs(vf) / 1.5);
    let drive = 0;
    if (this.gear === -1 && !this.noReverse) {
      // Brake pedal = reverse throttle. With no upshift available, torque fading
      // out at redline sets this vehicle's own reverse top speed.
      const limiter = clamp((v.redline - this.rpm) / (v.redline * 0.08), 0, 1);
      drive = -(this.torque(this.rpm) * ratio / this.sprocketRadius) * (input.brake ?? 0)
        * clutch * limiter;
      if (input.throttle > 0 && vf < -0.1) drive += input.throttle * this.m * 2.5;
    } else {
      drive = (this.torque(this.rpm) * ratio / this.sprocketRadius) * input.throttle * clutch
        * (this.shiftCut > 0 ? 0.15 : 1);
    }

    // Track-brake assist: a hard turn declutches part of the inside belt's
    // drive and drags that belt with its drum brake. The front wheels still do
    // the real steering, so the assist is deliberately mild.
    let driveL = drive / 2, driveR = drive / 2;
    const assistForce = this.m * (st.dragInside * assist + st.brakeForce * assist * assist);
    this.steerBrake = assistForce;
    let brakeL = 0, brakeR = 0;
    if (insideRight) {
      const freed = driveR * st.clutchCut * assist;
      driveR -= freed; driveL += freed * st.torqueTransfer;
      brakeR += assistForce;
    } else {
      const freed = driveL * st.clutchCut * assist;
      driveL -= freed; driveR += freed * st.torqueTransfer;
      brakeL += assistForce;
    }

    const pedal = (this.gear === -1 ? 0 : input.brake) * this.m * 6.5;
    const brakeFront = pedal * 0.4;
    const brakeRear = pedal * 0.6;
    if (input.handbrake) { brakeL += this.m * 3; brakeR += this.m * 3; }

    const lonCapF = Math.sqrt(Math.max(0, capF * capF - FyF * FyF));
    const capEach = capR / 2;
    const lonCapR = Math.sqrt(Math.max(0, capEach * capEach - (FyTrack / 2) ** 2));
    const hold = (speed) => clamp(Math.abs(speed) / 0.3, 0, 1);
    const brakeForce = (amount, speed) =>
      Math.sign(speed || vf || 1) * Math.min(amount, Math.abs(speed) * this.m / dt) * hold(speed || vf);
    const frontBrake = brakeForce(brakeFront, vf);
    const vL = vf + this.yaw * this.halfTrack;
    const vR = vf - this.yaw * this.halfTrack;
    const rollL = Math.sign(vL || vf || 1) * this.rollingResistance * this.m * G / 2;
    const rollR = Math.sign(vR || vf || 1) * this.rollingResistance * this.m * G / 2;
    const FL = clamp(driveL - rollL - brakeForce(brakeL, vL), -lonCapR, lonCapR);
    const FR = clamp(driveR - rollR - brakeForce(brakeR, vR), -lonCapR, lonCapR);

    this.wheelspin = !air && Math.abs(drive) > capR && input.throttle > 0.1;
    // A zero grip cap while airborne must not produce NaN slip read-outs.
    this.trackSlipL = lonCapR > 0 ? clamp(Math.abs(FL) / lonCapR, 0, 1.5) : 0;
    this.trackSlipR = lonCapR > 0 ? clamp(Math.abs(FR) / lonCapR, 0, 1.5) : 0;
    this.slipF = air ? 0 : Math.abs(alphaF);
    this.slipR = Math.max(this.trackSlipL, this.trackSlipR) * 0.12;

    const drag = 0.5 * 1.2 * this.cda * this.speed * this.speed
      + (surface.extraDrag ?? 0) * this.m;
    const Fx = FL + FR - frontBrake - drag * Math.sign(vf || 1);
    const Fy = FyF * Math.cos(delta) + FyTrack;
    const axc = Fx / this.m + this.elev.slopeAccel;
    const ayc = Fy / this.m;
    this.ax += (axc - this.ax) * Math.min(1, dt * 8);

    this.vx += (axc * cos - ayc * sin) * dt;
    this.vy += (axc * sin + ayc * cos) * dt;
    const yawDot = (this.a * FyF * Math.cos(delta) - this.b * FyTrack
      + this.halfTrack * (FL - FR)) / this.Iz - this.yawDamp * this.yaw;
    this.yaw += yawDot * dt;
    this.heading += this.yaw * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.elev.integrate(dt, ground);

    // No speed-limit governor; `speedLimit`/`offRoadSpeedLimit` are ignored.
    if (this.speed < 1) {
      const c2 = Math.cos(this.heading), s2 = Math.sin(this.heading);
      const f = this.vx * c2 + this.vy * s2;
      this.vx = f * c2; this.vy = f * s2;
    }

    const sprocketRpm = (Math.abs(vf) / (2 * Math.PI * this.sprocketRadius)) * 60 * ratio;
    this.rpm = Math.max(v.idleRpm, Math.min(v.redline, sprocketRpm));
    if (this.wheelspin) this.rpm = Math.max(this.rpm, v.idleRpm + input.throttle * 1000);
    if (Math.abs(vf) < 1 && this.gear !== -1) {
      this.rpm = Math.max(this.rpm, v.idleRpm + input.throttle * 600);
    }

    this.skid = !air && gripScale > 0.5 && (
      this.slipF > 0.14 || this.wheelspin ||
      assist > 0.6 && this.speed > 2 ||
      (input.handbrake && this.speed > 2) || (soft && this.speed > 4)
    );
  }

  frontWheelPositions() {
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    const fx = this.x + cos * this.a, fy = this.y + sin * this.a;
    const ox = -sin * this.halfTrack, oy = cos * this.halfTrack;
    return [[fx + ox, fy + oy], [fx - ox, fy - oy]];
  }

  // Two rear contact patches, like the fully tracked model.
  trackMarkPositions() {
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    const rx = this.x - cos * this.b, ry = this.y - sin * this.b;
    const out = [];
    for (const side of [-1, 1]) {
      for (const along of [-this.halfContact, this.halfContact]) {
        const ox = along * cos - side * this.halfTrack * sin;
        const oy = along * sin + side * this.halfTrack * cos;
        out.push([rx + ox, ry + oy]);
      }
    }
    return out;
  }

  rearWheelPositions() { return this.trackMarkPositions(); }

  // Front tires also mark when they are pushed hard; the belts mark whenever
  // they spin, brake or scrub. Six points total.
  drivenWheelPositions() { return [...this.frontWheelPositions(), ...this.trackMarkPositions()]; }
}
