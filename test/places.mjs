// Headless validation of the walk-in places and their world placement.
// Run: node test/places.mjs
import { PLACES, placeById, placeNear, poseAt, spawnPoseFor } from '../src/data/places.js';
import { buildWorld, VILLAGE, onRoad, roadGap } from '../src/world.js';
import { ZONE as PORT_ZONE } from '../src/data/port.js';
import { ZONE as AIRFIELD_ZONE } from '../src/data/airfield.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

check(PLACES.length === 6, 'garage, customs, dealer, village board, port office and airfield desk');
check(new Set(PLACES.map((p) => p.id)).size === PLACES.length, 'place ids are unique');
check(PLACES.every((p) => placeById(p.id) === p), 'every place resolves by id');
check(placeById('nope') === null, 'unknown place is null');
check(PLACES.every((p) => ['overview', 'paint', 'engine', 'tuning', 'build', 'walker', 'dealer', 'jobs'].includes(p.tab)), 'every place opens a real studio tab');
const inBox = (p, b) => p.x > b.minX && p.x + p.w < b.maxX && p.y > b.minY && p.y + p.h < b.maxY;
check(PLACES.filter((p) => ['garage', 'customs', 'dealer', 'jobs'].includes(p.id))
  .every((p) => inBox(p, VILLAGE)), 'the four village lots sit inside the village');
check(inBox(placeById('port-office'), PORT_ZONE), 'the port office sits in the harbour zone');
check(inBox(placeById('airfield-desk'), AIRFIELD_ZONE), 'the airfield desk sits in the airfield zone');
check(PLACES.every((p) => !onRoad(p.x + p.w / 2, p.y + p.h / 2, 3)), 'no shop stands on a road');

for (const p of PLACES) {
  check(placeNear(p.door.x, p.door.y)?.id === p.id, 'door is in reach: ' + p.id);
  check(placeNear(p.door.x + p.radius + 2, p.door.y)?.id !== p.id, 'outside the door radius: ' + p.id);
  check(placeNear(p.door.x + p.radius + 2, p.door.y, 4)?.id === p.id, 'pad widens the reach: ' + p.id);
}
check(placeNear(-200, -200) === null, 'nowhere near a shop is null');

const pose = poseAt({ x: 12, y: -4, heading: 1.2, onFoot: true });
check(pose.x === 12 && pose.y === -4 && pose.heading === 1.2 && pose.onFoot === true, 'return pose keeps position, heading and mode');
check(poseAt(null) === null, 'no actor gives no pose');

check(spawnPoseFor(null) === null, 'no place gives no spawn pose');
for (const p of PLACES) {
  const pose = spawnPoseFor(p.id);
  check(!!pose, 'shop has a spawn pose: ' + p.id);
  if (!pose) continue;
  check(Math.hypot(pose.x - p.door.x, pose.y - p.door.y) <= 12, 'spawn is by the door: ' + p.id);
  const inside = pose.x > p.x && pose.x < p.x + p.w && pose.y > p.y && pose.y < p.y + p.h;
  check(!inside, 'spawn is clear of the building: ' + p.id);
}
check(spawnPoseFor(PLACES[0]).x === spawnPoseFor('garage').x, 'accepts a place or an id');

// The world builder must reserve the lots and make the buildings collidable.
const world = buildWorld();
const shops = world.buildings.filter((b) => b.placeId);
check(shops.length === PLACES.length, 'each place is a world building');
for (const p of PLACES) {
  const b = shops.find((s) => s.placeId === p.id);
  check(!!b && b.x === p.x && b.y === p.y && b.w === p.w && b.h === p.h, 'shop footprint matches its place: ' + p.id);
  check(roadGap(p.x + p.w / 2, p.y + p.h / 2, p.w / 2 + 2, p.h / 2 + 2) >= 0, 'shop clears the verge: ' + p.id);
}
const houses = world.buildings.filter((b) => !b.placeId);
for (const p of PLACES) {
  const overlap = houses.some((b) => b.x < p.x + p.w && b.x + b.w > p.x
    && b.y < p.y + p.h && b.y + b.h > p.y);
  check(!overlap, 'no world building overlaps ' + p.id);
}

if (errors.length) {
  console.error('places FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, places: PLACES.length, checks: 34 }));
