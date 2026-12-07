// Lightweight AI traffic. Deliberately NOT CarPhysics + Autopilot: running
// eight physics substeps and a 336-point nearest-track scan per car per frame
// is exactly how you lose FPS. Traffic is kinematic — cars advance by arc
// length along precomputed loops, with curvature speed caps sampled from a
// lookup table and cheap car-following gaps. Nothing here touches Phaser or
// the DOM, so the whole system is headless-testable in Node.
//
// Cost per frame: O(n log n) with n in the low teens (a sort per loop, a
// binary search per car). Cars more than ~150 m from the observer update at ~10 Hz instead
// of every frame; rendering adds one shared, view-culled Image per car.
// A hard player impact can promote a car into a cheap 'free' slide (below),
// bounded to maxFree cars, so you can shunt traffic into a drift without ever
// running a second CarPhysics instance. Corners, junction slow zones, safe
// overtaking windows and signal timings are baked into each path once; the
// frame loop only reads a Uint8Array by index. Path queries write into reused
// scratch objects and gaps use preallocated buckets, so stepping allocates
// nothing; an accumulator drives the simulation in fixed 1/60 s ticks. A reused
// spatial grid answers collision/proximity queries and a visible-car budget
// caps the number of posed sprites if the count ever grows past 12.

import { buildTrack } from '../data/track.js';
import { JUNCTIONS, ROUNDABOUTS } from '../data/world.js';
import { capsuleContact } from './contact.js';

export const TRAFFIC_COUNT = 12;
export const TRAFFIC_STEP = 1 / 60; // fixed simulation tick; rendering may vary
// The default fleet varies a little run to run; an explicit count still wins.
const COUNT_SPREAD = 2;

// Model roster. Each entry carries a few muted period colors; a car picks one
// at spawn, so the same model can appear in different paint in one run. Every
// combination is still baked once and cached by the renderer.
export const TRAFFIC_MODELS = [
  {
    sprite: 'maluch', length: 3.054, width: 1.38, mass: 600, spriteWidthPx: 596,
    color: 0xb9a47d, colors: [0xb9a47d, 0xa85646, 0x7d9c96, 0xd8d2c4],
  },
  {
    sprite: 'trabant', length: 3.555, width: 1.51, mass: 750, spriteWidthPx: 640,
    color: 0x7d9c96, colors: [0x7d9c96, 0xb9a47d, 0x8fa6c4, 0xd8d2c4],
  },
  {
    sprite: 'fiat-500', length: 2.97, width: 1.32, mass: 650, spriteWidthPx: 640,
    color: 0xa85646, colors: [0xa85646, 0xcac3ad, 0x78866c, 0x6f8fb0],
  },
  {
    sprite: 'syrena-100', length: 4.03, width: 1.53, mass: 850, spriteWidthPx: 623,
    color: 0xcac3ad, colors: [0xcac3ad, 0xa85646, 0xb9a47d],
  },
  {
    sprite: 'polonez', length: 4.272, width: 1.65, mass: 1050, spriteWidthPx: 640,
    color: 0x78866c, colors: [0x78866c, 0xa85646, 0x6f8fb0, 0xcac3ad],
  },
  {
    sprite: 'mini-cooper', length: 3.048, width: 1.40, mass: 680, spriteWidthPx: 640,
    color: 0x4c6482, colors: [0x4c6482, 0xa85646, 0x78866c, 0xd8d2c4],
  },
];

const FAR_SQ = 150 * 150; // beyond this the car is off-screen at driving zoom
const FAR_INTERVAL = 0.1; // seconds between distant-car updates (~10 Hz)
const LOOKAHEAD = 14; // metres of speed-cap lookahead baked into each path
const BRAKE_A = 6, ACCEL_A = 2.5; // m/s^2, gentle enough not to look robotic

// Impact response. A hard enough shunt promotes a car out of 'path' mode into
// 'free' mode: a cheap rigid-body slide with lateral scrub and a decaying yaw
// rate, rather than a second full CarPhysics instance. Only a bounded number
// of cars can be loose at once, so the cost cannot grow with traffic density.
const KICK_SPEED = 2.2; // m/s of closing speed before a car leaves its lane
const KICK_SPIN = 0.025; // arcade yaw gain for an off-centre hit; a shunt rotates before it drifts
const FREE_MAX = 3; // seconds before a loose car is put back on its path
const FREE_DRAG = 0.8; // 1/s rolling resistance while loose
const LAT_SCRUB = 5.5; // m/s^2 sideways grip that turns a slide into a drift
const REJOIN_COOLDOWN = 1.5; // no instant re-kick after a car is recovered
const YAW_DECAY = 1.4; // 1/s yaw-rate damping; slow enough that the spin is visible
const SLIDE_ALIGN = 2.2; // 1/s that a sliding car's nose eventually follows its travel
const ALIGN_RAMP = 0.4; // seconds before full nose-following takes over from the yaw
const STARTLE_TIME = 0.7; // seconds a hit car brakes with its tails lit
const LOOSE_STEP = 0.05; // integration cap for a loose car's Euler steps

// Recovery: a car that has been shunted off its line eases back onto the road
// instead of snapping to it. A rolling nearest-point search (a local window,
// never a map-wide scan) gives the merge target, and an exponential pose blend
// aligns position and heading before the car rejoins normal path following.
const MERGE_RATE = 2.8; // 1/s approach to the lane pose
const MERGE_MAX = 2.5; // seconds before a stuck merge is forced home
const MERGE_WINDOW = 10; // metres either side of the last known arc-length
const MERGE_LOOK = 2; // metres ahead of the arc point to aim at
// A merging car steers along the way it is actually moving, not towards a
// heading lerped independently of its position — that independent lerp is what
// made a recovering car crab sideways.
const MERGE_STEER = 5; // 1/s that the nose follows the merge displacement
const PATH_STEER = 8; // 1/s that a lane-changing car's nose follows its travel
const LANE_MIN_SPEED = 4; // below this a lane change eases in instead of snapping sideways

// Behaviour is baked into each path at build time, so the frame loop only
// reads a Uint8Array by index: corner signals, junction slow zones and the
// straight sections where a lane change is safe.
const SIGNAL_LOOK = 26; // metres a signal comes on before a corner
const SIGNAL_TAIL = 6; // and stays on just after it
const CORNER_RAD = 0.35; // accumulated turn before it counts as a corner
const JUNCTION_LOOK = 18; // metres before a crossing that a car yields
const JUNCTION_SPEED = 7; // m/s cap at junctions
const OVERTAKE_SPEED = 0.75; // only change lanes on near-straight sections
const LANE_RATE = 1.6; // m/s of lateral movement during a lane change
const MAX_STEPS = 3; // catch-up cap so a stalled tab never spirals

// Random routing. The loops cross at junctions, so a car can turn onto the
// other road instead of circling one loop forever. Transfer points are found
// once by walking every pair of paths for close, angled approaches; the frame
// loop only checks whether the car crossed a precomputed arc length.
const ROUTE_CHANCE = 0.45; // chance of taking another loop at a junction
const ROUTE_NEAR = 9; // metres between centerlines that count as a crossing
const ROUTE_MIN_TURN = 0.35; // ignore near-parallel overlaps (rad)
const ROUTE_MAX_TURN = 2.0; // ignore U-turns (rad)
const ROUTE_STRIDE = 4; // sampling stride while searching for crossings
const ROUTE_CLUSTER = 18; // samples this close belong to one junction event
const ROUTE_CLEAR = 10; // metres of clear road needed in the target lane
const ROUTE_COOLDOWN = 10; // seconds before another route change

