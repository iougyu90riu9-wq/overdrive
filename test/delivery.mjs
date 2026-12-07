// Headless validation of delivery routes and cargo damage (no browser).
// Run: node test/delivery.mjs
import { ROUTES, routeById, advanceWaypoint, routeLength, distanceTo, REACH } from '../src/data/routes.js';
import { CRATES, fitCrate, damageFor, conditionAfter, crateById } from '../src/data/cargo.js';
import { ROOFS } from '../src/data/roofs.js';
import { EVENTS, eventById, rateResult } from '../src/data/career.js';
import { WORLD, buildWorld, surfaceAt } from '../src/world.js';
import { buildTrack } from '../src/data/track.js';

const world = buildWorld();

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

check(Object.keys(ROUTES).length >= 7, 'point-to-point routes exist');
for (const [id, route] of Object.entries(ROUTES)) {
  check(routeById(id) === route, 'route resolves by id: ' + id);
  check(route.waypoints.length >= 5, 'route has guidance points: ' + id);
  check(route.from.x > WORLD.minX && route.from.x < WORLD.maxX
    && route.to.y > WORLD.minY && route.to.y < WORLD.maxY, 'route stays in the world: ' + id);
  check(routeLength(route) > 100, 'route has positive length: ' + id);
  check(surfaceAt(world, route.from.x, route.from.y).kind !== 'ring',
    'pickup is not on the circuit: ' + id);
  const [wx, wy] = route.waypoints[0];
  check(advanceWaypoint(route, 0, wx, wy) === 1, 'reaching a waypoint advances: ' + id);
  check(advanceWaypoint(route, 0, wx + REACH + 5, wy) === 0, 'being short of it does not: ' + id);
  check(distanceTo(route, 0, wx, wy) === 0, 'distance to the active waypoint: ' + id);
}
check(routeById('nope') === null, 'unknown route is null');
const lake = ROUTES['village-lake'];
check(advanceWaypoint(lake, lake.waypoints.length, 0, 0) === lake.waypoints.length, 'past the end is stable');
const last = lake.waypoints.length - 1;
check(distanceTo(lake, last, lake.to.x, lake.to.y) < 1, 'final waypoint sits at the destination');

check(CRATES.length === 9 && new Set(CRATES.map((c) => c.id)).size === 9,
  'all nine cargo manifests are distinct');
check(new Set(CRATES.map((c) => c.file)).size === CRATES.length, 'each manifest has its own art file');
check(CRATES.every((c) => c.key && c.w > 0 && c.h > 0 && c.fragility > 0), 'crates have art keys and sizes');
check(crateById('small') === CRATES[0] && crateById('nope') === null, 'crate lookup');
check(fitCrate(null) === CRATES[0], 'no roof falls back to the small crate');
check(fitCrate(ROOFS['126-594']).id === 'big', 'a Maluch roof takes the single big crate');
check(fitCrate(ROOFS['land-cruiser-j40']).fragility > fitCrate(ROOFS['126-594']).fragility,
  'a big roof takes a bigger, more fragile load');

check(damageFor(0, 1) === 0.03 && damageFor(3, 1) === 0.28, 'damage grades map to loss');
check(damageFor(9, 1) === damageFor(3, 1), 'out-of-range grades clamp');
check(damageFor(2, 2) === damageFor(2, 1) * 2, 'fragility scales damage');
check(conditionAfter(1, 0, 1) === 0.97, 'a bump costs a little condition');
check(conditionAfter(0.1, 3, 1) === 0, 'condition never goes negative');
check(conditionAfter(0.5, 0, 1) <= 1, 'condition never exceeds one');

const deliveries = EVENTS.filter((e) => e.type === 'delivery');
check(deliveries.length === 5, 'four delivery events plus the Star haul');
check(eventById('delivery-star-haul')?.classId === 'truck', 'Star haul is a truck-only delivery');
check(deliveries.every((e) => routeById(e.route)), 'every delivery event has a route');
const sprints = EVENTS.filter((e) => e.type === 'sprint');
check(sprints.length >= 3 && sprints.every((e) => routeById(e.route)), 'sprints have routes');
const runway = ROUTES['runway-sprint'];
check(runway.waypoints.every(([x, y]) => surfaceAt(world, x, y).kind === 'runway'),
  'sprint waypoints stay on the concrete');
const street = buildTrack('village-streets');
check(street.pts.length >= 20 && street.length > 300, 'street circuit has a sampled centreline');
check(street.pts.every(([x, y]) => surfaceAt(world, x, y).kind === 'road'),
  'street circuit centreline follows village roads, not the fields');
check(rateResult(deliveries[0], { condition: 0.95, time: 140 }) === 'gold', 'clean fast delivery is gold');
check(rateResult(deliveries[0], { condition: 0, time: 140 }) === 'finish', 'lost cargo is a finish at best');
check(eventById('trial-shakedown').type === 'trial', 'trial events still resolve');

if (errors.length) {
  console.error('delivery FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, routes: Object.keys(ROUTES).length, crates: CRATES.length, checks: 36 }));
