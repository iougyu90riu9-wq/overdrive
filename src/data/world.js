// Overdrive open world — countryside map in meters. Pure data + queries so
// it can be validated headlessly (test/world.mjs). Rendering is chunked in
// DriveScene; the test ring lives inside the world as one location.
import { buildTrack, nearestOnTrack } from './track.js';
import {
  AIRFIELD_ROADS, HANGARS as AIRFIELD_HANGARS,
  surfaceAt as airfieldSurface, inAirfield,
} from './airfield.js';
import { PLACES } from './places.js';
import { BARNS } from './barns.js';
import {
  VILLAGE_BOUNDS, VILLAGE_ROADS, VILLAGE_LANDMARKS, INDUSTRIAL_BUILDINGS, villageProps,
} from './village.js';
import {
  ZONE as PORT_ZONE, BUILDINGS as PORT_BUILDINGS, PORT_ROADS,
  inPort, surfaceAt as portSurface,
} from './port.js';

export { buildTrack };

export const CHUNK = 240; // m per render chunk
// The north edge extends to make room for the Muchowiec airfield district.
// Grid arms keep their old northern end so they never cross the runway.
export const GRID_NORTH = -450;
// The road grid still ends at the old east edge; the port only extends the
// survey bounds so the camera, minimap and random scatter can reach it.
export const GRID_EAST = 1650;
export const WORLD = { minX: -450, minY: -1200, maxX: 2450, maxY: 1050 };
export const ROAD_WIDTH = 9;
export const PPM = 12; // pixels per meter (also exported by track.js)

// Props keep a strip of verge between their footprint and the hard surface.
// A pole is drawn 1.3 m wide; houses use their full w/h footprint.
export const VERGE = 3; // m of clear grass beside a road
export const POLE_RADIUS = 1.3;
export const TREE_COLLIDER = 1.0; // m, trunk + low branches under the crown
export const POLE_COLLIDER = 0.55; // m
export const FIELD_BLOCKS = [[-300, 300], [300, 600], [900, 600], [1250, 300]];
export const ORCHARD = { minX: -280, maxX: 580, minY: 920, maxY: 1030 };

export const ROADS = [
  // vertical roads along y -450..1050 — the through-roads survive the village
  // revamp so the traffic grid and the highway interchanges stay connected.
  // The three vertical grid arms that used to cut through Stara Wieś are
  // removed inside the village; their stubs north and south stay connected to
  // the ring roads and the highway interchanges.
  ...[-300, 0, 300, 600, 900, 1200, 1500].flatMap((x) =>
    [600, 900, 1200].includes(x)
      ? [
        { axis: 'v', at: x, from: GRID_NORTH, to: 140, width: ROAD_WIDTH },
        { axis: 'v', at: x, from: 580, to: WORLD.maxY, width: ROAD_WIDTH },
      ]
      : [{ axis: 'v', at: x, from: GRID_NORTH, to: WORLD.maxY, width: ROAD_WIDTH }]),
  // horizontal roads along x -450..1650. The y=300 arm is broken where the new
  // Źródłana/Rabsztyn approach takes over; the eastern stub reconnects it.
  ...[-300, 0, 600, 900].map((y) => ({ axis: 'h', at: y, from: WORLD.minX, to: GRID_EAST, width: ROAD_WIDTH })),
  { axis: 'h', at: 300, from: WORLD.minX, to: 600, width: ROAD_WIDTH },
  { axis: 'h', at: 300, from: 1370, to: GRID_EAST, width: ROAD_WIDTH },
  // spur connecting the grid to the test ring's east edge
  { axis: 'h', at: 210, from: 269, to: 300, width: 7 },
];

export const LAKE = { cx: 1350, cy: -150, rx: 110, ry: 70 };
// minX is just east of the roundabout centre so (600,300) still reads as the
// open crossroads in zoneAt() — the village proper starts with Źródłana.
export const VILLAGE = { ...VILLAGE_BOUNDS, minX: 601 };

// ---------- variable road network ----------
// The grid above stays axis-aligned for the village and the ring spur;
// everything here is a polyline so the rest of the countryside can run at any
// angle. Every road (grid included) is flattened into ROAD_SEGMENTS below, so
// surface queries, rendering and texture clipping all use one geometry model.

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

function smoothOpen(knots, per = 8) {
  const pts = [];
  for (let i = 0; i < knots.length - 1; i++) {
    const p0 = knots[Math.max(0, i - 1)], p1 = knots[i];
    const p2 = knots[i + 1], p3 = knots[Math.min(knots.length - 1, i + 2)];
    for (let s = 0; s < per; s++) pts.push(catmull(p0, p1, p2, p3, s / per));
  }
  pts.push(knots[knots.length - 1]);
  return pts;
}

