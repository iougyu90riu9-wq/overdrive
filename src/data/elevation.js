// Overdrive elevation zone — a self-contained 300 x 300 m block on the north
// grid (x 900..1200, y -300..0). It is deliberately isolated from the ring,
// traffic loops, village, lake and fields: everything outside returns flat
// ground, so the existing flat-world systems and headless tests are untouched.
//
// Pure data + queries, no Phaser. Validation lives in test/elevation.mjs.
// Heights are metres; slopes are dh/dx, dh/dy (dimensionless grade components).
// The east port district is a second isolated zone: its carrier deck and
// vehicle gangway use the same deck model, but the countryside stays flat.

import { ZONE as PORT_ZONE, DECKS as PORT_DECKS } from './port.js';
import { isEuropeMap } from './activeMap.js';

export const ZONE = { minX: 900, minY: -300, maxX: 1200, maxY: 0 };

// How far above the current height a deck may be and still be snapped onto.
// Small enough that a car cannot be teleported onto a bridge from below, but
// large enough to follow a rising ramp between physics substeps.
const STEP_TOL = 0.4;
// A deck this close to the wheels is a step/ramp the car can climb, not an
// overhead obstacle. Anything higher and within vehicle height is a ceiling.
const STEP_UP = 0.5;
export const DECK_THICKNESS = 0.35;

export const FLAT = Object.freeze({ z: 0, slopeX: 0, slopeY: 0, kind: 'flat', deckId: null });

export function inZone(x, y, pad = 0) {
  // The Europe map is its own world: the countryside's hills and bridges have
  // no business appearing in the middle of the continent.
  if (isEuropeMap()) return false;
  const main = x > ZONE.minX - pad && x < ZONE.maxX + pad
    && y > ZONE.minY - pad && y < ZONE.maxY + pad;
  const port = x > PORT_ZONE.minX - pad && x < PORT_ZONE.maxX + pad
    && y > PORT_ZONE.minY - pad && y < PORT_ZONE.maxY + pad;
  return main || port;
}

// Smooth, compact hills: a raised cosine is exactly zero (with zero gradient)
// at the ellipse boundary, so there is never a cliff at the edge of a hill —
// nor at the edge of the zone, since every ellipse sits inside it.
export const HILLS = [
  { cx: 1030, cy: -140, h: 5.5, rx: 110, ry: 80 },
  { cx: 1130, cy: -55, h: 3.2, rx: 65, ry: 55 },
];

export function terrainHeight(x, y) {
  if (!inZone(x, y)) return 0;
  let h = 0;
  for (const b of HILLS) {
    const nx = (x - b.cx) / b.rx, ny = (y - b.cy) / b.ry;
    const d2 = nx * nx + ny * ny;
    if (d2 >= 1) continue;
    h += b.h * 0.5 * (1 + Math.cos(Math.PI * Math.sqrt(d2)));
  }
  return h;
}

// Central differences: hills are smooth, so a half-metre probe is plenty and
// keeps the query independent of how the hill data is authored.
export function terrainSlope(x, y) {
  if (!inZone(x, y, 1)) return { x: 0, y: 0 };
  const e = 0.5;
  return {
    x: (terrainHeight(x + e, y) - terrainHeight(x - e, y)) / (2 * e),
    y: (terrainHeight(x, y + e) - terrainHeight(x, y - e)) / (2 * e),
  };
}

// Elevated road decks. Each point is [x, y, z]; z is the road surface height.
// A deck that simply ends is a ramp lip: the ground drops away beneath the
// car and the jump falls out of the geometry instead of a launch script.
export const DECKS = [
  {
    id: 'hill-road', width: 8,
    pts: [
      [910, -235, 0], [950, -215, 1.8], [1000, -185, 4.2], [1045, -160, 5.0],
      [1090, -140, 3.4], [1135, -118, 1.6], [1190, -95, 0],
    ],
  },
  {
    id: 'bridge', width: 8,
    pts: [
      [1120, -292, 0], [1120, -250, 3.0], [1120, -200, 4.6], [1120, -140, 5.2],
      [1120, -80, 4.8], [1120, -30, 2.4], [1120, -8, 0],
    ],
  },
  {
    id: 'jump-ramp', width: 7,
    pts: [
      [968, -20, 0], [968, -60, 1.0], [968, -105, 2.2], [968, -145, 3.2],
      [968, -158, 3.2], [968, -166, 5.2], // the short steep kick is the lip
    ],
  },
  ...PORT_DECKS,
];

