// Overdrive world data: roads, fields, buildings, trees, lakes, queries.
// DriveScene reads from this; the facade is src/world.js.
import { buildTrack } from './data/track.js';

export const CHUNK = 240;
export const WORLD = { minX: -600, minY: -600, maxX: 1800, maxY: 1200 };
export const ROAD_WIDTH = 9;
export const PPM = 12;

export const ROADS = [
  ...[-300, 0, 300, 600, 900, 1200, 1500, 1800].map((x) => ({ axis: 'v', at: x, from: WORLD.minY, to: WORLD.maxY, width: ROAD_WIDTH })),
  ...[-300, 0, 300, 600, 900, 1200].map((y) => ({ axis: 'h', at: y, from: WORLD.minX, to: WORLD.maxX, width: ROAD_WIDTH })),
  { axis: 'v', at: 750, from: 300, to: 600, width: 7 },
  { axis: 'h', at: 450, from: 600, to: 900, width: 7 },
  // spur connecting the grid to the test ring's east edge
  { axis: 'h', at: 210, from: 269, to: 300, width: 7 },
];

export const LAKE = { cx: 1350, cy: -150, rx: 110, ry: 70 };
export const VILLAGE = { minX: 600, minY: 300, maxX: 900, maxY: 600 };

export function onRoad(x, y, pad = 0) {
  for (const r of ROADS) {
    if (r.axis === 'v') {
      if (Math.abs(x - r.at) < r.width / 2 + pad && y > r.from && y < r.to) return true;
    } else if (Math.abs(y - r.at) < r.width / 2 + pad && x > r.from && x < r.to) return true;
  }
  return false;
}

function inRing(track, x, y) {
  const b = track.bounds;
  if (x <= b.minX || x >= b.maxX || y <= b.minY || y >= b.maxY) return false;
  let best = Infinity;
  for (let i = 0; i < track.pts.length; i++) {
    const a = track.pts[i], b2 = track.pts[(i + 1) % track.pts.length];
    const abx = b2[0] - a[0], aby = b2[1] - a[1];
    const tt = Math.max(0, Math.min(1, ((x - a[0]) * abx + (y - a[1]) * aby) / (abx * abx + aby * aby || 1)));
    const dx = x - (a[0] + abx * tt), dy = y - (a[1] + aby * tt);
    best = Math.min(best, Math.hypot(dx, dy));
  }
  return best < track.width / 2;
}

function inLake(x, y, pad = 0) {
  const dx = (x - LAKE.cx) / (LAKE.rx + pad), dy = (y - LAKE.cy) / (LAKE.ry + pad);
  return dx * dx + dy * dy < 1;
}

function inFields(fields, x, y) {
  return fields.some((f) => x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.h);
}

export const SURFACES = {
  road: { mu: 0.8, extraDrag: 0, grass: false, kind: 'road' },
  ring: { mu: 0.8, extraDrag: 0, grass: false, kind: 'ring' },
  grass: { mu: 0.45, extraDrag: 0.5, grass: true, kind: 'grass' },
  mud: { mu: 0.3, extraDrag: 2.0, grass: true, kind: 'mud' },
};

export function surfaceAt(world, x, y) {
  if (onRoad(x, y)) return SURFACES.road;
  if (inRing(world.track, x, y)) return SURFACES.ring;
  if (inLake(x, y)) return SURFACES.mud;
  return SURFACES.grass;
}

export function zoneAt(world, x, y) {
  const b = world.track.bounds;
  if (x > b.minX && x < b.maxX && y > b.minY && y < b.maxY) return 'OVERDRIVE TEST RING';
  if (x > VILLAGE.minX && x < VILLAGE.maxX && y > VILLAGE.minY && y < VILLAGE.maxY) return 'STARA WIES VILLAGE';
  if (inLake(x, y, 20)) return 'THE LAKE';
  if (inFields(world.grid.fields, x, y)) return 'THE FIELDS';
  return 'OPEN COUNTRYSIDE';
}