// A sine wobble that is zero at both ends, so wavy roads meet the grid exactly
// at their anchor intersections instead of leaving a gap.
function wavy(a, b, amp, waves = 2, steps = 28) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, off = Math.sin(t * Math.PI * waves) * amp;
    pts.push([a[0] + dx * t + nx * off, a[1] + dy * t + ny * off]);
  }
  return pts;
}

function quad(a, c, b, steps = 12) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    pts.push([
      u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
      u * u * a[1] + 2 * u * t * c[1] + t * t * b[1],
    ]);
  }
  return pts;
}

// Sweeping two-lane highway across the south of the map. It crosses the
// vertical grid roads at shallow angles, which is where the interchanges sit.
const HIGHWAY_KNOTS = [
  [-470, 762], [-260, 744], [-40, 700], [180, 686], [390, 736],
  [600, 824], [820, 852], [1040, 806], [1240, 712], [1460, 666], [1680, 694],
];
const HIGHWAY_PTS = smoothOpen(HIGHWAY_KNOTS);

// Nearest point on a polyline with the tile direction at that point.
function alongPolyline(pts, x) {
  let best = Infinity, idx = 0;
  for (let i = 0; i < pts.length; i++) {
    const d = Math.abs(pts[i][0] - x);
    if (d < best) { best = d; idx = i; }
  }
  const a = pts[Math.max(0, idx - 1)], b = pts[Math.min(pts.length - 1, idx + 1)];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  return { x: pts[idx][0], y: pts[idx][1], dx: dx / len, dy: dy / len };
}

// Diamond-style ramps: each quadrant links the highway to the crossing grid
// road with a curve, so the junction reads as an interchange, not a crossroads.
function interchangeRamps(x, prefix) {
  const h = alongPolyline(HIGHWAY_PTS, x);
  const out = [];
  let n = 1;
  for (const sh of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const a = [h.x + h.dx * sh * 46, h.y + h.dy * sh * 46];
      const b = [x, h.y + sv * 52];
      const c = [h.x + h.dx * sh * 12, h.y + h.dy * sh * 12 + sv * 34];
      out.push({ id: `${prefix}-${n++}`, kind: 'ramp', surface: 'road', width: 6.5, pts: quad(a, c, b) });
    }
  }
  return out;
}

const INTERCHANGES = [600, 1200];

const FEATURE_ROADS = [
  { id: 'highway', kind: 'highway', surface: 'highway', width: 15, pts: HIGHWAY_PTS },
  // Rutted farm tracks through the fields and along the southern edge.
  { id: 'dirt-west', kind: 'dirt', surface: 'dirt', width: 6, pts: wavy([-300, 600], [120, 760], 12) },
  { id: 'dirt-mid', kind: 'dirt', surface: 'dirt', width: 6, pts: wavy([300, 600], [620, 900], 16, 4) },
  // Starts just north of the south traffic loop's corner so that corner stays
  // on tarmac when a car sits at the lane offset.
  { id: 'dirt-east', kind: 'dirt', surface: 'dirt', width: 6, pts: wavy([900, 880], [1500, 780], 14) },
  // Off-angle shortcuts between grid corners; none run through the test ring.
  { id: 'cut-1', kind: 'shortcut', surface: 'road', width: 7, pts: wavy([0, 600], [300, 300], 14) },
  { id: 'cut-2', kind: 'shortcut', surface: 'road', width: 7, pts: wavy([300, 0], [600, 300], 14, 4) },
  { id: 'cut-3', kind: 'shortcut', surface: 'road', width: 7, pts: wavy([600, 0], [900, 300], 14) },
  { id: 'cut-4', kind: 'shortcut', surface: 'road', width: 7, pts: wavy([900, 600], [1200, 900], 14, 4) },
  { id: 'cut-5', kind: 'shortcut', surface: 'road', width: 7, pts: wavy([1200, 0], [1500, 300], 14) },
  ...INTERCHANGES.flatMap((x, i) => interchangeRamps(x, `ramp-${i + 1}`)),
  // Muchowiec airfield: paved runway, taxiway, apron and the access road that
  // skirts the strip. All are polylines so surface queries, rendering and
  // texture clipping share the same geometry as every other road.
  ...AIRFIELD_ROADS,
  // Organic Stara Wieś: named streets, farm lanes and the industrial approach.
  ...VILLAGE_ROADS,
  // East port district: gate, yard lanes, quay, apron and service links.
  ...PORT_ROADS,
];
export { FEATURE_ROADS };

