// Overdrive — Europe world. A stylised but geographically faithful, compressed
// Europe that is its own drivable map (selected from the menu), not a district
// of the Polish countryside. Country outlines and city positions come from
// Natural Earth public-domain data (see docs/europe-data-gen.mjs); everything
// here is plain data + queries so it can be validated headlessly in Node.
//
// Scale: lon -25..45 E and lat 34..72 N map onto 4.0 x 2.4 km of game space,
// so a fast hatch can cross the continent in a couple of minutes.
import { buildTrack } from './track.js';
import { SURFACES as BASE_SURFACES } from './world.js';
import { COUNTRIES, CITIES, GEO_BOUNDS } from './europeGeo.js';
import { REAL_ROADS } from './europeRoads.js';
import { CITY_STREETS } from './europeCityStreets.js';

export { COUNTRIES, CITIES, GEO_BOUNDS, REAL_ROADS, CITY_STREETS };

export const MAP_ID = 'europe';
export const MAP_NAME = 'EUROPE';

export const WORLD = { minX: -50000, minY: -30000, maxX: 50000, maxY: 30000 };
export const CHUNK = 240;
export const PPM = 12;
export const ROAD_WIDTH = 9;
export const VERGE = 3;
export const POLE_RADIUS = 1.3;
export const TREE_COLLIDER = 1.0;
export const POLE_COLLIDER = 0.55;
export const GRID_EAST = WORLD.maxX;

// ---------------------------------------------------------------------------
// Small geometry helpers
// ---------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circlePts(cx, cy, r, steps = 12) {
  const out = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

export function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

// ---------------------------------------------------------------------------
// Roads
// ---------------------------------------------------------------------------

// The continent is compressed: 1 game metre is a couple of real kilometres.
// Roads are drawn narrower than in the countryside so overlapping city
// networks and motorway corridors stay legible instead of becoming thick
// dark bands across the map.
// Real road widths relative to the car: a motorway is 11 m, a trunk road 9 m
// and a city ring 7.5 m. The earlier 3.6 m city streets were narrower than the
// cars driving on them.
const ROAD_COLORS = {
  road: { shoulder: 0x67614d, surface: 0xa89a78 },
  motorway: { shoulder: 0x5c625d, surface: 0xc3c3b9 },
  trunk: { shoulder: 0x62604e, surface: 0xb2a483 },
  city: { shoulder: 0x6b6553, surface: 0x9d9175 },
};

// The E-road network and major highways come straight from Natural Earth;
// they are not invented city-to-city lines. Capitals get an inner street
// network: real OpenStreetMap local-street shapes, simplified and rescaled
// into the symbolic city patch (docs/europe-city-osm-gen.mjs), falling back
// to a ring + two streets in any city without generated data.
export const FEATURE_ROADS = [...REAL_ROADS];
const cityStreetsByCity = new Map();
for (const s of CITY_STREETS) {
  let list = cityStreetsByCity.get(s.city);
  if (!list) cityStreetsByCity.set(s.city, list = []);
  list.push(s);
}
for (const c of CITIES) {
  if (c.tier > 1) continue;
  const real = cityStreetsByCity.get(c.name);
  if (real && real.length >= 3) {
    FEATURE_ROADS.push(...real.map((s, i) => ({
      id: `city-${c.name}-${i}`, kind: 'city', surface: 'road',
      width: s.width ?? 4, name: s.name, pts: s.pts,
    })));
    // Keep one closed loop so traffic has something to circulate inside.
    FEATURE_ROADS.push({
      id: 'ring-' + c.name, kind: 'city', surface: 'road', width: 6,
      pts: circlePts(c.x, c.y, 18, 12),
    });
    continue;
  }
  FEATURE_ROADS.push({
    id: 'ring-' + c.name, kind: 'city', surface: 'road', width: 7.5,
    pts: circlePts(c.x, c.y, 20, 12),
  });
  // Two short streets across the ring make the centre drivable rather than a
  // giant empty roundabout.
  FEATURE_ROADS.push({
    id: 'cross-h-' + c.name, kind: 'city', surface: 'road', width: 7.5,
    pts: [[c.x - 22, c.y], [c.x, c.y], [c.x + 22, c.y]],
  });
  FEATURE_ROADS.push({
    id: 'cross-v-' + c.name, kind: 'city', surface: 'road', width: 7.5,
    pts: [[c.x, c.y - 22], [c.x, c.y], [c.x, c.y + 22]],
  });
}
export const E_ROAD_LABELS = [...new Set(REAL_ROADS
  .map((r) => r.label).filter((l) => /^E\d/.test(l)))];

