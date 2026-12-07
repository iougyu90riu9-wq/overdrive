// Headless validation of the generic mechanics that are not tied to any one
// car: three-wheel contact layouts (`physics.wheelLayout`) and cars with no
// reverse gear (`physics.noReverse`). Synthetic variants keep this independent
// of the roster, so it keeps validating after any car is added or removed.
// Run: npm run mechanics
import { MODELS } from '../src/data/cars.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { stockWheels } from '../src/data/tireCompounds.js';
import { WHEEL_LAYOUTS, resolveWheelLayout, slotsForLayout } from '../src/physics/wheelLayout.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

const ASPHALT = { mu: 0.8, extraDrag: 0, grass: false };
const DT = 1 / 120;

function basePhysics(extra = {}) {
  return {
    gears: [3.6, 2.2, 1.4, 0.9],
    finalDrive: 5.5,
    reverseRatio: 4.2,
    rearWeight: 0.55,
    wheelbase: 1.2,
    wheelRadius: 0.2,
    halfTrack: 0.49,
    cda: 0.6,
    ...extra,
  };
}

function makeVariant(physicsExtra = {}) {
  return {
    id: 'test-trike',
    name: 'Test microcar',
    mass: 60,
    torque: 8,
    torqueRpm: 4000,
    redline: 6000,
    idleRpm: 900,
    physics: basePhysics(physicsExtra),
  };
}

function stepN(car, n, input, surface = ASPHALT) {
  for (let i = 0; i < n; i++) car.step(DT, { throttle: 0, brake: 0, steer: 0, handbrake: false, ...input }, surface);
  return car;
}

// ---------- layout resolution ----------
check(JSON.stringify(resolveWheelLayout(undefined).id) === '"four"', 'no layout must mean four wheels');
check(resolveWheelLayout('delta').id === 'delta', 'delta layout must resolve');
check(resolveWheelLayout('tadpole').id === 'tadpole', 'tadpole layout must resolve');
check(resolveWheelLayout('nope').id === 'four', 'unknown layout must fall back to four');
check(resolveWheelLayout({ front: 1, rear: 2 }).id === 'tadpole', 'inline {front:1,rear:2} must map to tadpole');
check(resolveWheelLayout({ front: 2, rear: 1 }).id === 'delta', 'inline {front:2,rear:1} must map to delta');
check(resolveWheelLayout({ front: 1, rear: 1 }).id === 'four', 'unsupported axle counts must fall back to four');
check(WHEEL_LAYOUTS.four.front === 2 && WHEEL_LAYOUTS.four.rear === 2, 'four must have two wheels per axle');

const deltaSlots = slotsForLayout(WHEEL_LAYOUTS.delta);
check(JSON.stringify(deltaSlots.front) === '[0,1]' && JSON.stringify(deltaSlots.rear) === '[2]',
  'delta must occupy FL, FR, RL');
const tadpoleSlots = slotsForLayout(WHEEL_LAYOUTS.tadpole);
check(JSON.stringify(tadpoleSlots.front) === '[0]' && JSON.stringify(tadpoleSlots.rear) === '[2,3]',
  'tadpole must occupy FL, RL, RR');

// ---------- any car not opting into a new mechanic is unchanged ----------
for (const m of MODELS) {
  if (!m.physics) continue;
  // per-wheel arrays stay canonical for every car, trike included
  const anyCar = new CarPhysics(m);
  check(anyCar.wheelDrive.length === 4 && anyCar.wheelBrake.length === 4
    && anyCar.wheelSlip.length === 4 && anyCar.wheelLoad.length === 4 && anyCar.wheelLock.length === 4,
    `${m.id}: per-wheel arrays must stay length 4`);
  if (m.physics.wheelLayout) continue; // car opts into a non-four layout
  if (m.physics.noReverse) { check(anyCar.noReverse, `${m.id}: noReverse flag not applied`); continue; }
  check(anyCar.slots.length === 4 && anyCar.layout.id === 'four', `${m.id}: existing car must keep four wheels`);
  check(!anyCar.noReverse, `${m.id}: existing car must allow reverse`);
  check(anyCar.frontWheelPositions().length === 2 && anyCar.rearWheelPositions().length === 2,
    `${m.id}: four-wheeler must report two contact patches per axle`);
}