// A traffic circle on the village corner breaks up the last square junction.
// The grid arms pass underneath; the island is drawn over them in the scene.
export const ROUNDABOUTS = [{ cx: 600, cy: 300, r: 20, width: 9, island: 11 }];
export const ROAD_COLORS = {
  road: { shoulder: 0x776d54, surface: 0x9f9370 },
  highway: { shoulder: 0x5f5a4c, surface: 0x5b5a54 },
  dirt: { shoulder: 0x6b5c42, surface: 0x8c6c46 },
  runway: { shoulder: 0x65695c, surface: 0x484947 },
  apron: { shoulder: 0x6f7069, surface: 0x5c605b },
  quay: { shoulder: 0x6c6e67, surface: 0x777b74 },
};

function makeSegments() {
  const out = [];
  const push = (id, kind, surface, width, x1, y1, x2, y2) => {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    if (len < 0.01) return;
    out.push({
      id, kind, surface, width, x1, y1, x2, y2, len, nx: -dy / len, ny: dx / len,
      minX: Math.min(x1, x2) - width / 2, maxX: Math.max(x1, x2) + width / 2,
      minY: Math.min(y1, y2) - width / 2, maxY: Math.max(y1, y2) + width / 2,
    });
  };
  for (let i = 0; i < ROADS.length; i++) {
    const r = ROADS[i];
    push(`grid-${i}`, 'grid', 'road', r.width,
      r.axis === 'v' ? r.at : r.from, r.axis === 'v' ? r.from : r.at,
      r.axis === 'v' ? r.at : r.to, r.axis === 'v' ? r.to : r.at);
  }
  for (const r of FEATURE_ROADS) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      push(r.id, r.kind, r.surface, r.width, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]);
    }
  }
  return out;
}
export const ROAD_SEGMENTS = makeSegments();
const FEATURE_SEGMENTS = ROAD_SEGMENTS.filter((s) => s.kind !== 'grid');

function segmentDistance(x, y, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1)));
  const px = s.x1 + dx * t, py = s.y1 + dy * t;
  return { dist: Math.hypot(x - px, y - py), px, py, heading: Math.atan2(dy, dx) };
}

// Crossings, including angled ones, are found once from the flattened network.
// The scene uses this to draw junction grain exactly once and to keep ruts and
// centerlines away from crossings, so no two roads paint over each other.
function findJunctions() {
  const found = new Map();
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const a = ROAD_SEGMENTS[i];
    for (let j = i + 1; j < ROAD_SEGMENTS.length; j++) {
      const b = ROAD_SEGMENTS[j];
      if (a.id === b.id) continue;
      const rx = a.x2 - a.x1, ry = a.y2 - a.y1;
      const sx = b.x2 - b.x1, sy = b.y2 - b.y1;
      const den = rx * sy - ry * sx;
      if (Math.abs(den) < 1e-6) continue;
      const qx = b.x1 - a.x1, qy = b.y1 - a.y1;
      const t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const x = a.x1 + rx * t, y = a.y1 + ry * t;
      const key = Math.round(x / 2) + ',' + Math.round(y / 2);
      if (!found.has(key)) found.set(key, { x, y, radius: Math.max(a.width, b.width) / 2 + 2 });
      else found.get(key).radius = Math.max(found.get(key).radius, Math.max(a.width, b.width) / 2 + 2);
    }
  }
  return [...found.values()];
}
export const JUNCTIONS = findJunctions();

export function nearRoundabout(x, y, pad = 0) {
  return ROUNDABOUTS.some((rb) => {
    const d = Math.hypot(x - rb.cx, y - rb.cy);
    return d >= rb.island - pad && d <= rb.r + rb.width / 2 + pad;
  });
}

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HOUSE_COLORS = [0xb0876a, 0xc9b795, 0x9a7f66, 0xbfa48a, 0x8f8577];
const ROOF_COLORS = [0x6b4a3a, 0x7c5541, 0x54443c, 0x8a6a4b, 0x5d5148];
const CROP_TONES = [0x8c963e, 0x9aa04b, 0x74833a, 0xa89752, 0x7d9038];
const TREE_TONES = [0x3d5730, 0x46633a, 0x354c28, 0x506b3d, 0x425c33];

let cached = null;

