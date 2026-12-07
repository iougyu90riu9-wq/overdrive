// Overdrive airfield district — Muchowiec (EPKM), north of the existing world.
// Pure data + queries so it can be validated headlessly (test/airfield.mjs).
// The runway is a wide FEATURE_ROAD in world.js, not a grid road: the grid arms
// stay pinned at their old northern end so they do not cut across the strip.
// Rendering lives in DriveScene; nothing here imports Phaser.

export const ZONE = { minX: -420, minY: -1180, maxX: 540, maxY: -300 };

// Concrete runway 05L/23R. a is the 05L threshold (south-west), b is 23R
// (north-east). Painted length ~1070 m, width 30 m — the real EPKM figures.
export const RUNWAY = { id: '05L/23R', a: [-250, -340], b: [438, -1160], width: 30 };

// Parallel grass strip 05R/23L, 600 x 60 m, displaced to the west side.
// It is deliberately not a paved surface: grip falls through to grass.
export const STRIP = { id: '05R/23L', a: [-153, -565], b: [233, -1025], width: 60 };

// Apron and taxiway are wide paved polylines so the surface query and the road
// renderer agree on one geometry. A 2-point line with round caps reads as a
// rounded hardstand rather than an arbitrary circle.
export const APRON = { id: 'apron', width: 100, pts: [[140, -1080], [220, -1080]] };
// The first point sits inside the apron's round cap so the two surfaces join;
// the last point reaches into the runway's shoulder rather than stopping short.
export const TAXIWAY = {
  id: 'taxiway', width: 12,
  pts: [[250, -1100], [320, -1120], [370, -1140], [405, -1150], [427, -1155]],
};

// Access road: joins the existing y = -300 grid arm at x = -400 and skirts the
// west side of the runway into the apron. No level crossing over the strip.
export const ACCESS_ROAD = {
  id: 'airfield-access', width: 9,
  pts: [
    [-400, -300], [-420, -500], [-380, -700], [-250, -880],
    [-100, -1030], [80, -1100], [180, -1100],
  ],
};

// Ready-to-spread FEATURE_ROADS entries. Add these to FEATURE_ROADS in
// data/world.js; keep the point counts small — findJunctions() is O(n²).
export const AIRFIELD_ROADS = [
  { id: 'runway', kind: 'runway', surface: 'runway', width: RUNWAY.width, pts: [RUNWAY.a, RUNWAY.b] },
  { id: 'taxiway', kind: 'runway', surface: 'runway', width: TAXIWAY.width, pts: TAXIWAY.pts },
  { id: 'apron', kind: 'apron', surface: 'apron', width: APRON.width, pts: APRON.pts },
  { id: ACCESS_ROAD.id, kind: 'road', surface: 'road', width: ACCESS_ROAD.width, pts: ACCESS_ROAD.pts },
];

// Collidable buildings. x/y are top-left corners, as in buildWorld().buildings.
export const HANGARS = [
  { id: 'hangar-west', x: 195, y: -1175, w: 70, h: 30, roof: 0x8f9296, color: 0xb6b7b2, kind: 'hangar' },
  { id: 'hangar-east', x: 275, y: -1175, w: 70, h: 30, roof: 0x8f9296, color: 0xb6b7b2, kind: 'hangar' },
  // Five adjoining bays read as one long checkered glider shed, as at EPKM.
  { id: 'glider-1', x: -180, y: -1170, w: 68, h: 28, roof: 0x1e211e, color: 0xd8cbb4, kind: 'glider-shed', check: 'brown' },
  { id: 'glider-2', x: -108, y: -1170, w: 68, h: 28, roof: 0x1e211e, color: 0xd8d8d2, kind: 'glider-shed', check: 'grey' },
  { id: 'glider-3', x: -36, y: -1170, w: 68, h: 28, roof: 0x1e211e, color: 0xd8cbb4, kind: 'glider-shed', check: 'pink' },
  { id: 'glider-4', x: 36, y: -1170, w: 68, h: 28, roof: 0x1e211e, color: 0xe0e0da, kind: 'glider-shed', check: 'white' },
  { id: 'glider-5', x: 108, y: -1170, w: 68, h: 28, roof: 0x1e211e, color: 0xd8d8d2, kind: 'glider-shed', check: 'blue' },
  { id: 'aeroklub', x: 20, y: -1060, w: 45, h: 30, roof: 0x6b4a3a, color: 0xc4b59b, kind: 'clubhouse' },
];

// Visual-only furniture. Colliders for the locker/windsock are unnecessary;
// the parked planes are tow props with moving circle colliders (phase 4).
export const PROPS = [
  { id: 'helipad', type: 'helipad', x: 120, y: -970, r: 18, label: 'HEMS' },
  { id: 'inpost', type: 'locker', x: 250, y: -980, w: 8, h: 8, label: 'INPOST' },
  { id: 'windsock', type: 'windsock', x: -40, y: -700 },
  { id: 'bowser', type: 'bowser', x: 260, y: -1070, w: 6, h: 10 },
  { id: 'apron-shed', type: 'small-shed', x: 280, y: -1045, w: 14, h: 9, roof: 0x6d5a86 },
  { id: 'glider-plot', type: 'fence', x: -40, y: -1120, w: 45, h: 30 },
  { id: 'display-plane', type: 'display-plane', x: 60, y: -1080, sprite: 'cesssna-172' },
];

