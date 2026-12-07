// Headless validation of the Muchowiec airfield district: geometry, surface
// precedence, isolation from the existing world, prop placement and stand
// scoring. Run: node test/airfield.mjs   (or npm run airfield)
import { buildTrack } from '../src/data/track.js';
import {
  VILLAGE, FIELD_BLOCKS, LAKE, inLake,
} from '../src/data/world.js';
import { ZONE as ELEV_ZONE } from '../src/data/elevation.js';
import {
  ZONE, RUNWAY, STRIP, APRON, TAXIWAY, ACCESS_ROAD, AIRFIELD_ROADS,
  HANGARS, PROPS, PLANES, TOW_STANDS, RUNWAY_LENGTH, RUNWAY_HEADING,
  inAirfield, inRunway, inStrip, inApron, inTaxiway, surfaceAt,
  planeById, standById, hitchOf, nearHitch, standScore,
} from '../src/data/airfield.js';

let checks = 0;
function ok(cond, label) {
  checks++;
  if (!cond) {
    console.error('FAIL ' + label);
    process.exitCode = 1;
  }
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const overlap = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
const distToSegment = (x, y, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
};

// ---------- runway geometry ----------
ok(near(RUNWAY_LENGTH, 1070, 5), 'runway is 1:1 EPKM length (~1070 m)');
ok(near(RUNWAY.width, 30), 'runway is 30 m wide');
ok(Math.abs(RUNWAY_HEADING + 0.872) < 0.02, 'runway heading is ~050°/230°');
ok(near(STRIP.width, 60), 'parallel grass strip is 60 m wide');
const stripLen = Math.hypot(STRIP.b[0] - STRIP.a[0], STRIP.b[1] - STRIP.a[1]);
ok(near(stripLen, 600, 5), 'grass strip is ~600 m long');
// The strip must be parallel to, and clear of, the concrete.
const stripHeading = Math.atan2(STRIP.b[1] - STRIP.a[1], STRIP.b[0] - STRIP.a[0]);
ok(Math.abs(stripHeading - RUNWAY_HEADING) < 0.02, 'grass strip is parallel to the runway');
let minStripGap = Infinity;
for (const p of [STRIP.a, STRIP.b]) {
  minStripGap = Math.min(minStripGap, distToSegment(p[0], p[1], RUNWAY.a, RUNWAY.b));
}
ok(minStripGap > RUNWAY.width / 2 + STRIP.width / 2, 'strip does not overlap the runway');

// ---------- isolation ----------
const track = buildTrack();
ok(!overlap(ZONE, track.bounds), 'zone clears the test ring');
ok(!overlap(ZONE, VILLAGE), 'zone clears Stara Wieś');
ok(!overlap(ZONE, ELEV_ZONE), 'zone clears the elevation block');
let lakeHit = false, fieldHit = false;
for (let x = ZONE.minX; x <= ZONE.maxX; x += 10) {
  for (let y = ZONE.minY; y <= ZONE.maxY; y += 10) {
    if (inLake(x, y, 5)) lakeHit = true;
    if (FIELD_BLOCKS.some(([fx, fy]) => x > fx && x < fx + 300 && y > fy && y < fy + 300)) fieldHit = true;
  }
}
ok(!lakeHit, 'zone clears the lake');
ok(!fieldHit, 'zone clears the field blocks');

// ---------- surfaces ----------
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const rmid = mid(RUNWAY.a, RUNWAY.b);
const smid = mid(STRIP.a, STRIP.b);
ok(surfaceAt(...rmid) === 'runway', 'runway centre reads as runway');
ok(inRunway(...rmid) && !inRunway(0, 0), 'inRunway is local to the strip');
ok(surfaceAt(APRON.pts[0][0] + 40, -1080) === 'apron', 'apron centre reads as apron');
ok(inApron(180, -1080) && !inApron(0, 0), 'inApron is local to the hardstand');
ok(surfaceAt(...smid) === null, 'grass strip falls through to the world grass default');
ok(inStrip(...smid) && !inStrip(...rmid), 'inStrip distinguishes the parallel strip');
ok(inTaxiway(370, -1140) && surfaceAt(370, -1140) === 'apron', 'taxiway is paved apron surface');
ok(surfaceAt(0, 0) === null && !inAirfield(0, 0), 'the rest of the world is untouched');
for (const r of AIRFIELD_ROADS) {
  ok(['runway', 'apron', 'road'].includes(r.surface), `${r.id} declares a known surface`);
  ok(r.pts.length >= 2 && r.width > 0, `${r.id} is a usable polyline`);
}
ok(AIRFIELD_ROADS.length === 4, 'runway, taxiway, apron and access road are exported');

// Access road must skirt the runway rather than cross it. The normal's sign
// depends on the heading, so compare perpendicular distance magnitude.
const dx = RUNWAY.b[0] - RUNWAY.a[0], dy = RUNWAY.b[1] - RUNWAY.a[1];
const len = Math.hypot(dx, dy);
const sideX = -dy / len, sideY = dx / len;
let minSide = Infinity;
for (const p of ACCESS_ROAD.pts) {
  const side = (p[0] - RUNWAY.a[0]) * sideX + (p[1] - RUNWAY.a[1]) * sideY;
  minSide = Math.min(minSide, Math.abs(side));
}
ok(minSide > RUNWAY.width / 2 + ACCESS_ROAD.width / 2 + 20,
  'access road clears the runway with verge to spare');
const taxiEnd = TAXIWAY.pts[TAXIWAY.pts.length - 1];
ok(distToSegment(taxiEnd[0], taxiEnd[1], RUNWAY.a, RUNWAY.b) < RUNWAY.width / 2 + 5,
  'taxiway meets the runway threshold');

// ---------- buildings and props ----------
const footprintClear = (b, segA, segB, halfWidth) => {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const radius = Math.hypot(b.w, b.h) / 2;
  return distToSegment(cx, cy, segA, segB) > halfWidth + radius;
};
for (const b of HANGARS) {
  ok(b.x > ZONE.minX && b.x + b.w < ZONE.maxX && b.y > ZONE.minY && b.y + b.h < ZONE.maxY,
    `${b.id} sits inside the airfield zone`);
  ok(footprintClear(b, RUNWAY.a, RUNWAY.b, RUNWAY.width / 2), `${b.id} clears the runway`);
  ok(footprintClear(b, STRIP.a, STRIP.b, STRIP.width / 2), `${b.id} clears the grass strip`);
}
let overlapBuildings = false;
for (let i = 0; i < HANGARS.length; i++) {
  for (let j = i + 1; j < HANGARS.length; j++) {
    const a = HANGARS[i], b = HANGARS[j];
    if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) overlapBuildings = true;
  }
}
ok(!overlapBuildings, 'hangar footprints do not overlap');
for (const p of PROPS) ok(inAirfield(p.x, p.y), `${p.id} is in the airfield district`);
ok(HANGARS.some((h) => h.kind === 'clubhouse'), 'Aeroklub Śląski clubhouse is authored');
ok(HANGARS.filter((h) => h.kind === 'glider-shed').length === 5, 'five checkered glider sheds are authored');
ok(PROPS.some((p) => p.id === 'helipad'), 'HEMS helipad is authored');
ok(PROPS.some((p) => p.id === 'inpost'), 'InPost locker is a delivery landmark');