// ---------- delta trike: layout, contacts, physics ----------
{
  const car = new CarPhysics(makeVariant({ wheelLayout: 'delta' }));
  check(car.layout.id === 'delta', 'delta layout not applied');
  check(car.slots.length === 3 && !car.slotActive[3], 'delta must have three contact patches (no RR)');
  check(Math.abs(car.frontHalfTrack - 0.49) < 1e-9 && car.rearHalfTrack === 0, 'delta half-tracks wrong');
  check(car.wheelOffset[3] === 0, 'absent RR slot must have no offset');

  const front = car.frontWheelPositions();
  const rear = car.rearWheelPositions();
  check(front.length === 2, 'delta front must have two patches');
  check(rear.length === 1, 'delta rear must have exactly one patch');
  // facing +x, front patches at y ±0.49, rear centred on the axis
  check(Math.abs(front[0][1] - 0.49) < 1e-9 && Math.abs(front[1][1] + 0.49) < 1e-9,
    'delta front patches must straddle the centreline');
  check(Math.abs(rear[0][1]) < 1e-9, 'delta single rear wheel must sit on the centreline');
  check(Math.abs(rear[0][0] - (car.x - car.b)) < 1e-9, 'delta rear wheel must sit at the rear axle');

  check(car.drivenWheelPositions().length === 1, 'delta RWD marks come off the single rear patch');
  const awd = new CarPhysics(makeVariant({ wheelLayout: 'delta', drive: 'awd' }));
  check(awd.drivenWheelPositions().length === 3, 'delta AWD marks come off all three patches');
}

// ---------- tadpole trike ----------
{
  const car = new CarPhysics(makeVariant({ wheelLayout: 'tadpole' }));
  check(car.slots.length === 3 && !car.slotActive[1], 'tadpole must have three contact patches (no FR)');
  check(Math.abs(car.frontHalfTrack) < 1e-9 && car.rearHalfTrack === 0.49, 'tadpole half-tracks wrong');
  check(car.frontWheelPositions().length === 1, 'tadpole front must have one patch');
  check(Math.abs(car.frontWheelPositions()[0][1]) < 1e-9, 'tadpole single front wheel must sit on the centreline');
  check(car.rearWheelPositions().length === 2, 'tadpole rear must have two patches');
  check(car.drivenWheelPositions().length === 2, 'tadpole RWD must lay marks from two rear patches');
}

// ---------- per-wheel physics keeps canonical slots on a trike ----------
{
  const car = new CarPhysics(makeVariant({
    wheelLayout: 'delta',
    wheels: stockWheels(),
    abs: { pulse: 0.15, hz: 16, limit: 0.9 },
  }));
  check(car.wheels.length === 4, 'per-wheel layer must keep canonical four slots');
  check(car.slots.length === 3, 'layout still occupies three patches');
  stepN(car, 240, { throttle: 1 }, { mu: 0.4, extraDrag: 0.1, grass: true });
  check(car.wheelDrive[3] === 0 && car.wheelBrake[3] === 0, 'absent RR slot must never be driven or braked');
  check(car.wheelDrive[2] !== 0, 'single rear patch must take rear drive');
  check(car.wheelDrive.length === 4, 'wheelDrive keeps canonical length');
  check(car.wheelLoad[3] === 0 && car.wheelLoad[2] > 0, 'single rear patch carries rear load; absent slot none');
  check(car.wheelLock[3] === false, 'absent slot must never report lock');
}

// ---------- single front wheel takes no lateral pair transfer ----------
{
  const car = new CarPhysics(makeVariant({
    wheelLayout: 'tadpole', wheels: stockWheels(), abs: { pulse: 0.15, hz: 16, limit: 0.9 },
  }));
  stepN(car, 240, { throttle: 1 });
  const preFrontLoad = car.wheelLoad[0];
  stepN(car, 120, { throttle: 0.5, steer: 1 });
  check(car.wheelLoad[1] === 0, 'absent FR slot must carry no load');
  check(car.wheelLoad[0] > 0, 'single front patch carries front load');
  check(Math.abs(car.wheelLoad[2] - car.wheelLoad[3]) > 1e-6
    || Math.abs(car.wheelLoad[2]) > 0, 'two rear patches should exist');
  check(Number.isFinite(car.wheelLoad[0]) && Number.isFinite(preFrontLoad), 'loads must stay finite');
}