// Parked aircraft. heading is the direction the nose points; noseOffset is the
// distance from the pose centre to the tow hitch at the nose gear.
export const PLANES = [
  {
    id: 'cessna-172', sprite: 'cesssna-172', name: 'CESSNA 172',
    x: 150, y: -1060, heading: -0.872, length: 8.3, spriteWidthPx: 360, noseOffset: 4.2,
  },
  {
    id: 'l-39c', sprite: 'l-39c-albatros', name: 'L-39C ALBATROS',
    x: 210, y: -1100, heading: -0.872, length: 12.5, spriteWidthPx: 600, noseOffset: 6.2,
  },
];

// Marked apron stands for the pushback task.
export const TOW_STANDS = [
  { id: 'stand-1', x: 150, y: -1080, heading: -0.872 },
  { id: 'stand-2', x: 210, y: -1080, heading: -0.872 },
];

const STAND_POS_TOL = 8; // m
const STAND_HEAD_TOL = 0.26; // rad (~15°)
const HITCH_REACH = 6; // m

const runwayDx = RUNWAY.b[0] - RUNWAY.a[0];
const runwayDy = RUNWAY.b[1] - RUNWAY.a[1];
export const RUNWAY_LENGTH = Math.hypot(runwayDx, runwayDy);
export const RUNWAY_HEADING = Math.atan2(runwayDy, runwayDx);

function distToSegment(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  const px = a[0] + dx * t, py = a[1] + dy * t;
  return { dist: Math.hypot(x - px, y - py), t, px, py };
}

function distToPolyline(x, y, pts) {
  let best = Infinity, t = 0, px = pts[0][0], py = pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const hit = distToSegment(x, y, pts[i], pts[i + 1]);
    if (hit.dist < best) { best = hit.dist; px = hit.px; py = hit.py; t = i + hit.t; }
  }
  return { dist: best, t, px, py };
}

export function inAirfield(x, y, pad = 0) {
  return x > ZONE.minX - pad && x < ZONE.maxX + pad
    && y > ZONE.minY - pad && y < ZONE.maxY + pad;
}

export function inRunway(x, y, pad = 0) {
  return distToSegment(x, y, RUNWAY.a, RUNWAY.b).dist <= RUNWAY.width / 2 + pad;
}

export function inStrip(x, y, pad = 0) {
  return distToSegment(x, y, STRIP.a, STRIP.b).dist <= STRIP.width / 2 + pad;
}

export function inApron(x, y, pad = 0) {
  return distToPolyline(x, y, APRON.pts).dist <= APRON.width / 2 + pad;
}

export function inTaxiway(x, y, pad = 0) {
  return distToPolyline(x, y, TAXIWAY.pts).dist <= TAXIWAY.width / 2 + pad;
}

// Only paved surfaces are resolved here. The grass strip and the access road
// are deliberately left to world.surfaceAt(), which checks roads before its
// grass default. Returning null means "no airfield override".
export function surfaceAt(x, y) {
  if (!inAirfield(x, y)) return null;
  if (inRunway(x, y)) return 'runway';
  if (inTaxiway(x, y) || inApron(x, y)) return 'apron';
  return null;
}

export function planeById(id) {
  return PLANES.find((p) => p.id === id) ?? null;
}

export function standById(id) {
  return TOW_STANDS.find((s) => s.id === id) ?? null;
}

// Nose-gear hitch for a towable plane, in world metres.
export function hitchOf(plane) {
  // Live tow states carry only pose, so fall back to the registry's offset.
  const offset = plane.noseOffset ?? planeById(plane.id)?.noseOffset ?? 0;
  return {
    x: plane.x + Math.cos(plane.heading) * offset,
    y: plane.y + Math.sin(plane.heading) * offset,
  };
}

export function nearHitch(x, y, reach = HITCH_REACH) {
  let best = null, bestDist = Infinity;
  for (const p of PLANES) {
    const h = hitchOf(p);
    const d = Math.hypot(x - h.x, y - h.y);
    if (d <= reach && d < bestDist) { best = p; bestDist = d; }
  }
  return best;
}

const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Precision score for parking a plane on a marked stand.
export function standScore(pose, stand) {
  if (!pose || !stand) return { ok: false, score: 0, distance: Infinity, headingError: Infinity };
  const distance = Math.hypot(pose.x - stand.x, pose.y - stand.y);
  const headingError = Math.abs(angleDiff(pose.heading, stand.heading));
  const ok = distance <= STAND_POS_TOL && headingError <= STAND_HEAD_TOL;
  const score = ok
    ? Math.max(0, Math.round(100 - distance * 6 - headingError * 40))
    : 0;
  return { ok, score, distance, headingError };
}
