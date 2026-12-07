import { buildWorld, surfaceAt, zoneAt, onRoad, ROADS } from '../src/data/world.js';
import { VARIANTS } from '../src/data/cars.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { buildTrack } from '../src/data/track.js';

const world = buildWorld();
const t = buildTrack();
console.log('ring start', t.start, 'bounds', JSON.stringify(t.bounds));
console.log('center surface', surfaceAt(world, 650, 200), zoneAt(world, 650, 200));
console.log('onRoad(650,200):', onRoad(650, 200));
console.log('ROADS H:', ROADS.filter(r => r.axis === 'h').map(r => [r.at, r.from, r.to]));
console.log('ROADS V:', ROADS.filter(r => r.axis === 'v').map(r => [r.at, r.from, r.to]));

const car = new CarPhysics(VARIANTS[1]);
console.log('car params', JSON.stringify({
  m: car.m, a: car.a, b: car.b, Iz: car.Iz, gears: car.gears, final: car.final,
  torqueAtTorqueRpm: car.torque(3400), torqueAtIdle: car.torque(car.v.idleRpm),
}));
car.reset(t.start);
console.log('car reset ok', car.x, car.y, car.rpm, car.gear);
