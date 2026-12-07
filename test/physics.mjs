import { VARIANTS, MODELS } from '../src/data/cars.js';
import { buildWorld, onRoad, nearestRoadPose } from '../src/data/world.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';

const world = buildWorld();
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL: ' + m); } };

const car = new CarPhysics(VARIANTS[1]);
// Same start the drive scene uses. The map revamp moved the roads, so a
// hardcoded (600, 300) start no longer lands on tarmac.
const start = nearestRoadPose(world, 0, 0, 0) ?? { x: 0, y: 0, heading: 0 };
car.reset(start);
ok(onRoad(car.x, car.y, 6), 'start pose is on a road: ' + [car.x, car.y]);
ok(car.rpm === car.v.idleRpm, 'rpm starts at idle: ' + car.rpm);

for (let i = 0; i < 300; i++) car.step(1 / 120, { throttle: 1, brake: 0, steer: 0, handbrake: false }, { mu: 0.8, extraDrag: 0, grass: false });
ok(car.speed > 2, 'car gains speed: ' + car.speed.toFixed(2));
const shiftResult = car.shift(1);
ok(shiftResult === 'ok' && car.gear === 2, 'shifted up to 2, result=' + shiftResult);
for (let i = 0; i < 200; i++) car.step(1 / 120, { throttle: 1, brake: 0, steer: 0, handbrake: false }, { mu: 0.8, extraDrag: 0, grass: false });
ok(car.rpm > car.v.redline * 0.6, 'rpm builds at redline: ' + car.rpm);
for (let i = 0; i < 600; i++) car.step(1 / 120, { throttle: 0, brake: 1, steer: 0, handbrake: false }, { mu: 0.8, extraDrag: 0, grass: false });
ok(car.speed < 1.5, 'car slows: ' + car.speed.toFixed(2));

const house = world.buildings.find((b) => Math.abs(b.x + b.w / 2 - 650) < 40 && Math.abs(b.y + b.h / 2 - 250) < 40);
if (house) {
  car.x = house.x + house.w / 2 + 10;
  car.y = house.y + house.h / 2 + 10;
  car.vx = 3; car.vy = 0;
  for (let i = 0; i < 60; i++) car.step(1 / 120, { throttle: 0, brake: 0, steer: 0, handbrake: false }, { mu: 0.8, extraDrag: 0, grass: false });
  const movedAway = Math.hypot(car.x - (house.x + house.w / 2), car.y - (house.y + house.h / 2)) > 8;
  ok(movedAway, 'car is pushed out of the house');
}

// The Cappuccino 3AT picks its own ratios: E/Q cannot change gear, but the
// D/R selector still works, and throttle alone makes it upshift.
const auto = new CarPhysics(MODELS.find((v) => v.id === 'cappuccino-ea21r-at'));
auto.reset({ x: 0, y: 0, heading: 0 });
const tarmac = { mu: 0.8, extraDrag: 0, grass: false };
ok(auto.automatic === true, 'automatic flag is set');
ok(auto.shift(1) === 'none' && auto.gear === 1, 'E/Q cannot select a ratio');
ok(auto.shift(-1) === 'ok' && auto.gear === -1, 'R engages at rest');
ok(auto.shift(1) === 'ok' && auto.gear === 1, 'D re-engages below 4 m/s');
for (let i = 0; i < 900; i++) auto.step(1 / 120, { throttle: 1, brake: 0, steer: 0, handbrake: false }, tarmac);
ok(auto.gear > 1 && auto.gear <= auto.gears.length, 'automatic upshifts by itself: gear ' + auto.gear);
for (let i = 0; i < 900; i++) auto.step(1 / 120, { throttle: 0, brake: 1, steer: 0, handbrake: false }, tarmac);
ok(auto.gear < auto.gears.length, 'automatic downshifts as the engine slows: gear ' + auto.gear);

