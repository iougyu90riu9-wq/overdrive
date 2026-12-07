// Towing a dead car home. Same idea as the aircraft pushback in TowPlane.js: a
// pure 2D spring-damper rope between the player's car and the wreck's front
// bumper, with the wreck as a trailing body. No Phaser, so the same step runs
// in the browser and in test/wreck-tow.mjs. The wreck steers toward the rope,
// scrubs speed when dragged sideways, and the link snaps on a hard yank.

export const WRECK_TOW = Object.freeze({
  rope: 5.5,        // m from the tug's rear to the wreck's front bumper
  tugOffset: 2.2,   // m from the car centre to its rear tow point
  spring: 3.4,      // m/s² of pull per metre of stretch
  damping: 2.8,     // m/s² per m/s of relative speed
  rollDrag: 1.1,    // m/s² while rolling
  brakeDrag: 3.4,   // m/s² once the rope is slack
  maxSpeed: 12,     // m/s: a towed wreck is not a race car
  turnRate: 1.4,    // rad/s at full tension
  breakGap: 8,      // m past the rope length before the link snaps
  attachSpeed: 4,   // m/s: you must creep up to hook it
  reach: 12,        // m from the wreck centre to hook up (rope + bumper)
  deliverReach: 14, // m from the garage door counts as delivered
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function createWreck({ id, x, y, heading = 0, nose = 1.8, condition = 'rough' }) {
  return { id, x, y, heading, nose, condition, speed: 0, hitched: false, broke: false };
}

export function parkWreck(wreck, x, y, heading = wreck.heading) {
  if (!wreck) return false;
  Object.assign(wreck, { x, y, heading, speed: 0, hitched: false, broke: false });
  return true;
}

export function tryAttachWreck(wreck, tug, reach = WRECK_TOW.reach) {
  if (!wreck || wreck.hitched) return false;
  if (Math.hypot(tug.x - wreck.x, tug.y - wreck.y) > reach) return false;
  if ((tug.speed ?? 0) > WRECK_TOW.attachSpeed) return false;
  wreck.hitched = true;
  wreck.speed = 0;
  wreck.broke = false;
  return true;
}

export function detachWreck(wreck) {
  if (!wreck?.hitched) return false;
  wreck.hitched = false;
  wreck.speed = 0;
  return true;
}

// One fixed-step update. `tug` needs x, y, heading and vx/vy. Returns the pull,
// so the caller can bleed a little speed off the car under load.
export function stepWreckTow(wreck, dt, tug) {
  if (!wreck?.hitched) return 0;
  const rearX = tug.x - Math.cos(tug.heading) * WRECK_TOW.tugOffset;
  const rearY = tug.y - Math.sin(tug.heading) * WRECK_TOW.tugOffset;
  const hx = wreck.x + Math.cos(wreck.heading) * wreck.nose;
  const hy = wreck.y + Math.sin(wreck.heading) * wreck.nose;
  const dx = rearX - hx, dy = rearY - hy;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const ux = dx / dist, uy = dy / dist;
  const gap = dist - WRECK_TOW.rope;
  if (gap > WRECK_TOW.breakGap) {
    wreck.broke = true;
    wreck.hitched = false;
    return 0;
  }

  const tugAlong = (tug.vx ?? 0) * Math.cos(tug.heading) + (tug.vy ?? 0) * Math.sin(tug.heading);
  const rel = tugAlong - wreck.speed;
  const pull = Math.max(0, gap * WRECK_TOW.spring + rel * WRECK_TOW.damping);

  // The wreck's nose follows the rope: a yank turns it faster than a creep.
  const target = Math.atan2(uy, ux);
  const rate = WRECK_TOW.turnRate * clamp(pull / 3, 0.15, 1);
  wreck.heading += clamp(angleDiff(target, wreck.heading), -rate * dt, rate * dt);

  // Sideways scrub: dragging a car crab-wise costs more than rolling it straight.
  const slip = Math.abs(angleDiff(wreck.heading, target));
  const drag = (gap < 0 ? WRECK_TOW.brakeDrag : WRECK_TOW.rollDrag) + slip * 1.8;
  wreck.speed = clamp(wreck.speed + (pull - drag) * dt, 0, WRECK_TOW.maxSpeed);
  wreck.x += Math.cos(wreck.heading) * wreck.speed * dt;
  wreck.y += Math.sin(wreck.heading) * wreck.speed * dt;
  return pull;
}

// The wreck is home when it is near the garage door, slow, and the tug is too.
export function wreckDelivered(wreck, tug, garage, reach = WRECK_TOW.deliverReach) {
  return !!wreck && !!garage
    && Math.hypot(wreck.x - garage.x, wreck.y - garage.y) <= reach
    && wreck.speed < 2 && (tug?.speed ?? 0) < 2;
}