export function buildWorld(seed = 126) {
  if (cached) return cached;
  const rnd = mulberry32(seed);
  const track = buildTrack();
  const buildings = [];
  const trees = [];
  const hedges = [];
  const poles = [];
  const wires = [];
  const reeds = [];
  const haybales = [];

  const fields = FIELD_BLOCKS.map(([x, y], i) => ({
    x, y, w: 300, h: 300, tone: i % 2 ? 0x4a5a2e : 0x5d6b35,
    crop: CROP_TONES[i % CROP_TONES.length],
    rows: i % 2 === 0 ? 'h' : 'v',
    gap: 5 + i,
  }));
  const landmarks = [
    { type: 'windmill', x: 480, y: 720 },
    ...VILLAGE_LANDMARKS,
  ];
  // Barn-find buildings reserve their ground like any landmark, so random
  // trees, poles and farmhouses keep clear of them.
  for (const b of BARNS) landmarks.push({ type: 'barn', x: b.x + b.w / 2, y: b.y + b.h / 2 });
  // Walk-in businesses are ordinary collidable buildings with a placeId tag,
  // so scenery response and chunk culling work without a second physics path.
  for (const p of PLACES) {
    buildings.push({
      x: p.x, y: p.y, w: p.w, h: p.h,
      color: p.color, roof: p.roof, placeId: p.id,
    });
  }
  // Barn finds are the same kind of building with a barnId tag.
  for (const b of BARNS) {
    buildings.push({
      x: b.x, y: b.y, w: b.w, h: b.h,
      color: b.color, roof: b.roof, barnId: b.id,
    });
  }
  // Airfield hangars are ordinary collidable buildings: scenery response and
  // chunk culling work without a second physics path.
  for (const h of AIRFIELD_HANGARS) {
    buildings.push({
      id: h.id, x: h.x, y: h.y, w: h.w, h: h.h,
      color: h.color, roof: h.roof, kind: h.kind, check: h.check,
    });
  }
  // Port sheds, office and container stacks are ordinary collidable buildings:
  // scenery response and chunk culling work without a second physics path.
  for (const b of PORT_BUILDINGS) {
    buildings.push({ ...b });
  }
  const nearTrack = (x, y, pad = 10) =>
    x > track.bounds.minX - pad && x < track.bounds.maxX + pad
    && y > track.bounds.minY - pad && y < track.bounds.maxY + pad;
  const inOrchard = (x, y) => x > ORCHARD.minX - 8 && x < ORCHARD.maxX + 8
    && y > ORCHARD.minY - 8 && y < ORCHARD.maxY + 8;
  const clearSpot = (x, y, pad = 8) =>
    !onRoad(x, y, pad) && !nearTrack(x, y) && !inLake(x, y, pad)
    && !inAirfield(x, y, pad) // no random trees, poles or farmhouses on the airfield
    && !inPort(x, y, pad) // nor in the east port district
    && !(x > VILLAGE.minX - 8 && x < VILLAGE.maxX + 8 && y > VILLAGE.minY - 8 && y < VILLAGE.maxY + 8)
    && !FIELD_BLOCKS.some(([fx, fy]) => x > fx - 8 && x < fx + 308 && y > fy - 8 && y < fy + 308)
    && !inOrchard(x, y)
    && !landmarks.some((l) => Math.hypot(x - l.x, y - l.y) < 28)
    && !PLACES.some((p) => Math.hypot(x - p.x, y - p.y) < 28);

  // Orchard rows, kept inside WORLD bounds and off the roads
  for (let x = ORCHARD.minX; x < ORCHARD.maxX; x += 15) {
    for (let y = ORCHARD.minY; y < ORCHARD.maxY; y += 15) {
      const tx = x + rnd() * 3, ty = y + rnd() * 3;
      if (onRoad(tx, ty, 8)) continue;
      trees.push({ x: tx, y: ty, r: 1.8 + rnd() * 0.4 });
    }
  }

  // Organic farmsteads: long parcels along the new streets, house at the road
  // and a deep barn behind it. houseFits() keeps every footprint off the tarmac
  // and clear of the three shop lots. Industrial sheds use the same collidable
  // building path, so scenery response needs no second physics branch.
  const separate = (b, margin = 1.5) => buildings.every((o) =>
    b.x + b.w + margin < o.x || b.x - margin > o.x + o.w
    || b.y + b.h + margin < o.y || b.y - margin > o.y + o.h);
  const fitsAt = (x, y, w, h) =>
    houseFits(x, y, w, h) && separate({ x: x - w / 2, y: y - h / 2, w, h });
  const fits = (b) => fitsAt(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h);
  const village = villageProps();
  for (const b of village.buildings) {
    if (fits(b)) buildings.push(b);
  }
  for (const b of INDUSTRIAL_BUILDINGS) {
    if (fits(b)) buildings.push(b);
  }
  trees.push(...village.trees.filter((t) => !onRoad(t.x, t.y, 6)));
  // A plot's hedge must stop before it reaches a road or another footprint:
  // long fences cutting across tarmac or through a neighbouring house look
  // broken even though the buildings themselves pass houseFits().
  const hedgeBlocked = (x, y) => onRoad(x, y, 2) || buildings.some((b) =>
    x > b.x - 1 && x < b.x + b.w + 1 && y > b.y - 1 && y < b.y + b.h + 1);
  for (const h of village.hedges) {
    if (hedgeBlocked(h.x1, h.y1)) continue;
    const dx = h.x2 - h.x1, dy = h.y2 - h.y1;
    const len = Math.hypot(dx, dy);
    let end = 0;
    for (let t = 1; t <= len; t += 1) {
      if (hedgeBlocked(h.x1 + dx * t / len, h.y1 + dy * t / len)) break;
      end = t;
    }
    if (end >= 6) {
      hedges.push({ x1: h.x1, y1: h.y1, x2: h.x1 + dx * end / len, y2: h.y1 + dy * end / len });
    }
  }

  // Hedgerows just outside each field, with gaps left as gates. A hedge is
  // also dropped where a dirt track or shortcut crosses it.
  const hedgeClear = (x1, y1, x2, y2) => {
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      if (onRoad(x, y, 1)) return false;
      // The relocated shop lots can sit against a field boundary; never run a
      // field hedge through a building.
      if (buildings.some((b) => x > b.x - 2 && x < b.x + b.w + 2
        && y > b.y - 2 && y < b.y + b.h + 2)) return false;
    }
    return true;
  };
  for (const f of fields) {
    const x0 = f.x + 7, x1 = f.x + f.w - 7, y0 = f.y + 7, y1 = f.y + f.h - 7;
    for (const y of [y0, y1]) {
      const seg = (x1 - x0 - 8) / 3;
      for (let k = 0; k < 3; k++) {
        const a = x0 + k * (seg + 4);
        if (hedgeClear(a, y, a + seg, y)) hedges.push({ x1: a, y1: y, x2: a + seg, y2: y });
      }
    }
    for (const x of [x0, x1]) {
      const seg = (y1 - y0 - 8) / 3;
      for (let k = 0; k < 3; k++) {
        const a = y0 + k * (seg + 4);
        if (hedgeClear(x, a, x, a + seg)) hedges.push({ x1: x, y1: a, x2: x, y2: a + seg });
      }
    }
  }

  // Overhead lines follow the long straight roads, offset to one verge. The
  // offset includes the pole's own width, so at a junction we drop the pole
  // (and break the wire) rather than plant it in the crossing road.
  let lineNo = 0;
  for (const r of ROADS) {
    if (r.width < 9) continue;
    const side = lineNo++ % 2 ? 1 : -1;
    const offset = r.width / 2 + POLE_RADIUS + VERGE + 0.5;
    const count = Math.max(1, Math.floor((r.to - r.from) / 90));
    let last = null;
    for (let i = 0; i <= count; i++) {
      const p = r.from + ((r.to - r.from) * i) / count;
      const x = r.axis === 'v' ? r.at + side * offset : p;
      const y = r.axis === 'h' ? r.at + side * offset : p;
      if (inLake(x, y, 12) || nearTrack(x, y, 4)
          || roadGap(x, y, POLE_RADIUS, POLE_RADIUS) < VERGE
          || onRoad(x, y, POLE_RADIUS)) { last = null; continue; }
      if (last && !wireCrossesRoad(last, { x, y })) {
        wires.push({ x1: last.x, y1: last.y, x2: x, y2: y });
      }
      poles.push({ x, y, axis: r.axis });
      last = { x, y };
    }
  }

  // Trees grow in loose copses rather than a uniform scatter.
  for (let c = 0; c < 30; c++) {
    const cx = -460 + rnd() * 2020, cy = -460 + rnd() * 1440;
    if (!clearSpot(cx, cy, 14)) continue;
    const n = 5 + ((rnd() * 9) | 0);
    for (let j = 0; j < n; j++) {
      const x = cx + (rnd() - 0.5) * 76, y = cy + (rnd() - 0.5) * 76;
      if (!clearSpot(x, y, 8)) continue;
      trees.push({ x, y, r: 1.6 + rnd() * 1.2, tone: TREE_TONES[(rnd() * TREE_TONES.length) | 0] });
    }
  }
  for (let i = 0; i < 120; i++) {
    const x = WORLD.minX + 30 + rnd() * (WORLD.maxX - WORLD.minX - 60);
    const y = WORLD.minY + 30 + rnd() * (WORLD.maxY - WORLD.minY - 60);
    if (!clearSpot(x, y, 8)) continue;
    if (rnd() < 0.12) {
      const w = 14 + rnd() * 8, h = 10 + rnd() * 6;
      const roof = ROOF_COLORS[(rnd() * ROOF_COLORS.length) | 0];
      // clearSpot() checked the anchor; check the footprint as well so wide
      // farmhouses cannot reach across the verge onto a road.
      if (!fitsAt(x, y, w, h)) continue;
      buildings.push({
        x: x - w / 2, y: y - h / 2, w, h,
        color: 0x7d6a55, roof, chimney: i % 4 === 0,
      });
    } else {
      trees.push({ x, y, r: 1.6 + rnd() * 0.6, tone: TREE_TONES[(rnd() * TREE_TONES.length) | 0] });
    }
  }

  for (const f of fields) {
    for (let i = 0; i < 6; i++) {
      const x = f.x + 18 + rnd() * (f.w - 36), y = f.y + 18 + rnd() * (f.h - 36);
      if (onRoad(x, y, 3)) continue;
      haybales.push({ x, y, r: 1.6 + rnd() * 0.7 });
    }
  }
  for (let i = 0; i < 52; i++) {
    const a = (i / 52) * Math.PI * 2 + (rnd() - 0.5) * 0.08;
    const k = 1 + rnd() * 0.1;
    reeds.push({ x: LAKE.cx + Math.cos(a) * LAKE.rx * k, y: LAKE.cy + Math.sin(a) * LAKE.ry * k, r: 1 + rnd() * 1.4 });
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
  return cached;
}
export const makeWorld = buildWorld;