// ---------- planes and stands ----------
ok(PLANES.length === 2 && planeById('cessna-172') && planeById('l-39c'),
  'both supplied aircraft are in the registry');
ok(near(planeById('l-39c').spriteWidthPx, 600), 'L-39 sprite width matches the supplied art');
for (const p of PLANES) {
  ok(inApron(p.x, p.y), `${p.id} is parked on the apron`);
  ok(!inRunway(p.x, p.y), `${p.id} is clear of the runway`);
  const h = hitchOf(p);
  ok(inApron(h.x, h.y), `${p.id} tow hitch is reachable from the apron`);
  ok(nearHitch(h.x, h.y)?.id === p.id, `${p.id} hitch is found by nearHitch`);
}
ok(nearHitch(0, 0) === null, 'no hitch out in the countryside');
for (const s of TOW_STANDS) {
  ok(inApron(s.x, s.y), `${s.id} is marked on the apron`);
  ok(Math.abs(s.heading - RUNWAY_HEADING) < 0.02, `${s.id} aligns with the runway`);
  ok(standById(s.id) === s, `${s.id} resolves by id`);
}
const exact = standScore({ ...TOW_STANDS[0] }, TOW_STANDS[0]);
ok(exact.ok && exact.score === 100 && near(exact.distance, 0), 'an exact park scores 100');
ok(!standScore({ x: TOW_STANDS[0].x + 20, y: TOW_STANDS[0].y, heading: TOW_STANDS[0].heading }, TOW_STANDS[0]).ok,
  'a 20 m error fails the stand');
