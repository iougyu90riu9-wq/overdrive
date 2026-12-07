// Headless validation of the VW Type 1 Beetle family (no browser needed).
// Run: node test/beetle.mjs
import {
  MODELS, BEETLE_VARIANTS, ROSTER, paletteFor, findModelPath,
} from '../src/data/cars.js';
import { CAR_PRICES } from '../src/data/career.js';
import { roofFor } from '../src/data/roofs.js';
import { buildTrack } from '../src/data/track.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';

const errors = [];
let checks = 0;
const check = (ok, msg) => {
  checks++;
  if (!ok) errors.push(msg);
};

check(BEETLE_VARIANTS.length === 10, 'the Beetle family has ten variants');
const ids = BEETLE_VARIANTS.map((v) => v.id);
check(new Set(ids).size === ids.length, 'Beetle variant ids are unique');
check(BEETLE_VARIANTS.every((v) => MODELS.includes(v)), 'every Beetle is drivable in MODELS');

// Five bodies, ten variants: the sprite sharing is the point of the family.
const sprites = new Set(['beetle', 'beetle-1300', 'beetle-1303',
  'beetle-1303-cabrio', 'beetle-1500-cabrio']);
const bySprite = {};
for (const v of BEETLE_VARIANTS) {
  check(sprites.has(v.sprite), `${v.id}: unknown sprite ${v.sprite}`);
  (bySprite[v.sprite] ??= []).push(v.id);
  check(v.physics && v.physics.gears.length === 4, `${v.id}: no four-speed gearset`);
  check(v.physics.rearWeight > 0.55, `${v.id}: not rear-biased`);
  check(v.cylinders === 4, `${v.id}: boxer-four audio profile`);
  check(v.sound?.lilt < 0.2, `${v.id}: boxer should not have a twin's lilt`);
  check(Number.isInteger(CAR_PRICES[v.id]), `${v.id}: no dealership price`);
  check(!!roofFor(v), `${v.id}: no roof measurement`);
  check(paletteFor(v).colors.some((c) => c.id === v.defaultColor), `${v.id}: default paint not in palette`);
  const path = findModelPath(MODELS.indexOf(v));
  check(path?.model?.id === 'beetle', `${v.id}: not under the VW Beetle roster entry`);
}
check(Object.keys(bySprite).length === 5, 'all five Beetle bodies are used');
check(bySprite.beetle.length === 1, 'plain shell carries the 1100');
check(bySprite['beetle-1300'].length === 2, '1300 shell carries 1200 / 1300');
check(bySprite['beetle-1303'].length === 5, 'Super shell carries 1302 / 1302 S / 1303 S / 1600 / 1600i');
check(BEETLE_VARIANTS.filter((v) => v.fuelInjected).map((v) => v.id).join() === 'beetle-1600i',
  'only the Digifant 1600i is injected');

// Documented final drives only: 4.375 (1100/1200/1300/1302), 4.125 (1500/1302 S),
// 3.875 (1303 S, Cabriolets, 1600 and 1600i).
const finals = BEETLE_VARIANTS.map((v) => v.physics.finalDrive);
check(finals.every((f) => [4.375, 4.125, 3.875].includes(f)), 'unexpected Beetle final drive');

// They must actually drive: a short full-throttle run for each, no NaNs.
const track = buildTrack();
const input = { throttle: 1, brake: 0, steer: 0.15, handbrake: false };
for (const v of BEETLE_VARIANTS) {
  const car = new CarPhysics(v);
  car.reset(track.start);
  for (let i = 0; i < 600; i++) car.step(1 / 120, input, { mu: 0.8, extraDrag: 0, grass: false });
  check(Number.isFinite(car.speed) && car.speed > 4, `${v.id}: did not accelerate cleanly`);
  check(Number.isFinite(car.rpm) && car.rpm > 0, `${v.id}: engine rpm went bad`);
  check(car.gear >= 1 && car.gear <= v.physics.gears.length, `${v.id}: bad gear after run`);
}
check(ROSTER.some((m) => m.id === 'beetle' && m.unlocked), 'Beetle roster entry is unlocked');

if (errors.length) {
  console.error('beetle FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, variants: ids.length, sprites: sprites.size, checks }));