// Guardrails for a much larger pool. A 24 m spatial grid keeps collision and
// proximity queries local when the count grows past a few dozen, and an
// explicit sprite budget stops a crowded camera from turning into a draw-call
// problem. Both are inert at the default 12 cars.
const CELL = 24;
const VISIBLE_BUDGET = 16;
// Flat grid over the whole map: 96 x 72 cells from (-480, -480) covers every
// road. Int32 heads + a next-index chain rebuild in O(n) with no Map, strings
// or per-cell arrays — cheap enough to do once every frame.
const GRID_MIN = -480;
const GRID_W = 96, GRID_H = 72;
const CELL_COUNT = GRID_W * GRID_H;
const cellAt = (x, y) => {
  const cx = Math.floor((x - GRID_MIN) / CELL), cy = Math.floor((y - GRID_MIN) / CELL);
  return cx < 0 || cx >= GRID_W || cy < 0 || cy >= GRID_H ? -1 : cy * GRID_W + cx;
};

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
const byD = (a, b) => a.d - b.d; // one comparator, reused by every sort

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Stateless hash for routing decisions. Using a hash of (seed, car, event)
// instead of the shared RNG stream keeps a run reproducible no matter how
// often cars are stepped: distant cars update at a lower rate, but the
// decision at a given junction does not depend on how many other rolls
// happened before it.
function hash01(a, b, c) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = (h ^ Math.imul((b | 0) + 0x165667b1, 0xc2b2ae35)) | 0;
  h = (h ^ Math.imul((c | 0) + 0x27d4eb2f, 0x2545f491)) | 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) | 0;
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

// True when arc length `jd` lies in the interval the car moved through this
// tick. Open at the start so a car parked exactly on a marker cannot fire the
// same event twice.
function crossed(d0, d1, jd) {
  if (d1 >= d0) return jd > d0 && jd <= d1;
  return jd > d0 || jd <= d1;
}

// Rounded rectangle following four grid roads. The corner radius has to fit
// inside a 9 m crossing: 8 m keeps the lane offsets on the tarmac all the way
// round. Long straights are subdivided so speed caps can ramp down before a
// corner instead of dropping at one sparse sample.
export function roundedRectLoop(x0, y0, x1, y1, r = 8, straightStep = 12) {
  const corners = [
    { cx: x1 - r, cy: y0 + r, a0: -Math.PI / 2 },
    { cx: x1 - r, cy: y1 - r, a0: 0 },
    { cx: x0 + r, cy: y1 - r, a0: Math.PI / 2 },
    { cx: x0 + r, cy: y0 + r, a0: Math.PI },
  ];
  const point = (c, a) => [c.cx + Math.cos(a) * r, c.cy + Math.sin(a) * r];
  const pts = [];
  for (let k = 0; k < corners.length; k++) {
    const c = corners[k];
    for (let i = 0; i < 6; i++) pts.push(point(c, c.a0 + i * Math.PI / 12));
    const end = point(c, c.a0 + Math.PI / 2);
    const next = point(corners[(k + 1) % corners.length], corners[(k + 1) % corners.length].a0);
    const steps = Math.floor(Math.hypot(next[0] - end[0], next[1] - end[1]) / straightStep);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push([end[0] + (next[0] - end[0]) * t, end[1] + (next[1] - end[1]) * t]);
    }
  }
  return pts;
}

