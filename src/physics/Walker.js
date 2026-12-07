// Top-down on-foot movement for the humie sprites in Assets/humie/.
//
// Walking is deliberately simpler than the car models: no tires, no load
// transfer, just direct velocity control with a short ramp so taps don't feel
// like teleports. Heading eases toward the direction of travel and the stride
// phase advances with distance, so the two leg frames swap at the same cadence
// no matter what the frame rate is. Pure module (no Phaser) so it can be
// validated headlessly like the drivetrain models.

export const WALK = {
  speed: 3.4,       // m/s, brisk walk (~12 km/h)
  sprintSpeed: 6.2, // m/s with SHIFT held (~22 km/h)
  accel: 22,        // m/s^2 reaching a target velocity
  sprintAccel: 30,  // snappier pull while sprinting
  drag: 16,         // m/s^2 shedding it when the keys are released
  turnRate: 11,     // rad/s of heading correction
  stride: 0.9,      // metres per full left/right leg cycle
  sprintStride: 1.1,// longer stride so the leg frames keep up at a run
  radius: 0.3,      // collision circle, metres
  enterGap: 0.85,   // max distance from the car body to climb in, metres
};

function approach(v, target, maxStep) {
  const d = target - v;
  return Math.abs(d) <= maxStep ? target : v + Math.sign(d) * maxStep;
}

function turnToward(from, to, maxStep) {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return Math.abs(d) <= maxStep ? to : from + Math.sign(d) * maxStep;
}

export class Walker {
  constructor(x = 0, y = 0, heading = 0) {
    this.reset(x, y, heading);
  }

  reset(x, y, heading) {
    this.x = x; this.y = y; this.heading = heading;
    this.vx = 0; this.vy = 0;
    this.phase = 0; this.distance = 0;
    this.sprinting = false;
  }

  // input: { x, y, sprint } — x/y in world axes, -1..1 (x right, y down).
  step(dt, input) {
    if (!(dt > 0)) return;
    let ix = input?.x ?? 0, iy = input?.y ?? 0;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    const sprinting = !!input?.sprint && mag > 0;
    const top = sprinting ? WALK.sprintSpeed : WALK.speed;
    const accel = sprinting ? WALK.sprintAccel : WALK.accel;
    const rate = (mag > 0 ? accel : WALK.drag) * dt;
    this.vx = approach(this.vx, ix * top, rate);
    this.vy = approach(this.vy, iy * top, rate);
    this.sprinting = sprinting && this.speed > WALK.speed + 0.01;

    const dx = this.vx * dt, dy = this.vy * dt;
    this.x += dx; this.y += dy;
    const moved = Math.hypot(dx, dy);
    this.distance += moved;
    this.phase = (this.phase + moved / (this.sprinting ? WALK.sprintStride : WALK.stride)) % 1;
    if (moved > 1e-4) this.heading = turnToward(this.heading, Math.atan2(this.vy, this.vx), WALK.turnRate * dt);
  }

  get speed() { return Math.hypot(this.vx, this.vy); }
  get walking() { return this.speed > 0.25; }

  // 0 = left leg leading (Assets/humie/legs left.png), 1 = right leading.
  get legFrame() { return this.phase < 0.5 ? 0 : 1; }

  // Small vertical bob, zero while standing still.
  get bob() { return this.walking ? Math.sin(this.phase * Math.PI * 2) : 0; }
}

// The parked car is an oriented rectangle, not a circle: its nose and tail
// are much further from the centre than its flanks. Transform the walker into
// car-local axes (along the heading, across it) to measure the gap to that
// footprint. `car` needs { x, y, heading }, `size` is { length, width } in m.
function carAxes(walker, car, size) {
  const cos = Math.cos(car.heading || 0), sin = Math.sin(car.heading || 0);
  const dx = walker.x - car.x, dy = walker.y - car.y;
  const along = dx * cos + dy * sin;
  const across = -dx * sin + dy * cos;
  const halfL = (size?.length ?? 3.3) / 2, halfW = (size?.width ?? 1.5) / 2;
  const ex = along - Math.max(-halfL, Math.min(halfL, along));
  const ey = across - Math.max(-halfW, Math.min(halfW, across));
  return { cos, sin, along, across, halfL, halfW, ex, ey, gap: Math.hypot(ex, ey) };
}

// Distance in metres from the walker's centre to the car body (0 if inside).
// Used both to gate getting in and to decide whether to draw the "in reach"
// prompt on the HUD.
export function carGap(walker, car, size) {
  return carAxes(walker, car, size).gap;
}

// Push the walker out of the car's footprint and kill the inward part of its
// velocity, so it slides along the body instead of passing through it. The car
// itself is never moved — it stays parked exactly where it was left.
// Returns true when a correction was applied.
export function carContact(walker, car, size) {
  const a = carAxes(walker, car, size);
  let nx, ny, depth;
  if (a.gap > 0) {
    if (a.gap >= WALK.radius) return false;
    depth = WALK.radius - a.gap;
    nx = a.ex / a.gap; ny = a.ey / a.gap;
  } else { // centre inside the body: leave through the nearest face
    const dl = a.halfL - Math.abs(a.along), dw = a.halfW - Math.abs(a.across);
    if (dl < dw) { nx = Math.sign(a.along) || 1; ny = 0; depth = dl + WALK.radius; }
    else { nx = 0; ny = Math.sign(a.across) || 1; depth = dw + WALK.radius; }
  }
  // Local outward normal -> world vector.
  const wx = nx * a.cos - ny * a.sin, wy = nx * a.sin + ny * a.cos;
  walker.x += wx * depth; walker.y += wy * depth;
  const vn = walker.vx * wx + walker.vy * wy;
  if (vn < 0) { walker.vx -= vn * wx; walker.vy -= vn * wy; }
  return true;
}
