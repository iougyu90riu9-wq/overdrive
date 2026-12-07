// Headless validation of the 4WD drivetrain: locked-centre torque split,
// two-speed transfer case and the extra traction on loose surfaces.
// Run: npm run awd
import { MODELS } from '../src/data/cars.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

const j40 = MODELS.find((m) => m.id === 'land-cruiser-j40');
check(!!j40, 'J40 missing from MODELS');
if (!j40) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}

const car = new CarPhysics(j40);
check(car.drive === 'awd', `expected awd, got ${car.drive}`);
check(car.torqueSplit === 0.5, 'locked centre should split torque 50/50');
check(car.reverseRatio === 4.271, 'H42 reverse ratio not applied');
check(car.cgHeight > 0.6, 'tall SUV should have a raised CG');
check(Array.isArray(car.transferCases) && car.transferCases.length === 2,
  'expected a two-speed transfer case');
check(car.rangeRatio() === 1, 'should start in high range');
check(car.toggleRange() === 1 && Math.abs(car.rangeRatio() - 1.959) < 1e-9,
  'low range should multiply by 1.959');
car.reset();
check(Math.abs(car.rangeRatio() - 1.959) < 1e-9, 'range is a lever, not a speed state');
check(car.toggleRange() === 0 && car.rangeRatio() === 1, 'range should toggle back to high');
check(car.drivenWheelPositions().length === 4, 'AWD should lay marks from all four wheels');

const rwdVariant = {
  ...j40,
  physics: { ...j40.physics, drive: 'rwd' },
};
const rwd = new CarPhysics(rwdVariant);
check(rwd.drivenWheelPositions().length === 2, 'RWD should only mark the rear pair');
const plainPhysics = { ...j40.physics };
delete plainPhysics.transferCases;
const plain = new CarPhysics({ ...j40, physics: plainPhysics });
check(plain.toggleRange() === null, 'cars with no transfer case must ignore the lever');

const ASPHALT = { mu: 0.8, extraDrag: 0, grass: false };
const GRASS = { mu: 0.45, extraDrag: 0.5, grass: true };
function launch(variant, surface, low = false, seconds = 1.5) {
  const c = new CarPhysics(variant);
  if (low) c.toggleRange();
  const dt = 1 / 120;
  for (let t = 0; t < seconds; t += dt) {
    c.step(dt, { throttle: 1, brake: 0, steer: 0, handbrake: false }, surface);
  }
  return c.speed;
}

const highSpeed = launch(j40, ASPHALT);
const lowSpeed = launch(j40, ASPHALT, true);
check(lowSpeed > highSpeed * 1.2,
  `low range should pull much harder off the line (${highSpeed.toFixed(2)} -> ${lowSpeed.toFixed(2)} m/s)`);

const awdGrass = launch(j40, GRASS, false, 2.5);
const rwdGrass = launch(rwdVariant, GRASS, false, 2.5);
check(awdGrass > rwdGrass * 1.05,
  `4WD should outpull RWD on grass (${rwdGrass.toFixed(2)} -> ${awdGrass.toFixed(2)} m/s)`);

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({
  ok: true,
  split: car.torqueSplit,
  ranges: car.transferCases,
  launchHighMps: +highSpeed.toFixed(2),
  launchLowMps: +lowSpeed.toFixed(2),
  grassAwdMps: +awdGrass.toFixed(2),
  grassRwdMps: +rwdGrass.toFixed(2),
}, null, 2));