export const ROADS = []; // no axis-aligned grid; every road is a polyline

function makeSegments() {
  const out = [];
  for (const r of FEATURE_ROADS) {
    for (let i = 1; i < r.pts.length; i++) {
      const [x1, y1] = r.pts[i - 1], [x2, y2] = r.pts[i];
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      out.push({
        id: r.id, kind: r.kind, surface: r.surface, width: r.width,
        x1, y1, x2, y2, len, nx: -dy / len, ny: dx / len,
        minX: Math.min(x1, x2) - r.width / 2, maxX: Math.max(x1, x2) + r.width / 2,
        minY: Math.min(y1, y2) - r.width / 2, maxY: Math.max(y1, y2) + r.width / 2,
      });
    }
  }
  return out;
}

export const ROAD_SEGMENTS = makeSegments();
export const JUNCTIONS = []; // O(n²) intersection pass is pointless at this scale
export const ROUNDABOUTS = [];
export { ROAD_COLORS };

// A 100 km map has tens of thousands of road segments. Queries must look at
// nearby segments only, not scan the whole network 8 times per physics frame.
const SEG_CELL = 1000; // m
const segGrid = new Map();
for (const s of ROAD_SEGMENTS) {
  const x0 = Math.floor(Math.min(s.x1, s.x2) / SEG_CELL);
  const x1 = Math.floor(Math.max(s.x1, s.x2) / SEG_CELL);
  const y0 = Math.floor(Math.min(s.y1, s.y2) / SEG_CELL);
  const y1 = Math.floor(Math.max(s.y1, s.y2) / SEG_CELL);
  for (let cx = x0; cx <= x1; cx++) {
    for (let cy = y0; cy <= y1; cy++) {
      const key = cx + ',' + cy;
      let bucket = segGrid.get(key);
      if (!bucket) segGrid.set(key, bucket = []);
      bucket.push(s);
    }
  }
}

export function segmentsInBox(minX, minY, maxX, maxY) {
  const out = [], seen = new Set();
  const x0 = Math.floor(minX / SEG_CELL), x1 = Math.floor(maxX / SEG_CELL);
  const y0 = Math.floor(minY / SEG_CELL), y1 = Math.floor(maxY / SEG_CELL);
  for (let cx = x0; cx <= x1; cx++) {
    for (let cy = y0; cy <= y1; cy++) {
      const bucket = segGrid.get(cx + ',' + cy);
      if (!bucket) continue;
      for (const s of bucket) {
        if (seen.has(s)) continue;
        seen.add(s);
        if (s.maxX < minX || s.minX > maxX || s.maxY < minY || s.minY > maxY) continue;
        out.push(s);
      }
    }
  }
  return out;
}

export function segmentsNear(x, y, pad = 0) {
  return segmentsInBox(x - pad, y - pad, x + pad, y + pad);
}

// Frankfurt is around (-1407, 3396); the service plaza sits near Paris.
export const LAKE = { cx: -4259, cy: 9759, rx: 444, ry: 259 };
export const VILLAGE = { minX: -13259, minY: 10000, maxX: -9759, maxY: 12500 };

// ---------------------------------------------------------------------------
// Walk-in places. The same six desks the career systems expect, gathered on
// one service plaza just south of Frankfurt so every shop still works.
// ---------------------------------------------------------------------------

