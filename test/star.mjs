// Headless validation of the FSC Star 25 / 27 family (no browser needed).
// Run: npm run star
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MODELS, STAR_VARIANTS, ROSTER, paletteFor, findModelPath,
} from '../src/data/cars.js';
import { roofFor } from '../src/data/roofs.js';
import {
  TUNING_PARTS, tuningCode, parseTuning, sanitizeTuning, bodyIsCovered,
} from '../src/data/tuning.js';
import {
  CAR_PRICES, UPGRADE_PRICES, CLASSES, EVENTS, eligible, eventById, dataIssues,
} from '../src/data/career.js';
import { JOBS } from '../src/data/jobs.js';
import { EngineSound } from '../src/audio/EngineSound.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { buildTrack } from '../src/data/track.js';

const errors = [];
let checks = 0;
const check = (ok, msg) => {
  checks++;
  if (!ok) errors.push(msg);
};

const [star25, star27] = STAR_VARIANTS;
check(STAR_VARIANTS.length === 2, 'the Star family has two variants');
check(star25?.id === 'star-25' && star27?.id === 'star-27', 'unexpected Star variant ids');
check(STAR_VARIANTS.every((v) => MODELS.includes(v)), 'every Star is drivable');
check(star25.sprite === 'star-25' && star27.sprite === 'star-25',
  'both Stars share the cab-and-chassis art');

// Documented figures from docs/fsc-star-research.md.
check(star25.cc === 4196 && star25.hp === 95, 'Star 25 S472 spec');
check(star27.cc === 5650 && star27.hp === 100, 'Star 27 S53 spec');
check(star25.mass === 3425 && star27.mass === 3635, 'Star kerb masses');
check(star25.wheelbase === 3 && star27.wheelbase === 3, '3.0 m wheelbase');
for (const v of STAR_VARIANTS) {
  check(v.physics.finalDrive === 7.17, `${v.id}: 7.17 rear axle`);
  check(v.physics.gears.length === 5, `${v.id}: five-speed box`);
  check(v.physics.speedLimit == null, `${v.id}: no electronic speed governor`);
  check(v.cylinders === 6, `${v.id}: inline-six sound profile`);
  check(Number.isInteger(CAR_PRICES[v.id]), `${v.id}: no dealership price`);
  check(!!roofFor(v), `${v.id}: no load-area measurement`);
  check(paletteFor(v).colors.some((c) => c.id === v.defaultColor), `${v.id}: default paint not in palette`);
  const path = findModelPath(MODELS.indexOf(v));
  check(path?.model?.id === 'star', `${v.id}: not under the FSC Star roster entry`);
  check(path?.brand?.id === 'fsc', `${v.id}: not under the FSC brand`);
}
check(roofFor(star25).cx === roofFor(star27).cx, 'shared body shares a load area');
check(ROSTER.some((m) => m.id === 'star' && m.unlocked), 'FSC Star roster entry is unlocked');

// The diesel is the point of the Star 27: glow plugs, knock, no choke/flood.
const sound = new EngineSound();
sound.configure(star25);
check(sound.diesel === false && sound.carbureted === true, 'Star 25 is a carburetted petrol six');
check(sound.pulsesPerRev === 3, 'Star 25 even-firing six: three pulses per revolution');
sound.configure(star27);
check(sound.diesel === true, 'Star 27 must be flagged diesel');
check(sound.carbureted === false, 'diesel must not use a choke/carburettor model');
check(sound.pulsesPerRev === 3, 'Star 27 even-firing six: three pulses per revolution');

// Flatbed body layer: scoped to the Stars, saved in tuning codes, cosmetic.
const bed = TUNING_PARTS.flatbed;
check(bed?.key === 'star-flatbed' && bed.slot === 'bed', 'flatbed overlay part is wired');
check(bed.models?.includes('star-25') && bed.models?.includes('star-27'), 'flatbed fits both Stars');
check(Number.isInteger(UPGRADE_PRICES.flatbed), 'flatbed has a customs-shop price');
check(parseTuning(tuningCode({ bed: 'flatbed' })).bed === 'flatbed', 'flatbed survives a tuning code');
check(sanitizeTuning({ bed: 'flatbed', rear: 'mini-wing' }, star25).rear === 'none',
  'a Fiat wing cannot follow the player into a Star');
check(sanitizeTuning({ bed: 'flatbed' }, MODELS[0]).bed === 'none',
  'the flatbed cannot be fitted to another family');
check(parseTuning('none:none:none:none').bed === 'none',
  'old four-field saved tuning codes still parse');
check(bodyIsCovered({ bed: 'flatbed' }) === true, 'a fitted flatbed covers the load');
check(bodyIsCovered({ bed: 'none' }) === false, 'a bare chassis shows the cargo');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const drive = fs.readFileSync(path.join(root, 'src', 'scenes', 'DriveScene.js'), 'utf8');
check(drive.includes('if (bodyIsCovered(this.tuning)) this.cargoSprite.setVisible(false);'),
  'drive scene hides roof cargo under the flatbed tarp');

// Truck class, event and job: both Stars are eligible, other cars are not.
check(CLASSES.truck?.rules.ids?.join() === 'star-25,star-27', 'truck class covers both Stars');
check(eligible(star25, 'truck') && eligible(star27, 'truck'), 'Stars qualify for the truck class');
check(!eligible(MODELS.find((m) => m.id === '126-594'), 'truck'), 'a Maluch is not a truck');
check(eventById('delivery-star-haul')?.classId === 'truck', 'Star haul event uses the truck class');
check(EVENTS.some((e) => e.id === 'delivery-star-haul' && e.route === 'dealer-port'),
  'Star haul event is wired to the port route');
check(JOBS['hire-star-haul']?.classId === 'truck', 'Star freight job uses the truck class');
check(dataIssues().length === 0, `career data issues: ${dataIssues().join(', ')}`);

// They must actually drive: a full-throttle run for each, no NaNs and a
// healthy acceleration, no speedLimit governor applied to the stock car.
const track = buildTrack();
for (const v of STAR_VARIANTS) {
  const car = new CarPhysics(v);
  car.reset(track.start);
  const input = { throttle: 1, brake: 0, steer: 0, handbrake: false };
  for (let i = 0; i < 1600; i++) car.step(1 / 120, input, { mu: 0.8, extraDrag: 0, grass: false });
  check(Number.isFinite(car.speed) && car.speed > 12, `${v.id}: did not accelerate cleanly`);
  check(Number.isFinite(car.rpm) && car.rpm > 0, `${v.id}: engine rpm went bad`);
  check(car.gear >= 1 && car.gear <= v.physics.gears.length, `${v.id}: bad gear after run`);
}

if (errors.length) {
  console.error('star FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, variants: STAR_VARIANTS.length, checks }));