function inIsland(x, y) {
  return ROUNDABOUTS.some((rb) => Math.hypot(x - rb.cx, y - rb.cy) < rb.island);
}

export function onRoad(x, y, pad = 0) {
  if (inIsland(x, y)) return false; // a roundabout island overrides the arms under it
  for (const s of ROAD_SEGMENTS) {
    if (x < s.minX - pad || x > s.maxX + pad || y < s.minY - pad || y > s.maxY + pad) continue;
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1)));
    const px = s.x1 + dx * t, py = s.y1 + dy * t;
    if (Math.hypot(x - px, y - py) <= s.width / 2 + pad) return true;
  }
  for (const rb of ROUNDABOUTS) {
    const d = Math.hypot(x - rb.cx, y - rb.cy);
    if (d >= rb.r - rb.width / 2 - pad && d <= rb.r + rb.width / 2 + pad) return true;
  }
  return false;
}

// Signed distance from a footprint (centered at x/y) to the nearest road
// surface. Negative means the footprint is on the tarmac, which keeps poles
// and houses off the verges even at crossings. Grid roads use their exact
// axis-aligned footprint; angled roads use a conservative circumradius.
export function roadGap(x, y, halfW = 0, halfH = 0) {
  let best = Infinity;
  for (const r of ROADS) {
    const along = r.axis === 'v' ? y : x;
    const halfAlong = r.axis === 'v' ? halfH : halfW;
    if (along + halfAlong < r.from || along - halfAlong > r.to) continue;
    const across = r.axis === 'v' ? x : y;
    const halfAcross = r.axis === 'v' ? halfW : halfH;
    const gap = Math.abs(across - r.at) - (r.width / 2 + halfAcross);
    if (gap < best) best = gap;
  }
  const radius = Math.hypot(halfW, halfH);
  for (const s of FEATURE_SEGMENTS) {
    if (x < s.minX - radius || x > s.maxX + radius
      || y < s.minY - radius || y > s.maxY + radius) continue;
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1)));
    const gap = Math.hypot(x - (s.x1 + dx * t), y - (s.y1 + dy * t)) - s.width / 2 - radius;
    if (gap < best) best = gap;
  }
  for (const rb of ROUNDABOUTS) {
    const gap = Math.abs(Math.hypot(x - rb.cx, y - rb.cy) - rb.r) - rb.width / 2 - radius;
    if (gap < best) best = gap;
  }
  return best;
}