export const PLACES = [
  {
    id: 'garage', name: 'EUROPE GARAGE', sign: 'GARAGE', icon: 'G',
    x: -11500, y: 10759, w: 593, h: 407, door: { x: -11204, y: 11259 },
    radius: 352, tab: 'build',
    color: 0x9aa7b5, roof: 0x35506b, marker: 0x5ad1ff,
    note: 'Your base on the continental road trip. Builds, paint and trips.',
  },
  {
    id: 'customs', name: 'CUSTOMS SHOP', sign: 'CUSTOMS', icon: 'C',
    x: -10370, y: 10759, w: 556, h: 407, door: { x: -10093, y: 10704 },
    radius: 333, tab: 'engine',
    color: 0xb09a7a, roof: 0x6b4a3a, marker: 0xffb020,
    note: 'Swaps and bolt-ons, wherever you are parked.',
  },
  {
    id: 'dealer', name: 'DEALERSHIP', sign: 'DEALER', icon: 'D',
    x: -11500, y: 11870, w: 593, h: 407, door: { x: -11204, y: 11796 },
    radius: 352, tab: 'dealer',
    color: 0x9fb3a1, roof: 0x2f6b57, marker: 0x5ce08a,
    note: 'Continental showroom. Career purchases happen here.',
  },
  {
    id: 'jobs', name: 'JOB BOARD', sign: 'WORK', icon: 'J',
    x: -10370, y: 11870, w: 556, h: 407, door: { x: -10093, y: 12370 },
    radius: 333, tab: 'jobs',
    color: 0xb9a7c9, roof: 0x514160, marker: 0xff7ad9,
    note: 'Hire hauls and taxi shifts across the continent.',
  },
  {
    id: 'port-office', name: 'PORT OFFICE', sign: 'WORK', icon: 'J',
    x: -12630, y: 10759, w: 556, h: 407, door: { x: -12352, y: 10704 },
    radius: 333, tab: 'jobs',
    color: 0xb9a7c9, roof: 0x514160, marker: 0xff7ad9,
    note: 'Freight desk for the coast runs.',
  },
  {
    id: 'airfield-desk', name: 'AIRFIELD DESK', sign: 'WORK', icon: 'J',
    x: -12630, y: 11870, w: 556, h: 407, door: { x: -12352, y: 12370 },
    radius: 333, tab: 'jobs',
    color: 0xb9a7c9, roof: 0x514160, marker: 0xff7ad9,
    note: 'Airfield ground desk for the inland runs.',
  },
];

export const placeById = (id) => PLACES.find((p) => p.id === id) ?? null;
export function placeNear(x, y, pad = 0) {
  let best = null, bestDist = Infinity;
  for (const p of PLACES) {
    const d = Math.hypot(x - p.door.x, y - p.door.y);
    if (d <= p.radius + pad && d < bestDist) { best = p; bestDist = d; }
  }
  return best;
}
export function spawnPoseFor(placeOrId) {
  const p = typeof placeOrId === 'string' ? placeById(placeOrId) : placeOrId;
  if (!p) return null;
  const south = p.door.y > p.y + p.h / 2;
  return { x: p.door.x, y: p.door.y + (south ? 8 : -8), heading: 0 };
}
export const poseAt = (actor) => actor ? {
  x: actor.x, y: actor.y, heading: actor.heading ?? 0, onFoot: !!actor.onFoot,
} : null;

// ---------------------------------------------------------------------------
// World queries
// ---------------------------------------------------------------------------

export const SURFACES = {
  ...BASE_SURFACES,
  motorway: { mu: 0.85, extraDrag: 0, grass: false, kind: 'motorway' },
};

function boundsHit(c, x, y) {
  const b = c.bounds;
  return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
}

export function inCountry(x, y, id = null) {
  for (const c of COUNTRIES) {
    if (id && c.id !== id) continue;
    if (!boundsHit(c, x, y)) continue;
    if (pointInPoly(x, y, c.pts)) return true;
  }
  return false;
}

export function countryAt(x, y) {
  for (const c of COUNTRIES) {
    if (!boundsHit(c, x, y)) continue;
    if (pointInPoly(x, y, c.pts)) return c;
  }
  return null;
}

