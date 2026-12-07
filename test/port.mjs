// Headless validation of the east port district: geometry, road isolation,
// deck/ramp elevations, surfaces, stacks, route and career hookup.
// Run: node test/port.mjs   (or npm run port)
import {
  WORLD, GRID_EAST, GRID, buildWorld, surfaceAt, zoneAt, collidersNear, ROADS, FEATURE_ROADS,
} from '../src/world.js';
import { buildTrack } from '../src/data/track.js';
import { VILLAGE, FIELD_BLOCKS, LAKE, inLake } from '../src/data/world.js';
import { ZONE as AIRFIELD_ZONE } from '../src/data/airfield.js';
import { ZONE as ELEV_ZONE } from '../src/data/elevation.js';
import { groundAt, DECKS, DECK_TIERS, elevatedSurface } from '../src/data/elevation.js';
import {
  ZONE, WATER, SHIP, HULL, DECK, HATCHES, hatchAt, GANGWAY, GANGWAY_FLARE,
  DECKS as PORT_DECKS, PORT_ROADS, STACKS, BUILDINGS, BULK, PARKING, CRANES,
  inPort, inWater, surfaceAt as portSurface,
} from '../src/data/port.js';
import { routeById, routeLength } from '../src/data/routes.js';
import { eventById } from '../src/data/career.js';

let checks = 0;
function ok(cond, label) {
  checks++;
  if (!cond) { console.error('FAIL ' + label); process.exitCode = 1; }
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const overlap = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
const distToSegment = (x, y, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy)
    / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
};

// ---------- placement and isolation ----------
ok(near(ZONE.minX, GRID_EAST), 'district begins at the old east edge');
ok(near(WORLD.maxX, 2450), 'survey bounds reach the far quay');
ok(!overlap(ZONE, buildTrack().bounds), 'zone clears the test ring');
ok(!overlap(ZONE, VILLAGE), 'zone clears Stara Wieś');
ok(!overlap(ZONE, AIRFIELD_ZONE), 'zone clears Muchowiec');
ok(!overlap(ZONE, ELEV_ZONE), 'zone clears the hill block');
let lakeHit = false, fieldHit = false;
for (let x = ZONE.minX; x <= ZONE.maxX; x += 20) {
  for (let y = ZONE.minY; y <= ZONE.maxY; y += 20) {
    if (inLake(x, y, 5)) lakeHit = true;
    if (FIELD_BLOCKS.some(([fx, fy]) => x > fx && x < fx + 300 && y > fy && y < fy + 300)) fieldHit = true;
  }
}
ok(!lakeHit, 'zone clears the lake');
ok(!fieldHit, 'zone clears the field blocks');
// Every grid road still stops at 1650; only the y=300 stub reaches the gate.
for (const r of ROADS) {
  const hi = r.axis === 'v' ? r.to : r.to;
  const east = r.axis === 'v' ? r.at : hi;
  ok(east <= GRID_EAST + 1e-6, `${r.axis} grid arm stays west of the port`);
}
const hwy = FEATURE_ROADS.find((r) => r.id === 'highway');
let minHwyGap = Infinity;
for (let i = 0; i < hwy.pts.length - 1; i++) {
  for (const p of [hwy.pts[i], hwy.pts[i + 1]]) {
    if (p[0] < ZONE.minX) continue;
    minHwyGap = Math.min(minHwyGap, p[1] - ZONE.maxY);
  }
}
ok(minHwyGap > 100, 'highway stays south of the district');

// ---------- surfaces ----------
ok(surfaceAt(buildWorld(), 1700, 300).kind === 'quay', 'gate reads as quay surface');
ok(surfaceAt(buildWorld(), 2145, 0).kind === 'quay', 'quay road reads as quay');
ok(surfaceAt(buildWorld(), 2177, 0).kind === 'apron', 'apron reads as apron');
ok(surfaceAt(buildWorld(), 2300, 0).kind === 'water', 'harbour reads as water');
ok(surfaceAt(buildWorld(), 2000, 0).kind === 'concrete', 'yard floor reads as concrete');
ok(!surfaceAt(buildWorld(), 1850, -300).grass, 'container yard is not grassy');
ok(surfaceAt(buildWorld(), 0, 0).kind !== 'water', 'the rest of the world is untouched');
ok(portSurface(2300, 0) === 'water' && portSurface(0, 0) === null, 'port surface is local');
ok(inWater(2300, 0) && !inWater(1800, 0), 'inWater distinguishes the basin');
ok(inPort(2000, 0) && !inPort(1600, 0), 'inPort is local to the district');
for (const r of PORT_ROADS) {
  ok(['quay', 'apron'].includes(r.surface), `${r.id} declares a known surface`);
  ok(r.pts.length >= 2 && r.width > 0, `${r.id} is a usable polyline`);
}

