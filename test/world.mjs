import { buildWorld, surfaceAt, zoneAt, onRoad, roadGap, collidersNear, chunkContent, ROADS, FEATURE_ROADS, ROAD_SEGMENTS, ROUNDABOUTS, JUNCTIONS, SURFACES, ROAD_WIDTH, VERGE, POLE_RADIUS, TREE_COLLIDER, POLE_COLLIDER, WORLD } from '../src/data/world.js';
import { buildTrack, startLineOffset, countsAsLap } from '../src/data/track.js';

const world = buildWorld();
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL: ' + m); } };

// world sanity
ok(onRoad(-300, -250), 'leftmost grid road exists');
ok(onRoad(1500, 250), 'rightmost grid road exists');
ok(onRoad(273, 210), 'spur road meets ring east edge');
ok(surfaceAt(world, 150, 150).kind === 'ring', 'ring surface at start');
ok(zoneAt(world, 150, 150) === 'OVERDRIVE TEST RING', 'ring zone at start');
// Lap counting: free roam rejects invalid laps, career events never silently
// drop a completed lap because the car touched the runoff.
ok(!countsAsLap(), 'no lap without entering the ring');
ok(!countsAsLap({ active: false, invalid: false }), 'lap needs a ring entry');
ok(countsAsLap({ active: true, invalid: false }), 'clean free-roam lap counts');
ok(!countsAsLap({ active: true, invalid: true }), 'invalid free-roam lap is dropped');
ok(countsAsLap({ active: true, invalid: true }, { id: 'trial-shakedown' }), 'event lap still counts');
ok(countsAsLap({ active: true, invalid: false }, { id: 'trial-shakedown' }), 'clean event lap counts');

const ring = world.track;
const st = ring.start;
const ahead = startLineOffset(ring, st.x + Math.cos(st.heading) * 10, st.y + Math.sin(st.heading) * 10);
const behind = startLineOffset(ring, st.x - Math.cos(st.heading) * 10, st.y - Math.sin(st.heading) * 10);
ok(ahead.along > 0 && behind.along < 0, 'start-line side flips across the stripe');
ok(Math.abs(startLineOffset(ring, st.x + Math.sin(st.heading) * 3, st.y - Math.cos(st.heading) * 3).across - 3) < 0.01,
  'start-line across distance measures position along the stripe');
ok(ring.length > 50, 'ring length sane (' + Math.round(ring.length) + 'm)');
ok(ring.bounds.minX > -450 && ring.bounds.maxX < 1650 && ring.bounds.minY > -450 && ring.bounds.maxY < 1050, 'ring inside world bounds');

// center of map: off roads, grassy fields
const midX = (world.track.bounds.minX + world.track.bounds.maxX) / 2 - 300;
const midY = (world.track.bounds.minY + world.track.bounds.maxY) / 2;
const midSurf = surfaceAt(world, midX, midY);
ok(!onRoad(midX, midY, 3), 'center is off roads, got ' + midSurf.kind);
ok(midSurf.kind === 'grass' || midSurf.kind === 'mud', 'center is grass-like, got ' + midSurf.kind);
ok(zoneAt(world, 450, 700) === 'THE FIELDS', 'field zone is fields, got ' + zoneAt(world, 450, 700));

// Bounds now include the airfield to the north and the port to the east.
for (const b of world.buildings) ok(b.x > WORLD.minX - 60 && b.x + b.w < WORLD.maxX + 60
  && b.y > WORLD.minY - 60 && b.y + b.h < WORLD.maxY - 10, 'building near world');
for (const t of world.trees) ok(t.x > WORLD.minX - 60 && t.x < WORLD.maxX + 60
  && t.y > WORLD.minY - 60 && t.y < WORLD.maxY - 10, 'tree near world');
for (const t of world.trees) ok(t.r >= 1.5 && t.r <= 3.5, 'tree size in bounds: ' + t.r);
for (const t of world.trees) ok(!onRoad(t.x, t.y, 6), 'no tree on roads');

for (const r of ROADS) ok((r.axis === 'v' || r.axis === 'h') && r.to > r.from, 'road non-degenerate');

