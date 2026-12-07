// Towing a utility trailer. Unlike the rope models in TowPlane/TowWreck, a
// trailer is an articulated body: its hitch eye rides on the tug's rear point
// and its single axle follows. The heading lags behind in a turn and folds
// toward the car when reversing, so jackknifing is emergent, not scripted.
// Pure 2D, no Phaser: the same step runs in the browser and test/trailer.mjs.

export const TRAILER_TOW = Object.freeze({
  tugOffset: 2.2,     // m from the car centre to its rear hitch point
  hitchLength: 2.35,  // m from the hitch eye to the axle (art-measured default)
  maxAngle: 1.1,      // rad the drawbar can fold before it stops jackknifing
  maxTurnRate: 3.5,   // rad/s cap keeps a short trailer stable at any dt
  attachSpeed: 4,     // m/s: you must creep up to hook it
  reach: 8,           // m from the axle to hook up
  foldDrag: 3.0,      // m/s² of scrub at full fold
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function createTrailer({
  id = 'utility', x = 0, y = 0, heading = 0,
  hitchLength = TRAILER_TOW.hitchLength, cargo = null,
} = {}) {
  return {
    id, x, y, heading, hitchLength,
    speed: 0, hitched: false, cargo,
  };
}

// Put the trailer back at a parking pose, unhitched and empty.
export function parkTrailer(trailer, x, y, heading = trailer?.heading ?? 0) {
  if (!trailer) return false;
  Object.assign(trailer, {
    x, y, heading, speed: 0, hitched: false, cargo: null,
  });
  return true;
}

// Hook up only when close and slow: the hitch eye is a physical thing, not a
// key you can tap at 100 km/h.
export function hookTrailer(trailer, tug, reach = TRAILER_TOW.reach) {
  if (!trailer || trailer.hitched) return false;
  if (Math.hypot(tug.x - trailer.x, tug.y - trailer.y) > reach) return false;
  if ((tug.speed ?? 0) > TRAILER_TOW.attachSpeed) return false;
  trailer.hitched = true;
  trailer.speed = 0;
  return true;
}

export function unhookTrailer(trailer) {
  if (!trailer?.hitched) return false;
  trailer.hitched = false;
  trailer.speed = 0;
  return true;
}

// The trailer bed is the cargo slot: one crate at a time, addressed by id.
export function loadTrailer(trailer, crateId) {
  if (!trailer || !crateId || trailer.cargo) return false;
  trailer.cargo = crateId;
  return true;
}

export function unloadTrailer(trailer) {
  const cargo = trailer?.cargo ?? null;
  if (trailer) trailer.cargo = null;
  return cargo;
}

// Hitch eye in world metres: the tug's rear point.
export function hitchPoint(tug) {
  return {
    x: tug.x - Math.cos(tug.heading) * TRAILER_TOW.tugOffset,
    y: tug.y - Math.sin(tug.heading) * TRAILER_TOW.tugOffset,
  };
}

// One fixed-step update. `tug` needs x, y, heading and vx/vy. Returns the fold
// scrub (m/s² of drag the caller can bleed off the car): straight running is
// free, a jackknifed drawbar drags hard.
export function stepTrailer(trailer, dt, tug) {
  if (!trailer?.hitched) {
    if (trailer) trailer.speed = 0;
    return 0;
  }
  dt = clamp(dt ?? 0, 0, 0.05);
  const hitch = hitchPoint(tug);
  const along = (tug.vx ?? 0) * Math.cos(tug.heading)
    + (tug.vy ?? 0) * Math.sin(tug.heading);

  // Kinematic drawbar: the axle trails the hitch, so the heading turns toward
  // the tug in proportion to forward speed. Reverse flips the sign and folds.
  let rel = angleDiff(tug.heading, trailer.heading);
  const rate = clamp((along / trailer.hitchLength) * Math.sin(rel),
    -TRAILER_TOW.maxTurnRate, TRAILER_TOW.maxTurnRate);
  trailer.heading += rate * dt;

  // Stop the fold before the drawbar can reach the body: past this angle the
  // trailer is dragged sideways instead of rotating any further.
  rel = angleDiff(tug.heading, trailer.heading);
  if (Math.abs(rel) > TRAILER_TOW.maxAngle) {
    trailer.heading = tug.heading - Math.sign(rel) * TRAILER_TOW.maxAngle;
  }
  rel = angleDiff(tug.heading, trailer.heading);

  trailer.x = hitch.x - Math.cos(trailer.heading) * trailer.hitchLength;
  trailer.y = hitch.y - Math.sin(trailer.heading) * trailer.hitchLength;
  trailer.speed = Math.abs(along * Math.cos(rel));
  return Math.abs(Math.sin(rel)) * TRAILER_TOW.foldDrag;
}