// ---------- drivable deck and gangway ----------
ok(DECKS.filter((d) => PORT_DECKS.includes(d)).length === PORT_DECKS.length, 'all port decks are registered');
ok(DECKS.some((d) => d.id === 'ship-deck') && DECKS.some((d) => d.id === 'ship-gangway')
  && DECKS.some((d) => d.id === 'gangway-flare'), 'deck ids are exported');
ok(DECK_TIERS.has('ship-deck') && DECK_TIERS.has('ship-gangway'), 'both decks have draw tiers');
ok(near(DECK.width, SHIP.beam), 'deck spans the carrier beam');
ok((DECK.width - DECK.hatchWidth) / 2 >= 5, 'hatches leave a drivable lane each side');
ok(HATCHES.length === 3 && HATCHES.every((h) => h.w === DECK.hatchWidth && h.h > 0
  && h.x >= DECK.x - DECK.width / 2 && h.x + h.w <= DECK.x + DECK.width / 2),
'hatch covers sit inside the hull and share the deck width data');
ok(hatchAt(DECK.x, -300)?.id === 'hatch-2', 'the gangway lands on the middle hatch cover');
ok(!hatchAt(DECK.x - DECK.hatchWidth / 2 - 4, -300), 'the west deck lane clears the covers');
ok(!hatchAt(DECK.x, -310), 'the gap between covers is clean');
ok(HULL.pts.length >= 4 && HULL.pts.every(([x, y]) => inWater(x, y)), 'hull outline sits in the basin');
ok(DECK.pts.some((p) => p[3] === 0) && DECK.pts.some((p) => p[3] === SHIP.beam),
  'deck stations taper from the full beam to the hull tips');
// The whole hull, not just the 30 m centre strip, must resolve as road even
// though the basin underneath still reports water.
const shoulder = groundAt(SHIP.x + SHIP.beam / 2 - 1, SHIP.y, Infinity);
ok(shoulder.deckId === 'ship-deck' && near(shoulder.z, DECK.z), 'the outer hull shoulder is drivable at deck height');
ok(elevatedSurface('water', shoulder).kind === 'road', 'hull shoulder reads as road, not basin water');
const bow = groundAt(SHIP.x + 5, DECK.y2 - 4, Infinity);
ok(bow.deckId === 'ship-deck', 'the tapered bow is drivable too');
ok(groundAt(SHIP.x + SHIP.beam / 2 + 2, SHIP.y, Infinity).deckId === null,
  'a car past the hull still falls into the basin');
const rampEnd = GANGWAY.pts[GANGWAY.pts.length - 1];
ok(near(rampEnd[0], SHIP.x - SHIP.beam / 2) && near(rampEnd[1], SHIP.y), 'gangway meets the hull edge at deck height');
ok(near(rampEnd[2], DECK.z), 'gangway rises to deck height');
ok(near(groundAt(SHIP.x, SHIP.y, Infinity).z, DECK.z), 'settling on the deck reads z=6.5');
ok(near(groundAt(2145, -300, Infinity).z, 0), 'gangway starts at quay height');
const midRamp = groundAt(2220, -300, 4);
ok(midRamp.z > 3.1 && midRamp.z < 3.5, 'ramp midpoint reads its interpolated height');
ok(midRamp.deckId === 'ship-gangway', 'ramp midpoint is on the gangway deck');
// With the route's 18 m reach a car can be at x≈2163 when the waypoint ticks;
// the shallow first section must still be inside the 0.4 m snap tolerance.
const lateEntry = groundAt(2163, -300, 0);
ok(lateEntry.deckId === 'ship-gangway' && lateEntry.z < 0.4,
  'a late entry 18 m past the mouth still snaps onto the ramp');
ok(GANGWAY.width >= 12, 'gangway is wide enough to aim for at speed');
ok(GANGWAY_FLARE.width > GANGWAY.width && GANGWAY_FLARE.pts[0][2] === GANGWAY.pts[0][2],
  'flared mouth is wider and starts at quay height');
