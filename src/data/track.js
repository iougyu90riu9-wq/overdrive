// Closed racing circuits. The original Overdrive test ring is a rendered
// asphalt loop in the open world; additional circuits can be data-only overlays
// on existing paved surfaces (port, airfield, streets) so lap timing works
// without painting a second ring over them.
import { VILLAGE_ROADS } from './village.js';

export const TRACK_WIDTH = 9; // m, default ring
export const PPM = 12; // pixels per meter

// A lap is only complete after the ring has been entered and the checkpoints
// passed. Free roam keeps strict invalid-lap handling for the personal best;
// a career event always counts a full lap, since time already suffers off track.
export const countsAsLap = ({ active = false, invalid = false } = {}, event = null) =>
  !!active && (!!event || !invalid);

// ---------- road-following centreline helpers ----------
// Village roads are Catmull-Rom polylines in metres (data/village.js). Sampling
// those polylines directly keeps a street circuit on tarmac: no diagonal
// shortcuts through hedges, and no second smoothed curve drifting off a lane.

function alongPolyline(pts, s) {
  let d = Math.max(0, s);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    if (d <= len || i === pts.length - 1) {
      const t = Math.max(0, Math.min(1, d / len));
      return [a[0] + dx * t, a[1] + dy * t];
    }
    d -= len;
  }
  return pts[pts.length - 1];
}

// Distance along a road polyline to its closest point to (x, y). Anchors are
// written as readable coordinates; the arc lengths are derived at build time.
function nearestS(pts, x, y) {
  let best = Infinity, at = 0, acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
    const px = a[0] + dx * t, py = a[1] + dy * t;
    const d2 = (x - px) ** 2 + (y - py) ** 2;
    if (d2 < best) { best = d2; at = acc + Math.sqrt(len2) * t; }
    acc += Math.sqrt(len2);
  }
  return at;
}

function sliceRoad(pts, from, to, step = 6) {
  const reverse = to < from;
  const a = Math.min(from, to), b = Math.max(from, to);
  const out = [];
  for (let s = a; s <= b; s += step) out.push(alongPolyline(pts, s));
  out.push(alongPolyline(pts, b));
  return reverse ? out.reverse() : out;
}

function villageStreetLoop() {
  const road = (id) => VILLAGE_ROADS.find((r) => r.id === id).pts;
  const zrodlena = road('zrodlena'), grabowa = road('grabowa');
  const ogrodowa = road('ogrodowa'), dluga = road('dluga');
  // One lap through the junctions: Źródłana × Długa → Źródłana × Grabowa →
  // Grabowa × Ogrodowa → Ogrodowa × Długa → back to the start.
  const z0 = nearestS(zrodlena, 817, 315);
  const z1 = nearestS(zrodlena, 980, 339);
  const g0 = nearestS(grabowa, 980, 339);
  const g1 = nearestS(grabowa, 987, 251);
  const o1 = nearestS(ogrodowa, 987, 251);
  const o0 = nearestS(ogrodowa, 832, 234);
  const d1 = nearestS(dluga, 832, 234);
  const d0 = nearestS(dluga, 817, 315);
  const pts = [
    ...sliceRoad(zrodlena, z0, z1),
    ...sliceRoad(grabowa, g0, g1),
    ...sliceRoad(ogrodowa, o1, o0),
    ...sliceRoad(dluga, d1, d0),
  ];
  // Drop repeated junction samples so the closed polyline has no zero-length
  // segments (pointAtDistance and the lap checkpoints assume real lengths).
  return pts.filter((p, i) => i === 0
    || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.5);
}

// Track definitions. `control` points are Catmull-Rom control vertices in world
// metres; `points` is an explicit centreline sampled from real roads. `drawRing`
// paints the asphalt/gravel ring art (only for the test ring).
const TRACK_DEFS = {
  ring: {
    id: 'ring', name: 'Overdrive Test Ring', width: 9, drawRing: true,
    control: [
      [150, 150], [210, 150], [235, 160], [245, 185], [240, 215], [220, 235],
      [195, 245], [175, 240], [165, 220], [170, 200], [155, 190], [140, 195],
      [125, 180], [130, 160],
    ],
  },
  // Around the middle container block: west cross lane up, top yard lane east,
  // east cross lane down, bottom yard lane west. All on paved port yard roads.
  'port-containers': {
    id: 'port-containers', name: 'Container Loop', width: 8, drawRing: false,
    control: [
      [1930, 350], [1930, 200], [1930, 50], [1930, -100], [1930, -250], [1930, -350],
      [2007, -350], [2085, -350], [2085, -250], [2085, -100], [2085, 50],
      [2085, 200], [2085, 350], [2007, 350],
    ],
  },
  // A tight oval on the bulk carrier's deck, clear of hatch covers.
  'bulker-deck': {
    id: 'bulker-deck', name: 'Bulker Deck Loop', width: 7, drawRing: false,
    control: [
      [2259, -390], [2259, -340], [2259, -270], [2259, -220],
      [2265, -200], [2271, -220], [2271, -270], [2271, -340], [2271, -390],
      [2265, -405],
    ],
  },
  // A loop around the Muchowiec apron hardstand.
  'airfield-apron': {
    id: 'airfield-apron', name: 'Apron Loop', width: 10, drawRing: false,
    control: [
      [110, -1050], [145, -1040], [215, -1040], [250, -1050],
      [265, -1080], [250, -1110], [215, -1120], [145, -1120],
      [110, -1110], [95, -1080],
    ],
  },
  // Stara Wieś street circuit. Its centreline is built from the actual village
  // road polylines (see villageStreetLoop), so it follows Źródłana, Długa,
  // Ogrodowa and Grabowa instead of cutting across the farmstead plots.
  'village-streets': {
    id: 'village-streets', name: 'Stara Wieś Street Circuit', width: 6.5, drawRing: false,
    points: villageStreetLoop,
  },
};

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