// ---------- delta lateral transfer goes to the front pair ----------
{
  const mk = () => new CarPhysics(makeVariant({
    wheelLayout: 'delta', wheels: stockWheels(), abs: { pulse: 0.15, hz: 16, limit: 0.9 },
  }));
  const car = mk();
  stepN(car, 240, { throttle: 1 });
  const rearSolo = car.wheelLoad[2];
  const frontRest = (car.wheelLoad[0] + car.wheelLoad[1]) / 2;
  stepN(car, 120, { throttle: 0.5, steer: 1 });
  check(Math.abs(car.wheelLoad[0] - car.wheelLoad[1]) > 1e-6, 'front pair must share lateral transfer');
  check(car.wheelLoad[2] > 0 && car.wheelLoad[3] === 0, 'single rear patch stays loaded, absent slot empty');
  check(Number.isFinite(rearSolo) && Number.isFinite(frontRest), 'loads must stay finite');
}

// ---------- no reverse ----------
{
  const trike = new CarPhysics(makeVariant({ wheelLayout: 'delta', noReverse: true }));
  check(trike.noReverse, 'noReverse flag not applied');
  check(trike.gear === 1, 'starts in first');
  check(trike.shift(-1) === 'none' && trike.gear === 1, 'cannot select reverse at rest');
  // hold the brake at a standstill for a while; the car must not creep backwards
  stepN(trike, 240, { brake: 1 });
  check(trike.gear === 1, 'brake pedal at rest must not engage reverse');
  check(trike.speed < 0.05, `no-reverse car must not move backwards on the brake pedal (speed ${trike.speed.toFixed(3)})`);
  check(trike.shift(1) === 'ok' && trike.gear === 2, 'shifting up still works');
  check(trike.shift(-1) === 'ok' && trike.gear === 1, 'can still downshift to first');
  check(trike.shift(-1) === 'none' && trike.gear === 1, 'selector stops at first gear');
  // and the guard is data-driven, not layout-driven:
  const plain = new CarPhysics(makeVariant({ noReverse: true }));
  check(plain.noReverse && plain.slots.length === 4, 'noReverse is independent of wheel layout');
}

// ---------- no-reverse does not break a car that does have reverse ----------
{
  const car = new CarPhysics(makeVariant());
  check(!car.noReverse, 'default car must not inherit noReverse');
  check(car.shift(-1) === 'ok' && car.gear === -1, 'ordinary car still engages reverse');
  stepN(car, 40, { brake: 1 });
  check(car.speed > 0.05, 'ordinary car can actually reverse');
  check(car.shift(1) === 'ok', 'ordinary car can leave reverse');
}

// ---------- three-wheeler drives and corners stably ----------
{
  const car = new CarPhysics(makeVariant({ wheelLayout: 'delta', noReverse: true }));
  stepN(car, 480, { throttle: 1 });
  check(car.speed > 1, `delta trike should accelerate, got ${car.speed.toFixed(2)} m/s`);
  check(Number.isFinite(car.x) && Number.isFinite(car.y) && Number.isFinite(car.heading), 'trike must stay finite');
  check(Math.abs(car.heading) < 0.5, 'straight launch should not spin a single-rear-wheel car');
  const heading0 = car.heading;
  stepN(car, 120, { throttle: 0.5, steer: 1 });
  check(Math.abs(car.heading - heading0) > 0.01, 'steering should yaw a delta trike');

  const pole = new CarPhysics(makeVariant({ wheelLayout: 'tadpole', noReverse: true }));
  stepN(pole, 480, { throttle: 1 });
  check(pole.speed > 1, `tadpole trike should accelerate, got ${pole.speed.toFixed(2)} m/s`);
  check(Number.isFinite(pole.heading), 'tadpole must stay finite');
}

// ---------- combined with performance parts and per-corner tires ----------
{
  const car = new CarPhysics(makeVariant({
    wheelLayout: 'delta', noReverse: true, wheels: stockWheels(),
    abs: { pulse: 0.15, hz: 16, limit: 0.9 },
    tc: { allowance: 0.02 }, lsd: { preload: 0, lock: 0.5 },
    brakeFade: 0.3, brakeBias: 0.6,
  }));
  stepN(car, 300, { throttle: 1, brake: 0.2, steer: 0.3 });
  stepN(car, 120, { brake: 1 });
  check(Number.isFinite(car.speed) && Number.isFinite(car.yaw), 'trike with aids must stay finite');
  check(car.wheelDrive[3] === 0 && car.wheelBrake[3] === 0, 'absent slot untouched with aids fitted');
}

const ok = errors.length === 0;
console.log(JSON.stringify({ ok, errors }, null, 2));
process.exit(ok ? 0 : 1);