// Sample the whole footprint, not just the anchor: a long roof can reach over
// a curved lane even when its centre passes roadGap().
const footprintClearsRoad = (x, y, w, h, pad = VERGE - 0.5) => {
  const nx = Math.max(2, Math.ceil(w / 3)), ny = Math.max(2, Math.ceil(h / 3));
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= ny; j++) {
      const px = x - w / 2 + (w * i) / nx, py = y - h / 2 + (h * j) / ny;
      if (onRoad(px, py, pad)) return false;
    }
  }
  return true;
};

// True when a whole building footprint sits on the verge, not just its anchor.
const houseFits = (x, y, w, h) =>
  roadGap(x, y, w / 2 + VERGE, h / 2 + VERGE) >= 0
  && footprintClearsRoad(x, y, w, h)
  && !PLACES.some((p) => x - w / 2 < p.x + p.w + 3 && x + w / 2 > p.x - 3
    && y - h / 2 < p.y + p.h + 3 && y + h / 2 > p.y - 3);

// A wire strung between two poles must not span any road on its way — grid,
// highway, ramp or dirt track — or the roundabout's carriageway.
function wireCrossesRoad(a, b) {
  const wx = b.x - a.x, wy = b.y - a.y;
  for (const s of ROAD_SEGMENTS) {
    const rx = s.x2 - s.x1, ry = s.y2 - s.y1;
    const den = wx * ry - wy * rx;
    if (Math.abs(den) < 1e-6) continue; // poles are strung along grid roads
    const qx = s.x1 - a.x, qy = s.y1 - a.y;
    const t = (qx * ry - qy * rx) / den, u = (qx * wy - qy * wx) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
  }
  for (const rb of ROUNDABOUTS) {
    const t = Math.max(0, Math.min(1, ((rb.cx - a.x) * wx + (rb.cy - a.y) * wy) / (wx * wx + wy * wy || 1)));
    const d = Math.hypot(rb.cx - (a.x + wx * t), rb.cy - (a.y + wy * t));
    if (d > rb.island && d < rb.r + rb.width / 2) return true;
  }
  return false;
}

