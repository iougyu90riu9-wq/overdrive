// Pushback towing — a pure 2D spring-damper link between the player's car and
// a parked aircraft's nose gear. No flight model and no Phaser: the same step
// runs in the browser and in test/tow.mjs. The plane is a trailing body: tension
// pulls it towards the tug's rear, its heading relaxes toward the rope, and
// lateral scrub plus rolling drag slow it down. Yank the rope and it snaps.

import { PLANES, TOW_STANDS, planeById, nearHitch, standScore } from '../data/airfield.js';

export const TOW = Object.freeze({
  rope: 7,          // m from the tug's rear to the plane's nose gear
  tugOffset: 2.2,   // m from the car centre to its rear tow point
  spring: 3.2,      // m/s² of pull per metre of stretch
  damping: 2.6,     // m/s² per m/s of relative speed
  rollDrag: 0.9,    // m/s² while rolling on the apron
  brakeDrag: 3.0,   // m/s² once the rope is slack
  maxSpeed: 9,      // m/s on the apron
  turnRate: 1.1,    // rad/s at full tension
  breakGap: 9,      // m past the rope length before the link snaps
  attachSpeed: 3,   // m/s: you must creep up to the nose gear
  reach: 6,         // m from the hitch to hook up
  radius: 4.2,      // m collider while parked
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function createTowState() {
  const planes = {};
  for (const p of PLANES) {
    planes[p.id] = { id: p.id, x: p.x, y: p.y, heading: p.heading, speed: 0 };
  }
  return { planes, stands: TOW_STANDS, activeId: null, tension: 0, broke: false, scoredId: null };
}

export function resetPlane(tow, id) {
  const def = planeById(id);
  if (!def || !tow.planes[id]) return false;
  Object.assign(tow.planes[id], { x: def.x, y: def.y, heading: def.heading, speed: 0 });
  if (tow.activeId === id) tow.activeId = null;
  tow.tension = 0;
  tow.scoredId = null;
  return true;
}

export function tryAttach(tow, x, y, speed = 0) {
  if (tow.activeId || speed > TOW.attachSpeed) return null;
  const plane = nearHitch(x, y, TOW.reach);
  if (!plane) return null;
  tow.activeId = plane.id;
  tow.tension = 0;
  tow.broke = false;
  tow.scoredId = null;
  return plane;
}

export function detach(tow) {
  if (!tow.activeId) return false;
  tow.activeId = null;
  tow.tension = 0;
  return true;
}

function tugRear(tug) {
  return {
    x: tug.x - Math.cos(tug.heading) * TOW.tugOffset,
    y: tug.y - Math.sin(tug.heading) * TOW.tugOffset,
  };
}

// One fixed-step update. `tug` needs x, y, heading and vx/vy. Returns the
// pull, so the caller can bleed a little speed off the car under load.
export function stepTow(tow, dt, tug) {
  if (!tow.activeId) {
    tow.tension = 0;
    for (const p of Object.values(tow.planes)) {
      p.speed = Math.max(0, p.speed - TOW.brakeDrag * dt);
    }
    return 0;
  }
  const plane = tow.planes[tow.activeId];
  const def = planeById(plane.id);
  const rear = tugRear(tug);
  const hx = plane.x + Math.cos(plane.heading) * def.noseOffset;
  const hy = plane.y + Math.sin(plane.heading) * def.noseOffset;
  const dx = rear.x - hx, dy = rear.y - hy;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const ux = dx / dist, uy = dy / dist;
  const gap = dist - TOW.rope;
  if (gap > TOW.breakGap) {
    tow.broke = true;
    detach(tow);
    return 0;
  }

  const tugAlong = (tug.vx ?? 0) * Math.cos(tug.heading) + (tug.vy ?? 0) * Math.sin(tug.heading);
  const rel = tugAlong - plane.speed;
  const pull = Math.max(0, gap * TOW.spring + rel * TOW.damping);
  tow.tension = pull;

  // The nose gear steers towards the rope; a yank turns faster than a creep.
  const target = Math.atan2(uy, ux);
  const rate = TOW.turnRate * clamp(pull / 3, 0.15, 1);
  const turn = clamp(angleDiff(target, plane.heading), -rate * dt, rate * dt);
  plane.heading += turn;

  // Scrub: a plane dragged sideways loses more speed than one rolling straight.
  const slip = Math.abs(angleDiff(plane.heading, target));
  const drag = TOW.rollDrag + slip * 1.6;
  plane.speed = clamp(plane.speed + (pull - drag) * dt, 0, TOW.maxSpeed);
  plane.x += Math.cos(plane.heading) * plane.speed * dt;
  plane.y += Math.sin(plane.heading) * plane.speed * dt;
  return pull;
}

// Nearest marked stand with its score; 'ok' requires a near stop.
export function towStandResult(tow) {
  let best = null;
  for (const p of Object.values(tow.planes)) {
    for (const s of (tow.stands ?? [])) {
      const r = standScore(p, s);
      if (!best || r.distance < best.r.distance) best = { plane: p, stand: s, r };
    }
  }
  return best;
}
