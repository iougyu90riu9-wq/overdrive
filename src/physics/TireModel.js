// Stateful tire compound model for the functional tire mods in src/data/mods.js.
// Only cars with a `physics.tire` spec use it; every stock car stays on the
// fixed grip of the original semi-sim model. Temperature and wear are tracked
// per axle from slip angle, brake work and speed, and scale the grip each axle
// can use inside the physics friction circles.

const AMBIENT = 20;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class TireModel {
  constructor(spec) {
    this.spec = spec;
    this.target = spec.temp ?? 95;
    this.reset();
  }

  reset() {
    this.tempF = AMBIENT;
    this.tempR = AMBIENT;
    this.wearF = 1;
    this.wearR = 1;
    this.surfaceMu = 1;
  }

  setSurface(mu) { this.surfaceMu = mu; }

  // Grip fraction relative to a fully warm tire of this compound: cold tires
  // give `coldGrip` at ambient, reach full grip near the operating window and
  // fall off again if overheated. Wear never removes more than 30% of grip.
  condition(temp, wear) {
    const cold = this.spec.coldGrip ?? 0.75;
    const warm = clamp(temp / (this.target * 0.85), 0, 1);
    const heat = cold + (1 - cold) * warm;
    const over = temp > this.target * 1.3
      ? clamp(1 - (temp / this.target - 1.3) * 0.5, 0.7, 1) : 1;
    return clamp(heat * (0.7 + 0.3 * wear) * over, 0.3, 1);
  }

  get wetFactor() {
    // Tarmac is ~0.8; grass, mud and dirt are at or below ~0.6.
    return this.surfaceMu < 0.65 ? (this.spec.wetBonus ?? 1) : 1;
  }

  get front() { return this.condition(this.tempF, this.wearF) * this.wetFactor; }
  get rear() { return this.condition(this.tempR, this.wearR) * this.wetFactor; }
  // Per-wheel physics uses one getter for all four corners; the condition is
  // symmetric within a tire, so front/rear only differ by position.
  get effectiveGrip() { return (this.spec.grip ?? 1) * this.front; }
  get cold() { return Math.min(this.tempF, this.tempR) < this.target * 0.7; }

  update(dt, s) {
    const rate = this.spec.warmRate ?? 1;
    const wearRate = this.spec.wearRate ?? 1;
    const heatFor = (temp, slip, brake, load) => {
      const target = AMBIENT
        + Math.min(1, s.speed / 22) * (this.target - AMBIENT)
        + Math.min(1.5, slip * 6) * 18
        + Math.min(1, brake / ((load || 1) * 1.2)) * 22;
      return temp + (target - temp) * Math.min(1, dt * 0.22 * rate);
    };
    this.tempF = heatFor(this.tempF, s.slipF, s.brakeF, s.loadF);
    this.tempR = heatFor(this.tempR, s.slipR, s.brakeR, s.loadR);

    const wearFor = (wear, slip, brake) => clamp(wear
      - wearRate * (0.3 + slip * 9 + Math.min(1, brake / 5000)) * s.speed * dt * 1.2e-5, 0, 1);
    this.wearF = wearFor(this.wearF, s.slipF, s.brakeF);
    this.wearR = wearFor(this.wearR, s.slipR, s.brakeR);
  }
}