export function nearestRoadPose(world, x, y, heading) {
  let best = Infinity, pose = null;
  for (const r of ROADS) {
    let cx, cy;
    if (r.axis === 'v') {
      cx = r.at;
      cy = Math.max(r.from, Math.min(r.to, y));
    } else {
      cy = r.at;
      cx = Math.max(r.from, Math.min(r.to, x));
    }
    const d = Math.hypot(x - cx, y - cy);
    if (d < best) {
      best = d;
      pose = { x: cx, y: cy, heading: r.axis === 'v' ? Math.PI / 2 : 0 };
    }
  }
  void heading;
  return pose;
}

export function chunkKey(x, y) {
  return Math.floor(x / CHUNK) + ',' + Math.floor(y / CHUNK);
}

export function chunkContent(world, cx, cy) {
  const x0 = cx * CHUNK, y0 = cy * CHUNK, x1 = x0 + CHUNK, y1 = y0 + CHUNK;
  const roads = world.grid.roads.filter((r) => {
    const minX = Math.min(r.x1, r.x2), maxX = Math.max(r.x1, r.x2);
    const minY = Math.min(r.y1, r.y2), maxY = Math.max(r.y1, r.y2);
    return minX < x1 && maxX > x0 && minY < y1 && maxY > y0;
  });
  return { roads, buildings: world.grid.buildings, trees: world.grid.trees };
}

export { buildTrack } from './data/track.js';

// Build the map once and expose it for scenes and tests.
function makeWorld(seed = 126) {
  const rnd = mulberry32(seed);
  const track = buildTrack();
  const fields = [
    [-300, 300, 600],
    [300, 600, 900],
    [900, 600, 900],
    [1250, 300, 600],
  ].map(([x, y, h], i) => ({ x, y, w: 300, h, tone: i % 2 ? 0x4a5a2e : 0x5d6b35 }));

  const buildings = [];
  const trees = [];

  for (let i = 0; i < 7; i++) {
    const y = 330 + i * 38;
    for (const side of [-1, 1]) {
      const w = 10 + rnd() * 5, h = 8 + rnd() * 5;
      buildings.push({
        x: 750 + side * (14 + rnd() * 10) - w / 2,
        y: y - h / 2,
        w, h,
        color: HOUSE_COLORS[(rnd() * 5) | 0],
      });
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = 620 + i * 45;
    for (const side of [-1, 1]) {
      const w = 9 + rnd() * 5, h = 8 + rnd() * 4;
      buildings.push({
        x: x - w / 2,
        y: 450 + side * (13 + rnd() * 9) - h / 2,
        w, h,
        color: HOUSE_COLORS[(rnd() * 5) | 0],
      });
    }
  }

  for (let i = 0; i < 120; i++) {
    const x = -450 + 30 + rnd() * (1800 - (-450) - 60);
    const y = -450 + 30 + rnd() * (1200 - (-450) - 60);
    if (onRoad(x, y, 8)) continue;
    if (inRing(track, x, y)) continue;
    if (inFields(fields, x, y)) continue;
    if (rnd() < 0.12) {
      const w = 14 + rnd() * 8, h = 10 + rnd() * 6;
      buildings.push({ x: x - w / 2, y: y - h / 2, w, h, color: 0x7d6a55 });
    } else {
      trees.push({ x, y, r: 1.6 + rnd() * 0.6 });
    }
  }

  const grid = {
    roads: [
      { x1: 750 - 7, y1: 300, x2: 750 - 7, y2: 600, width: 7 },
      { x1: 750 + 7, y1: 300, x2: 750 + 7, y2: 600, width: 7 },
      { x1: 600, y1: 450 - 3.5, x2: 900, y2: 450 - 3.5, width: 7 },
      { x1: 600, y1: 450 + 3.5, x2: 900, y2: 450 + 3.5, width: 7 },
    ],
    fields,
    water: [],
    buildings,
    trees,
  };

  return { grid, track, bounds: WORLD };
}
export { makeWorld, makeWorld as buildWorld };

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const HOUSE_COLORS = [0xb0876a, 0xc9b795, 0x9a7f66, 0xbfa48a, 0x8f8577];