const cache = new Map();

function smoothControl(control) {
  const n = control.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = control[(i - 1 + n) % n], p1 = control[i];
    const p2 = control[(i + 1) % n], p3 = control[(i + 2) % n];
    for (let s = 0; s < 24; s++) pts.push(catmull(p0, p1, p2, p3, s / 24));
  }
  return pts;
}

function buildFromDef(def) {
  // `points` is an explicit centreline (already smoothed road polylines).
  // `control` is Catmull-Rom control vertices for a purpose-built circuit.
  const pts = def.points ? def.points() : smoothControl(def.control);
  const cum = [0];
  let length = 0;
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length];
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(length);
  }
  const cps = [];
  for (let k = 0; k < 8; k++) {
    const d = (k * length) / 8;
    let i = 0;
    while (i < cum.length - 2 && cum[i + 1] < d) i++;
    cps.push({ x: pts[i][0], y: pts[i][1], idx: i, d });
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  const m = 24;
  return {
    id: def.id, name: def.name, drawRing: def.drawRing !== false,
    pts, cum, length, cps,
    width: def.width ?? TRACK_WIDTH,
    bounds: { minX: minX - m, minY: minY - m, maxX: maxX + m, maxY: maxY + m },
    start: {
      x: pts[0][0], y: pts[0][1],
      heading: Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]),
    },
  };
}

export function trackById(id = 'ring') {
  if (cache.has(id)) return cache.get(id);
  const def = TRACK_DEFS[id] ?? TRACK_DEFS.ring;
  const track = buildFromDef(def);
  cache.set(id, track);
  return track;
}

export function buildTrack(id = 'ring') {
  if (typeof id !== 'string') return trackById('ring');
  return trackById(id);
}

export const TRACK_IDS = Object.keys(TRACK_DEFS);

// Register a custom closed-circuit track definition at runtime. `control`
// points are Catmull-Rom control vertices in world metres, exactly the format
// emitted by map-editor.html. `id` must not shadow an existing track unless
// `replace` is true. Custom tracks can then use buildTrack(id) or an event
// whose `track` field is `id`; rendering uses `drawRing` as usual.
export function registerTrack(def, { replace = false } = {}) {
  if (!def || typeof def !== 'object') throw new Error('track definition must be an object');
  const id = String(def.id ?? '').trim();
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error('track id must contain only lowercase letters, digits and hyphens');
  if (!replace && TRACK_DEFS[id]) throw new Error(`track already registered: ${id}`);
  if (!Array.isArray(def.control) || def.control.length < 3) throw new Error('track needs at least three control points');
  const control = def.control.map((p) => {
    if (!Array.isArray(p) || p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      throw new Error('control points must be [x, y] with finite numbers');
    }
    return [p[0], p[1]];
  });
  // Reject duplicated adjacent points; smoothControl would emit zero-length
  // segments and checkpoint placement assumes real segments.
  for (let i = 0; i < control.length; i++) {
    const a = control[i], b = control[(i + 1) % control.length];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) throw new Error('control points contain duplicates');
  }
  const width = def.width === undefined ? TRACK_WIDTH : Number(def.width);
  if (!Number.isFinite(width) || width <= 0) throw new Error('track width must be a positive number');
  const name = String(def.name ?? id).trim() || id;
  TRACK_DEFS[id] = {
    id, name, width, control,
    drawRing: def.drawRing === undefined ? false : def.drawRing !== false,
  };
  cache.delete(id);
  if (!TRACK_IDS.includes(id)) TRACK_IDS.push(id);
  return id;
}

// No unregister helper: this is a developer tool; custom tracks live for the
// lifetime of the page and `registerTrack(..., { replace: true })` can replace.

// Signed position relative to the start/finish line. `along` is the distance
// past the line in the racing direction; `across` is the distance along it.
// A sign change in `along` while `across` is small means the line was crossed.
export function startLineOffset(track, x, y) {
  const s = track.start;
  const dx = x - s.x, dy = y - s.y;
  const c = Math.cos(s.heading), sn = Math.sin(s.heading);
  return { along: dx * c + dy * sn, across: dx * sn - dy * c };
}

// nearest centerline segment -> { dist, idx }
export function nearestOnTrack(track, x, y) {
  const pts = track.pts;
  let best = Infinity, bi = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const abx = b[0] - a[0], aby = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * abx + (y - a[1]) * aby) / (abx * abx + aby * aby || 1)));
    const dx = x - (a[0] + abx * t), dy = y - (a[1] + aby * t);
    const d2 = dx * dx + dy * dy;
    if (d2 < best) { best = d2; bi = i; }
  }
  return { dist: Math.sqrt(best), idx: bi };
}

export function pointAtDistance(track, d) {
  const L = track.length;
  d = ((d % L) + L) % L;
  const cum = track.cum, pts = track.pts;
  let i = 0;
  while (i < cum.length - 2 && cum[i + 1] < d) i++;
  const a = pts[i], b = pts[(i + 1) % pts.length];
  const t = (d - cum[i]) / (cum[i + 1] - cum[i] || 1);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, idx: i };
}

export function headingAt(track, idx) {
  const a = track.pts[idx], b = track.pts[(idx + 1) % track.pts.length];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}
