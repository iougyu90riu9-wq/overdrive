// Headlight occlusion geometry. Pure maths in world metres, no Phaser, so the
// ray casts are validated headlessly (test/light-shadows.mjs). DriveScene
// feeds it the colliders already used for physical contact and crops the
// additive beam stamps at the returned distance, so light stops at the first
// solid thing instead of painting over it.
//
// A ray cast against the same shapes the car collides with: top-left boxes
// { x, y, w, h } and centre circles { x, y, r }.

export const BEAM_LENGTH = 9; // m, the visible length of the beam texture
export const BEAM_REACH = 9.5; // m, rays may look a little past the texture
export const POOL_REACH = 2.25; // m, radius of the soft pool at the nose

// Distance along the unit ray (dx, dy) to a circle, or Infinity.
function rayCircle(ox, oy, dx, dy, cx, cy, r) {
  if (!(r > 0)) return Infinity; // a point has no silhouette to block with
  const fx = ox - cx, fy = oy - cy;
  const b = fx * dx + fy * dy;
  const c = fx * fx + fy * fy - r * r;
  if (c < 0) return 0; // the lamp is inside it: the light is swallowed
  const disc = b * b - c;
  if (disc < -1e-9) return Infinity;
  // A grazing ray is a valid hit: clamp the discriminant's rounding noise.
  const t = -b - Math.sqrt(Math.max(0, disc));
  return t >= 0 ? t : Infinity;
}

// Distance along the unit ray to an axis-aligned box, or Infinity.
function rayBox(ox, oy, dx, dy, x0, y0, x1, y1) {
  let tmin = 0, tmax = Infinity;
  if (Math.abs(dx) < 1e-9) {
    if (ox < x0 || ox > x1) return Infinity;
  } else {
    let t1 = (x0 - ox) / dx, t2 = (x1 - ox) / dx;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
  }
  if (Math.abs(dy) < 1e-9) {
    if (oy < y0 || oy > y1) return Infinity;
  } else {
    let t1 = (y0 - oy) / dy, t2 = (y1 - oy) / dy;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
  }
  if (tmin > tmax || tmax < 0) return Infinity;
  return tmin > 0 ? tmin : 0; // starting inside the box: blocked at once
}

// Nearest hit along one ray, never beyond the light's own reach.
export function castRay(light, obstacles, angle, reach = BEAM_REACH) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let best = reach;
  for (const o of obstacles) {
    const t = o.type === 'circle'
      ? rayCircle(light.x, light.y, dx, dy, o.x, o.y, o.r ?? 0)
      : rayBox(light.x, light.y, dx, dy, o.x, o.y,
        o.x + (o.w ?? 0), o.y + (o.h ?? 0));
    if (t < best) best = t;
  }
  return best;
}

// How far the beam gets along the lamp's heading before something blocks it.
export function nearestBlock(light, obstacles, reach = BEAM_REACH) {
  return castRay(light, obstacles, light.heading ?? 0, reach);
}

// The lit part of a lamp's cone as a fan of world points around the lamp:
// even samples across the cone plus the exact silhouette angles of nearby
// blockers (box corners, circle tangents and centres), so a wall corner lands
// exactly on the shadow edge instead of being quantised between two samples.
// Returns points ordered from one cone edge to the other; the polygon
// [lamp, ...points] is star-shaped around the lamp and fills cleanly.
export function visibilityFan(light, obstacles, halfAngle, rays = 20) {
  const base = light.heading ?? 0;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const inCone = (a) => Math.abs(wrap(a - base)) <= halfAngle + 1e-6;
  const angles = [];
  const n = Math.max(2, Math.floor(rays) || 20);
  for (let i = 0; i <= n; i++) {
    angles.push(base - halfAngle + (2 * halfAngle * i) / n);
  }
  for (const o of obstacles) {
    if (o.type === 'circle') {
      const dx = o.x - light.x, dy = o.y - light.y;
      const d = Math.hypot(dx, dy), r = o.r ?? 0;
      if (r <= 0 || d <= r) continue; // a lamp inside is handled by castRay
      const mid = Math.atan2(dy, dx);
      const off = Math.asin(Math.min(1, r / d));
      for (const a of [mid - off, mid, mid + off]) if (inCone(a)) angles.push(a);
    } else {
      const x1 = o.x + (o.w ?? 0), y1 = o.y + (o.h ?? 0);
      for (const [cx, cy] of [[o.x, o.y], [x1, o.y], [o.x, y1], [x1, y1]]) {
        const a = Math.atan2(cy - light.y, cx - light.x);
        if (inCone(a)) angles.push(a);
      }
    }
  }
  angles.sort((a, b) => wrap(a - base) - wrap(b - base));
  const pts = [];
  let last = -Infinity;
  for (const a of angles) {
    const rel = wrap(a - base);
    if (rel - last < 1e-4) continue; // two blockers on the same line
    last = rel;
    // Never let the fan collapse to nothing: a lamp right against a wall (or
    // briefly inside its padded collider as the car turns) keeps a small
    // stub of light instead of flickering off.
    const t = Math.max(0.35, castRay(light, obstacles, a, BEAM_REACH));
    pts.push({ x: light.x + Math.cos(a) * t, y: light.y + Math.sin(a) * t });
  }
  return pts;
}

// Shortest clear distance in any direction: the pool at the nose shrinks to
// stay off a wall it would otherwise spill over.
export function clearRadius(light, obstacles, reach = POOL_REACH, rays = 8) {
  let best = reach;
  const n = Math.max(4, Math.floor(rays) || 8);
  for (let i = 0; i < n; i++) {
    const angle = (light.heading ?? 0) + (i * 2 * Math.PI) / n;
    best = Math.min(best, castRay(light, obstacles, angle, reach));
    if (best <= 0) break;
  }
  return best;
}
