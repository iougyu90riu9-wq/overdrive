// Semi-sim tracked-vehicle model with clutch-and-brake steering. Real units
// (m, kg, s, N). A tracked vehicle has no front axle to steer: engine torque
// reaches both tracks through a gearbox, and the driver turns by slipping the
// inside steering clutch and then braking that track. A gentle input just
// declutches the inside track and the machine arcs round; full lock brakes it
// to a stop while the outside track keeps driving, so the vehicle pivots about
// its own track gauge. Lateral motion is resisted by the grousers digging in
// along the whole contact length instead of by tire slip angles.
//
// The public surface matches CarPhysics so DriveScene, Autopilot and the HUD
// can treat either drivetrain the same way. Steering is data-driven per model
// through physics.steering, so another tracked vehicle can use different
// clutch/brake characteristics without new code.

import { VerticalDynamics } from './VerticalDynamics.js';
import { hasUnsynchronizedFirst } from './transmission.js';

const G = 9.81;
const CD_A = 1.2;
const CRR = 0.035; // steel tracks on road wheels roll worse than rubber tires

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class TrackedPhysics {
  constructor(variant) {
    this.v = variant;
    const p = variant.physics;
    this.m = variant.mass;
    this.gauge = p.trackGauge ?? 1.45; // centre-to-centre of the two tracks
    this.halfTrack = this.gauge / 2;
    this.contactLength = p.contactLength ?? 2.0;
    this.sprocketRadius = p.sprocketRadius ?? 0.22; // effective drive sprocket radius
    this.halfContact = this.contactLength * 0.35; // skid-mark patch centres
    this.cda = p.cda ?? CD_A;
    this.rollingResistance = p.rollingResistance ?? CRR;
    this.cgHeight = p.cgHeight ?? 0.55;
    // `speedLimit` is no longer applied; no speed-limit governor.
    // `offRoadSpeedLimit` is no longer applied; no speed-limit governor.
    // A long, low tracked hull has a larger yaw inertia than a car of the same
    // mass: the tracks themselves carry a fair share of it.
    this.Iz = this.m * (p.inertiaFactor ?? 1.6);
    this.gears = p.gears;
    this.final = p.finalDrive;
    this.reverseRatio = p.reverseRatio ?? 4.0;
    // `noReverse` is shared by every drivetrain: the selector stops at 1st.
    this.noReverse = p.noReverse === true;
    this.unsynchronizedFirst = hasUnsynchronizedFirst(variant);
    this.gearCount = p.gears.length;
    this.steering = {
      type: p.steering?.type ?? 'clutch-brake',
      clutchStart: p.steering?.clutchStart ?? 0.08,
      brakeStart: p.steering?.brakeStart ?? 0.3,
      clutchCut: p.steering?.clutchCut ?? 1.0,
      brakeForce: p.steering?.brakeForce ?? 3.2, // m/s^2 at full brake pressure
      dragInside: p.steering?.dragInside ?? 0.45, // m/s^2 once the clutch is slipped
      // Engine torque freed by the inside clutch is not lost: with one side
      // declutched the gearbox sends it to the track that is still engaged.
      torqueTransfer: p.steering?.torqueTransfer ?? 1.0,
      softBonus: p.softGroundBonus ?? 0.25, // wide tracks float on soft ground
      latStiff: p.lateralStiffness ?? 45, // lateral force per (m/s) per kg
      yawDamp: p.yawDamping ?? 1.5,
      yawDampQuad: p.yawDampingQuad ?? 0.2,
    };
    this.elev = new VerticalDynamics();
    this.reset(p.startPose || null);
  }

  reset(pose) {
    this.x = pose ? pose.x : 0;
    this.y = pose ? pose.y : 0;
    this.heading = pose ? pose.heading : 0;
    this.vx = 0; this.vy = 0; this.yaw = 0;
    this.steer = 0;
    this.gear = 1; // 1..N, -1 = reverse
    this.rpm = this.v.idleRpm;
    this.shiftCut = 0;
    this.ax = 0;
    this.slipF = 0; this.slipR = 0; // left/right track slip, aliased for the HUD
    this.trackSlipL = 0; this.trackSlipR = 0;
    this.steerBrake = 0;
    this.pivot = 0;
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

  // No transfer case on a clutch-steered tractor: the G lever is a no-op so
  // the scene's key handler can call it on any vehicle.
  toggleRange() { return null; }

  rangeRatio() { return 1; }

  // returns 'ok' | 'grind' | 'none'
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

    // Steering lever is slewed like the wheel in CarPhysics. Positive steer
    // turns right, so the RIGHT track is the inside (slow) one — the left track
    // running faster is what rotates the hull to starboard.
    this.steer += clamp((input.steer ?? 0) - this.steer, -2.8 * dt, 2.8 * dt);
    const u = Math.abs(this.steer);
    const insideRight = this.steer >= 0;
    const clutchSlip = clamp((u - st.clutchStart) / Math.max(0.01, 1 - st.clutchStart), 0, 1);
    const brakePressure = clamp((u - st.brakeStart) / Math.max(0.01, 1 - st.brakeStart), 0, 1);

    // Grip per track. Wide tracks carry the same weight on more area, so soft
    // ground costs less grip than it does a wheeled car.
    const soft = !!(surface.grass || surface.kind === 'dirt' || surface.kind === 'mud');
    const mu = surface.mu * (soft ? 1 + st.softBonus : 1) * this.elev.normalScale;
    const cap = air ? 0 : mu * this.m * G / 2;
    const gripScale = clamp(this.speed / 1.2, 0, 1);

    // Grousers bite hard against sideways travel, so a tracked machine hardly
    // drifts; rotation is resisted much more gently, which is what lets it
    // pivot inside its own track gauge when one side is braked.
    const capLat = air ? 0 : mu * this.m * G * 0.9;
    const Fy = clamp(-this.m * st.latStiff * vr, -capLat, capLat) * gripScale;

    // Drivetrain: the same torque curve and gearbox as the wheeled cars, but
    // the output turns sprockets rather than wheels.
    this.shiftCut = Math.max(0, this.shiftCut - dt);
    // Reverse is a gearbox ratio like the others: the final drive belongs in it.
    const ratio = (this.gear === -1 ? this.reverseRatio * this.final
      : this.gears[this.gear - 1] * this.final);
    const clutch = Math.min(1, 0.4 + Math.abs(vf) / 1.5);
    let drive = 0;
    if (this.gear === -1 && !this.noReverse) {
      // Brake pedal = reverse throttle. Reverse has no upshift, so the rev
      // limiter sets the top speed from this vehicle's ratio and final drive.
      const limiter = clamp((v.redline - this.rpm) / (v.redline * 0.08), 0, 1);
      drive = -(this.torque(this.rpm) * ratio / this.sprocketRadius) * (input.brake ?? 0)
        * clutch * limiter;
      if (input.throttle > 0 && vf < -0.1) drive += input.throttle * this.m * 2.5;
    } else {
      drive = (this.torque(this.rpm) * ratio / this.sprocketRadius) * input.throttle * clutch
        * (this.shiftCut > 0 ? 0.15 : 1);
    }

    // Clutch-and-brake steering: declutching the inside track hands its engine
    // torque to the outside track, and the steering brake then bleeds off what
    // is left on the inside. The brake is what scrubs speed in a tight turn —
    // declutching alone just makes the vehicle arc round under less power.
    let driveL = drive / 2, driveR = drive / 2;
    const steerBrakeForce = this.m * (
      st.dragInside * clutchSlip + st.brakeForce * brakePressure * brakePressure);
    this.steerBrake = steerBrakeForce;
    let brakeL = 0, brakeR = 0;
    if (insideRight) {
      const freed = driveR * st.clutchCut * clutchSlip;
      driveR -= freed; driveL += freed * st.torqueTransfer;
      brakeR += steerBrakeForce;
    } else {
      const freed = driveL * st.clutchCut * clutchSlip;
      driveL -= freed; driveR += freed * st.torqueTransfer;
      brakeL += steerBrakeForce;
    }

    // Service brakes on both tracks, or the handbrake locking them both.
    const pedal = (this.gear === -1 ? 0 : input.brake) * this.m * 6.5 / 2;
    brakeL += pedal; brakeR += pedal;
    if (input.handbrake) { brakeL += this.m * 3; brakeR += this.m * 3; }

    // Each track's longitudinal force stays inside its own friction circle.
    const vL = vf + this.yaw * this.halfTrack;
    const vR = vf - this.yaw * this.halfTrack;
    const gripAtRest = (speed) => clamp(Math.abs(speed) / 0.3, 0, 1);
    const rollL = Math.sign(vL || vf || 1) * this.rollingResistance * this.m * G / 2;
    const rollR = Math.sign(vR || vf || 1) * this.rollingResistance * this.m * G / 2;
    const brakeF = (brake, trackSpeed) =>
      Math.sign(trackSpeed || vf || 1) * Math.min(brake, Math.abs(trackSpeed) * this.m / dt)
      * gripAtRest(trackSpeed || vf);
    const FL = clamp(driveL - rollL - brakeF(brakeL, vL), -cap, cap);
    const FR = clamp(driveR - rollR - brakeF(brakeR, vR), -cap, cap);

    this.wheelspin = !air && Math.abs(drive) > cap * 2 && input.throttle > 0.1;
    // Slip read-outs are force utilisation: 1 means that track is at its grip
    // limit. They feed the track-audio scrub layer and the HUD warning.
    // A zero grip cap while airborne must not produce NaN here.
    this.trackSlipL = cap > 0 ? clamp(Math.abs(FL) / cap, 0, 1.5) : 0;
    this.trackSlipR = cap > 0 ? clamp(Math.abs(FR) / cap, 0, 1.5) : 0;
    this.slipF = this.trackSlipL * 0.12;
    this.slipR = this.trackSlipR * 0.12;
    this.pivot = u > 0.9 && this.speed < 3 && Math.abs(steerBrakeForce) > 1 ? 1 : 0;

    // Resistance and integration.
    const drag = 0.5 * 1.2 * this.cda * this.speed * this.speed
      + (surface.extraDrag ?? 0) * this.m;
    const Fx = FL + FR - drag * Math.sign(vf || 1);
    const axc = Fx / this.m + this.elev.slopeAccel;
    const ayc = Fy / this.m;
    this.ax += (axc - this.ax) * Math.min(1, dt * 8);

    this.vx += (axc * cos - ayc * sin) * dt;
    this.vy += (axc * sin + ayc * cos) * dt;
    const yawDot = (this.halfTrack * (FL - FR)) / this.Iz
      - st.yawDamp * this.yaw - st.yawDampQuad * this.yaw * Math.abs(this.yaw);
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

    // Engine speed from the sprockets, with the same idle floor and flare as
    // the gearbox cars.
    const sprocketRpm = (Math.abs(vf) / (2 * Math.PI * this.sprocketRadius)) * 60 * ratio;
    this.rpm = Math.max(v.idleRpm, Math.min(v.redline, sprocketRpm));
    if (this.wheelspin) this.rpm = Math.max(this.rpm, v.idleRpm + input.throttle * 1000);
    if (Math.abs(vf) < 1 && this.gear !== -1) {
      this.rpm = Math.max(this.rpm, v.idleRpm + input.throttle * 600);
    }

    this.skid = !air && gripScale > 0.5 && (
      this.pivot > 0 ||
      brakePressure > 0.5 && this.speed > 2 ||
      this.wheelspin ||
      (soft && this.speed > 4)
    );
  }

  // Continuous contact patches: mark both ends of both tracks so the drive
  // scene stamps two clean bands rather than four round wheel prints.
  trackMarkPositions() {
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    const out = [];
    for (const side of [-1, 1]) {
      for (const along of [-this.halfContact, this.halfContact]) {
        const ox = along * cos - side * this.halfTrack * sin;
        const oy = along * sin + side * this.halfTrack * cos;
        out.push([this.x + ox, this.y + oy]);
      }
    }
    return out;
  }

  // CarPhysics-compatible aliases: DriveScene uses these for skid marks and
  // they need no branch once the tracks return their contact patches.
  rearWheelPositions() { return this.trackMarkPositions(); }
  frontWheelPositions() { return this.trackMarkPositions(); }
  drivenWheelPositions() { return this.trackMarkPositions(); }
}