// Variable roads: a wide sweeping highway, dirt tracks, angled shortcuts,
// interchange ramps and a circle instead of a fourth square junction.
const highway = FEATURE_ROADS.find((r) => r.kind === 'highway');
ok(highway && highway.width > ROAD_WIDTH && highway.pts.length > 20, 'highway is a long, wide polyline');
ok(surfaceAt(world, highway.pts[10][0], highway.pts[10][1]).kind === 'highway', 'highway surface label');
const dirt = FEATURE_ROADS.find((r) => r.kind === 'dirt');
ok(SURFACES.dirt.mu < SURFACES.road.mu, 'dirt has less grip than tarmac');
ok(surfaceAt(world, dirt.pts[4][0], dirt.pts[4][1]).kind === 'dirt', 'dirt surface label');
ok(FEATURE_ROADS.some((r) => r.kind === 'ramp'), 'interchange ramps exist');
ok(ROAD_SEGMENTS.some((s) => s.kind === 'shortcut' && Math.abs(s.x2 - s.x1) > 1
  && Math.abs(s.y2 - s.y1) > 1), 'shortcuts run off-angle');
ok(JUNCTIONS.length > ROADS.length, 'angled crossings are registered with the grid ones');
const rb = ROUNDABOUTS[0];
ok(!onRoad(rb.cx, rb.cy) && surfaceAt(world, rb.cx, rb.cy).kind === 'grass', 'roundabout island is grass');
ok(onRoad(rb.cx + rb.r, rb.cy) && surfaceAt(world, rb.cx + rb.r, rb.cy).kind === 'road', 'roundabout carriageway is road');

// Countryside dressing is generated once, stays off the tarmac, and is chunkable.
const g = world.grid;
ok(g.hedges.length > 0 && g.poles.length > 0 && g.wires.length > 0 && g.haybales.length > 0,
  'countryside props generated');
const nearRoad = (p) => ROADS.some((r) => r.axis === 'v'
  ? Math.abs(p.x - r.at) < 12 && p.y >= r.from && p.y <= r.to
  : Math.abs(p.y - r.at) < 12 && p.x >= r.from && p.x <= r.to);
ok(g.poles.every(nearRoad), 'poles sit along road verges');

// Poles and houses clear the tarmac with their whole footprint, including at
// junctions where a point-based onRoad() check used to let them through.
ok(g.poles.every((p) => roadGap(p.x, p.y, POLE_RADIUS, POLE_RADIUS) >= VERGE - 0.01),
  'no pole touches a road');
// Airfield hangars deliberately front the apron, so they are exempt from the
// village house verge rule; their runway/strip clearance is validated in
// test/airfield.mjs instead.
ok(world.buildings.filter((b) => !b.kind).every((b) =>
  roadGap(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2) >= VERGE - 0.01),
  'no house touches a road');
const wireCrossesRoad = (w) => ROADS.some((r) => {
  const alongX = Math.abs(w.y1 - w.y2) < 0.01;
  if (alongX ? r.axis !== 'v' : r.axis !== 'h') return false;
  const across = alongX ? w.y1 : w.x1;
  if (across <= r.from || across >= r.to) return false;
  const lo = alongX ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2);
  const hi = alongX ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2);
  return hi > r.at - r.width / 2 && lo < r.at + r.width / 2;
});
ok(g.wires.every((w) => !wireCrossesRoad(w)), 'no overhead wire crosses a road');

// Solid scenery is queryable with usable radii, and the spawn is clear.
ok(collidersNear(world, 0, 0, 2).length === 0, 'spawn is clear of scenery');
const tree = world.trees[0], pole = world.poles[0], house = world.buildings[0];
ok(collidersNear(world, tree.x, tree.y, 1).some((c) => c.type === 'circle' && c.r === TREE_COLLIDER), 'tree collider');
ok(collidersNear(world, pole.x, pole.y, 1).some((c) => c.type === 'circle' && c.r === POLE_COLLIDER), 'pole collider');
ok(collidersNear(world, house.x + house.w / 2, house.y + house.h / 2, 1).some((c) => c.type === 'box'), 'house collider');

ok(g.landmarks.some((l) => l.type === 'windmill'), 'windmill landmark present');
const kc = chunkContent(world, Math.floor(midX / 240), Math.floor(midY / 240));
ok(Array.isArray(kc.roads) && Array.isArray(kc.features) && Array.isArray(kc.junctions)
  && Array.isArray(kc.buildings) && Array.isArray(kc.hedges)
  && Array.isArray(kc.poles) && Array.isArray(kc.wires), 'chunkContent returns arrays');

console.log(fails === 0 ? 'world OK' : fails + ' failures');
process.exit(fails ? 1 : 0);
