// Shared 2.5D vertical state for every drivetrain model. The driving physics
// stays planar; this helper adds height above the ground, gravity, air time and
// landing impact. Outside the elevation zone the ground is flat, so all the
// existing behaviour is unchanged (z === 0, never airborne).
//
// Usage in a physics step:
//   this.elev.begin(ground, this.heading, vf);          // slope + normal load
//   ... build Fx/Fy with this.elev.normalScale on grip and slopeAccel on Fx ...
//   ... integrate x / y / heading ...
//   this.elev.integrate(dt, ground);                   // z, air, landing
//   this.elev.endStep();                               // clear one-shot flags

const G = 9.81;
const AIR_EPS = 0.08; // m of separation before a car leaves the surface

export class VerticalDynamics {
  constructor() {
    this.reset();
  }

  reset(z = 0) {
    this.z = z;
    this.vz = 0;
    this.airborne = false;
    this.airTime = 0;
    this.landing = 0; // vertical impact speed of the last touchdown
    this.justLanded = false;
    this.slopeAccel = 0; // m/s^2 along the current heading
    this.normalScale = 1; // cos(slope), applied to tire/track grip caps
    this.launchVz = 0;
    this.surfaceGrade = 0; // grade of the last surface the wheels were on
    this.launchSpeed = 0;
    this.pitch = 0; // visual-only body pitch
  }

  begin(ground, heading, forwardSpeed = 0) {
    // A landing is readable for the whole frame after the substep that caused
    // it; the next step clears the one-shot flag.
    this.justLanded = false;
    const g = ground || { z: 0, slopeX: 0, slopeY: 0 };
    const sx = g.slopeX || 0, sy = g.slopeY || 0;
    const grade = sx * Math.cos(heading) + sy * Math.sin(heading);
    // Component of gravity along the direction of travel: uphill is negative.
    this.slopeAccel = -G * grade;
    // Normal load falls with cos(slope), so grip does too — cresting a hill
    // lightens the car before it actually leaves the surface.
    this.normalScale = Math.max(0.4, 1 / Math.sqrt(1 + sx * sx + sy * sy));
    // Remember the last surface the wheels actually touched. A deck can end
    // between substeps, so the grade at the instant of takeoff would otherwise
    // read as the terrain beyond the lip and the launch velocity would vanish.
    if (!this.airborne && this.z <= (g.z || 0) + 0.4) {
      this.surfaceGrade = grade;
      this.launchSpeed = Math.abs(forwardSpeed);
    }
  }

  integrate(dt, ground) {
    const g = ground || { z: 0, slopeX: 0, slopeY: 0 };
    const gz = g.z || 0;
    if (!this.airborne && this.z > gz + AIR_EPS) {
      // Following the ramp gives the car upward velocity equal to its speed
      // times the grade of the surface it just left — the jump is ballistic,
      // not a scripted impulse.
      this.launchVz = this.launchSpeed * Math.max(0, this.surfaceGrade);
      this.airborne = true;
      this.airTime = 0;
      this.vz = this.launchVz;
    }
    if (this.airborne) {
      this.vz -= G * dt;
      this.z += this.vz * dt;
      this.airTime += dt;
      if (this.z <= gz) {
        this.z = gz;
        this.landing = Math.max(0, -this.vz);
        this.vz = 0;
        this.airborne = false;
        this.justLanded = true;
      }
    } else {
      // Stay glued to the deck/terrain. The smoothing rate is high enough to
      // follow a rising ramp without lagging past the deck-snap tolerance.
      this.z += (gz - this.z) * Math.min(1, dt * 20);
      this.vz = 0;
    }
    const targetPitch = Math.atan(Math.hypot(g.slopeX || 0, g.slopeY || 0));
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 8);
  }
}