// A point may carry a fourth value, its width in metres there. Decks without
// one keep the constant deck.width; the hull deck uses it to taper to its tips.
const widthAt = (p, deck) => p[3] ?? deck.width;

// Flatten each polyline into segments with a precomputed grade vector, so the
// per-frame query is just a projection onto a handful of short lines.
const DECK_SEGMENTS = DECKS.map((deck) => ({
  ...deck,
  segs: deck.pts.slice(0, -1).map((a, i) => {
    const b = deck.pts[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const grade = (b[2] - a[2]) / len;
    return { x1: a[0], y1: a[1], z1: a[2], x2: b[0], y2: b[1], z2: b[2],
      dx, dy, len, slopeX: grade * dx / len, slopeY: grade * dy / len,
      w1: widthAt(a, deck), w2: widthAt(b, deck) };
  }),
  maxZ: Math.max(...deck.pts.map((p) => p[2])),
  maxWidth: Math.max(...deck.pts.map((p) => widthAt(p, deck))),
  minX: Math.min(...deck.pts.map((p) => p[0])), maxX: Math.max(...deck.pts.map((p) => p[0])),
  minY: Math.min(...deck.pts.map((p) => p[1])), maxY: Math.max(...deck.pts.map((p) => p[1])),
}));

// `pad` extends the footprint along the direction of travel only (approaching
// a ramp end), never sideways — widening it sideways would capture a car
// driving *beside* a bridge and lift it onto the deck.
function closestOnDeck(deck, x, y, pad = 0) {
  let best = null;
  for (const s of deck.segs) {
    const along = ((x - s.x1) * s.dx + (y - s.y1) * s.dy) / (s.len * s.len || 1);
    const over = pad / s.len;
    const t = Math.max(-over, Math.min(1 + over, along));
    const px = s.x1 + s.dx * t, py = s.y1 + s.dy * t;
    const dist = Math.hypot(x - px, y - py);
    const half = (s.w1 + (s.w2 - s.w1) * Math.max(0, Math.min(1, t))) / 2 + 0.3;
    if (dist > half || (best && dist >= best.dist)) continue;
    best = {
      dist,
      z: s.z1 + (s.z2 - s.z1) * Math.max(0, Math.min(1, t)),
      slopeX: s.slopeX, slopeY: s.slopeY,
    };
  }
  return best;
}

// Pick the highest drivable surface at or just below the car. Querying with
// the car's current height is what keeps a bridge from grabbing a car passing
// underneath it, while still letting a falling car land on the deck.
// `pad` widens the query to the car's collision footprint: a car whose body
// is just touching a deck should be registered on it (and drawn above it)
// rather than still reading as terrain while the road's end cap covers it.
export function groundAt(x, y, currentZ = Infinity, pad = 0) {
  if (!inZone(x, y, pad)) return FLAT;
  const slope = terrainSlope(x, y);
  let best = { z: terrainHeight(x, y), slopeX: slope.x, slopeY: slope.y, kind: 'terrain', deckId: null };
  for (const deck of DECK_SEGMENTS) {
    const bound = deck.maxWidth / 2 + pad + 1; // cheap prefilter only
    if (x < deck.minX - bound || x > deck.maxX + bound
      || y < deck.minY - bound || y > deck.maxY + bound) continue;
    const hit = closestOnDeck(deck, x, y, pad);
    // At a deck's start/end its height meets the terrain exactly. Prefer the
    // deck in that tie so a car entering the ramp is registered as being on
    // it (and therefore drawn above it) rather than behind its first cap.
    const tie = best.deckId === null && hit && hit.z >= best.z - 0.3;
    if (!hit || hit.z > currentZ + STEP_TOL
      || !(hit.z > best.z || tie)) continue;
    best = { z: hit.z, slopeX: hit.slopeX, slopeY: hit.slopeY, kind: 'road', deckId: deck.id };
  }
  return best;
}

// Decks that end at the same point form one continuous route: a ramp leading
// onto a raised deck is not a ceiling over that deck. Without this, the ship
// ramp under the carrier's overlapping hull reads as a 1.5 m slab above the
// car, stalls it and drops it into the basin just before the deck.
const CONNECT_EPS = 0.5;
// An end of one deck can meet the *middle* of another: the gangway finishes at
// the carrier's centreline, halfway along its hull deck. Test ends against
// segments, not just against authored stations.
function decksMeet(a, b) {
  const touches = (from, to) => from.pts.some((p) => to.segs.some((s) => {
    const along = ((p[0] - s.x1) * s.dx + (p[1] - s.y1) * s.dy) / (s.len * s.len || 1);
    if (along < -0.02 || along > 1.02) return false;
    const t = Math.max(0, Math.min(1, along));
    const px = s.x1 + s.dx * t, py = s.y1 + s.dy * t;
    const half = (s.w1 + (s.w2 - s.w1) * t) / 2 + 0.3;
    return Math.hypot(p[0] - px, p[1] - py) <= half
      && Math.abs(p[2] - (s.z1 + (s.z2 - s.z1) * t)) < CONNECT_EPS;
  }));
  return touches(a, b) || touches(b, a);
}
const CONNECTED_DECKS = new Map(DECK_SEGMENTS.map((deck) => [
  deck.id,
  new Set(DECK_SEGMENTS.filter((other) => other !== deck && decksMeet(deck, other))
    .map((other) => other.id)),
]));

// A deck whose underside is inside the vehicle's height is a ceiling, not a
// surface to climb onto. Small steps at deck ends stay ramps; anything higher
// that the car's roof would hit is reported so the caller can stop the car
// instead of letting groundAt snap it through to the top.
export function ceilingAt(x, y, z, height = 1.5, pad = 0) {
  if (!inZone(x, y, pad)) return null;
  const onDeck = groundAt(x, y, z, pad).deckId;
  let best = null;
  for (const deck of DECK_SEGMENTS) {
    // A connected ramp still carrying the car is the way onto this deck.
    if (onDeck && CONNECTED_DECKS.get(deck.id)?.has(onDeck)) continue;
    const bound = deck.maxWidth / 2 + pad + 1; // cheap prefilter only
    if (x < deck.minX - bound || x > deck.maxX + bound
      || y < deck.minY - bound || y > deck.maxY + bound) continue;
    const hit = closestOnDeck(deck, x, y, pad);
    if (!hit || hit.z <= z + STEP_UP) continue; // a low edge is a climbable step
    const underside = hit.z - DECK_THICKNESS;
    if (underside > z + height) continue; // enough headroom, no contact
    if (!best || underside < best.z) best = { z: underside, deckId: deck.id, deckZ: hit.z };
  }
  return best;
}

// Ground pick with underside awareness: if a ceiling is in contact, lower the
// reference height so the deck above can never be chosen as the road surface.
export function groundAndCeiling(x, y, z, height = 1.5, pad = 0) {
  const ceiling = ceilingAt(x, y, z, height, pad);
  const queryZ = ceiling ? Math.min(z, ceiling.z - height - STEP_TOL) : z;
  return { ground: groundAt(x, y, queryZ, pad), ceiling };
}

// Render tiers for the decks, ordered by height. A car on a lower road must
// draw above that road's whole tier (including its joint caps) while staying
// below a taller bridge crossing it.
const ORDERED_DECKS = [...DECK_SEGMENTS].sort((a, b) => a.maxZ - b.maxZ);
export const DECK_TIERS = new Map(ORDERED_DECKS.map((d, i) => [d.id, 5.1 + i * 0.1]));

export function carDrawDepth(ground, z) {
  return ground && ground.deckId
    ? DECK_TIERS.get(ground.deckId) + 0.01
    : 5 + z * 0.02 + 0.01;
}

// Grade along a heading: positive means uphill. Used by the HUD and tests.
export function gradeAlong(ground, heading) {
  return ground.slopeX * Math.cos(heading) + ground.slopeY * Math.sin(heading);
}

export const ELEV_ROAD = Object.freeze({ mu: 0.8, extraDrag: 0, grass: false, kind: 'road' });

// The scene resolves this instead of the flat surfaceAt() for the player car.
export function elevatedSurface(worldSurface, ground) {
  return ground.kind === 'road' ? ELEV_ROAD : worldSurface;
}
