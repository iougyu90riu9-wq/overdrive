import { VARIANTS } from '../src/data/cars.js';
import { buildWorld, makeWorld, onRoad, surfaceAt, zoneAt, nearestRoadPose } from '../src/world.js';
import { buildTrack } from '../src/data/track.js';import { CarPhysics } from '../src/physics/CarPhysics.js';

const world = buildWorld();
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL: ' + m); } };

ok(onRoad(-300, -250), 'leftmost grid road exists');
ok(onRoad(1500, 250), 'rightmost grid road exists');
ok(onRoad(300, -200), 'middle grid road exists');
ok(surfaceAt(world, 0, 0).kind === 'road', 'origin is on a road: ' + surfaceAt(world, 0, 0).kind);
ok(zoneAt(world, 0, 0) === 'OPEN COUNTRYSIDE', 'origin zone');
  ok(zoneAt(world, 600, 300) === 'OPEN COUNTRYSIDE', 'world center is open');
const car = new CarPhysics(VARIANTS[1]);
car.reset(nearestRoadPose(world, 0, 0, 0) ?? { x: 0, y: 0 });
ok(onRoad(car.x, car.y, 6), 'car starts on a road');
ok(car.rpm === car.v.idleRpm, 'rpm starts at idle');

for (let i = 0; i < 100; i++) car.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, { mu: 0.8, extraDrag: 0, grass: false });
ok(car.speed > 2, 'car moves: ' + car.speed.toFixed(1));

// off-road decel
const before = car.speed;
for (let i = 0; i < 60; i++) car.step(1 / 60, { throttle: 0, brake: 0, steer: 0, handbrake: false }, { mu: 0.45, extraDrag: 0.5, grass: true });
ok(car.speed < before, 'car slows off-road');

console.log(fails === 0 ? 'boot sanity OK' : fails + ' failures');
process.exit(fails ? 1 : 0);