export function inLake(x, y, pad = 0) {
  const dx = (x - LAKE.cx) / (LAKE.rx + pad), dy = (y - LAKE.cy) / (LAKE.ry + pad);
  return dx * dx + dy * dy < 1;
}

export function onRoad(x, y, pad = 0) {
  for (const s of segmentsNear(x, y, pad + 8)) {
    if (x < s.minX - pad || x > s.maxX + pad || y < s.minY - pad || y > s.maxY + pad) continue;
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - (s.x1 + dx * t), y - (s.y1 + dy * t)) <= s.width / 2 + pad) return true;
  }
  return false;
}

export function roadGap(x, y, halfW = 0, halfH = 0) {
  let best = Infinity;
  const radius = Math.hypot(halfW, halfH);
  for (const s of segmentsNear(x, y, radius + 8)) {
    if (x < s.minX - radius || x > s.maxX + radius
      || y < s.minY - radius || y > s.maxY + radius) continue;
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1)));
    const gap = Math.hypot(x - (s.x1 + dx * t), y - (s.y1 + dy * t)) - s.width / 2 - radius;
    if (gap < best) best = gap;
  }
  return best;
}

export function nearRoundabout() { return false; }

export function nearestOnTrack(track, x, y) {
  let best = Infinity;
  for (let i = 0; i < track.pts.length; i++) {
    const a = track.pts[i], b = track.pts[(i + 1) % track.pts.length];
    const abx = b[0] - a[0], aby = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * abx + (y - a[1]) * aby) / (abx * abx + aby * aby || 1)));
    best = Math.min(best, Math.hypot(x - (a[0] + abx * t), y - (a[1] + aby * t)));
  }
  return { dist: best };
}

export function surfaceAt(world, x, y) {
  for (const s of segmentsNear(x, y, 8)) {
    if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - (s.x1 + dx * t), y - (s.y1 + dy * t)) <= s.width / 2) {
      return SURFACES[s.surface] ?? SURFACES.road;
    }
  }
  if (world.track && nearestOnTrack(world.track, x, y).dist < world.track.width / 2) return SURFACES.ring;
  if (inLake(x, y)) return SURFACES.water;
  if (!inCountry(x, y)) return SURFACES.water; // open sea is drivable but very draggy
  return SURFACES.grass;
}

export function zoneAt(world, x, y) {
  if (world.track) {
    const b = world.track.bounds;
    if (x > b.minX && x < b.maxX && y > b.minY && y < b.maxY) return 'EUROPE TEST RING';
  }
  if (inLake(x, y, 10)) return 'LAKE GENEVA';
  const c = countryAt(x, y);
  if (c) return c.name;
  let nearest = null, best = Infinity;
  for (const t of CITIES) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < best) { best = d; nearest = t; }
  }
  if (nearest && best < (nearest.tier === 0 ? 90 : 60)) return nearest.name;
  return 'OPEN SEA';
}

// Collider grid: the player, traffic and the walker all ask for nearby solid
// objects several times a frame, so a 500 m bucket map replaces a full scan of
// every building and tree in the 100 km world.
const COLL_CELL = 500;
let collGrid = null;

function buildCollGrid(world) {
  collGrid = new Map();
  const add = (x0, y0, x1, y1, item) => {
    for (let cx = Math.floor(x0 / COLL_CELL); cx <= Math.floor(x1 / COLL_CELL); cx++) {
      for (let cy = Math.floor(y0 / COLL_CELL); cy <= Math.floor(y1 / COLL_CELL); cy++) {
        const key = cx + ',' + cy;
        let bucket = collGrid.get(key);
        if (!bucket) collGrid.set(key, bucket = { boxes: [], circles: [] });
        bucket[item.type === 'box' ? 'boxes' : 'circles'].push(item);
      }
    }
  };
  for (const b of world.buildings) add(b.x, b.y, b.x + b.w, b.y + b.h, { type: 'box', ...b });
  for (const t of world.trees) add(t.x, t.y, t.x, t.y, {
    type: 'circle', x: t.x, y: t.y, r: TREE_COLLIDER,
  });
}