const offAxis = groundAt(2160, SHIP.y - 12, 0);
ok(offAxis.deckId !== null && offAxis.z < 0.4,
  'a car 12 m off-axis still catches the flared mouth');
ok(groundAt(2000, 0).z === 0 && groundAt(2000, 0).deckId === null, 'the yard stays flat');
const grade = groundAt(2240, -300, Infinity).slopeX;
ok(grade > 0 && grade < 0.15, 'gangway climbs eastbound at a driveable grade');

// ---------- yard, buildings, props ----------
ok(STACKS.length === 21, 'seven container rows × three spans');
for (const s of STACKS) {
  ok(s.w > 0 && s.h > 0 && inPort(s.x + s.w / 2, s.y + s.h / 2), `${s.id} is a usable block`);
}
ok(BUILDINGS.length === 3 + STACKS.length + 2, 'sheds, office, stacks and quay barriers are collidable');
const barriers = BUILDINGS.filter((b) => b.kind === 'quay-barrier');
ok(barriers.length === 2 && barriers.every((b) => b.x > GANGWAY_FLARE.pts[0][0]),
  'quay barrier sits at the basin edge, beyond the ramp mouth');
const gapLo = Math.min(...barriers.map((b) => b.y + b.h));
const gapHi = Math.max(...barriers.map((b) => b.y));
ok(gapLo <= SHIP.y - GANGWAY_FLARE.width / 2 && gapHi >= SHIP.y + GANGWAY_FLARE.width / 2,
  'barrier gap covers the full flared mouth');
const worldNow = buildWorld();
ok(collidersNear(worldNow, 2196, -330, 2).some((c) => c.kind === 'quay-barrier'),
  'the barrier is solid beside the ramp');
ok(!collidersNear(worldNow, 2196, SHIP.y, 2).some((c) => c.kind === 'quay-barrier'),
  'the barrier is open at the ramp mouth');
const world = buildWorld();
ok(world.buildings.some((b) => b.id === 'port-shed-a'), 'port buildings reach the world builder');
ok(!world.grid.trees.some((t) => inPort(t.x, t.y)) && !world.grid.poles.some((p) => inPort(p.x, p.y)),
  'no random trees or poles inside the district');
ok(CRANES.length === 3 && CRANES.some((c) => c.kind === 'grab-unloader'), 'two portals and a grab unloader');
ok(BULK.piles.length === 3 && BULK.hopper.w > 0 && BULK.conveyor.length >= 2, 'bulk terminal furniture exists');
ok(PARKING.lots.length === 3 && PARKING.lots.every((l) => l.rows.length >= 1), 'three parking lots with bays');
ok(PARKING.lots.every((l) => l.x >= ZONE.minX && l.x + l.w <= ZONE.maxX), 'parking stays inside the district');
for (const pile of BULK.piles) {
  const cx = pile.x + pile.w / 2, cy = pile.y + pile.h / 2;
  ok(distToSegment(cx, cy, BULK.conveyor[0], BULK.conveyor[1]) < 30,
    `${pile.id} sits under the conveyor gallery`);
}

// ---------- route and career ----------
const route = routeById('dealer-port');
ok(!!route, 'port delivery route exists');
ok(route.waypoints.length >= 8
  && near(route.to.x, DECK.x + DECK.width / 2 - 4) && near(route.to.y, SHIP.y),
'route ends past the hatch covers on the starboard deck lane');
ok(routeLength(route) > 1500, 'route is a long haul');
ok(route.waypoints.some(([x, y]) => x === GRID_EAST && y === 300), 'route passes the gate');
const finalWp = route.waypoints.at(-1);
ok(finalWp[0] - 18 > HATCHES[1].x && finalWp[0] - 18 < HATCHES[1].x + HATCHES[1].w,
  'the final waypoint reach finishes inside the cover, after its bump has fired');
const event = eventById('delivery-port');
ok(!!event && event.type === 'delivery' && event.route === 'dealer-port', 'career event uses the route');
ok((event?.requires ?? []).includes('sprint-runway'), 'port delivery unlocks after the runway sprint');
ok(zoneAt(world, 2000, 0) === 'PORT DISTRICT', 'HUD zone name is set');

console.log(`${checks} port checks passed`);