// Every conventional gearbox must carry its documented reverse ratio, not the
// old 3.4 placeholder. Single-speed electrics reverse by motor, not by gear.
for (const v of MODELS) {
  if (v.physics?.gears?.length > 1) {
    ok(typeof v.physics.reverseRatio === 'number',
      v.id + ': documented reverse ratio is present');
  }
}

// Gearbox: only pre-synchro boxes crunch. The check must cover backward shaft
// speed and the reverse gate, which used to be silent.
const road = { mu: 0.8, extraDrag: 0, grass: false };
function rolling(id, gear, vf) {
  const c = new CarPhysics(MODELS.find((v) => v.id === id));
  c.reset({ x: 0, y: 0, heading: 0 });
  c.gear = gear; c.vx = vf; c.vy = 0; c.vf = vf; c.speed = Math.abs(vf);
  return c;
}
const early = rolling('fiat-500-nuova', 2, 4);
ok(early.unsynchronizedFirst === true, 'early Fiat 500 has an unsynchronized 1st');
ok(early.shift(-1) === 'grind' && early.gear === 2, '2->1 grinds while rolling forward');
ok(rolling('fiat-500-nuova', 2, -4).shift(-1) === 'grind', '2->1 grinds while rolling backward');
const modern = rolling('golf-1100', 2, 4);
ok(modern.unsynchronizedFirst === false, 'Golf 1.1 has a synchronized box');
ok(modern.shift(-1) === 'ok' && modern.gear === 1, 'synchronized 2->1 shifts cleanly');
const toR = rolling('fiat-500-nuova', 1, 2);
ok(toR.shift(-1) === 'grind' && toR.gear === 1, 'reverse crunches when still rolling');
const atRest = rolling('fiat-500-nuova', 1, 0);
ok(atRest.shift(-1) === 'ok' && atRest.gear === -1, 'reverse engages at a standstill');
const outOfR = rolling('fiat-500-nuova', -1, -3);
ok(outOfR.shift(1) === 'grind' && outOfR.gear === -1, 'R->1st crunches while rolling backward');

// Reverse ratio is a gearbox ratio: engine speed (and thrust) include the final drive.
const rev = rolling('beetle-1300', -1, -5);
for (let i = 0; i < 3; i++) rev.step(1 / 120, { throttle: 0, brake: 0, steer: 0, handbrake: false }, road);
const expectedRpm = (5 / (2 * Math.PI * rev.wheelR)) * 60 * rev.reverseRatio * rev.final;
ok(Math.abs(rev.rpm - expectedRpm) < 60, 'reverse rpm includes final drive: '
  + Math.round(rev.rpm) + ' vs ' + Math.round(expectedRpm));
// Reverse has no upshift: its ceiling is redline through the reverse ratio, so
// it must differ between gearboxes rather than sitting at one shared speed.
function reverseCeiling(id) {
  const v = MODELS.find((m) => m.id === id);
  const p = v.physics;
  return v.redline * 2 * Math.PI * (p.wheelRadius ?? 0.26)
    / (60 * (p.reverseRatio ?? 3.4) * (p.finalDrive ?? 1));
}
const reverseSpeeds = [];
for (const id of ['fiat-500-nuova', '126-594', 'beetle-1300', 'golf-1100', 'mini-cooper']) {
  const c = rolling(id, -1, 0);
  for (let i = 0; i < 900; i++) c.step(1 / 120,
    { throttle: 0, brake: 1, steer: 0, handbrake: false }, road);
  const ceiling = reverseCeiling(id);
  ok(c.vf < -1 && Math.abs(c.vf) < ceiling * 1.02,
    id + ' reverse stays under its redline ceiling ('
    + Math.abs(c.vf).toFixed(2) + ' vs ' + ceiling.toFixed(2) + ' m/s)');
  reverseSpeeds.push(Math.abs(c.vf));
}
ok(Math.max(...reverseSpeeds) - Math.min(...reverseSpeeds) > 3,
  'different gearboxes give different reverse speeds');

console.log(fails === 0 ? 'drive physics OK' : fails + ' failures');
process.exit(fails ? 1 : 0);