export function collidersNear(world, x, y, r) {
  const out = [];
  if (collGrid && world === cached) {
    const cx0 = Math.floor((x - r) / COLL_CELL), cx1 = Math.floor((x + r) / COLL_CELL);
    const cy0 = Math.floor((y - r) / COLL_CELL), cy1 = Math.floor((y + r) / COLL_CELL);
    const seen = new Set();
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const bucket = collGrid.get(cx + ',' + cy);
        if (!bucket) continue;
        for (const b of bucket.boxes) {
          if (seen.has(b)) continue;
          seen.add(b);
          if (x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r) out.push(b);
        }
        for (const t of bucket.circles) {
          if (seen.has(t)) continue;
          seen.add(t);
          if (Math.abs(t.x - x) < r + TREE_COLLIDER && Math.abs(t.y - y) < r + TREE_COLLIDER) out.push(t);
        }
      }
    }
    return out;
  }
  for (const b of world.buildings) {
    if (x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r) out.push({ type: 'box', ...b });
  }
  for (const t of world.trees) {
    if (Math.abs(t.x - x) < r + TREE_COLLIDER && Math.abs(t.y - y) < r + TREE_COLLIDER) {
      out.push({ type: 'circle', x: t.x, y: t.y, r: TREE_COLLIDER });
    }
  }
  return out;
}

export function nearestRoadPose(world, x, y, heading) {
  let best = Infinity, pose = null;
  for (const s of ROAD_SEGMENTS) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1)));
    const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
    const d = Math.hypot(x - cx, y - cy);
    if (d < best) { best = d; pose = { x: cx, y: cy, heading: Math.atan2(dy, dx) }; }
  }
  void heading;
  return pose ?? { x: 0, y: 0, heading: 0 };
}

export function chunkKey(x, y) {
  return Math.floor(x / CHUNK) + ',' + Math.floor(y / CHUNK);
}

export function chunkContent(world, cx, cy) {
  const x0 = cx * CHUNK, y0 = cy * CHUNK, x1 = x0 + CHUNK, y1 = y0 + CHUNK;
  const clip = (ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay;
    let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
      if (p === 0) { if (q < 0) return null; continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
      else { if (t < t0) return null; if (t < t1) t1 = t; }
    }
    return [ax + t0 * dx, ay + t0 * dy, ax + t1 * dx, ay + t1 * dy];
  };
  const features = [];
  for (const s of segmentsInBox(x0 - 10, y0 - 10, x1 + 10, y1 + 10)) {
    if (Math.max(s.x1, s.x2) + s.width < x0 || Math.min(s.x1, s.x2) - s.width > x1
      || Math.max(s.y1, s.y2) + s.width < y0 || Math.min(s.y1, s.y2) - s.width > y1) continue;
    const c = clip(s.x1, s.y1, s.x2, s.y2);
    if (c) features.push({ kind: s.kind, width: s.width, x1: c[0], y1: c[1], x2: c[2], y2: c[3] });
  }
  const hit = (o) => o.x + (o.w || o.r || 0) > x0 && o.x - (o.r || 0) < x1
    && o.y + (o.h || o.r || 0) > y0 && o.y - (o.r || 0) < y1;
  return {
    roads: [], features, junctions: [], roundabouts: [],
    fields: world.fields.filter(hit),
    buildings: world.buildings.filter(hit),
    trees: world.trees.filter((t) => t.x > x0 && t.x < x1 && t.y > y0 && t.y < y1),
    hedges: world.hedges.filter(hit),
    poles: world.poles.filter(hit),
    wires: [],
    reeds: world.reeds.filter(hit),
    haybales: world.haybales.filter(hit),
  };
}

// ---------------------------------------------------------------------------
// World assembly
// ---------------------------------------------------------------------------

let cached = null;