export function inLake(x, y, pad = 0) {
  const dx = (x - LAKE.cx) / (LAKE.rx + pad), dy = (y - LAKE.cy) / (LAKE.ry + pad);
  return dx * dx + dy * dy < 1;
}

export const SURFACES = {
  road: { mu: 0.8, extraDrag: 0, grass: false, kind: 'road' },
  highway: { mu: 0.85, extraDrag: 0, grass: false, kind: 'highway' },
  dirt: { mu: 0.55, extraDrag: 1.1, grass: false, kind: 'dirt' },
  ring: { mu: 0.8, extraDrag: 0, grass: false, kind: 'ring' },
  runway: { mu: 0.88, extraDrag: 0, grass: false, kind: 'runway' },
  apron: { mu: 0.85, extraDrag: 0, grass: false, kind: 'apron' },
  quay: { mu: 0.82, extraDrag: 0, grass: false, kind: 'quay' },
  concrete: { mu: 0.82, extraDrag: 0, grass: false, kind: 'concrete' },
  water: { mu: 0.25, extraDrag: 6.0, grass: true, kind: 'water' },
  grass: { mu: 0.45, extraDrag: 0.5, grass: true, kind: 'grass' },
  mud: { mu: 0.3, extraDrag: 2.0, grass: true, kind: 'mud' },
};

export function surfaceAt(world, x, y) {
  // The airfield resolves only its paved areas; the grass strip and access
  // road deliberately fall through to the road/grass queries below.
  const paved = airfieldSurface(x, y);
  if (paved) return SURFACES[paved];
  const portPaved = portSurface(x, y);
  if (portPaved) return SURFACES[portPaved];
  if (inIsland(x, y)) return SURFACES.grass;
  for (const s of FEATURE_SEGMENTS) {
    if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - (s.x1 + dx * t), y - (s.y1 + dy * t)) <= s.width / 2) {
      return SURFACES[s.surface];
    }
  }
  // The port yard is paved concrete by default; its quay/apron polylines were
  // already resolved above, and the basin was caught by portSurface().
  if (inPort(x, y)) return SURFACES.concrete;
  if (onRoad(x, y)) return SURFACES.road;
  if (nearestOnTrack(world.track, x, y).dist < world.track.width / 2) return SURFACES.ring;
  if (inLake(x, y)) return SURFACES.mud;
  return SURFACES.grass;
}

export function zoneAt(world, x, y) {
  const b = world.track.bounds;
  if (inAirfield(x, y)) return 'MUCHOWIEC AIRFIELD';
  if (inPort(x, y)) return 'PORT DISTRICT';
  if (x > b.minX && x < b.maxX && y > b.minY && y < b.maxY) return 'OVERDRIVE TEST RING';
  if (x > VILLAGE.minX && x < VILLAGE.maxX && y > VILLAGE.minY && y < VILLAGE.maxY) return 'STARA WIES VILLAGE';
  if (inLake(x, y, 20)) return 'THE LAKE';
  for (const f of world.fields) {
    if (x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.h) return 'THE FIELDS';
  }
  return 'OPEN COUNTRYSIDE';
}