// A closed path with arc-length lookup, tangent headings and precomputed
// curvature speed caps. Built once; the per-frame work is one binary search.
export function makePath(points, opts = {}) {
  const pts = points.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : p));
  const n = pts.length;
  const cum = [0];
  for (let i = 1; i <= n; i++) {
    const a = pts[i - 1], b = pts[i % n];
    cum[i] = cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const length = cum[n];
  const headings = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    headings[i] = Math.atan2(b.y - a.y, b.x - a.x);
  }
  const maxSpeed = opts.maxSpeed ?? 20;
  const lat = opts.latAccel ?? 6;
  const raw = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const prev = (i - 1 + n) % n;
    const dh = Math.abs(angleDiff(headings[i], headings[prev]));
    const prevLen = i === 0 ? cum[1] - cum[0] : cum[i] - cum[i - 1];
    const span = 0.5 * (cum[i + 1] - cum[i] + prevLen);
    const curvature = dh / Math.max(0.5, span);
    raw[i] = Math.min(maxSpeed, Math.sqrt(lat / Math.max(0.002, curvature)));
  }
  // Rolling minimum over the next LOOKAHEAD metres: start braking before the
  // apex rather than snapping to the corner cap at the apex itself.
  const caps = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let cap = raw[i], d = 0, j = i;
    while (d < LOOKAHEAD) {
      j = (j + 1) % n;
      d += cum[j + 1] - cum[j];
      cap = Math.min(cap, raw[j]);
      if (d > length) break;
    }
    caps[i] = cap;
  }

  // Accumulate heading change into corner runs. A rounded rectangle gives four
  // distinct corners; a smooth circuit gives one long, gentle signal per bend.
  const turns = [];
  let run = 0, runStartD = 0, runWeighted = 0;
  for (let i = 0; i < n; i++) {
    const prev = (i - 1 + n) % n;
    const dh = angleDiff(headings[i], headings[prev]);
    const sameWay = run === 0 || Math.sign(dh) === Math.sign(run);
    if (Math.abs(dh) > 0.015 && sameWay) {
      if (run === 0) runStartD = cum[i];
      run += dh;
      runWeighted += dh * cum[i];
    } else if (Math.abs(run) > CORNER_RAD) {
      turns.push({
        d: ((runWeighted / run) % length + length) % length,
        dir: Math.sign(run),
      });
      run = 0; runWeighted = 0;
    } else {
      run = 0; runWeighted = 0;
    }
  }
  if (Math.abs(run) > CORNER_RAD) {
    turns.push({ d: ((runWeighted / run) % length + length) % length, dir: Math.sign(run) });
  }

  // Junction arc-lengths come from the world's precomputed crossing table. A
  // run of samples inside a crossing is collapsed into one marker per junction.
  const crossing = (p) => {
    for (const j of opts.junctions ?? []) {
      const r = j.radius + 3;
      if ((p.x - j.x) ** 2 + (p.y - j.y) ** 2 < r * r) return true;
    }
    for (const rb of opts.roundabouts ?? []) {
      const d = Math.hypot(p.x - rb.cx, p.y - rb.cy);
      if (d >= rb.island - 2 && d <= rb.r + rb.width / 2 + 2) return true;
    }
    return false;
  };
  const junctions = [];
  let inside = false, entered = 0;
  for (let i = 0; i < n; i++) {
    const near = crossing(pts[i]);
    if (near && !inside) { inside = true; entered = cum[i]; }
    else if (!near && inside) {
      junctions.push((entered + cum[i]) * 0.5);
      inside = false;
    }
  }
  if (inside) junctions.push((entered + length) * 0.5);

  const aheadOf = (d, marker) => {
    let a = ((marker - d) % length + length) % length;
    if (a > length - SIGNAL_TAIL) a -= length;
    return a;
  };
  const signal = new Uint8Array(n); // 0 none, 1 left, 2 right
  const junction = new Uint8Array(n);
  const overtake = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const d = cum[i];
    for (const t of turns) {
      const a = aheadOf(d, t.d);
      if (a >= -SIGNAL_TAIL && a <= SIGNAL_LOOK) {
        signal[i] = t.dir > 0 ? 2 : 1;
        break;
      }
    }
    for (const j of junctions) {
      const a = aheadOf(d, j);
      if (a >= -SIGNAL_TAIL && a <= JUNCTION_LOOK) {
        junction[i] = 1;
        caps[i] = Math.min(caps[i], opts.junctionSpeed ?? JUNCTION_SPEED);
        break;
      }
    }
    let safe = raw[i] > maxSpeed * OVERTAKE_SPEED;
    if (safe) {
      for (const t of turns) {
        const a = aheadOf(d, t.d);
        if (a >= -SIGNAL_TAIL && a <= SIGNAL_LOOK) { safe = false; break; }
      }
    }
    if (safe) {
      for (const j of junctions) {
        const a = aheadOf(d, j);
        if (a >= -SIGNAL_TAIL && a <= JUNCTION_LOOK) { safe = false; break; }
      }
    }
    overtake[i] = safe ? 1 : 0;
  }

  // Binary search + interpolation. The *Into versions write into a caller's
  // scratch object, so the per-frame hot loop allocates nothing. The allocating
  // wrappers stay for one-off calls and headless tests.
  const indexAt = (distance) => {
    const d = ((distance % length) + length) % length;
    let lo = 0, hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (cum[mid] <= d) lo = mid; else hi = mid - 1;
    }
    return lo;
  };
  const sampleInto = (distance, out) => {
    const d = ((distance % length) + length) % length;
    const i = indexAt(d);
    const a = pts[i], b = pts[(i + 1) % n];
    const seg = cum[i + 1] - cum[i] || 1;
    const t = (d - cum[i]) / seg;
    const hp = headings[(i - 1 + n) % n];
    out.x = a.x + (b.x - a.x) * t;
    out.y = a.y + (b.y - a.y) * t;
    out.heading = hp + angleDiff(headings[i], hp) * t;
    out.idx = i;
    return out;
  };
  // Right-hand traffic: offset perpendicular to the travel direction.
  const poseInto = (d, lane, out) => {
    sampleInto(d, out);
    out.x += Math.sin(out.heading) * lane;
    out.y -= Math.cos(out.heading) * lane;
    return out;
  };
  const sample = (distance) => sampleInto(distance, {});
  const poseAt = (d, lane = 0) => poseInto(d, lane, {});
  return {
    id: opts.id ?? 'loop',
    pts, cum, length, headings, caps,
    turns, junctions, signal, junction, overtake,
    lane: opts.lane ?? 2,
    cruise: opts.cruise ?? 14,
    maxSpeed,
    indexAt,
    sampleInto,
    poseInto,
    sample,
    poseAt,
    capAt: (d) => caps[indexAt(d)],
    speedAt: (d) => caps[indexAt(d)],
    signalAt: (d) => signal[indexAt(d)],
    junctionAt: (d) => junction[indexAt(d)] === 1,
    overtakeAt: (d) => overtake[indexAt(d)] === 1,
  };
}

// A small circuit around the village roundabout's carriageway.
export function circleLoop(cx, cy, r, steps = 32) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

// One junction event per crossing of two loops: the arc length on this path
// where the car reaches it, plus every other loop it can turn onto there.
// Built once at system start. The scan is coarse-then-refined because both
// paths are sampled polylines; nothing here runs per frame.
export function makeRouteTable(paths) {
  const table = paths.map(() => []);
  if (paths.length < 2) return table;
  const scratch = { x: 0, y: 0, heading: 0, idx: 0 };
  // Coarse polyline plus bounds per path. Sampling allocates nothing and a
  // bounding-box reject skips the many loop pairs that never come near each
  // other, so startup stays in the low milliseconds.
  const coarse = paths.map((path) => {
    const pts = [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let d = 0; d < path.length; d += ROUTE_STRIDE) {
      path.sampleInto(d, scratch);
      pts.push({ d, x: scratch.x, y: scratch.y, h: scratch.heading });
      if (scratch.x < minX) minX = scratch.x;
      if (scratch.x > maxX) maxX = scratch.x;
      if (scratch.y < minY) minY = scratch.y;
      if (scratch.y > maxY) maxY = scratch.y;
    }
    return { pts, minX, minY, maxX, maxY };
  });
  for (let ai = 0; ai < paths.length; ai++) {
    const A = paths[ai], aCoarse = coarse[ai];
    const raw = [];
    for (const pa of aCoarse.pts) {
      for (let bi = 0; bi < paths.length; bi++) {
        if (bi === ai) continue;
        const B = paths[bi], bCoarse = coarse[bi];
        if (pa.x < bCoarse.minX - ROUTE_NEAR || pa.x > bCoarse.maxX + ROUTE_NEAR
          || pa.y < bCoarse.minY - ROUTE_NEAR || pa.y > bCoarse.maxY + ROUTE_NEAR) continue;
        let bestD = -1, bestSq = ROUTE_NEAR * ROUTE_NEAR;
        for (const pb of bCoarse.pts) {
          const dx = pb.x - pa.x, dy = pb.y - pa.y;
          const sq = dx * dx + dy * dy;
          if (sq < bestSq) { bestSq = sq; bestD = pb.d; }
        }
        if (bestD < 0) continue;
        for (let off = -ROUTE_STRIDE; off <= ROUTE_STRIDE; off++) {
          const db = ((bestD + off) % B.length + B.length) % B.length;
          B.sampleInto(db, scratch);
          const dx = scratch.x - pa.x, dy = scratch.y - pa.y;
          const sq = dx * dx + dy * dy;
          if (sq < bestSq) { bestSq = sq; bestD = db; }
        }
        B.sampleInto(bestD, scratch);
        const turn = Math.abs(angleDiff(scratch.heading, pa.h));
        if (turn < ROUTE_MIN_TURN || turn > ROUTE_MAX_TURN) continue;
        raw.push({ d: pa.d, to: bi, target: bestD, distSq: bestSq });
      }
    }
    // Samples either side of a crossing all describe the same junction: group
    // them, and keep one option per reachable loop (the closest point on it).
    raw.sort((a, b) => a.d - b.d);
    const events = [];
    for (const e of raw) {
      let ev = events[events.length - 1];
      if (!ev || e.d - ev.d > ROUTE_CLUSTER) {
        ev = { d: e.d, options: [] };
        events.push(ev);
      }
      let opt = ev.options.find((o) => o.pathIndex === e.to);
      if (!opt) ev.options.push({ pathIndex: e.to, d: e.target, distSq: e.distSq });
      else if (e.distSq < opt.distSq) { opt.d = e.target; opt.distSq = e.distSq; }
    }
    table[ai] = events;
  }
  return table;
}