export function buildWorld(seed = 126) {
  if (cached) return cached;
  const rnd = mulberry32(seed);
  const track = buildTrack();
  const buildings = PLACES.map((p) => ({
    x: p.x, y: p.y, w: p.w, h: p.h,
    color: p.color, roof: p.roof, placeId: p.id,
  }));
  const trees = [];
  const fields = [];
  const hedges = [], poles = [], wires = [], reeds = [], haybales = [];
  const landmarks = [];

  for (const c of CITIES) {
    const count = c.tier === 0 ? 4 : c.tier === 1 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2, d = 18 + rnd() * (c.tier === 0 ? 38 : 22);
      const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
      if (roadGap(x, y, 8, 6) < 1.5) continue;
      buildings.push({
        x, y, w: 10 + rnd() * 9, h: 8 + rnd() * 8,
        color: 0xa89a80 + Math.floor(rnd() * 4) * 0x030303,
        roof: 0x6b4a3a + Math.floor(rnd() * 3) * 0x050505,
      });
    }
    for (let i = 0; i < (c.tier === 0 ? 4 : 2); i++) {
      const a = rnd() * Math.PI * 2, d = 55 + rnd() * 45;
      const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
      if (!inCountry(x, y) || roadGap(x, y, 2, 2) < 2) continue;
      trees.push({ x, y, kind: rnd() < 0.3 ? 'conifer' : 'broad' });
    }
  }
  // Real Paris landmarks, placed inside the symbolic city patch. They are
  // drawn on top of the rest; like other landmarks they reserve visual space
  // rather than needing bespoke physics.
  const paris = CITIES.find((c) => c.name === 'PARIS');
  if (paris) {
    const L = [
      { type: 'eiffel', name: 'EIFFEL TOWER', dx: 0, dy: 4 },
      { type: 'arch', name: 'ARC DE TRIOMPHE', dx: 11, dy: 0 },
      { type: 'cathedral', name: 'NOTRE-DAME', dx: -10, dy: 3 },
      { type: 'dome', name: 'SACRÉ-CŒUR', dx: 7, dy: -9 },
      { type: 'museum', name: 'LOUVRE', dx: -8, dy: -7 },
    ];
    for (const l of L) landmarks.push({ type: l.type, name: l.name, x: paris.x + l.dx, y: paris.y + l.dy });
  }

  // Farmland patches in the big interior countries.
  for (const c of COUNTRIES) {
    if (!['FRANCE', 'GERMANY', 'POLAND', 'CENTRAL-EUROPE', 'UKRAINE', 'SPAIN',
      'ROMANIA', 'BELARUS', 'HUNGARY'].includes(c.id)) continue;
    for (let i = 0; i < 3; i++) {
      const w = 55 + rnd() * 55, h = 45 + rnd() * 35;
      const x = c.bounds.minX + rnd() * (c.bounds.maxX - c.bounds.minX - w);
      const y = c.bounds.minY + rnd() * (c.bounds.maxY - c.bounds.minY - h);
      if (!pointInPoly(x + w / 2, y + h / 2, c.pts)) continue;
      fields.push({
        x, y, w, h, tone: i % 2 ? 0x66723c : 0x5a6834,
        crop: 0x8c963e, rows: i % 2 ? 'v' : 'h', gap: 6,
      });
    }
  }

  cached = {
    buildings, trees, fields, track, landmarks, hedges, poles, wires, reeds, haybales,
    grid: {
      roads: ROADS, features: FEATURE_ROADS, segments: ROAD_SEGMENTS,
      junctions: JUNCTIONS, roundabouts: ROUNDABOUTS,
      fields, buildings, trees, water: [],
      hedges, poles, wires, reeds, haybales, landmarks,
    },
    bounds: WORLD,
  };
  buildCollGrid(cached);
  return cached;
}

export const makeWorld = buildWorld;

export const MAP_INFO = {
  id: MAP_ID,
  name: MAP_NAME,
  subtitle: 'Continental road trip · 100 × 60 km survey',
  spawn: { x: -10971, y: 9156, heading: 0 },
};
