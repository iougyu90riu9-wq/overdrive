// Headless validation of the FSC Żuk family (no browser needed).
// Run: npm run zuk
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MODELS, ZUK_VARIANTS, ZUK_ROSTER_VARIANTS, ROSTER, PAINT_COLORS,
  paletteFor, findModelPath,
} from '../src/data/cars.js';
import { roofFor } from '../src/data/roofs.js';
import { CAR_PRICES, UPGRADE_PRICES, dataIssues } from '../src/data/career.js';
import {
  TUNING_PARTS, tuningCode, parseTuning, sanitizeTuning, tuningSlotsFor,
} from '../src/data/tuning.js';
import { EngineSound } from '../src/audio/EngineSound.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { buildTrack } from '../src/data/track.js';

const errors = [];
let checks = 0;
const check = (ok, msg) => {
  checks++;
  if (!ok) errors.push(msg);
};

const [a05, a13, a03, a06b, a07, a13m] = ZUK_VARIANTS;
check(ZUK_VARIANTS.length === 6, 'the Żuk family has six variants');
check(new Set(ZUK_VARIANTS.map((v) => v.id)).size === 6, 'duplicate Żuk variant id');
check([a05, a13, a03, a06b, a07, a13m].every(Boolean), 'unexpected Żuk variant order');
check(ZUK_VARIANTS.every((v) => MODELS.includes(v)), 'every Żuk is drivable');
check(ZUK_ROSTER_VARIANTS.length === ZUK_VARIANTS.length
  && ZUK_ROSTER_VARIANTS.every((v) => ZUK_VARIANTS.includes(v)),
  'the garage display order lost a variant');

// Three sprites cover six bodies; the shared ones follow the cab generation.
check(a05.sprite === 'zuk-a05' && a13.sprite === 'zuk-a13' && a07.sprite === 'zuk-a07',
  'the A-05, A-13 and A-07 need their own line art');
check(a03.sprite === 'zuk-a13' && a13m.sprite === 'zuk-a13',
  'the pickups should share the late cab art');
check(a06b.sprite === 'zuk-a05', 'the B-series van should share the early van art');

// Documented figures from docs/fsc-zuk-research.md.
check(a05.cc === 2120 && a05.hp === 70, 'A-05 S-21 spec');
check(a13.cc === 2417 && a13.hp === 70, 'A-13 4C90 spec');
check(a03.cc === 2120 && a03.hp === 52 && a03.topSpeed === 90, 'A-03 M-20 spec');
check(a13m.cc === 2120 && a13m.hp === 70 && a13m.mass === 1425, 'A-13M S-21 spec');
check(a06b.cc === 2120 && a06b.hp === 70 && a06b.mass === 1525, 'A-06B van spec');
check(a07.cc === 2120 && a07.hp === 70 && a07.mass === 1550, 'A-07 towos spec');
check(a05.mass === 1340 && a13.mass === 1400, 'A-05 / A-13 kerb masses');
check(ZUK_VARIANTS.every((v) => v.wheelbase === 2.7), '2.7 m wheelbase');

// Gear ratios from the FSC Lublin owner's manuals.
check(a05.physics.gears.join() === '3.115,1.772,1', 'A-05 three-speed ratios');
check(a05.physics.finalDrive === 5.125, 'A-05 41:8 axle');
check(a05.physics.reverseRatio === 3.7388, 'A-05 reverse');
check(a13.physics.gears.join() === '3.752,2.372,1.482,1', 'A-13 four-speed ratios');
check(a13.physics.finalDrive === 4.777, 'A-13 43:9 axle');
check(a13.physics.reverseRatio === 3.752, 'A-13 reverse');
check(a03.physics.gears.join() === '3.115,1.772,1' && a03.physics.finalDrive === 5.125,
  'A-03 keeps the early three-speed and 5.125 axle');
for (const v of [a06b, a07, a13m]) {
  check(v.physics.gears.join() === '3.7528,2.372,1.482,1', `${v.id}: 1976 four-speed ratios`);
  check(v.physics.finalDrive === 5.125, `${v.id}: 41:8 axle`);
  check(v.physics.reverseRatio === 3.7528, `${v.id}: reverse ratio`);
}
check(a05.physics.gears.length < a13.physics.gears.length,
  'the later Żuk gained a gear');