// More loops, same fixed car pool. Traffic now circulates all over the world
// instead of only around the ring and one village block; the per-frame cost is
// unchanged because a car is always on exactly one path.
export function makeTrafficPaths(track = buildTrack()) {
  const shared = { junctions: JUNCTIONS, roundabouts: ROUNDABOUTS };
  return [
    // Ring circuit: a little quicker, two-abreast traffic to overtake.
    makePath(track.pts, { ...shared, id: 'ring', lane: 2, cruise: 17, maxSpeed: 23, latAccel: 7 }),
    // 300 x 300 m grid block around the ring; tight corners, town speeds.
    makePath(roundedRectLoop(0, 0, 300, 300, 8), {
      ...shared, id: 'village', lane: 2, cruise: 13, maxSpeed: 16, latAccel: 7,
    }),
    // Three more grid blocks carry the same cars across the north, east and
    // south of the map (including the interchange crossings).
    // The village grid arm at (600, 300) runs under the roundabout island, so
    // the big loops keep clear of it; the circle path covers that corner.
    makePath(roundedRectLoop(-300, -300, 600, 0, 8), {
      ...shared, id: 'north', lane: 2, cruise: 14, maxSpeed: 18, latAccel: 7,
    }),
    // The east loop used to run up x=900 through the village; that grid arm is
    // gone now, so it circles the south-east blocks instead.
    makePath(roundedRectLoop(900, 600, 1500, 900, 8), {
      ...shared, id: 'east', lane: 2, cruise: 15, maxSpeed: 19, latAccel: 7,
    }),
    makePath(roundedRectLoop(-300, 600, 900, 900, 8), {
      ...shared, id: 'south', lane: 2, cruise: 12, maxSpeed: 15, latAccel: 6,
    }),
    // One car or two circulates the village roundabout itself.
    makePath(circleLoop(600, 300, 20), {
      ...shared, id: 'circle', lane: 2, cruise: 7, maxSpeed: 8,
      latAccel: 7, junctionSpeed: 6,
    }),
  ];
}

export class TrafficSystem {
  constructor(opts = {}) {
    this.paths = opts.paths ?? makeTrafficPaths(opts.track ?? buildTrack());
    // A fresh random seed by default: every drive has a different fleet. Tests
    // and replays pass an explicit seed and stay exactly reproducible.
    this.seed = opts.seed ?? ((Math.random() * 4294967296) >>> 0);
    this.rnd = mulberry32(this.seed);
    this.count = opts.count !== undefined
      ? Math.max(0, Math.round(opts.count))
      : TRAFFIC_COUNT + Math.floor(this.rnd() * (COUNT_SPREAD * 2 + 1)) - COUNT_SPREAD;
    this.routeChance = opts.routeChance ?? ROUTE_CHANCE;
    this.routeTable = this.routeChance > 0
      ? makeRouteTable(this.paths) : this.paths.map(() => []);
    this.maxFree = opts.maxFree ?? 2; // at most this many cars tumbling at once
    this.visibleBudget = opts.visibleBudget ?? VISIBLE_BUDGET;
    // Global caution factor from the drive scene's weather model. 1 is the
    // dry-road baseline, so every existing test and replay is unchanged.
    this.speedScale = opts.speedScale ?? 1;
    this.enabled = true;
    this.cars = [];
    // Reused every frame: no objects are created in the simulation loop.
    this.acc = 0;
    this._sample = { x: 0, y: 0, heading: 0, idx: 0 };
    this._pose = { x: 0, y: 0, heading: 0 };
    this._gapGroups = this.paths.map(() => []);
    this._cellHeads = new Int32Array(CELL_COUNT); // first car index per cell
    this._cellNext = new Int32Array(0); // linked list, grown on spawn
    this._visD = []; // parallel distances for the on-screen budget selection
    this._pairBuf = []; // reused neighbours for the traffic-vs-traffic pass
    this._overtakeBuf = []; // reused neighbours for the lane-clear check
    this._contact = { depth: 0, nx: 0, ny: 0, x: 0, y: 0 };
    this.spawn();
  }

