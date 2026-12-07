// Headless validation of the short-wheelbase Land Cruiser 40 family and its
// fuel-type-specific swap lists. Run: node test/land-cruiser.mjs
import {
  LAND_CRUISER_VARIANTS, MODELS, ROSTER, findModelPath, paletteFor,
} from '../src/data/cars.js';
import {
  swapFamilyForModel, swapById, buildSwapVariant,
  LC40_PETROL_SWAP_ENGINES, LC40_DIESEL_SWAP_ENGINES,
} from '../src/data/swaps.js';
import { CAR_PRICES } from '../src/data/career.js';
import { ROOFS } from '../src/data/roofs.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { EngineSound } from '../src/audio/EngineSound.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

const ids = LAND_CRUISER_VARIANTS.map((v) => v.id);
check(LAND_CRUISER_VARIANTS.length === 5, 'the 40 Series family should have five variants');
check(new Set(ids).size === ids.length, 'duplicate Land Cruiser variant id');
check(LAND_CRUISER_VARIANTS.every((v) => MODELS.includes(v)), 'every 40 Series variant must be drivable');
const roster = ROSTER.find((m) => m.id === 'land-cruiser-40');
check(!!roster && roster.variants === LAND_CRUISER_VARIANTS, 'roster must expose one 40 Series family');

const petrol = LAND_CRUISER_VARIANTS.filter((v) => !v.diesel);
const diesel = LAND_CRUISER_VARIANTS.filter((v) => v.diesel);
check(petrol.length === 3 && diesel.length === 2, 'expected three petrol and two diesel variants');
check(petrol.every((v) => v.id.startsWith('fj40') || v.id === 'land-cruiser-j40'), 'wrong petrol variants');
check(diesel.every((v) => v.id.includes('bj40') || v.id.startsWith('bj50')), 'wrong diesel variants');

for (const v of LAND_CRUISER_VARIANTS) {
  check(v.sprite === 'land-cruiser' && v.paint === 'landcruiser', `${v.id}: wrong sprite/palette`);
  check(paletteFor(v).colors.some((c) => c.id === v.defaultColor), `${v.id}: default color missing`);
  check(Number.isInteger(CAR_PRICES[v.id]), `${v.id}: no dealership price`);
  check(!!ROOFS[v.id] && ROOFS[v.id].cx === ROOFS['land-cruiser-j40'].cx,
    `${v.id}: hardtop roof box missing or different`);
  const path = findModelPath(MODELS.indexOf(v));
  check(path?.model === roster, `${v.id}: wrong roster path`);
  const car = new CarPhysics(v);
  check(car.drive === 'awd' && car.torqueSplit === 0.5, `${v.id}: not a locked-centre 4x4`);
  check(car.transferCases?.length === 2, `${v.id}: no two-speed transfer case`);
  check(car.cgHeight > 0.6, `${v.id}: tall body needs a raised CG`);
  let t = 0;
  while (t < 20) {
    car.step(1 / 120, { throttle: 1, brake: 0, steer: 0, handbrake: false },
      { mu: 0.8, extraDrag: 0, grass: false });
    t += 1 / 120;
  }
  check(Number.isFinite(car.x) && Number.isFinite(car.y) && Number.isFinite(car.rpm),
    `${v.id}: physics went non-finite`);
}

// Documented gearing: early three-speed, H42 four-speeds and the H55F five.
const gearing = {
  'fj40-f': { gears: 3, low: 2.313, final: 4.11, reverse: 3.676 },
  'land-cruiser-j40': { gears: 4, low: 1.959, final: 4.11, reverse: 4.271 },
  'fj40-1979': { gears: 4, low: 1.959, final: 3.70, reverse: 4.271 },
  'land-cruiser-bj40': { gears: 4, low: 1.959, final: 4.56, reverse: 4.271 },
  'bj50-bandeirante': { gears: 5, low: 1.959, final: 4.56, reverse: 4.84 },
};
for (const [id, spec] of Object.entries(gearing)) {
  const v = LAND_CRUISER_VARIANTS.find((m) => m.id === id);
  check(v.physics.gears.length === spec.gears, `${id}: wrong gear count`);
  check(v.physics.finalDrive === spec.final && v.physics.reverseRatio === spec.reverse,
    `${id}: wrong final drive or reverse ratio`);
  check(v.physics.transferCases[1] === spec.low, `${id}: wrong low range`);
}

// Audio follows fuel: six-cylinder petrols fire three times per revolution,
// the four-cylinder diesels twice, with no choke or flood on either diesel.
const sound = new EngineSound();
for (const v of petrol) {
  sound.configure(v);
  check(sound.cylinders === 6 && sound.pulsesPerRev === 3 && sound.diesel === false,
    `${v.id}: petrol six should fire 3/rev without a diesel flag`);
  check(sound.carbureted === true, `${v.id}: carburetted six should use a choke`);
}
for (const v of diesel) {
  sound.configure(v);
  check(sound.cylinders === 4 && sound.pulsesPerRev === 2 && sound.diesel === true,
    `${v.id}: diesel four should fire 2/rev with a diesel flag`);
  check(sound.carbureted === false && sound.floodLimit === Infinity,
    `${v.id}: diesel must not choke or flood`);
}

// Petrol FJ40s only see petrol engines; BJ40/BJ50 only see diesels.
for (const v of petrol) check(swapFamilyForModel(v)?.id === 'lc40-petrol', `${v.id}: wrong swap family`);
for (const v of diesel) check(swapFamilyForModel(v)?.id === 'lc40-diesel', `${v.id}: wrong swap family`);
check(LC40_PETROL_SWAP_ENGINES.every((e) => !e.diesel && swapFamilyForModel(LAND_CRUISER_VARIANTS.find((v) => !v.diesel))?.engines.includes(e)),
  'petrol swaps must be exclusive to petrol FJ40s');
check(LC40_DIESEL_SWAP_ENGINES.every((e) => e.diesel && swapFamilyForModel(LAND_CRUISER_VARIANTS.find((v) => v.diesel))?.engines.includes(e)),
  'diesel swaps must be exclusive to diesel BJ40/BJ50');
for (const e of [...LC40_PETROL_SWAP_ENGINES, ...LC40_DIESEL_SWAP_ENGINES]) {
  check(!!swapById(e.id), `${e.id}: swap not registered`);
  const built = buildSwapVariant(e.id, e.diesel ? diesel[0] : petrol[0]);
  check(built.diesel === !!e.diesel, `${e.id}: diesel flag lost in the swap`);
  check(built.sprite === 'land-cruiser' && built.physics.gears.length >= 3,
    `${e.id}: swap replaced the body or gearbox`);
}

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({
  ok: true,
  variants: ids,
  petrolSwaps: LC40_PETROL_SWAP_ENGINES.map((e) => e.id),
  dieselSwaps: LC40_DIESEL_SWAP_ENGINES.map((e) => e.id),
}, null, 2));