for (const v of ZUK_VARIANTS) {
  check(v.physics.speedLimit == null, `${v.id}: no electronic speed governor`);
  check(v.cylinders === 4, `${v.id}: inline-four sound profile`);
  check(Number.isInteger(CAR_PRICES[v.id]), `${v.id}: no dealership price`);
  check(!!roofFor(v), `${v.id}: no roof-rack area`);
  check(paletteFor(v).colors.some((c) => c.id === v.defaultColor),
    `${v.id}: default paint not in palette`);
  const p = findModelPath(MODELS.indexOf(v));
  check(p?.model?.id === 'zuk', `${v.id}: not under the FSC Żuk roster entry`);
  check(p?.brand?.id === 'fsc', `${v.id}: not under the FSC brand`);
}
check(new Set(ZUK_VARIANTS.map((v) => roofFor(v).cx)).size === 1,
  'the family should share one roof-rack footprint');
check(ROSTER.some((m) => m.id === 'zuk' && m.unlocked),
  'FSC Żuk roster entry is unlocked');

// Researched factory colours are registered, including the common L-10A.
for (const id of ['zuk-krem', 'zuk-groszek', 'zuk-stepowy', 'zuk-ocean',
  'zuk-pomarancz', 'zuk-czerwony', 'zuk-szary']) {
  check(PAINT_COLORS[id]?.hex != null, `${id}: paint colour missing`);
}
check(paletteFor(a05).colors.length === 7, 'the Żuk palette has seven colours');

// Five carburetted petrol fours; only the A-13 is the 4C90 diesel.
const sound = new EngineSound();
for (const v of [a05, a03, a13m, a06b, a07]) {
  sound.configure(v);
  check(sound.diesel === false && sound.carbureted === true,
    `${v.id} is a carburetted petrol four`);
  check(sound.pulsesPerRev === 2, `${v.id}: two pulses per revolution`);
}
sound.configure(a13);
check(sound.diesel === true, 'A-13 must be flagged diesel');
check(sound.carbureted === false, 'diesel must not use a choke/carburettor model');
check(sound.pulsesPerRev === 2, 'A-13 even-firing four: two pulses per revolution');

// Every sprite and the tent overlay must be wired into the preloader.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const preload = fs.readFileSync(path.join(root, 'src', 'scenes', 'PreloadScene.js'), 'utf8');
for (const [key, file] of [['zuk-a05', 'FSC Zuk A-05.png'],
  ['zuk-a07', 'FSC Zuk A-07.png'], ['zuk-a13', 'FSC Zuk A-13.png']]) {
  check(preload.includes(`this.load.image('${key}', '${file}');`), `${key} not preloaded`);
  check(fs.existsSync(path.join(root, file)), `${file} is missing`);
}
check(preload.includes("this.load.image('zuk-tent', 'Assets/tuning/FSC Zuk tent.png');"),
  'tent overlay not preloaded');
check(fs.existsSync(path.join(root, 'Assets', 'tuning', 'FSC Zuk tent.png')),
  'tent overlay file is missing');

// Camping tent: a cosmetic overlay for the pickups and the late van.
const tent = TUNING_PARTS.tent;
check(tent?.key === 'zuk-tent' && tent.slot === 'camp', 'tent overlay is wired');
check(['zuk-a03', 'zuk-a13', 'zuk-a13m'].every((id) => tent.models?.includes(id))
  && !tent.models?.includes('zuk-a05'), 'the tent fits the A-03, A-13 and A-13M only');
check(Number.isInteger(UPGRADE_PRICES.tent), 'the tent has a customs-shop price');
check([a03, a13, a13m].every((v) => tuningSlotsFor(v).some((s) => s.id === 'camp')),
  'a tent-capable Żuk is missing the camp slot');
check(tuningSlotsFor(a05).length === 0, 'the A-05 offers no tent');
check(parseTuning(tuningCode({ camp: 'tent' })).camp === 'tent',
  'the tent survives a tuning code');
check(sanitizeTuning({ camp: 'tent' }, a05).camp === 'none',
  'the tent cannot follow the player into the A-05');

check(dataIssues().length === 0, `career data issues: ${dataIssues().join(', ')}`);

// They must actually drive: a full-throttle run for each, no NaNs and a
// healthy acceleration.
const track = buildTrack();
for (const v of ZUK_VARIANTS) {
  const car = new CarPhysics(v);
  car.reset(track.start);
  const input = { throttle: 1, brake: 0, steer: 0, handbrake: false };
  for (let i = 0; i < 1600; i++) car.step(1 / 120, input, { mu: 0.8, extraDrag: 0, grass: false });
  check(Number.isFinite(car.speed) && car.speed > 12, `${v.id}: did not accelerate cleanly`);
  check(Number.isFinite(car.rpm) && car.rpm > 0, `${v.id}: engine rpm went bad`);
  check(car.gear >= 1 && car.gear <= v.physics.gears.length, `${v.id}: bad gear after run`);
}

if (errors.length) {
  console.error('zuk FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, variants: ZUK_VARIANTS.length, checks }));