  spawn() {
    this.cars = [];
    if (this.paths.length === 0) return;
    const rnd = this.rnd;
    const n = this.count;
    // Stratified random distribution: one slot per car, shuffled across the
    // loops, so a run can put three cars on the ring and none on a grid block
    // without ever stacking the whole fleet on one path.
    const slots = new Array(n);
    for (let i = 0; i < n; i++) slots[i] = i % this.paths.length;
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = slots[i]; slots[i] = slots[j]; slots[j] = t;
    }
    const per = this.paths.map(() => 0);
    for (const pi of slots) per[pi]++;
    // A random phase per loop keeps the even spacing but moves the whole file
    // along, so two drives don't start with the same cars in the same places.
    const phase = this.paths.map(() => rnd());
    const seen = this.paths.map(() => 0);
    for (let i = 0; i < n; i++) {
      const pi = slots[i];
      const path = this.paths[pi];
      const k = seen[pi]++;
      const base = TRAFFIC_MODELS[Math.floor(rnd() * TRAFFIC_MODELS.length)];
      const model = {
        ...base,
        color: base.colors[Math.floor(rnd() * base.colors.length)],
      };
      const homeLane = path.lane + (rnd() - 0.5) * 0.5;
      const cruiseFactor = 0.85 + rnd() * 0.3;
      const car = {
        id: i,
        path,
        pathIndex: pi,
        model,
        d: ((k + phase[pi]) / per[pi]) * path.length % path.length,
        lane: homeLane,
        cruiseFactor,
        cruise: path.cruise * cruiseFactor,
        speed: path.cruise * 0.6,
        gap: Infinity,
        ahead: null,
        homeLane,
        laneTarget: homeLane,
        passTimer: 0,
        passCooldown: 0,
        yieldFactor: 0.8 + rnd() * 0.2, // staggered priority at junctions
        routeTimer: 3 + rnd() * 6,
        routeEvents: 0,
        startle: 0,
        braking: false,
        signal: 0,
        lod: 0,
        mode: 'path',
        yawRate: 0,
        freeTimer: 0,
        mergeD: 0,
        mergeTimer: 0,
        cooldown: 0,
        x: 0, y: 0, heading: 0, vx: 0, vy: 0,
        px: 0, py: 0, ph: 0, // pose at the start of the frame, for swept hits
      };
      const pose = path.poseAt(car.d, car.lane);
      car.x = pose.x; car.y = pose.y; car.heading = pose.heading;
      car.px = car.x; car.py = car.y; car.ph = car.heading;
      this.cars.push(car);
    }
    if (this._cellNext.length < this.cars.length) {
      this._cellNext = new Int32Array(this.cars.length);
    }
    this.rebuildCells();
  }

  setCount(n) {
    const count = Math.max(0, Math.round(n));
    if (count === this.count) return;
    this.count = count;
    this.spawn();
  }

  setEnabled(on) { this.enabled = !!on; }

  // Move any car parked on top of the player at spawn a little further round
  // its loop. Cheap one-off; the loop keeps its even spacing otherwise.
  reset(observer) {
    if (!observer) return;
    for (const car of this.cars) {
      // A reset always settles every car back onto its path and its own lane.
      car.mode = 'path'; car.yawRate = 0; car.freeTimer = 0;
      car.mergeTimer = 0; car.cooldown = 0;
      car.lane = car.homeLane; car.laneTarget = car.homeLane;
      car.passTimer = 0; car.passCooldown = 0;
      car.startle = 0;
      car.braking = false; car.signal = 0;
      if (Math.hypot(car.x - observer.x, car.y - observer.y) < 28) {
        car.d = (car.d + 45) % car.path.length;
      }
      const pose = car.path.poseAt(car.d, car.lane);
      car.x = pose.x; car.y = pose.y; car.heading = pose.heading;
      car.px = car.x; car.py = car.y; car.ph = car.heading;
      car.vx = car.speed * Math.cos(car.heading);
      car.vy = car.speed * Math.sin(car.heading);
      car.gap = Infinity;
    }
    this.rebuildCells();
  }

  // Flat spatial grid, rebuilt in place once per update: one typed-array fill
  // plus O(n) links. No objects, strings or arrays are created per frame.
  rebuildCells() {
    const heads = this._cellHeads, next = this._cellNext;
    heads.fill(-1);
    for (let i = 0; i < this.cars.length; i++) {
      const cell = cellAt(this.cars[i].x, this.cars[i].y);
      if (cell < 0) continue;
      next[i] = heads[cell];
      heads[cell] = i;
    }
  }

  // Cars within `radius` of a point, written into the caller's reused array.
  // Used by the collision pass so it never scans the whole pool.
  carsNear(x, y, radius, out) {
    out.length = 0;
    const rr = radius * radius;
    const cx0 = clamp(Math.floor((x - radius - GRID_MIN) / CELL), 0, GRID_W - 1);
    const cx1 = clamp(Math.floor((x + radius - GRID_MIN) / CELL), 0, GRID_W - 1);
    const cy0 = clamp(Math.floor((y - radius - GRID_MIN) / CELL), 0, GRID_H - 1);
    const cy1 = clamp(Math.floor((y + radius - GRID_MIN) / CELL), 0, GRID_H - 1);
    const heads = this._cellHeads, next = this._cellNext;
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        let node = heads[cy * GRID_W + cx];
        while (node !== -1) {
          const car = this.cars[node];
          const dx = car.x - x, dy = car.y - y;
          if (dx * dx + dy * dy <= rr) out.push(car);
          node = next[node];
        }
      }
    }
    return out;
  }

  // Indices of cars inside a camera rectangle, nearest first, capped at `max`
  // (the on-screen budget). Insertion keeps both arrays allocated once.
  visibleCars(cx, cy, halfW, halfH, max, out) {
    out.length = 0;
    const cap = Math.max(0, Math.floor(max));
    if (cap === 0) return out;
    const d = this._visD;
    let m = 0;
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const dx = car.x - cx, dy = car.y - cy;
      if (Math.abs(dx) > halfW || Math.abs(dy) > halfH) continue;
      const sq = dx * dx + dy * dy;
      if (m === cap && sq >= d[m - 1]) continue;
      if (m < cap) m++;
      let k = m - 1;
      while (k > 0 && d[k - 1] > sq) {
        d[k] = d[k - 1];
        out[k] = out[k - 1];
        k--;
      }
      d[k] = sq;
      out[k] = i;
    }
    out.length = m;
    return out;
  }

  // Every car on a loop keeps its order (they cannot pass), so sorting by arc
  // length gives each one its gap to the car in front. Lanes are close enough
  // that a slower neighbour ahead is a useful, cheap reason to lift off.
  updateGaps() {
    // Preallocated buckets, cleared in place: no Map, arrays or comparator
    // allocated per frame. Path order is fixed, so an index is a stable key.
    for (const list of this._gapGroups) list.length = 0;
    for (const car of this.cars) {
      car.gap = Infinity;
      car.ahead = null;
      // A loose car has no meaningful arc-length any more; treating its stale
      // `d` as occupied would make following cars brake for a ghost.
      if (car.mode === 'free') continue;
      this._gapGroups[car.pathIndex].push(car);
    }
    for (const list of this._gapGroups) {
      if (list.length === 0) continue;
      list.sort(byD);
      for (let i = 0; i < list.length; i++) {
        const cur = list[i], next = list[(i + 1) % list.length];
        const gap = (next.d - cur.d + cur.path.length) % cur.path.length;
        cur.gap = list.length > 1 ? gap : Infinity;
        // Cheap reference for an overtake decision — no second scan needed.
        cur.ahead = list.length > 1 ? next : null;
      }
    }
  }

  // Called by the collision pass with the same impulse the player just took.
  // nx/ny point from the traffic car to the player; closing = -vn > 0. A soft
  // touch only costs the car some speed, a real hit knocks it loose.
  impact(car, nx, ny, closing, impulse, opts = {}) {
    if (closing <= 0) return false;
    impulse = Math.min(impulse, 14); // a freak high-speed hit must not launch it
    // A heavy car takes a smaller share of the impulse, so it needs a harder
    // closing speed to be knocked off its line. Equal masses keep the old
    // threshold; headless callers that omit `share` get that same behaviour.
    const share = opts.share ?? 0.5;
    const kick = KICK_SPEED / Math.max(0.35, share * 2);
    // A hit startles the driver: tails light up and it lifts off before it
    // decides whether to rejoin. It is state, not a one-frame sprite flag.
    if (closing > kick * 0.5) car.startle = STARTLE_TIME;
    if (car.mode === 'free') {
      // Already tumbling: another shunt just adds velocity and spin.
      car.vx -= nx * impulse * 0.55;
      car.vy -= ny * impulse * 0.55;
      const rx = opts.rx ?? (Math.cos(car.heading) * 1.7);
      const ry = opts.ry ?? (Math.sin(car.heading) * 1.7);
      car.yawRate = clamp(car.yawRate + (rx * -ny - ry * -nx) * impulse * 0.06,
        -3.2, 3.2);
      car.freeTimer = 0;
      car.braking = car.startle > 0;
      return true;
    }

    if (closing > 0.5) car.speed = Math.max(0, car.speed - Math.min(2, closing * 0.1));
    if (closing < kick || (car.cooldown > 0 && car.mode !== 'merge')) return false;

    // Keep the number of disturbed cars bounded even if the player plays
    // bumper cars: settle the one that has been adrift the longest first.
    let loose = 0, oldest = null;
    for (const other of this.cars) {
      if (other.mode !== 'free' && other.mode !== 'merge') continue;
      loose++;
      const age = other.mode === 'free' ? other.freeTimer : other.mergeTimer + FREE_MAX;
      if (!oldest || age > (oldest.mode === 'free' ? oldest.freeTimer : oldest.mergeTimer + FREE_MAX)) {
        oldest = other;
      }
    }
    if (loose >= this.maxFree && oldest) this.rejoin(oldest);

    const hx = Math.cos(car.heading), hy = Math.sin(car.heading);
    const fx = -nx * impulse, fy = -ny * impulse; // impulse on the traffic car
    const ahead = nx * hx + ny * hy;
    const side = -nx * hy + ny * hx;
    // Contact lever arm. The collision pass supplies the real contact point for
    // capsule hits; the fallback keeps headless callers and old tests exact.
    const rx = opts.rx ?? (hx * ahead * 1.7 - hy * side * 0.8);
    const ry = opts.ry ?? (hy * ahead * 1.7 + hx * side * 0.8);
    car.yawRate = clamp((rx * fy - ry * fx) * KICK_SPIN, -3.2, 3.2);
    if (Math.abs(car.yawRate) < 0.18) car.yawRate = (side >= 0 ? 1 : -1) * 0.2;

    car.mode = 'free';
    car.freeTimer = 0;
    car.braking = car.startle > 0; car.signal = 0;
    car.passTimer = 0; car.passCooldown = 2;
    car.lane = car.homeLane; car.laneTarget = car.homeLane;
    car.vx = car.speed * hx + fx;
    car.vy = car.speed * hy + fy;
    return true;
  }

  // Begin recovery. A car shunted onto a neighbouring road should join *that*
  // road, not be dragged back across the fields to its original loop. Search
  // every path at a coarse stride, refine the winner, and only keep the home
  // loop when it is actually the closest tarmac. Recovery itself is still a
  // merge rather than a snap.
  rejoin(car) {
    const s = this._sample;
    const home = car.path;
    let bestPath = home, bestD = car.d, bestSq = Infinity, bestPi = -1;
    for (let pi = 0; pi < this.paths.length; pi++) {
      const path = this.paths[pi];
      for (let d = 0; d < path.length; d += 6) {
        path.sampleInto(d, s);
        const sq = (s.x - car.x) ** 2 + (s.y - car.y) ** 2;
        if (sq < bestSq) { bestSq = sq; bestPath = path; bestD = d; bestPi = pi; }
      }
    }
    for (let off = -6; off <= 6; off++) {
      const d = ((bestD + off) % bestPath.length + bestPath.length) % bestPath.length;
      bestPath.sampleInto(d, s);
      const sq = (s.x - car.x) ** 2 + (s.y - car.y) ** 2;
      if (sq < bestSq) { bestSq = sq; bestD = d; }
    }
    // The local window on the home loop keeps arc-length continuity for the
    // ordinary "pushed off my lane" case, where it beats the coarse scan.
    let homeSq = Infinity, homeD = car.d;
    for (let off = -60; off <= 60; off += 2) {
      const d = ((car.d + off) % home.length + home.length) % home.length;
      home.sampleInto(d, s);
      const sq = (s.x - car.x) ** 2 + (s.y - car.y) ** 2;
      if (sq < homeSq) { homeSq = sq; homeD = d; }
    }
    if (homeSq <= bestSq || bestSq > 40 * 40) {
      bestPath = home; bestD = homeD; bestSq = homeSq; bestPi = -1;
    }
    if (bestPath !== home && bestPi >= 0) {
      car.path = bestPath;
      car.pathIndex = bestPi;
      car.homeLane = bestPath.lane;
      car.lane = bestPath.lane; car.laneTarget = bestPath.lane;
      car.cruise = Math.min(car.cruise, bestPath.maxSpeed);
    }
    car.mergeD = bestD;
    car.d = bestD;
    car.mergeTimer = 0;
    car.mode = 'merge';
    car.yawRate = 0; car.freeTimer = 0;
    car.cooldown = REJOIN_COOLDOWN;
    car.braking = car.startle > 0; car.signal = 0;
    car.passTimer = 0; car.passCooldown = 2;
    car.gap = Infinity; car.ahead = null;
  }

  // Ease a car from wherever it slid to back onto its lane. The target rolls
  // forward with the car's own arc-length, so it joins moving traffic instead
  // of reversing to a fixed point. The nose follows the *displacement* of the
  // merge (crossfading to the lane heading at the very end) so the car steers
  // back to the road rather than crabbing sideways into it.
  integrateMerge(car, step) {
    const path = car.path;
    const s = this._sample;
    let bestD = car.mergeD, bestSq = Infinity;
    for (let off = -MERGE_WINDOW; off <= MERGE_WINDOW; off += 2) {
      const d = ((car.mergeD + off) % path.length + path.length) % path.length;
      path.sampleInto(d, s);
      const sq = (s.x - car.x) ** 2 + (s.y - car.y) ** 2;
      if (sq < bestSq) { bestSq = sq; bestD = d; }
    }
    car.mergeD = bestD;
    car.d = bestD; // gap buckets and the swept pose stay honest during a merge
    const target = path.poseInto(
      (bestD + MERGE_LOOK) % path.length, car.lane, this._pose);

    const oldX = car.x, oldY = car.y;
    const k = 1 - Math.exp(-MERGE_RATE * step);
    const dx = target.x - oldX, dy = target.y - oldY;
    car.x = oldX + dx * k;
    car.y = oldY + dy * k;
    const moved = Math.hypot(car.x - oldX, car.y - oldY);
    if (moved > 0.02) {
      const along = Math.atan2(car.y - oldY, car.x - oldX);
      const blend = 1 - clamp(moved / 1.5, 0, 1);
      const desired = along + angleDiff(target.heading, along) * blend;
      const cap = Math.min(Math.PI, 4 * step); // no one-frame snap
      car.heading += clamp(angleDiff(desired, car.heading), -cap, cap)
        * (1 - Math.exp(-MERGE_STEER * step));
    } else {
      car.heading += angleDiff(target.heading, car.heading) * k;
    }
    const desired = Math.min(path.capAt(bestD), Math.max(4, car.speed + 3 * step));
    car.speed += (desired - car.speed) * k;
    car.vx = (car.x - oldX) / step;
    car.vy = (car.y - oldY) / step;
    car.mergeTimer += step;
    car.braking = car.startle > 0;

    const close = Math.hypot(dx, dy) < 0.8
      && Math.abs(angleDiff(target.heading, car.heading)) < 0.15;
    if (close || car.mergeTimer > MERGE_MAX) {
      const pose = path.poseInto(car.mergeD, car.lane, this._pose);
      car.d = car.mergeD;
      car.x = pose.x; car.y = pose.y; car.heading = pose.heading;
      car.vx = car.speed * Math.cos(car.heading);
      car.vy = car.speed * Math.sin(car.heading);
      car.mode = 'path';
      car.braking = car.startle > 0; car.signal = 0;
      car.cooldown = REJOIN_COOLDOWN;
    }
  }

  // Rigid-body-ish slide: split velocity into the car's forward and lateral
  // axes, scrub the lateral part (that is the drift), drag the forward part,
  // then decay the yaw. At most maxFree cars take this path.
  integrateFree(car, step) {
    let rem = step;
    while (rem > 0) {
      const h = Math.min(rem, LOOSE_STEP);
      rem -= h;
      const c = Math.cos(car.heading), s = Math.sin(car.heading);
      let vf = car.vx * c + car.vy * s;
      let vl = -car.vx * s + car.vy * c;
      vl -= clamp(vl, -LAT_SCRUB * h, LAT_SCRUB * h);
      vf *= Math.max(0, 1 - FREE_DRAG * h);
      car.vx = vf * c - vl * s;
      car.vy = vf * s + vl * c;
      car.x += car.vx * h;
      car.y += car.vy * h;
      car.heading += car.yawRate * h;
      // A sliding car's nose follows the direction it is actually travelling,
      // but only after the impact yaw has had a moment to show: align first and
      // you get a sideways crab instead of a visible rotate-then-drift.
      const sp = Math.hypot(car.vx, car.vy);
      if (sp > 0.5) {
        const align = 0.5 + (SLIDE_ALIGN - 0.5) * Math.min(1, car.freeTimer / ALIGN_RAMP);
        let diff = Math.atan2(car.vy, car.vx) - car.heading;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        car.heading += diff * Math.min(1, align * h);
      }
      car.yawRate *= Math.max(0, 1 - YAW_DECAY * h);
      car.speed = Math.abs(vf);
      car.freeTimer += h;
    }
    car.braking = car.startle > 0;
    if (car.freeTimer > FREE_MAX
      || (car.speed < 1.5 && Math.abs(car.yawRate) < 0.25)) this.rejoin(car);
  }

  // Traffic used to know only about the car in front on its own loop, so two
  // cars crossing at a junction (or a shunted car sliding into a neighbour)
  // simply drove through each other. A cheap local pass over the same spatial
  // grid separates overlapping capsules and bleeds a little speed; it never
  // promotes a car into a free slide, so a nudge cannot cascade into a pile-up.
  resolveContacts() {
    const near = this._pairBuf;
    const hit = this._contact;
    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i];
      this.carsNear(a.x, a.y, 5, near);
      for (let k = 0; k < near.length; k++) {
        const b = near[k];
        if (b.id <= i) continue;
        const aw = a.model.width ?? a.model.length * 0.42;
        const bw = b.model.width ?? b.model.length * 0.42;
        const ar = clamp(aw * 0.5 + 0.1, 0.55, 0.95);
        const br = clamp(bw * 0.5 + 0.1, 0.55, 0.95);
        const ah = clamp((a.model.length - aw) * 0.5, 0, 1.6);
        const bh = clamp((b.model.length - bw) * 0.5, 0, 1.6);
        const ac = Math.cos(a.heading), as = Math.sin(a.heading);
        const bc = Math.cos(b.heading), bs = Math.sin(b.heading);
        hit.depth = 0;
        capsuleContact(a.x + ac * ah, a.y + as * ah, ar,
          b.x + bc * bh, b.y + bs * bh, br, hit);
        capsuleContact(a.x + ac * ah, a.y + as * ah, ar,
          b.x - bc * bh, b.y - bs * bh, br, hit);
        capsuleContact(a.x - ac * ah, a.y - as * ah, ar,
          b.x + bc * bh, b.y + bs * bh, br, hit);
        capsuleContact(a.x - ac * ah, a.y - as * ah, ar,
          b.x - bc * bh, b.y - bs * bh, br, hit);
        if (hit.depth <= 0) continue;

        const ma = a.model.mass ?? 700, mb = b.model.mass ?? 700;
        const total = ma + mb;
        const sa = mb / total, sb = ma / total;
        a.x += hit.nx * hit.depth * sa; a.y += hit.ny * hit.depth * sa;
        b.x -= hit.nx * hit.depth * sb; b.y -= hit.ny * hit.depth * sb;

        const vn = (a.vx - b.vx) * hit.nx + (a.vy - b.vy) * hit.ny;
        if (vn >= -0.3) continue; // already separating
        const slow = Math.min(1.2, -vn * 0.18);
        if (a.mode === 'free') {
          a.vx += hit.nx * slow * sa; a.vy += hit.ny * slow * sa;
        } else a.speed = Math.max(0, a.speed - slow * sa);
        if (b.mode === 'free') {
          b.vx -= hit.nx * slow * sb; b.vy -= hit.ny * slow * sb;
        } else b.speed = Math.max(0, b.speed - slow * sb);
        // An off-centre rub adds just enough spin to be legible on a loose car.
        const lever = (hit.x - a.x) * hit.ny - (hit.y - a.y) * hit.nx;
        if (a.mode === 'free') {
          a.yawRate = clamp(a.yawRate + clamp(lever * slow * 0.02, -0.25, 0.25), -3.2, 3.2);
        }
      }
    }
  }

  // Fixed-timestep driver: rendering calls at any rate, cars always advance in
  // 1/60 s increments. A backgrounded tab cannot teleport traffic, and the same
  // seed reproduces the same run regardless of frame rate.
  update(dt, observer = { x: 0, y: 0 }) {
    if (!this.enabled || this.cars.length === 0) return;
    // Pose at the start of the frame: the player's swept collision test uses
    // it so a fast car cannot skip over a traffic car between two frames.
    for (const car of this.cars) {
      car.px = car.x; car.py = car.y; car.ph = car.heading;
    }
    this.acc += clamp(dt, 0, 0.05);
    let steps = 0;
    while (this.acc + 1e-9 >= TRAFFIC_STEP && steps < MAX_STEPS) {
      this.step(TRAFFIC_STEP, observer);
      this.acc -= TRAFFIC_STEP;
      steps++;
    }
    if (this.acc < 0) this.acc = 0;
    if (steps === MAX_STEPS) this.acc = Math.min(this.acc, TRAFFIC_STEP);
    // Positions moved this call: make the grid current for the collision pass.
    this.rebuildCells();
    this.resolveContacts();
  }

  // Is the left-hand lane actually free? A lane value alone is not occupancy:
  // two cars used to aim for the same gap, and a car already overtaking in the
  // target lane was invisible to the decision. One local grid query, no scan.
  laneClear(car) {
    const cos = Math.cos(car.heading), sin = Math.sin(car.heading);
    const others = this.carsNear(car.x, car.y, 22, this._overtakeBuf);
    for (const o of others) {
      if (o === car) continue;
      const rx = o.x - car.x, ry = o.y - car.y;
      const forward = rx * cos + ry * sin;
      const side = -rx * sin + ry * cos; // positive is left of travel
      if (forward > -8 && forward < 18 && (side > 1.2 || o.passTimer > 0)) return false;
    }
    return true;
  }

  // Another loop is reachable here: only take it when the landing spot is
  // clear, so a random turn cannot drop a car on top of someone.
  routeClear(car, pathIndex, d) {
    const path = this.paths[pathIndex];
    for (const other of this.cars) {
      if (other === car || other.pathIndex !== pathIndex) continue;
      if (other.mode === 'free') continue;
      let dd = Math.abs(other.d - d) % path.length;
      if (dd > path.length - dd) dd = path.length - dd;
      if (dd < ROUTE_CLEAR) return false;
    }
    return true;
  }

  // Called after a car's arc length has advanced: if it crossed a junction
  // event, roll once (a stateless hash, not the shared RNG) and turn onto one
  // of the other loops. The handoff goes through the same merge used for
  // recovery, so the car eases onto the new lane instead of snapping.
  maybeRoute(car, d0) {
    const events = this.routeTable[car.pathIndex];
    if (!events || events.length === 0) return;
    const d1 = car.d;
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (!crossed(d0, d1, ev.d)) continue;
      if (car.routeTimer > 0) return;
      car.routeEvents++;
      const roll = hash01(this.seed ^ 0x51ed270b, car.id, car.routeEvents);
      if (roll >= this.routeChance) return;
      const pick = ev.options[Math.floor(
        hash01(this.seed ^ 0x2545f491, car.id, car.routeEvents) * ev.options.length)];
      if (!pick || !this.routeClear(car, pick.pathIndex, pick.d)) return;
      this.applyRoute(car, pick);
      return;
    }
  }

  applyRoute(car, pick) {
    const path = this.paths[pick.pathIndex];
    car.path = path;
    car.pathIndex = pick.pathIndex;
    car.d = pick.d;
    car.homeLane = path.lane;
    car.lane = path.lane;
    car.laneTarget = path.lane;
    car.cruise = path.cruise * (car.cruiseFactor ?? 1);
    car.passTimer = 0;
    car.passCooldown = 1;
    car.ahead = null;
    car.gap = Infinity;
    car.routeTimer = ROUTE_COOLDOWN;
    car.mergeD = pick.d;
    car.mergeTimer = 0;
    car.mode = 'merge';
    car.braking = car.startle > 0;
    car.signal = 0;
    const pose = path.poseInto(pick.d, car.lane, this._pose);
    car.heading = pose.heading;
    car.speed = Math.min(car.speed, Math.max(4, path.capAt(pick.d)));
    car.vx = car.speed * Math.cos(car.heading);
    car.vy = car.speed * Math.sin(car.heading);
    // The heading can jump by a right angle here; don't let the swept contact
    // pass interpolate through the old orientation.
    car.px = car.x; car.py = car.y; car.ph = car.heading;
  }

  // One fixed simulation tick. All path queries write into reused scratch
  // objects, so this loop creates no garbage.
  step(dtStep, observer) {
    this.updateGaps();
    const pose = this._pose;

    for (const car of this.cars) {
      const dx = observer.x - car.x, dy = observer.y - car.y;
      const distSq = dx * dx + dy * dy;
      let step = dtStep;
      if (distSq > FAR_SQ) {
        car.lod += dtStep;
        if (car.lod < FAR_INTERVAL) continue;
        step = car.lod;
        car.lod = 0;
      } else if (car.lod > 0) {
        // A car crossing back into range carried up to 100 ms of unstepped
        // motion. Consume it now instead of leaving its pose stale for the
        // collision pass and the first rendered frame.
        step = car.lod;
        car.lod = 0;
      }

      if (car.cooldown > 0) car.cooldown = Math.max(0, car.cooldown - step);
      if (car.routeTimer > 0) car.routeTimer = Math.max(0, car.routeTimer - step);
      if (car.startle > 0) car.startle = Math.max(0, car.startle - step);
      if (car.mode === 'free') {
        this.integrateFree(car, step);
        continue;
      }
      if (car.mode === 'merge') {
        this.integrateMerge(car, step);
        continue;
      }

      const path = car.path;
      const idx = path.indexAt(car.d); // no allocation; flags come from it

      // Lane changes are decided from the gap we already computed and the
      // baked safe-window flag: no second scan, no raycast, no path search.
      if (car.passCooldown > 0) car.passCooldown = Math.max(0, car.passCooldown - step);
      if (car.passTimer > 0) car.passTimer = Math.max(0, car.passTimer - step);
      if (car.passTimer === 0) car.laneTarget = car.homeLane;
      const slowAhead = car.ahead && car.ahead.speed < car.cruise * 0.8;
      if (car.passTimer === 0 && car.passCooldown === 0 && path.overtake[idx]
        && car.gap < 22 && slowAhead && !car.ahead.passTimer
        && car.ahead.lane > path.lane - 1.5 && this.laneClear(car)) {
        car.laneTarget = path.lane - 2.8; // overtake on the left
        car.passTimer = 3.2;
        car.passCooldown = 7;
      }
      if (car.passTimer > 0 && !path.overtake[idx]) {
        car.passTimer = 0; // abort before the corner, then merge back
        car.laneTarget = car.homeLane;
      }
      // Lateral speed is a real part of the car's motion now, so ease it in
      // with road speed instead of sliding sideways at a standstill.
      const laneV = clamp(car.laneTarget - car.lane, -LANE_RATE, LANE_RATE)
        * Math.min(1, car.speed / LANE_MIN_SPEED);
      car.lane += laneV * step;

      let target = Math.min(car.cruise, path.capAt(car.d + 10 + car.speed * 0.7));
      if (car.passTimer > 0) target = Math.min(path.maxSpeed, target * 1.1);
      if (path.junction[idx]) target *= car.yieldFactor; // staggered priority
      target *= this.speedScale; // rain and hail leave room for longer stops

      // Car in front: brake smoothly to hold a gap, then creep back to cruise.
      // Once clearly in the other lane, that car is no longer in our way.
      const passingClear = car.passTimer > 0 && car.ahead
        && Math.abs(car.lane - car.ahead.lane) > 1.4;
      if (!passingClear && car.gap < 5 + car.speed * 0.75) {
        target = Math.min(target, Math.max(0, (car.gap - 4) * 0.9));
      }

      // The player is an obstacle too, but only within sight and only when
      // actually ahead of the bumper. No path projection, no nearest scan.
      if (distSq < 35 * 35) {
        const cos = Math.cos(car.heading), sin = Math.sin(car.heading);
        const ahead = dx * cos + dy * sin;
        const side = -dx * sin + dy * cos;
        if (ahead > 0 && Math.abs(side) < 2.4) {
          // Stopping-distance target: the car eases off early enough that a
          // hard brake is actually possible, instead of driving through you.
          const room = Math.max(0, ahead - 4);
          target = Math.min(target, Math.sqrt(2 * BRAKE_A * room));
        }
      }

      // A startled driver lifts off with the brake tails lit for a moment.
      if (car.startle > 0) target = Math.min(target, 2);
      car.braking = car.startle > 0 || target < car.speed - 0.05;
      const rate = target > car.speed ? ACCEL_A : BRAKE_A;
      car.speed += clamp(target - car.speed, -rate * step, rate * step);
      const d0 = car.d;
      car.d = (car.d + car.speed * step) % path.length;

      path.poseInto(car.d, car.lane, pose);
      car.x = pose.x; car.y = pose.y;
      // Travel direction = path tangent + the lane's lateral velocity. Both
      // the sprite and the collision velocity use it, so a lane change is a
      // gentle steer into the gap rather than a sideways crab.
      const ch = Math.cos(pose.heading), sh = Math.sin(pose.heading);
      const tx = ch * car.speed + sh * laneV;
      const ty = sh * car.speed - ch * laneV;
      // A stopped car has no travel direction: atan2(0, ±0) is 0 or π, which
      // would slowly spin it to face east/west while it waits in a queue. Hold
      // the road tangent until it is actually moving again.
      const travel = tx * tx + ty * ty > 0.01 ? Math.atan2(ty, tx) : pose.heading;
      car.heading += angleDiff(travel, car.heading)
        * (1 - Math.exp(-PATH_STEER * step));
      car.vx = tx; car.vy = ty;
      car.signal = car.startle > 0 ? 0 : path.signal[idx]; // 0/1/2 left/right
      this.maybeRoute(car, d0);
    }
  }
}