ok(!standScore({ ...TOW_STANDS[0], heading: TOW_STANDS[0].heading + 0.5 }, TOW_STANDS[0]).ok,
  'a 30° heading error fails the stand');

// ---------- connectivity and blocked surfaces ----------
const distToPolyline = (x, y, pts) => {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    best = Math.min(best, distToSegment(x, y, pts[i], pts[i + 1]));
  }
  return best;
};
const taxiStart = TAXIWAY.pts[0], taxiLast = TAXIWAY.pts[TAXIWAY.pts.length - 1];
ok(distToPolyline(taxiStart[0], taxiStart[1], APRON.pts) < APRON.width / 2,
  'taxiway starts inside the apron (no dead-end stub)');
ok(distToSegment(taxiLast[0], taxiLast[1], RUNWAY.a, RUNWAY.b) < RUNWAY.width / 2,
  'taxiway ends on the runway shoulder');
const accessStart = ACCESS_ROAD.pts[0], accessEnd = ACCESS_ROAD.pts[ACCESS_ROAD.pts.length - 1];
ok(Math.abs(accessStart[1] + 300) < 0.01 && accessStart[0] >= -450 && accessStart[0] <= 1650,
  'access road joins the y = -300 grid arm');
ok(distToPolyline(accessEnd[0], accessEnd[1], APRON.pts) < APRON.width / 2,
  'access road ends inside the apron');

// Sample whole footprints: roadGap() uses a conservative circumradius that
// wrongly reports wide, shallow hangars as sitting on the apron.
let blocked = false;
for (const b of HANGARS) {
  for (let x = b.x; x <= b.x + b.w && !blocked; x += 2) {
    for (let y = b.y; y <= b.y + b.h; y += 2) {
      if (distToSegment(x, y, RUNWAY.a, RUNWAY.b) <= RUNWAY.width / 2
        || distToSegment(x, y, STRIP.a, STRIP.b) <= STRIP.width / 2
        || distToPolyline(x, y, APRON.pts) <= APRON.width / 2
        || distToPolyline(x, y, TAXIWAY.pts) <= TAXIWAY.width / 2
        || distToPolyline(x, y, ACCESS_ROAD.pts) <= ACCESS_ROAD.width / 2) {
        blocked = true;
        break;
      }
    }
  }
}
ok(!blocked, 'no hangar footprint blocks any airfield road');

// Ground furniture that is meant to sit off the tarmac must clear it too.
let propBlocked = false;
for (const p of PROPS.filter((q) => q.type === 'fence' || q.type === 'small-shed')) {
  const hw = (p.w ?? 8) / 2, hh = (p.h ?? 8) / 2;
  for (let x = p.x - hw; x <= p.x + hw && !propBlocked; x += 2) {
    for (let y = p.y - hh; y <= p.y + hh; y += 2) {
      if (distToPolyline(x, y, ACCESS_ROAD.pts) <= ACCESS_ROAD.width / 2
        || distToPolyline(x, y, APRON.pts) <= APRON.width / 2
        || distToPolyline(x, y, TAXIWAY.pts) <= TAXIWAY.width / 2
        || distToSegment(x, y, RUNWAY.a, RUNWAY.b) <= RUNWAY.width / 2) {
        propBlocked = true;
        break;
      }
    }
  }
}
ok(!propBlocked, 'fenced plot and small shed clear the airfield roads');

// No unintended crossings: a proper centreline intersection between the
// runway and any other road would cut markings and create a junction island.
const segments = AIRFIELD_ROADS.flatMap((r) => r.pts.slice(0, -1).map((p, i) =>
  ({ id: r.id, a: p, b: r.pts[i + 1] })));
const crosses = (p, q) => {
  const rx = p.b[0] - p.a[0], ry = p.b[1] - p.a[1];
  const sx = q.b[0] - q.a[0], sy = q.b[1] - q.a[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return false;
  const t = ((q.a[0] - p.a[0]) * sy - (q.a[1] - p.a[1]) * sx) / den;
  const u = ((q.a[0] - p.a[0]) * ry - (q.a[1] - p.a[1]) * rx) / den;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6;
};
const runwaySeg = segments.find((s) => s.id === 'runway');
ok(!segments.some((s) => s.id !== 'runway' && crosses(runwaySeg, s)),
  'no road crosses the runway centreline');
ok(!segments.some((s) => s.id !== 'apron' && crosses(segments.find((p) => p.id === 'apron'), s)),
  'no road crosses the apron centreline');

console.log(`airfield: ${checks} checks passed`);