export function collidersNear(world, x, y, r) {
  const out = [];
  for (const b of world.buildings) {
    if (x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r) out.push({ type: 'box', ...b });
  }
  for (const t of world.trees) {
    if (Math.abs(t.x - x) < r + TREE_COLLIDER && Math.abs(t.y - y) < r + TREE_COLLIDER) {
      out.push({ type: 'circle', x: t.x, y: t.y, r: TREE_COLLIDER });
    }
  }
  for (const p of world.poles) {
    if (Math.abs(p.x - x) < r + POLE_COLLIDER && Math.abs(p.y - y) < r + POLE_COLLIDER) {
      out.push({ type: 'circle', x: p.x, y: p.y, r: POLE_COLLIDER });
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
    if (d < best) {
      best = d;
      pose = { x: cx, y: cy, heading: Math.atan2(dy, dx) };
    }
  }
  for (const rb of ROUNDABOUTS) {
    const ang = Math.atan2(y - rb.cy, x - rb.cx);
    const cx = rb.cx + Math.cos(ang) * rb.r, cy = rb.cy + Math.sin(ang) * rb.r;
    const d = Math.hypot(x - cx, y - cy);
    if (d < best) { best = d; pose = { x: cx, y: cy, heading: ang + Math.PI / 2 }; }
  }
  void heading;
  return pose;
}

export function chunkKey(x, y) {
  return Math.floor(x / CHUNK) + ',' + Math.floor(y / CHUNK);
}

export function chunkContent(world, cx, cy) {
  const x0 = cx * CHUNK, y0 = cy * CHUNK, x1 = x0 + CHUNK, y1 = y0 + CHUNK;
  const roads = [];
  for (const r of ROADS) {
    if (r.axis === 'v') {
      if (r.at + r.width / 2 < x0 || r.at - r.width / 2 > x1) continue;
      const a = Math.max(r.from, y0), b = Math.min(r.to, y1);
      if (a < b) roads.push({ x1: r.at, y1: a, x2: r.at, y2: b, width: r.width });
    } else {
      if (r.at + r.width / 2 < y0 || r.at - r.width / 2 > y1) continue;
      const a = Math.max(r.from, x0), b = Math.min(r.to, x1);
      if (a < b) roads.push({ x1: a, y1: r.at, x2: b, y2: r.at, width: r.width });
    }
  }
  // Angled feature segments are clipped to the chunk with Liang–Barsky.
  const clip = (ax, ay, bx2, by2) => {
    const dx = bx2 - ax, dy = by2 - ay;
    let t0 = 0, t1 = 1;
    const edges = [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]];
    for (const [p, q] of edges) {
      if (p === 0) { if (q < 0) return null; continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
      else { if (t < t0) return null; if (t < t1) t1 = t; }
    }
    return [ax + t0 * dx, ay + t0 * dy, ax + t1 * dx, ay + t1 * dy];
  };
  const features = [];
  for (const s of FEATURE_SEGMENTS) {
    if (Math.max(s.x1, s.x2) + s.width < x0 || Math.min(s.x1, s.x2) - s.width > x1
      || Math.max(s.y1, s.y2) + s.width < y0 || Math.min(s.y1, s.y2) - s.width > y1) continue;
    const c = clip(s.x1, s.y1, s.x2, s.y2);
    if (c) features.push({ kind: s.kind, width: s.width, x1: c[0], y1: c[1], x2: c[2], y2: c[3] });
  }
  const hit = (o) => o.x + (o.w || o.r || 0) > x0 && o.x - (o.r || 0) < x1 &&
    o.y + (o.h || o.r || 0) > y0 && o.y - (o.r || 0) < y1;
  return {
    roads, features,
    junctions: JUNCTIONS.filter((j) => j.x > x0 && j.x < x1 && j.y > y0 && j.y < y1),
    roundabouts: ROUNDABOUTS.filter((rb) => rb.cx + rb.r > x0 && rb.cx - rb.r < x1
      && rb.cy + rb.r > y0 && rb.cy - rb.r < y1),
    fields: world.fields.filter(hit),
    buildings: world.buildings.filter(hit),
    trees: world.trees.filter((t) => t.x > x0 && t.x < x1 && t.y > y0 && t.y < y1),
    hedges: world.hedges.filter(hit),
    poles: world.poles.filter(hit),
    wires: world.wires.filter((w) => Math.min(w.x1, w.x2) < x1 && Math.max(w.x1, w.x2) > x0
      && Math.min(w.y1, w.y2) < y1 && Math.max(w.y1, w.y2) > y0),
    reeds: world.reeds.filter(hit),
    haybales: world.haybales.filter(hit),
  };
}
